import assert from 'node:assert/strict'
import {test} from 'node:test'
import {
  BackSide,Group,Mesh,MeshDepthMaterial,MeshStandardMaterial,PerspectiveCamera,Plane,Scene,Skeleton,SkinnedMesh,
  Texture,WebGLRenderTarget,type WebGLRenderer,
} from 'three'
import {CabinPrograms} from '../src/render/cabin-programs'

function renderer(parallel=false){
  const original=new WebGLRenderTarget(),clip=[new Plane()]
  let finish!:()=>void
  const done=new Promise<void>(resolve=>{finish=resolve})
  const checks:boolean[]=[]
  const targets:unknown[][]=[]
  const queries:number[]=[]
  const gl={
    isContextLost:()=>false,LINK_STATUS:35714,
    getExtension:()=>parallel?{COMPLETION_STATUS_KHR:37297}:null,
    getProgramParameter:(handle:{linked:boolean},key:number)=>{
      queries.push(key)
      return key===37297?queries.length>1:handle.linked
    },
  }
  const debug={checkShaderErrors:true}
  const program=(linked:boolean)=>({program:{linked},getUniforms:()=>checks.push(debug.checkShaderErrors)})
  const programs=[program(true)]
  const r={
    debug,info:{programs},clippingPlanes:clip,
    getContext:()=>gl,getRenderTarget:()=>original,
    getActiveCubeFace:()=>4,getActiveMipmapLevel:()=>2,
    setRenderTarget:(...args:unknown[])=>targets.push(args),
    compileAsync:async(root:Group)=>{
      programs.push(program(true),program(false))
      await done
      return root
    },
  }
  const preparation=new CabinPrograms(r as unknown as WebGLRenderer,new PerspectiveCamera())
  return {r,clip,original,checks,targets,finish,preparation,queries}
}

test('a shared material can switch variants before the earlier one has linked',async()=>{
  const {preparation,finish,queries}=renderer(true)
  const job=preparation.prepare(new Group(),new Scene(),true)
  finish()
  await job
  assert.deepEqual(queries,[37297,37297,35714,37297,35714])
})

test('shader preparation restores the live view before waiting and checks failed links',async()=>{
  const {r,clip,original,checks,targets,finish,preparation}=renderer()
  const job=preparation.prepare(new Group(),new Scene(),true,[])
  assert.ok(targets[0][0] instanceof WebGLRenderTarget)
  assert.equal(targets[0][0].width,1)
  assert.deepEqual(targets[1],[original,4,2])
  assert.equal(r.clippingPlanes,clip)
  assert.deepEqual(checks,[])
  finish()
  await job
  assert.deepEqual(checks,[false,true])
  assert.equal(r.debug.checkShaderErrors,true)
})

test('an old completion cannot query programs after a lost context',async()=>{
  const {preparation,targets,checks,finish}=renderer()
  const job=preparation.prepare(new Group(),new Scene(),false)
  assert.equal(targets[0][0],null)
  preparation.reset()
  finish()
  await job
  assert.deepEqual(checks,[])
})

test('streaming spreads shader submissions across tasks without altering a hidden hierarchy',async()=>{
  const {preparation}=renderer(),scene=new Scene(),group=new Group()
  const meshes=Array.from({length:13},()=>new Mesh())
  scene.add(group)
  group.visible=false
  group.add(meshes[0])
  meshes[0].add(...meshes.slice(1))
  const seen:number[]=[]
  preparation.prepare=async(batch,target,linear)=>{
    assert.equal(target,scene)
    assert.equal(linear,false)
    batch.traverse(o=>seen.push(o.id))
  }
  const streaming=preparation.stream(group,scene,false)
  assert.ok(seen.length>0&&seen.length<meshes.length)
  await streaming
  assert.deepEqual(seen,meshes.map(mesh=>mesh.id))
  assert.equal(group.visible,false)
  assert.equal(meshes[0].parent,group)
  assert.ok(meshes.slice(1).every(mesh=>mesh.parent===meshes[0]))

  seen.length=0
  const interrupted=preparation.stream(group,scene,false)
  const first=seen.length
  preparation.reset()
  await interrupted
  assert.equal(seen.length,first)
})

