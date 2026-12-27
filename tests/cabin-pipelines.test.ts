import assert from 'node:assert/strict'
import {test} from 'node:test'
import {
  BufferGeometry,Color,Float32BufferAttribute,Group,InstancedMesh,Mesh,MeshBasicMaterial,MeshDepthMaterial,PerspectiveCamera,Points,
  MeshStandardMaterial,PointLight,RedFormat,Scene,SkinnedMesh,SRGBColorSpace,Texture,Uint8BufferAttribute,UnsignedByteType,WebGLRenderTarget,type WebGLRenderer,
} from 'three'
import {retireGeometry} from '../src/render/cabin-buffers'
import {CabinPass} from '../src/render/cabin-pass'
import {CabinPipelines} from '../src/render/cabin-pipelines'
import {ViewDepth} from '../src/render/view-depth'
import {lightCompartment} from '../src/station/compartment-light'
import {CabinLighting} from '../src/station/lighting'

function fixture(optics={available:true,canvasSamples:4},backend?:ConstructorParameters<typeof CabinPipelines>[4],loading=!!backend){
  const original=new WebGLRenderTarget()
  const root=new Group(),scene=new Scene(),lamp=new PointLight()
  scene.add(root,lamp)
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute([0,0,0],3))
  geometry.setAttribute('_irradiance',new Float32BufferAttribute([1,1,1],3))
  geometry.setDrawRange(3,12)
  const a=new Mesh(geometry,new MeshBasicMaterial()),b=new Mesh(geometry,new MeshBasicMaterial())
  root.add(a,b,new Mesh(geometry,[a.material]),new Mesh())
  root.visible=false
  const shadowMap={autoUpdate:true,needsUpdate:true}
  let target=original,checks=0,deletes=0
  const draws:number[]=[],reversed:boolean[]=[]
  const pilot=new PerspectiveCamera()
  if(backend)ViewDepth.reverse(pilot)
  const targets:WebGLRenderTarget[]=[]
  const uploads:[Texture,number][]=[]
  const gl={
    isContextLost:()=>false,fenceSync:()=>({}),flush:()=>{},TIMEOUT_EXPIRED:1,
    clientWaitSync:(_:unknown,flags:number,timeout:number)=>{
      assert.equal(target,original)
      assert.deepEqual([flags,timeout],[0,0])
      return ++checks%2
    },
    deleteSync:()=>{deletes++},
  }
  const renderer={
    shadowMap,outputColorSpace:SRGBColorSpace,getContext:()=>gl,getRenderTarget:()=>target,getActiveCubeFace:()=>3,getActiveMipmapLevel:()=>1,
    setRenderTarget:(to:WebGLRenderTarget,face:number,mip:number)=>{
      if(to===original)assert.deepEqual([face,mip],[3,1])
      target=to
    },
    clear:()=>{},
    initTexture:(map:Texture)=>uploads.push([map,deletes]),
    render:(batch:Scene,lens:PerspectiveCamera)=>{
      assert.equal(shadowMap.autoUpdate||shadowMap.needsUpdate,false)
      reversed.push(lens.reversedDepth)
      if(batch===scene)return
      assert.ok(batch.children[0] instanceof PointLight)
      const [sample]=batch.children.slice(1)
      assert.ok(sample instanceof Mesh&&sample!==a&&sample!==b)
      assert.equal(sample.geometry,geometry)
      assert.equal(sample.frustumCulled,false)
      assert.equal(batch.children.length,backend?3:2)
      draws.push(target.samples)
      targets.push(target)
    },
  }
  const pipelines=new CabinPipelines(renderer as unknown as WebGLRenderer,pilot,()=>loading,optics,backend)
  return {root,scene,lamp,a,geometry,shadowMap,pipelines,renderer,draws,reversed,targets,uploads,counts:()=>[checks,deletes,target===original]}
}

