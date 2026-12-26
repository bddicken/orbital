import {
  HalfFloatType,InstancedMesh,Light,Mesh,PerspectiveCamera,Scene,SkinnedMesh,UnsignedByteType,WebGLRenderTarget,
  type Camera,type ColorSpace,type Material,type MeshStandardMaterial,type Object3D,type WebGLRenderer,
} from 'three'
import type {Optics} from './optics'
import {retiredGeometry} from './cabin-buffers'
import {pendingMaps,stageTexture} from './staged-upload'
import {FeedTarget} from './feed-target'
import type {InstrumentView} from '../station/lab-feed'

// A number is the MSAA count of a linear target. Even with zero samples
// the direct display still needs a different program and colour format.
type Output=number|'canvas'|InstrumentView['target']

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

// A linked shader is only part of the work. On Metal, first use also
// selects a pipeline for the actual vertex format, target and sample
// count. Submit the real buffers to a tiny matching target before a
// streamed cabin becomes visible. Leave the live scene graph untouched.
export class CabinPipelines {
  private queue=Promise.resolve()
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
  constructor(private renderer:WebGLRenderer,private camera:Camera,private loading:()=>boolean,
    private optics:Pick<Optics,'available'|'canvasSamples'>){}
  private target(output:Output){
    const key=typeof output==='object'?'camera '+output.samples+' '+output.depthBuffer:output
    let target=this.targets.get(key)
    if(target)return target
    if(output==='canvas'){
      target=new FeedTarget(2,2,this.optics.canvasSamples,this.renderer.outputColorSpace as ColorSpace)
    }else if(typeof output==='object'){
      target=new WebGLRenderTarget(2,2,{samples:output.samples,depthBuffer:output.depthBuffer})
    }else{
      target=new WebGLRenderTarget(2,2,{type:this.optics.available?HalfFloatType:UnsignedByteType,samples:output})
    }
    this.targets.set(key,target)
    return target
  }
  // One wide shot covers the instanced hardware and different vertex
  // layouts that a partial view of the truss through a window would miss.
  station(scene:Scene){
    const camera=new PerspectiveCamera(59,1,.2,280)
    camera.position.set(73,108,36)
    camera.lookAt(-4,-3,0)
    return this.enqueue(this.generation,()=>this.draw(scene,camera,'canvas'))
      .catch(error=>console.warn('Station upload deferred',error))
  }

  /** Resolves when the GPU has finished everything submitted so far. */
  idle(){return this.enqueue(this.generation,()=>{}).catch(()=>{})}

  reset(scene?:Scene){
    this.generation++
    this.wait=0
    this.quick=0
    if(scene)resetBuffers(scene)
    for(const root of this.uploading)if(!root.parent)resetBuffers(root)
    this.uploading.clear()
    for(const target of this.targets.values())target.dispose()
    this.targets.clear()
    this.queue=Promise.resolve()
  }

  // Serialize one submission at a time. A texture waiting for a turn to
  // finish must never hold the queue ahead of a requested passage.
  private enqueue(generation:number,draw:()=>void|Promise<void>){
    const work=this.queue.then(async()=>{
      const gl=this.renderer.getContext() as WebGL2RenderingContext
      if(generation!==this.generation||gl.isContextLost())return
      const start=performance.now()
      await draw()
      if(generation!==this.generation||gl.isContextLost())return
      await this.submitted(gl,generation)
      if(generation!==this.generation)return
      const ms=performance.now()-start
      this.wait+=.12*(Math.min(ms,250)-this.wait)
      if(ms>55)this.quick=0
      else if(ms<30&&this.quick<9)this.quick++
      this.last=ms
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
      renderer.clear()
      renderer.render(scene,camera)
    }finally{
      renderer.setRenderTarget(old,face,mip)
      shadow.autoUpdate=auto
      shadow.needsUpdate=needs
    }
  }

  async prepare(root:Object3D,scene:Scene,output:number|'canvas',reflection:boolean,pause?:()=>Promise<void>){
    const groups=new Map<Material,Mesh[]>()
    root.traverse(o=>{
      if(!(o instanceof Mesh)||Array.isArray(o.material)||o.userData.control)return
      // A plain proxy cannot supply instanceMatrix to an instanced shader.
      if(o instanceof InstancedMesh||!o.geometry.hasAttribute('position'))return
      const list=groups.get(o.material)??[]
      list.push(o)
      groups.set(o.material,list)
    })
    if(!groups.size)return
    const generation=this.generation
    this.uploading.add(root)
    try{
      for(const pass of reflection&&output!==0?[output,0]:[output]){
        if(generation!==this.generation)return
        await this.submit(scene,groups,pass,generation,pause)
      }
    }catch(error){
      console.warn('Cabin upload deferred',error)
    }finally{
      if(generation===this.generation)this.uploading.delete(root)
    }
  }

  // Instrument cameras also need their own target formats. Only disable
  // frustum culling during the draw, while the live camera is elsewhere.
  async instruments(views:InstrumentView[],pause:()=>Promise<void>){
    const generation=this.generation
    try{
      for(const {scene,target} of views){
        await pause()
        if(generation!==this.generation)return
        await this.enqueue(generation,()=>{
          const culled:Object3D[]=[]
          try{
            scene.traverse(o=>{
              if(o.frustumCulled){culled.push(o);o.frustumCulled=false}
            })
            this.draw(scene,this.camera,target)
          }finally{
            for(const o of culled)o.frustumCulled=true
          }
        })
      }
    }catch(error){
      console.warn('Instrument upload deferred',error)
    }
  }

  private async submit(scene:Scene,groups:Map<Material,Mesh[]>,output:Output,generation:number,pause?:()=>Promise<void>){
    const {renderer}=this,gl=renderer.getContext() as WebGL2RenderingContext
    const batch=new Scene()
    batch.environment=scene.environment
    scene.traverseVisible(o=>{if(o instanceof Light)batch.add(o.clone())})
    const lights=batch.children.length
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
      if(--remaining&&added<(this.loading()?4:this.burst))continue
      await this.enqueue(generation,()=>{
        for(const item of pending){
          if(retiredGeometry(item.geometry))continue
          const sample=item instanceof SkinnedMesh?item.clone(false):new Mesh(item.geometry,item.material)
          sample.receiveShadow=item.receiveShadow
          sample.visible=true
          sample.frustumCulled=false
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
        if(batch.children.length>lights)this.draw(batch,this.camera,output)
      })
      pending.length=0
      batch.remove(...batch.children.slice(lights))
      added=0
    }
  }
  private async submitted(gl:WebGL2RenderingContext,generation:number){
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
