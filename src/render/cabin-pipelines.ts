import {
  BackSide,HalfFloatType,InstancedBufferAttribute,InstancedMesh,Light,Mesh,MeshDepthMaterial,PerspectiveCamera,Points,Scene,SkinnedMesh,
  RedFormat,UnsignedByteType,WebGLRenderTarget,
  type Camera,type ColorSpace,type Material,type MeshStandardMaterial,type Object3D,type WebGLRenderer,
} from 'three'
import type {WebGPUContext} from './webgpu/context'
import type {Optics} from './optics'
import {retiredGeometry} from './cabin-buffers'
import {pendingMaps,stageTexture} from './staged-upload'
import {FeedTarget} from './feed-target'
import {ViewDepth} from './view-depth'
import type {InstrumentView} from '../station/lab-feed'

// A number is the MSAA count of the pilot's linear target. Auxiliary
// cameras can use the same format with a different depth comparison.
export type GraphicsTarget=number|'canvas'|'feed'|'linear'
type Surface=number|'canvas'|'sun'
type Output=Surface|'feed'|'stationSun'|InstrumentView['target']

// Three listens for disposal on the geometry itself. Retire the old GL
// buffers while their context is lost, before a later room eviction tries
// to delete them from the new context. Keep the live mechanism bindings.
function resetBuffers(root:Object3D){
  const event={type:'dispose' as const,contextLost:true}
  root.traverse(o=>{
    if(!(o instanceof Mesh))return
    o.geometry.dispatchEvent(event)
    if(o instanceof SkinnedMesh){
      const material=o.material as MeshStandardMaterial
      material.map?.dispose()
      material.normalMap?.dispose()
      o.skeleton.boneTexture?.dispose()
    }
  })
}

function lightBatch(scene:Scene){
  const batch=new Scene()
  batch.environment=scene.environment
  scene.traverseVisible(o=>{if(o instanceof Light)batch.add(o.clone())})
  return batch
}
// Give the warm-up its own transform. Disposing an instance also
// releases its matrix and colour buffers, which the live mesh still needs.
function instanceSample(item:InstancedMesh){
  const sample=new InstancedMesh(item.geometry,item.material,1)
  const color=item.instanceColor
  if(color)sample.instanceColor=new InstancedBufferAttribute(color.array.slice(0,color.itemSize),color.itemSize,color.normalized)
  sample.receiveShadow=item.receiveShadow
  sample.frustumCulled=false
  return sample
}

function meshSample(item:Mesh){
  const sample=item instanceof SkinnedMesh?item.clone(false):
    item instanceof InstancedMesh?instanceSample(item):new Mesh(item.geometry,item.material)
  sample.receiveShadow=item.receiveShadow
  sample.visible=true
  sample.frustumCulled=false
  return sample
}