test('hatch warm-up covers the actual transit materials and keeps the smallest mesh per vertex layout',()=>{
  const pass=new CabinPass(new Texture(),new CabinLighting(new Scene()))
  const root=new Group()
  const part=(key:string,n=3)=>{
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(new Float32Array(n*3),3))
    g.setAttribute('color',new Uint8BufferAttribute(new Uint8Array(n*3),3,true))
    const mesh=new Mesh(g,new MeshBasicMaterial({name:key}))
    root.add(mesh)
    return mesh
  }
  const large=part('paint',90),small=part('paint'),label=part('print'),lamp=part('lamp'),screen=part('screen')
  const glass=part('glass'),sky=part('paint'),float=part('paint')
  glass.material.transparent=true
  sky.geometry.setAttribute('_sky',new Uint8BufferAttribute([0,1,2],1,true))
  float.geometry.setAttribute('color',new Float32BufferAttribute(new Float32Array(9),3))
  const samples=pass.samples(root,false),live=pass.build(root,'destiny')
  assert.equal(samples.children.length,6)
  for(const part of [small,label,lamp,screen,sky,float]){
    const sample=samples.children.find(m=>m instanceof Mesh&&m.geometry===part.geometry)
    const mesh=live.children.find(m=>m instanceof Mesh&&m.geometry===part.geometry)
    assert.ok(sample instanceof Mesh&&mesh instanceof Mesh)
    assert.equal(sample.material,mesh.material)
    if(part===lamp)assert.equal(mesh.material,lamp.material,'a transit draw keeps the live lamp controls')
    assert.equal(part.parent,root)
  }
  assert.equal(large.parent,root)
  const shell=new Mesh(small.geometry,pass.distant('print'))
  shell.visible=false
  root.add(shell,pass.sample())
  const distant=pass.samples(root,true)
  assert.equal(distant.children.length,1)
  const sample=distant.children[0]
  assert.ok(sample instanceof Mesh)
  assert.equal(sample.geometry,shell.geometry)
  assert.equal(sample.material,shell.material)
  assert.equal(shell.visible,false)
})

test('WebGPU batches the entry pipelines and reserves the queue fence for an explicit idle check',async()=>{
  const canvas:boolean[]=[]
  const f=fixture(undefined,{async prepare(draw,mainOnly,screen=false){
    assert.equal(mainOnly,false)
    canvas.push(screen)
    draw()
    await Promise.resolve()
    assert.equal(f.counts()[2],true)
  }})
  await f.pipelines.prepare(f.root,f.scene,'canvas',true)
  assert.deepEqual(canvas,[true,false])
  assert.deepEqual(f.draws,[4,0])
  assert.deepEqual(f.reversed,[true,false])
  assert.deepEqual(f.counts(),[0,0,true])
  await f.pipelines.idle()
  assert.deepEqual(f.counts(),[2,1,true])
})

test('a graphics switch prepares hidden instances and one real mesh per layout without moving the live scene',async()=>{
  let finish!:()=>void
  const ready=new Promise<void>(resolve=>finish=resolve)
  const f=fixture(undefined,{async prepare(draw,mainOnly,screen){
    assert.deepEqual([mainOnly,screen],[false,false])
    draw()
    await ready
  }})
  const {a,geometry,root,renderer,scene,pipelines}=f
  const big=geometry.clone()
  big.setAttribute('position',new Float32BufferAttribute(new Float32Array(90),3))
  const packed=geometry.clone()
  packed.setAttribute('_irradiance',new Uint8BufferAttribute([1,2,3],3,true))
  packed.setDrawRange(0,0)
  const gone=geometry.clone()
  retireGeometry(gone)
  const item=new InstancedMesh(geometry,a.material,2)
  item.setColorAt(0,new Color(0xffcc00))
  item.visible=false
  item.count=0
  root.clear().add(new Mesh(big,a.material),a,new Mesh(packed,a.material),item,new Mesh(gone,a.material))
  let submitted=false,disposed=false
  renderer.render=(batch,lens)=>{
    submitted=true
    assert.equal(lens.reversedDepth,true)
    assert.equal(renderer.getRenderTarget().samples,4)
    const meshes=batch.children.filter(o=>o instanceof Mesh)
    assert.deepEqual(meshes.map(o=>o.geometry.id),[geometry.id,packed.id,geometry.id])
    assert.equal(packed.drawRange.count,3)
    const instance=meshes[2]
    assert.ok(instance instanceof InstancedMesh&&instance!==item&&instance.visible)
    assert.equal(instance.count,1)
    assert.notEqual(instance.instanceColor,item.instanceColor)
    instance.addEventListener('dispose',()=>disposed=true)
  }
  const work=pipelines.variants(root,scene,4)
  assert.ok(submitted&&!disposed)
  assert.equal(packed.drawRange.count,0)
  assert.deepEqual(f.counts(),[0,0,true])
  assert.deepEqual(f.shadowMap,{autoUpdate:true,needsUpdate:true})
  assert.equal(item.parent,root)
  assert.equal(item.count,0)
  assert.equal(item.visible,false)
  finish()
  await work
  assert.ok(disposed)
})

