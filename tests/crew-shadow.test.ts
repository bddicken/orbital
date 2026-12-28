import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {BufferAttribute,BufferGeometry,PerspectiveCamera,Scene,SkinnedMesh,Triangle,Vector3,type WebGLRenderer} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {crewModel} from './crew-asset'
import {CrewRig,crewFile} from '../src/crew/rig'
import {CrewPose,resting} from '../src/crew/pose'
import {CrewShadow} from '../src/render/crew-shadow'
import {retireGeometry,retiredGeometry} from '../src/render/cabin-buffers'
import {Profile} from '../src/flight/profile'
import {ProbeVolume} from '../src/render/probe-volume'
import {CabinLighting} from '../src/station/lighting'
import {modules} from '../src/station/layout'
import {Orbit} from '../src/orbit'
import type {OccupantLight} from '../src/render/occupant-light'

const bytes=(path:string)=>new Uint8Array(readFileSync(new URL('../public/'+path,import.meta.url)))

test('each cabin rig can refresh two lamp views for less geometry than one full draw',async t=>{
  let requests=0
  t.mock.method(globalThis,'fetch',async(path:string)=>{
    requests++
    return new Response(bytes(path))
  })
  for(const id of ['flight','rae','mina','lev'] as const)for(const compact of id==='flight'?[false]:[false,true]){
    const rig=new CrewRig(await crewModel(id,compact),crewFile(id,compact))
    const full=rig.meshes.filter(m=>m.castShadow),original=full.map(m=>m.geometry.index)
    const before=requests
    const model=new CrewShadow().model(rig)
    assert.equal(requests,before,'prewarming should not fetch extra geometry')
    assert.equal(model.update(),false)
    await model.reduction
    assert.ok(model.update(),rig.file)
    assert.equal(requests,before+1)
    let total=0,reduced=0
    assert.equal(model.scene.children.length,full.length)
    for(const [i,m] of full.entries()){
      const proxy=model.scene.children[i]
      assert.ok(proxy instanceof SkinnedMesh)
      const a=m.geometry,b=proxy.geometry
      assert.equal(a.index,original[i])
      assert.equal(b.attributes,a.attributes)
      assert.equal(b.morphAttributes,a.morphAttributes)
      assert.equal(b.morphTargetsRelative,a.morphTargetsRelative)
      assert.equal(proxy.morphTargetInfluences,m.morphTargetInfluences)
      assert.equal(proxy.skeleton,m.skeleton)
      assert.deepEqual(proxy.matrix,m.matrixWorld)
      if(a.index!.count>=1500){
        assert.notEqual(a,b)
        assert.ok(b.index!.count>0&&b.index!.count<a.index!.count,m.name)
        assert.equal(b.index!.count%3,0)
        for(const j of b.index!.array)assert.ok(j<a.attributes.position.count)
        // Sample the same deformed vertex in both passes.
        const j=b.index!.getX(Math.floor(b.index!.count/2))
        const q=proxy.getVertexPosition(j,new Vector3())
        assert.deepEqual(q,m.getVertexPosition(j,new Vector3()))
      }
      total+=a.index!.count
      reduced+=b.index!.count
    }
    // Keep both views together below three quarters of a full draw.
    assert.ok(2*reduced<.75*total)
  }
  assert.equal(requests,7)
})

test('the lamp silhouette stays close to the folded knees, clothes and fingers in a turn',async t=>{
  t.mock.method(globalThis,'fetch',async(path:string)=>new Response(bytes(path)))
  const rig=new CrewRig(await crewModel('flight'),crewFile('flight'))
  const pose=new CrewPose()
  pose.float(1.4,{...resting(),speed:.68,narrow:.85,bank:.47,turn:.76})
  rig.pose(pose)
  const model=new CrewShadow().model(rig)
  model.update()
  await model.reduction
  assert.ok(model.update())
  const v=new Vector3(),face=new Triangle()
  for(const [i,mesh] of rig.meshes.filter(m=>m.castShadow).entries()){
    const g=mesh.geometry,h=(model.scene.children[i] as SkinnedMesh).geometry
    if(g===h)continue
    const vertices=new BufferAttribute(new Float32Array(3*g.attributes.position.count),3)
    for(let j=0;j<vertices.count;j++){
      mesh.getVertexPosition(j,v).applyMatrix4(mesh.matrixWorld)
      vertices.setXYZ(j,v.x,v.y,v.z)
    }
    const surface=(index:BufferAttribute)=>new MeshBVH(
      new BufferGeometry().setAttribute('position',vertices).setIndex(index),{indirect:true})
    const full=surface(g.index!),lamp=surface(h.index!),errors:number[]=[]
    // Measure both a lost fold and a spurious bridge across a joint.
    for(let j=0;j<vertices.count;j++){
      errors.push(lamp.closestPointToPoint(v.fromBufferAttribute(vertices,j))!.distance)
    }
    const index=h.index!
    for(let j=0;j<index.count;j+=3){
      face.a.fromBufferAttribute(vertices,index.getX(j))
      face.b.fromBufferAttribute(vertices,index.getX(j+1))
      face.c.fromBufferAttribute(vertices,index.getX(j+2))
      errors.push(full.closestPointToPoint(face.getMidpoint(v))!.distance)
    }
    errors.sort((a,b)=>a-b)
    assert.ok(errors[Math.floor(.99*errors.length)]<.0015,mesh.name+' at 99th percentile')
    assert.ok(errors.at(-1)!<.007,mesh.name+' worst sample')
  }
})