test('crew sunlight preparation matches cutout and side settings without touching the live rig',async()=>{
  const {preparation}=renderer(),scene=new Scene()
  const cloth=new MeshStandardMaterial({map:new Texture(),alphaToCoverage:true})
  const body=new SkinnedMesh(undefined,cloth),ignored=new SkinnedMesh()
  body.castShadow=true
  body.skeleton=new Skeleton()
  scene.add(body,ignored)
  let released=0
  preparation.prepare=async(root,target,linear)=>{
    assert.equal(target,scene)
    assert.ok(linear)
    assert.equal(root.children.length,1)
    const caster=root.children[0] as SkinnedMesh
    assert.notEqual(caster,body)
    assert.equal(caster.geometry,body.geometry)
    assert.equal(caster.skeleton,body.skeleton)
    const depth=caster.material
    assert.ok(depth instanceof MeshDepthMaterial)
    assert.equal(depth.map,cloth.map)
    assert.equal(depth.side,BackSide)
    assert.equal(depth.alphaTest,.5)
    depth.addEventListener('dispose',()=>released++)
  }
  await preparation.prepareSunShadows([body,ignored],scene)
  assert.equal(body.parent,scene)
  assert.equal(body.material,cloth)
  cloth.dispose()
  assert.equal(released,1)
})

test('streaming submits a bounded set of new programs and starts drawing ready materials early',async()=>{
  const {r,preparation}=renderer()
  const root=new Group(),scene=new Scene()
  const meshes=Array.from({length:13},()=>new Mesh())
  root.add(...meshes)
  scene.add(root)
  let started!:()=>void,firstDraw!:()=>void
  const two=new Promise<void>(resolve=>{started=resolve})
  const drawn=new Promise<void>(resolve=>{firstDraw=resolve})
  const release:(()=>void)[]=[]
  let calls=0
  r.compileAsync=async group=>{
    r.info.programs.push(r.info.programs[0])
    if(++calls<=2)await new Promise<void>(resolve=>{
      release.push(resolve)
      if(release.length===2)started()
    })
    return group
  }
  const uploaded:number[]=[]
  const ready=preparation.stream(root,scene,false,async batch=>{
    batch.traverse(o=>uploaded.push(o.id))
    firstDraw()
  })
  await two
  await new Promise(resolve=>setTimeout(resolve,12))
  assert.equal(calls,2)
  assert.equal(uploaded.length,0)
  release[0]()
  await drawn
  assert.ok(uploaded.length>0&&uploaded.length<meshes.length)
  release[1]()
  await ready
  assert.deepEqual(uploaded,meshes.map(o=>o.id))
})

function ready(){
  let done!:()=>void
  const pending=new Promise<void>(resolve=>{done=resolve})
  return {pending,done}
}

test('instrument programs wait for rack links, share upload time and run one scene at a time',async()=>{
  const {preparation}=renderer()
  const scene=new Scene(),root=new Group().add(new Mesh())
  const views=[0,1,2].map(()=>({scene:new Scene(),target:new WebGLRenderTarget()}))
  const room=ready(),upload=ready(),first=ready(),started=ready(),seen:number[]=[]
  preparation.prepare=async(part,target,linear)=>{
    if(target===scene)return room.pending
    assert.equal(target,undefined)
    assert.ok(linear)
    seen.push(part.id)
    if(seen.length===1){started.done();await first.pending}
  }
  let complete=false
  const job=preparation.stream(root,scene,false,()=>upload.pending,undefined,views)
    .then(()=>{complete=true})
  assert.deepEqual(seen,[])
  room.done()
  await started.pending
  assert.deepEqual(seen,[views[0].scene.id])
  first.done()
  await new Promise(resolve=>setImmediate(resolve))
  assert.deepEqual(seen,views.map(view=>view.scene.id))
  assert.ok(!complete)
  upload.done()
  await job
  assert.ok(complete)
})

test('a context reset during room or display linking cancels the remaining displays',async()=>{
  for(const interrupt of [0,1]){
    const {preparation}=renderer()
    const scene=new Scene(),root=new Group().add(new Mesh())
    const views=[0,1].map(()=>({scene:new Scene(),target:new WebGLRenderTarget()}))
    let count=0
    preparation.prepare=async(_part,target)=>{
      if(!target)count++
      if(count===interrupt)preparation.reset()
    }
    await preparation.stream(root,scene,false,undefined,undefined,views)
    assert.equal(count,interrupt)
  }
})