// A linked shader is only part of the work. On Metal, first use also
// selects a pipeline for the actual vertex format, target and sample
// count. Submit the real buffers to a tiny matching target before a
// streamed cabin becomes visible. Leave the live scene graph untouched.
export class CabinPipelines {
  private queue=Promise.resolve()
  private compiling=new Set<Promise<void>>()
  private targets=new Map<number|string,WebGLRenderTarget>()
  private generation=0
  // Track GPU completion across successive batches. A streamed model
  // can arrive as many separate calls, each with only one material.
  private wait=0
  private quick=0
  private get burst(){return 1+Math.floor(this.quick/3)}
  get busy(){return this.wait>65}
  /** Milliseconds the GPU took over the latest submission. */
  last=0
  private uploading=new Set<Object3D>()
  private auxiliary:Camera
  constructor(private renderer:WebGLRenderer,private camera:Camera,private loading:()=>boolean,
    private optics:Pick<Optics,'available'|'canvasSamples'>,private backend?:Pick<WebGPUContext,'prepare'>){
    // ViewDepth reverses the pilot's lens only. Reflections, instruments
    // and shadow maps need the ordinary depth comparison in their pipelines.
    this.auxiliary=backend?new PerspectiveCamera():camera
    // The aquarium camera also sees the reflected fish on its own layer.
    if(backend)this.auxiliary.layers.enableAll()
  }
  private target(output:Output){
    const space=output instanceof WebGLRenderTarget?output.texture.colorSpace as ColorSpace:undefined
    const key=typeof output==='object'?'camera '+output.samples+' '+output.depthBuffer+' '+space:output
    let target=this.targets.get(key)
    if(target)return target
    if(output==='canvas'||output==='feed'){
      target=new FeedTarget(2,2,this.optics.canvasSamples,this.renderer.outputColorSpace as ColorSpace)
    }else if(output==='sun'){
      target=new WebGLRenderTarget(2,2)
    }else if(output==='stationSun'){
      // Exterior depth maps use a single-channel colour attachment.
      target=new WebGLRenderTarget(2,2,{format:RedFormat})
    }else if(typeof output==='object'){
      target=new WebGLRenderTarget(2,2,{samples:output.samples,depthBuffer:output.depthBuffer,colorSpace:space})
    }else{
      target=new WebGLRenderTarget(2,2,{type:this.optics.available?HalfFloatType:UnsignedByteType,samples:output})
    }
    this.targets.set(key,target)
    return target
  }
  // Rails and shield fasteners have zero visible instances in the wide
  // station view. A monitor can see them as soon as a room opens. The
  // same finish uses RGB on sockets and RGBA on insulated retainers.
  private async closeups(scene:Scene,display:Camera,feed:Camera){
    const batch=lightBatch(scene),seen=new Set<string>()
    const parts:InstancedMesh[]=[]
    scene.traverse(o=>{
      if(!(o instanceof InstancedMesh)||Array.isArray(o.material))return
      const key=o.material.id+'/'+(o.geometry.attributes.color?.itemSize??0)+'/'+!!o.instanceColor
      if(seen.has(key))return
      seen.add(key)
      const sample=instanceSample(o)
      parts.push(sample)
      batch.add(sample)
    })
    if(!parts.length)return
    const depth=new MeshDepthMaterial({side:BackSide})
    try{
      const work=[this.draw(batch,feed,'feed'),this.draw(batch,display,'canvas')]
      for(const part of parts)part.material=depth
      work.push(this.draw(batch,feed,'stationSun'))
      await Promise.all(work)
    }finally{
      for(const sample of parts)sample.dispose()
      depth.dispose()
    }
  }
  // A wide shot covers the station surfaces that a partial view of
  // the truss through a window would miss.
  station(scene:Scene,sky:readonly Object3D[]=[]){
    const camera=new PerspectiveCamera(59,1,.2,280)
    camera.position.set(73,108,36)
    camera.lookAt(-4,-3,0)
    const display=this.backend&&this.camera.reversedDepth?camera.clone():camera
    if(display!==camera)ViewDepth.reverse(display)
    return this.enqueue(this.generation,async()=>{
      // The monitor uses the display shaders but renders to an RGBA
      // texture. On WebGPU the format and winding are part of the
      // pipeline, so a canvas warm-up alone leaves a whole station to
      // compile synchronously the first time a monitor comes into view.
      const work=[this.draw(scene,display,'canvas')]
      if(this.backend){
        for(const part of [scene,...sky])work.push(this.draw(part,camera,'feed'))
        work.push(this.closeups(scene,display,camera))
      }
      await Promise.all(work)
    })
      .catch(error=>console.warn('Station upload deferred',error))
  }

  /** Resolves when the GPU has finished everything submitted so far. */
  idle(){return this.enqueue(this.generation).catch(()=>{})}

  reset(scene?:Scene){
    this.generation++
    this.compiling.clear()
    this.wait=0
    this.quick=0
    if(scene)resetBuffers(scene)
    for(const root of this.uploading)if(!root.parent)resetBuffers(root)
    this.uploading.clear()
    for(const target of this.targets.values())target.dispose()
    this.targets.clear()
    this.queue=Promise.resolve()
  }

  private record(start:number){
    const ms=performance.now()-start
    this.wait+=.12*(Math.min(ms,250)-this.wait)
    if(ms>55)this.quick=0
    else if(ms<30&&this.quick<9)this.quick++
    this.last=ms
  }