test('a graphics switch waits for the GL draw after restoring the live framebuffer',async()=>{
  const f=fixture()
  const work=f.pipelines.variants(f.a,f.scene,'canvas')
  assert.deepEqual(f.draws,[4])
  assert.deepEqual(f.counts(),[0,0,true])
  await work
  assert.deepEqual(f.counts(),[2,1,true])
})

test('streamed WebGPU materials compile together without flushing unrelated frames',async()=>{
  const f=fixture(undefined,{async prepare(draw){draw()}},false)
  await f.pipelines.prepare(f.root,f.scene,4,false)
  assert.deepEqual(f.draws,[4])
  assert.deepEqual(f.counts(),[0,0,true])
  await f.pipelines.idle()
  assert.deepEqual(f.counts(),[2,1,true])
})

test('independent monitor pipelines overlap and both room readiness and idle wait for the last one',async()=>{
  const finish:(()=>void)[]=[]
  const f=fixture(undefined,{prepare(draw){
    draw()
    return new Promise<void>(resolve=>finish.push(resolve))
  }},false)
  const tracers=new Points()
  tracers.visible=false
  f.scene.add(tracers)
  const render=f.renderer.render
  f.renderer.render=(scene,camera)=>{
    assert.ok(tracers.visible)
    render(scene,camera)
  }
  const views=[0,2].map(samples=>({scene:f.scene,target:{samples,depthBuffer:true}}))
  const tick=()=>new Promise<void>(resolve=>setImmediate(resolve))
  let ready=false
  const room=f.pipelines.instruments(views,async()=>{}).then(()=>{ready=true})
  await tick()
  assert.equal(finish.length,2)
  assert.deepEqual(f.reversed,[false,false])
  assert.equal(tracers.visible,false)
  assert.equal(tracers.frustumCulled,true)
  assert.equal(f.a.frustumCulled,true)
  const idle=f.pipelines.idle()
  finish[1]()
  await tick()
  assert.equal(ready,false)
  assert.deepEqual(f.counts(),[0,0,true])
  finish[0]()
  await Promise.all([room,idle])
  assert.equal(ready,true)
  assert.deepEqual(f.counts(),[2,1,true])
})

test('streamed cabin batches release their own instance buffers after each compilation',{timeout:2000},async()=>{
  const finish:(()=>void)[]=[],sizes:number[]=[],disposed:number[]=[]
  let started!:()=>void
  const both=new Promise<void>(resolve=>{started=resolve})
  const f=fixture(undefined,{prepare(draw){
    draw()
    return new Promise<void>(resolve=>{
      finish.push(resolve)
      if(finish.length===2)started()
    })
  }},false)
  const root=new Group()
  for(let i=0;i<9;i++)root.add(new InstancedMesh(f.geometry,new MeshBasicMaterial(),1))
  f.renderer.render=batch=>{
    const parts=batch.children.filter(p=>p instanceof InstancedMesh)
    const index=sizes.length
    sizes.push(parts.length)
    disposed.push(0)
    for(const part of parts)part.addEventListener('dispose',()=>disposed[index]++)
  }
  let ready=false
  const room=f.pipelines.prepare(root,f.scene,4,false).then(()=>{ready=true})
  // Allow both batches to start with the first compilation still pending.
  await both
  assert.deepEqual(sizes,[8,1])
  assert.deepEqual(disposed,[0,0])
  finish[1]()
  await new Promise<void>(resolve=>setImmediate(resolve))
  assert.deepEqual(disposed,[0,1])
  assert.equal(ready,false)
  finish[0]()
  await room
  assert.deepEqual(disposed,[8,1])
  assert.equal(ready,true)
})