test('missing, mismatched or late shadow lists leave the original meshes usable',async t=>{
  const shadows=new CrewShadow()
  let reply:()=>Response
  t.mock.method(globalThis,'fetch',async()=>reply())
  const test=async(id:'rae'|'lev'|'mina',serve:()=>Response,late=false)=>{
    reply=serve
    const rig=new CrewRig(await crewModel(id),crewFile(id))
    const model=shadows.model(rig),casters=rig.meshes.filter(m=>m.castShadow)
    assert.equal(model.update(),false)
    if(late)for(const mesh of casters)retireGeometry(mesh.geometry)
    await model.reduction
    if(!late)assert.equal(model.update(),false)
    for(const [i,o] of model.scene.children.entries()){
      assert.ok(o instanceof SkinnedMesh)
      assert.equal(o.geometry,casters[i].geometry)
    }
  }
  await test('rae',()=>new Response(null,{status:404}))
  await test('lev',()=>new Response(bytes('models/crew/rae.levels.bin')))
  await test('mina',()=>new Response(bytes('models/crew/mina.levels.bin')),true)
})

test('the two updated lamp pairs follow consecutive frames and survive a context reset',async t=>{
  t.mock.method(globalThis,'fetch',async(path:string)=>new Response(bytes(path)))
  const rig=new CrewRig(await crewModel('flight'),crewFile('flight')),room=modules.kibo
  rig.place(room.world(0,.464,-.82),room.rotation)
  const profile=new Profile(),shadow=new CrewShadow(),view=new PerspectiveCamera()
  profile.crew(rig)
  const lights=new CabinLighting(new Scene())
  lights.update(profile.center,new Orbit().frame(Date.parse('2026-12-24T06:09:00Z')),40)
  const volume=new ProbeVolume(inflateSync(bytes('interior/light/kibo.volume')))
  volume.adjust(lights)
  const cells:string[]=[]
  let at=''
  const renderer={
    getRenderTarget(){return null},getClearColor(){},getClearAlpha(){return 1},
    setRenderTarget(target:{viewport:Vector3}|null){if(target)at=target.viewport.x+'/'+target.viewport.y},
    setClearColor(){},clear(){},render(){cells.push(at)},
  } as unknown as WebGLRenderer
  const draw=()=>{
    cells.length=0
    shadow.capture(renderer,view,rig,profile,{active:[volume]} as OccupantLight)
    return cells.slice()
  }
  assert.equal(draw().length,4)
  assert.equal(draw().length,1)
  const model=shadow.model(rig)
  await model.reduction
  const a=draw(),b=draw()
  assert.equal(a.length,2)
  assert.equal(b.length,2)
  assert.equal(new Set([...a,...b]).size,4)
  const proxy=model.scene.children[0] as SkinnedMesh
  const source=rig.meshes.find(m=>m.castShadow)!.geometry
  assert.notEqual(proxy.geometry,source)
  let freed=0
  proxy.geometry.addEventListener('dispose',()=>{freed++})
  source.dispose()
  assert.equal(freed,1)
  assert.ok(!retiredGeometry(proxy.geometry))
  assert.ok(proxy.geometry.index!.array.byteLength>0)
  assert.deepEqual(draw(),a)
  retireGeometry(source)
  assert.equal(freed,2)
  assert.ok(retiredGeometry(proxy.geometry))
})