  // Only the draw itself needs exclusive access to Three's state. WebGPU
  // restores that state synchronously and then waits for the driver. Let
  // the next draw start while the caller collects its own ready promises.
  private enqueue(generation:number,draw?:()=>void|Promise<void>,batch?:Promise<void>[]){
    const work=this.queue.then(async()=>{
      const gl=this.renderer.getContext() as WebGL2RenderingContext
      if(!draw&&this.compiling.size)await Promise.allSettled(this.compiling)
      if(generation!==this.generation||gl.isContextLost())return
      const start=performance.now()
      const ready=draw?.()
      if(this.backend&&batch&&ready){
        batch.push(ready)
        this.compiling.add(ready)
        const done=()=>{
          this.compiling.delete(ready)
          if(generation===this.generation)this.record(start)
        }
        void ready.then(done,done)
        return
      }
      await ready
      if(generation!==this.generation||gl.isContextLost())return
      // Native pipeline creation already has a completion promise. Its
      // buffers are ordered on the same queue as the next frame. Avoid
      // draining unrelated frames after every batch of streamed materials.
      if(!draw||!this.backend)await this.submitted()
      if(generation===this.generation)this.record(start)
    })
    this.queue=work.catch(()=>{})
    return work
  }

  private draw(scene:Object3D,camera:Camera,output:Output){
    const {renderer}=this,old=renderer.getRenderTarget(),shadow=renderer.shadowMap
    const auto=shadow.autoUpdate,needs=shadow.needsUpdate
    const face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel()
    try{
      shadow.autoUpdate=shadow.needsUpdate=false
      renderer.setRenderTarget(this.target(output))
      if(this.backend)return this.backend.prepare(()=>renderer.render(scene,camera),false,output==='canvas')
      renderer.clear()
      renderer.render(scene,camera)
    }finally{
      renderer.setRenderTarget(old,face,mip)
      shadow.autoUpdate=auto
      shadow.needsUpdate=needs
    }
  }

  // A graphics change reuses resident buffers. One mesh of each layout
  // is enough, including close-up instances whose live count can be zero.
  // Submit synchronously while the requested lighting is selected.
  async variants(root:Object3D,scene:Scene,output:GraphicsTarget){
    const samples=new Map<string,Mesh>()
    root.traverse(o=>{
      if(!(o instanceof Mesh)||Array.isArray(o.material)||o.userData.control)return
      const g:Mesh['geometry']=o.geometry
      if(!g.attributes.position||retiredGeometry(g))return
      const layout=Object.entries(g.attributes).map(([name,a])=>
        name+':'+a.array.constructor.name+'/'+a.itemSize+'/'+a.normalized).join(',')
      const kind=o instanceof InstancedMesh?'instance'+!!o.instanceColor:o.type
      const key=o.material.id+' '+kind+' '+layout
      const prior=samples.get(key)
      if(!prior||g.attributes.position.count<prior.geometry.attributes.position.count)samples.set(key,o)
    })
    if(!samples.size)return
    const batch=lightBatch(scene),hidden=new Set<Mesh['geometry']>()
    for(const item of samples.values()){
      batch.add(meshSample(item))
      if(item.geometry.drawRange.count===0)hidden.add(item.geometry)
    }
    const camera=output==='feed'||output==='linear'?this.auxiliary:this.camera
    try{
      // Low can hide a detail (e.g. hair) by drawing zero triangles.
      // Submit one triangle and restore the range before the next frame.
      let ready:Promise<void>|undefined
      for(const g of hidden)g.drawRange.count=3
      try{ready=this.draw(batch,camera,output==='linear'?0:output)}
      finally{for(const g of hidden)g.drawRange.count=0}
      // Even a fully linked GL program can stall the GPU on its first
      // draw. Don't queue another one until that draw completes.
      await (ready??this.submitted())
    }finally{for(const o of batch.children)if(o instanceof InstancedMesh)o.dispose()}
  }

  async prepare(root:Object3D,scene:Scene,output:Surface|'linear',reflection:boolean,pause?:()=>Promise<void>){
    const groups=new Map<Material,Mesh[]>()
    root.traverse(o=>{
      if(!(o instanceof Mesh)||Array.isArray(o.material)||o.userData.control)return
      if(!o.geometry.hasAttribute('position'))return
      // Camera-only instances are prepared by instruments() below.
      if(o instanceof InstancedMesh&&(!this.backend||!o.layers.test(this.camera.layers)))return
      const list=groups.get(o.material)??[]
      list.push(o)
      groups.set(o.material,list)
    })
    if(!groups.size)return
    const generation=this.generation
    this.uploading.add(root)
    try{
      const camera=output==='sun'||output==='linear'?this.auxiliary:this.camera
      await this.submit(scene,groups,output==='linear'?0:output,camera,generation,pause)
      if(reflection&&(output!==0||this.backend)&&generation===this.generation)
        await this.submit(scene,groups,0,this.auxiliary,generation,pause)
    }catch(error){
      console.warn('Cabin upload deferred',error)
    }finally{
      if(generation===this.generation)this.uploading.delete(root)
    }
  }