test('station warm-up starts the WebGPU canvas and monitor variants before waiting for either',async()=>{
  const finishes:(()=>void)[]=[],screens:boolean[]=[]
  let start!:()=>void
  const started=new Promise<void>(resolve=>{start=resolve})
  const f=fixture(undefined,{async prepare(draw,_mainOnly,screen=false){
    screens.push(screen)
    draw()
    start()
    await new Promise<void>(resolve=>finishes.push(resolve))
  }})
  let ready=false
  const work=f.pipelines.station(f.scene).then(()=>{ready=true})
  await started
  assert.deepEqual(screens,[true,false])
  assert.deepEqual(f.reversed,[true,false])
  assert.deepEqual(f.counts(),[0,0,true])
  finishes[0]()
  assert.equal(ready,false)
  finishes[1]()
  await work
  assert.equal(ready,true)
})

test('hidden socket banks warm both colour formats on monitors, windows and the sun map',async()=>{
  const f=fixture(undefined,{async prepare(draw){draw()}})
  const material=new MeshStandardMaterial({vertexColors:true})
  const banks=[3,4,3].map(n=>{
    const g=f.geometry.clone()
    g.setAttribute('color',new Float32BufferAttribute(new Float32Array(n),n))
    const bank=new InstancedMesh(g,material,12)
    bank.count=0
    bank.visible=false
    f.scene.add(bank)
    return bank
  })
  const calls:number[][]=[]
  let disposed=0
  f.renderer.render=(batch,lens)=>{
    if(batch===f.scene)return
    const samples=batch.children.filter(o=>o instanceof InstancedMesh)
    calls.push([f.renderer.getRenderTarget().samples,Number(lens.reversedDepth),
      ...samples.map(o=>o.geometry.attributes.color.itemSize)])
    if(calls.length===3)assert.equal(f.renderer.getRenderTarget().texture.format,RedFormat)
    for(const o of samples){
      assert.equal(o.count,1)
      assert.equal(o.frustumCulled,false)
      assert.equal(o.material instanceof MeshDepthMaterial,calls.length===3)
      if(calls.length===1)o.addEventListener('dispose',()=>disposed++)
    }
  }
  await f.pipelines.station(f.scene)
  assert.deepEqual(calls,[[4,0,3,4],[4,1,3,4],[0,0,3,4]])
  assert.equal(disposed,2)
  for(const bank of banks){
    assert.equal(bank.count,0)
    assert.equal(bank.visible,false)
    assert.equal(bank.material,material)
    assert.equal(bank.parent,f.scene)
  }
})

test('cabin warm-up owns its instance buffers and respects instrument-only layers',async()=>{
  const f=fixture(undefined,{async prepare(draw){draw()}})
  const school=new InstancedMesh(f.geometry,f.a.material,10)
  school.setColorAt(0,new Color(0x334455))
  const mirror=school.clone()
  mirror.layers.set(2)
  const root=new Scene().add(school,mirror)
  let disposed=0,views=0
  f.renderer.render=(batch,camera)=>{
    if(batch===root){
      assert.ok(camera.layers.test(mirror.layers))
      views++
      return
    }
    const copies=batch.children.filter(o=>o instanceof InstancedMesh)
    assert.equal(copies.length,1)
    const [copy]=copies
    assert.notEqual(copy.instanceMatrix,school.instanceMatrix)
    assert.notEqual(copy.instanceColor,school.instanceColor)
    assert.equal(copy.instanceColor?.count,1)
    copy.addEventListener('dispose',()=>disposed++)
  }
  await f.pipelines.prepare(root,f.scene,4,false)
  await f.pipelines.instruments([{scene:root,target:{samples:2,depthBuffer:true}}],async()=>{})
  assert.equal(disposed,1)
  assert.equal(views,1)
  assert.equal(school.instanceColor?.count,10)
  assert.equal(school.count,10)
  assert.equal(mirror.layers.mask,4)
})

