import assert from 'node:assert/strict'
import {test} from 'node:test'
import {
  BufferGeometry,Float32BufferAttribute,Group,Mesh,MeshBasicMaterial,PerspectiveCamera,
  MeshStandardMaterial,PointLight,Scene,SkinnedMesh,SRGBColorSpace,Texture,UnsignedByteType,WebGLRenderTarget,type WebGLRenderer,
} from 'three'
import {retireGeometry} from '../src/render/cabin-buffers'
import {CabinPipelines} from '../src/render/cabin-pipelines'
import {lightCompartment} from '../src/station/compartment-light'

function fixture(optics={available:true,canvasSamples:4}){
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
  const draws:number[]=[]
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
    render:(batch:Scene)=>{
      assert.equal(shadowMap.autoUpdate||shadowMap.needsUpdate,false)
      assert.ok(batch.children[0] instanceof PointLight)
      const [sample]=batch.children.slice(1)
      assert.ok(sample instanceof Mesh&&sample!==a&&sample!==b)
      assert.equal(sample.geometry,geometry)
      assert.equal(sample.frustumCulled,false)
      assert.equal(batch.children.length,2)
      draws.push(target.samples)
      targets.push(target)
    },
  }
  const pipelines=new CabinPipelines(renderer as unknown as WebGLRenderer,new PerspectiveCamera(),()=>false,optics)
  return {root,scene,lamp,a,geometry,shadowMap,pipelines,draws,targets,uploads,counts:()=>[checks,deletes,target===original]}
}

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