  // Instrument cameras also need their own target formats. Only disable
  // frustum culling during the draw, while the live camera is elsewhere.
  async instruments(views:readonly InstrumentView[],pause:()=>Promise<void>){
    const generation=this.generation
    const compiling:Promise<void>[]=[]
    try{
      for(const {scene,target} of views){
        await pause()
        if(generation!==this.generation)return
        await this.enqueue(generation,()=>{
          const culled:Object3D[]=[],hidden:Points[]=[]
          try{
            scene.traverse(o=>{
              // The Ryutai monitor enables tracers when its flow data
              // arrives. Prepare their point pipeline before that frame.
              if(this.backend&&o instanceof Points&&!o.visible){hidden.push(o);o.visible=true}
              if(o.frustumCulled){culled.push(o);o.frustumCulled=false}
            })
            return this.draw(scene,this.auxiliary,target)
          }finally{
            for(const o of culled)o.frustumCulled=true
            for(const o of hidden)o.visible=false
          }
        },compiling)
      }
      await Promise.all(compiling)
    }catch(error){
      console.warn('Instrument upload deferred',error)
    }
  }

  private async submit(scene:Scene,groups:Map<Material,Mesh[]>,output:Output,camera:Camera,generation:number,pause?:()=>Promise<void>){
    const {renderer}=this,gl=renderer.getContext() as WebGL2RenderingContext
    const batch=lightBatch(scene)
    const lights=batch.children.length
    const compiling:Promise<void>[]=[]
    const pending:Mesh[]=[]
    let remaining=groups.size,added=0
    for(const [material,parts] of groups){
      // A large colour map and its normal map would each hold a frame if
      // the first draw of the mesh sent them whole. Send every map this
      // material still needs in rows, before the mesh is submitted.
      for(const texture of pendingMaps(material,renderer)){
        if(pause)await pause()
        if(generation!==this.generation||gl.isContextLost())return
        await this.enqueue(generation,async()=>{
          if(!retiredGeometry(parts[0].geometry))await stageTexture(texture,renderer)
        })
      }
      if(!added&&pause)await pause()
      if(generation!==this.generation||gl.isContextLost())return
      pending.push(...parts)
      added++
      // Start independent native pipelines together. Limit the amount
      // of vertex packing per batch when the pilot is already moving.
      const limit=this.backend?(this.loading()?groups.size:8):(this.loading()?4:this.burst)
      if(--remaining&&added<limit)continue
      await this.enqueue(generation,async()=>{
        const instances:InstancedMesh[]=[]
        for(const item of pending){
          if(retiredGeometry(item.geometry))continue
          const sample=meshSample(item)
          if(sample instanceof InstancedMesh)instances.push(sample)
          batch.add(sample)
          // The reduced triangle lists of a sectioned mesh are index
          // buffers of their own. Send them now as well, or the first
          // look down the room uploads them in the middle of a frame.
          for(const child of item.children){
            if(!(child instanceof Mesh)||!Array.isArray(child.material)||child.geometry.index===item.geometry.index)continue
            const list=new Mesh(child.geometry,item.material)
            list.frustumCulled=false
            batch.add(list)
          }
        }
        try{
          if(batch.children.length>lights)await this.draw(batch,camera,output)
        }finally{for(const sample of instances)sample.dispose()}
      },compiling)
      pending.length=0
      batch.remove(...batch.children.slice(lights))
      added=0
      // Packing the next batch is CPU work. Give input and animation
      // callbacks a chance to run while the driver compiles this one.
      if(this.backend&&remaining)await new Promise(resolve=>setTimeout(resolve,4))
    }
    await Promise.all(compiling)
  }
  /** Wait only for commands already issued, independent of queued room uploads. */
  async submitted(){
    const {generation}=this,gl=this.renderer.getContext() as WebGL2RenderingContext
    if(gl.isContextLost())return
    // Check asynchronously. Never block the drawing thread with finish().
    const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    if(!fence)return
    gl.flush()
    try{
      do{
        await new Promise(resolve=>setTimeout(resolve,2))
        if(generation!==this.generation||gl.isContextLost())return
      }while(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)
    }finally{if(generation===this.generation)gl.deleteSync(fence)}
  }
}