test('single-sample pilot, reflection and crew shadow pipelines use their own depth ranges and formats',async()=>{
  const f=fixture(undefined,{async prepare(draw){draw()}})
  await f.pipelines.prepare(f.root,f.scene,0,true)
  await f.pipelines.prepare(f.root,f.scene,'linear',false)
  await f.pipelines.prepare(f.root,f.scene,'sun',false)
  assert.deepEqual(f.reversed,[true,false,false,false])
  assert.deepEqual(f.draws,[0,0,0,0])
  assert.equal(f.targets[0],f.targets[1])
  assert.equal(f.targets[1],f.targets[2])
  assert.notEqual(f.targets[2].texture.type,UnsignedByteType)
  assert.equal(f.targets[3].texture.type,UnsignedByteType)
})

test('surface uploads use the right sample counts and leave the live scene and targets alone',async()=>{
  const f=fixture()
  await f.pipelines.prepare(f.root,f.scene,4,true)
  assert.deepEqual(f.draws,[4,4,0,0])
  assert.deepEqual(f.counts(),[8,4,true])
  assert.deepEqual(f.shadowMap,{autoUpdate:true,needsUpdate:true})
  assert.deepEqual(f.geometry.drawRange,{start:3,count:12})
  assert.equal(f.root.visible,false)
  assert.equal(f.a.parent,f.root)
  assert.equal(f.lamp.parent,f.scene)
})

test('a direct view and a linear reflection use separate targets even without MSAA or floating point',async()=>{
  const f=fixture({available:false,canvasSamples:0})
  await f.pipelines.prepare(f.root,f.scene,'canvas',true)
  const [display,second,reflection]=f.targets
  assert.deepEqual(f.draws,[0,0,0,0])
  assert.equal(display,second)
  assert.notEqual(display,reflection)
  assert.equal(display.texture.colorSpace,SRGBColorSpace)
  assert.equal(display.texture.internalFormat,'RGBA8')
  assert.equal(reflection.texture.type,UnsignedByteType)
  assert.notEqual(reflection.texture.colorSpace,SRGBColorSpace)
  assert.deepEqual(f.counts(),[8,4,true])
})

test('compact and full crew textures finish separately before the first skinned draw',async()=>{
  for(const output of ['canvas',4] as const){
    const f=fixture()
    const map=new Texture(),normalMap=new Texture()
    const width=output==='canvas'?768:1536
    map.image={width,height:width}
    normalMap.image={width:512,height:512}
    const body=new SkinnedMesh(f.geometry,new MeshStandardMaterial({map,normalMap}))
    await f.pipelines.prepare(body,f.scene,output,false)
    assert.deepEqual(f.uploads,[[map,0],[normalMap,1]])
    assert.deepEqual(f.draws,[4])
    assert.deepEqual(f.counts(),[6,3,true])
  }
})

test('discarded geometry is never resubmitted by a delayed batch',async()=>{
  const f=fixture()
  const work=f.pipelines.prepare(f.root,f.scene,4,true)
  retireGeometry(f.geometry)
  await work
  assert.deepEqual(f.draws,[])
  const other=fixture()
  const upload=other.pipelines.prepare(other.root,other.scene,4,false)
  await Promise.resolve()
  assert.deepEqual(other.draws,[4])
  retireGeometry(other.geometry)
  await upload
  assert.deepEqual(other.draws,[4])
})

test('a retiring fitting leaves the other live parts of its batch intact',async()=>{
  const f=fixture()
  const retired=f.geometry.clone()
  f.root.add(new Mesh(retired,f.a.material))
  const work=f.pipelines.prepare(f.root,f.scene,0,false)
  retireGeometry(retired)
  await work
  assert.deepEqual(f.draws,[0,0])
})

test('a closed crew texture is skipped if the rig unloaded while waiting to draw',async()=>{
  const f=fixture()
  const map=new Texture()
  map.image={width:768,height:768}
  const body=new SkinnedMesh(f.geometry,new MeshStandardMaterial({map}))
  const job=f.pipelines.prepare(body,f.scene,4,false)
  retireGeometry(f.geometry)
  await job
  assert.deepEqual(f.uploads,[])
  assert.deepEqual(f.draws,[])
})

test('a lost context cancels pending GPU checks and the old queue',async()=>{
  const f=fixture()
  const first=f.pipelines.prepare(f.root,f.scene,4,true)
  const second=f.pipelines.prepare(f.root,f.scene,4,false)
  await Promise.resolve()
  assert.deepEqual(f.draws,[4])
  f.pipelines.reset()
  await Promise.all([first,second])
  assert.deepEqual(f.draws,[4])
  assert.deepEqual(f.counts(),[0,0,true])
  assert.deepEqual(f.shadowMap,{autoUpdate:true,needsUpdate:true})
})

