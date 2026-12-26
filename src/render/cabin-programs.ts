import {
  BackSide,DoubleSide,FrontSide,Group,MeshDepthMaterial,SkinnedMesh,WebGLRenderTarget,
  type Camera,type MeshStandardMaterial,type Object3D,type Plane,type Scene,type WebGLRenderer,
} from 'three'
import type {InstrumentView} from '../station/lab-feed'

// Match the lighting and colour space without allocating another
// full-size HDR buffer. A program can be shared by several camera passes.
export class CabinPrograms {
  private linear=new WebGLRenderTarget(1,1,{depthBuffer:false})
  private generation=0
  constructor(private renderer:WebGLRenderer,private camera:Camera){}

  reset(){
    this.generation++
    this.linear.dispose()
  }

  // The window's sunlight pass uses Three's PCF depth shaders in
  // addition to the local crew shadows. Match the shadow side, cutouts,
  // skinning and facial morphs before a distant hatch reveals a person.
  async prepareSunShadows(meshes:SkinnedMesh[],scene:Scene){
    const root=new Group()
    for(const mesh of meshes){
      if(!mesh.castShadow)continue
      const m=mesh.material as MeshStandardMaterial
      const side=m.side===DoubleSide?DoubleSide:m.side===BackSide?FrontSide:BackSide
      const depth=new MeshDepthMaterial({
        map:m.map,alphaMap:m.alphaMap,side:m.shadowSide??side,
        alphaTest:m.alphaToCoverage?.5:m.alphaTest,
      })
      m.addEventListener('dispose',()=>depth.dispose())
      // The native pipeline warm-up also binds the real skeleton and
      // morph targets. Share them without reparenting the live figure.
      const caster=mesh.clone(false)
      caster.material=depth
      caster.visible=true
      root.add(caster)
    }
    await this.prepare(root,scene,true)
    return root
  }

  // Objects grouped so that each batch holds a few materials. Every link
  // submitted at once delays the frames drawn while they finish.
  batches(root:Object3D,size=16){
    const grouped=new Map<unknown,Object3D[]>()
    root.traverse(o=>{
      if(!('material' in o))return
      const items=grouped.get(o.material)
      if(items)items.push(o)
      else grouped.set(o.material,[o])
    })
    const groups=[...grouped.values()],batches:Group[]=[]
    for(let i=0;i<groups.length;i+=size){
      const objects=groups.slice(i,i+size).flat(),batch=new Group()
      batch.traverse=visit=>objects.forEach(o=>visit(o))
      batches.push(batch)
    }
    return batches
  }

  // compileAsync waits for links asynchronously, but traverses the model
  // and submits every shader on the calling thread. Limit both submissions
  // and traversal per task while another cabin is on screen.
  async stream(root:Object3D,scene:Scene,offscreen:boolean,warm?:(batch:Group,added:boolean)=>Promise<void>,
      pause?:()=>Promise<void>,views?:readonly InstrumentView[]){
    const {generation}=this
    const grouped=new Map<unknown,Object3D[]>()
    root.traverse(o=>{
      if(!('material' in o))return
      const items=grouped.get(o.material)??[]
      items.push(o)
      grouped.set(o.material,items)
    })
    const queue:Object3D[][]=[]
    for(const group of grouped.values()){
      for(let i=0;i<group.length;i+=45)queue.push(group.slice(i,i+45))
    }
    const pending:Promise<void>[]=[],linking:Promise<void>[]=[]
    let uploads=Promise.resolve()
    for(let i=0;i<queue.length;){
      // Speculative work waits while a cabin is being prepared.
      if(pause)await pause()
      if(generation!==this.generation)return
      const objects=queue[i++]
      for(let n=1;n<3&&i<queue.length&&objects.length+queue[i].length<=45;n++)
        objects.push(...queue[i++])
      // All lights come from the target scene. Visit actual meshes once,
      // including skinned and instanced variants, without reparenting them.
      const batch=new Group()
      batch.traverse=visit=>objects.forEach(o=>visit(o))
      const before=this.renderer.info.programs?.length
      const work=this.prepare(batch,scene,offscreen)
      pending.push(work)
      const added=before!==this.renderer.info.programs?.length
      // Link the next group while the last one's buffers are in flight.
      // Timers alone can flood the driver between animation frames, even
      // delaying the browser's own compositing of the controls.
      if(warm)uploads=uploads.then(()=>work).then(()=>{
        if(generation===this.generation)return warm(batch,added)
      })
      if(added){
        linking.push(work)
        if(linking.length>=2)await linking.shift()
      }
      if(i<queue.length)await new Promise(resolve=>setTimeout(resolve,0))
    }
    // A lab can have several independent display scenes. Starting them
    // all with the first rack saturates the graphics queue. Link them
    // one at a time while the room's buffers finish uploading.
    if(views?.length)pending.push(Promise.all(pending).then(async()=>{
      for(const {scene} of views){
        if(generation!==this.generation)return
        await this.prepare(scene,undefined,true)
      }
    }))
    await Promise.all([...pending,uploads])
  }

  async prepare(root:Object3D,scene:Scene|undefined,offscreen:boolean,planes:Plane[]=[]){
    const {renderer,generation}=this
    const gl=renderer.getContext()
    if(gl.isContextLost())return
    const target=renderer.getRenderTarget(),clipping=renderer.clippingPlanes
    const face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel()
    try{
      const list=renderer.info.programs,start=list?.length??0
      let ready:Promise<Object3D>
      try{
        renderer.clippingPlanes=planes
        renderer.setRenderTarget(offscreen?this.linear:null)
        ready=renderer.compileAsync(root,this.camera,scene)
      }finally{
        // The normal animation loop continues during asynchronous linking.
        renderer.clippingPlanes=clipping
        renderer.setRenderTarget(target,face,mip)
      }
      const added=list?.slice(start)??[]
      await ready

      if(!added.length||this.generation!==generation||gl.isContextLost())return
      const parallel=gl.getExtension('KHR_parallel_shader_compile')
      // Three still looks up uniforms and fetches three diagnostic logs
      // synchronously on first use. On Metal even a successful shader can
      // spend tens of ms in getShaderInfoLog. Check link status and retain
      // Three's full diagnostics for failures. Only touch new programs.
      let startTime=performance.now()
      for(const program of added){
        if(this.generation!==generation||gl.isContextLost())return
        const handle=program.program as WebGLProgram|undefined
        if(!handle)continue
        // compileAsync follows the material's *current* program, which
        // another camera pass may already have replaced. Check this
        // variant itself before issuing a blocking LINK_STATUS query.
        if(parallel){
          while(program.program&&gl.getProgramParameter(handle,parallel.COMPLETION_STATUS_KHR)===false){
            await new Promise(resolve=>setTimeout(resolve,8))
            if(this.generation!==generation||gl.isContextLost())return
          }
          if(!program.program)continue
        }
        const check=renderer.debug.checkShaderErrors
        try{
          if(check&&gl.getProgramParameter(handle,gl.LINK_STATUS))renderer.debug.checkShaderErrors=false
          program.getUniforms()
        }finally{renderer.debug.checkShaderErrors=check}
        // Drivers without parallel shader compilation can still block here.
        if(performance.now()-startTime>6){
          await new Promise(resolve=>setTimeout(resolve,0))
          startTime=performance.now()
        }
      }
    }catch(error){
      // Leave the ordinary first-draw path available if warm-up fails.
      if(this.generation===generation)console.warn('Shader preparation unavailable',error)
    }
  }
}