test('retiring lost buffers keeps the live door lighting until the model is evicted',()=>{
  const {geometry,a,scene,pipelines}=fixture()
  geometry.setAttribute('color_1',new Float32BufferAttribute([0,.5,1,1/255],4))
  let move:((t:number)=>void)|undefined
  lightCompartment(a,[{onLight(fn){move=fn;return ()=>{move=undefined}}}])
  pipelines.reset(scene)
  assert.ok(move)
  move(1)
  assert.deepEqual([...geometry.getAttribute('_irradiance').array],[0,128,255])
  geometry.dispose()
  assert.equal(move,undefined)
})

test('a turn can interrupt uploads between materials without holding the active target',async()=>{
  const f=fixture()
  let resume!:()=>void,paused!:()=>void,n=0
  const stop=new Promise<void>(resolve=>{resume=resolve})
  const ready=new Promise<void>(resolve=>{paused=resolve})
  const work=f.pipelines.prepare(f.root,f.scene,4,false,async()=>{
    if(++n===2){paused();await stop}
  })
  await ready
  assert.deepEqual(f.draws,[4])
  assert.deepEqual(f.counts(),[2,1,true])
  assert.deepEqual(f.shadowMap,{autoUpdate:true,needsUpdate:true})
  resume()
  await work
  assert.deepEqual(f.draws,[4,4])
})

test('a paused upload yields the GPU to a room already needed at a hatch',async()=>{
  const f=fixture()
  let release!:()=>void,paused!:()=>void
  const wait=new Promise<void>(resolve=>{release=resolve})
  const suspended=new Promise<void>(resolve=>{paused=resolve})
  const background=f.pipelines.prepare(f.a,f.scene,0,false,async()=>{
    paused()
    await wait
  })
  await suspended
  await f.pipelines.prepare(f.a,f.scene,4,false)
  assert.deepEqual(f.draws,[4])
  assert.deepEqual(f.counts(),[2,1,true])
  release()
  await background
  assert.deepEqual(f.draws,[4,0])
})

test('an instrument view uses the matching framebuffer and restores culling and shadow state',async()=>{
  const gl={isContextLost:()=>false,fenceSync:()=>null}
  const shadowMap={autoUpdate:true,needsUpdate:true}
  let target:WebGLRenderTarget|null=null
  const scene=new Scene(),ordinary=new Mesh(),alwaysShown=new Mesh()
  alwaysShown.frustumCulled=false
  scene.add(ordinary,alwaysShown)
  const formats:(number|boolean)[][]=[]
  const renderer={
    shadowMap,getContext:()=>gl,getRenderTarget:()=>target,getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
    setRenderTarget:(value:WebGLRenderTarget|null)=>{target=value},
    clear:()=>{},
    render:(source:Scene)=>{
      assert.equal(source,scene)
      assert.equal(ordinary.frustumCulled||alwaysShown.frustumCulled,false)
      assert.equal(shadowMap.autoUpdate||shadowMap.needsUpdate,false)
      assert.ok(target)
      formats.push([target.width,target.height,target.samples,target.depthBuffer,target.texture.type])
    },
  }
  const pipelines=new CabinPipelines(renderer as unknown as WebGLRenderer,new PerspectiveCamera(),()=>false,
    {available:true,canvasSamples:4})
  await pipelines.instruments([
    {scene,target:{samples:2,depthBuffer:true}},
    {scene,target:{samples:0,depthBuffer:true}},
    {scene,target:{samples:0,depthBuffer:false}},
  ],async()=>{})
  assert.deepEqual(formats,[[2,2,2,true,UnsignedByteType],[2,2,0,true,UnsignedByteType],[2,2,0,false,UnsignedByteType]])
  assert.ok(ordinary.frustumCulled)
  assert.equal(alwaysShown.frustumCulled,false)
  assert.equal(target,null)
  assert.deepEqual(shadowMap,{autoUpdate:true,needsUpdate:true})
})
