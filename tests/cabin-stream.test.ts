import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,PerspectiveCamera,Texture,Vector2,Vector3} from 'three'
import {Hull} from '../src/flight/collision'
import {CabinStream} from '../src/station/cabin-stream'
import {Pilot} from '../src/flight/pilot'
import type {Controls} from '../src/flight/controls'
import {cabins,modules,transitAt,type RoomId} from '../src/station/layout'
import {Interior} from '../src/station/interior'
import {cabinAssets} from './cabin-assets'

const files=cabinAssets(new URL('../public/interior/',import.meta.url))
const forward=new Vector3(0,0,-1)
const controls=(code='')=>({
  key:(...codes:string[])=>codes.includes(code)?1:0,
  look:new Vector2(),stick:new Vector2(),zoom:0,sensitivity:1,
}) as Controls

for(const guided of [false,true])test('delayed rooms pause and resume '+(guided?'guided travel':'free flight')+' at every hatch',()=>{
  const active=controls(guided?'':'KeyW')
  for(const from of cabins)for(const door of from.openings){
    const pilot=new Pilot()
    const id=door.destination.id,route=from.id+' to '+id
    pilot.enter(from.id)
    pilot.fixtures.set(from.id,new Hull())
    const notes=new Set<RoomId>()
    pilot.waitForCabin=room=>notes.add(room)
    pilot.position.copy(door.center).addScaledVector(door.normal,-.71)
    pilot.attitude.copy(pilot.target.setFromUnitVectors(forward,door.normal))
    if(guided)pilot.glide(id)
    for(let i=0;i<165;i++)pilot.tick(active,1/30)
    assert.deepEqual([...notes],[id],route)
    assert.equal(pilot.room.id,from.id,route)
    assert.equal(transitAt(pilot.position),undefined,route)
    if(guided)assert.equal(pilot.traveling,id,route)
    pilot.fixtures.set(id,new Hull())
    for(let i=0;i<440&&door.destination.distance(pilot.position)>-.106;i++)pilot.tick(active,1/30)
    assert.equal(pilot.room.id,id,route)
    assert.ok(door.destination.distance(pilot.position)<-.09,route)
  }
})

test('background and explicit entry coalesce and never publish a partial collision tree',async()=>{
  let finish!:()=>void
  const load=new Promise<void>(resolve=>{finish=resolve})
  let count=0
  const source={indexCabin:async()=>{count++;await load}}
  const fixtures=new Map<RoomId,Hull>([['kibo',new Hull()]])
  const stream=new CabinStream(source,fixtures)
  stream.update(modules.kibo,modules.kibo.center,'harmony',performance.now())
  const required=stream.require('harmony')
  stream.waiting('harmony')
  assert.equal(count,1)
  assert.equal(stream.active,1)
  assert.equal(fixtures.size,1)
  finish()
  await required
  assert.equal(fixtures.size,2)
  assert.equal(stream.active,0)
})

test('a failed room fetch can be retried without rebuilding the textures or destinations',async()=>{
  let count=0
  const inside=new Interior(new Texture(),async id=>{
    if(++count===1)throw Error('Aborted room')
    return files.room(id)
  })
  inside.configure(new Texture())
  const fixtures=new Map<RoomId,Hull>()
  const stream=new CabinStream(inside,fixtures)
  await assert.rejects(stream.require('crewlock'),/Aborted room/)
  assert.equal(stream.active,0)
  assert.equal(fixtures.size,0)
  await stream.require('crewlock')
  assert.ok(fixtures.get('crewlock')!.surfaces.length>2)
  assert.equal(count,2)
  assert.equal(inside.cabins.size,1)
})

test('the simplified room fills a distant hatch until the real mesh is in the scene',async()=>{
  const inside=new Interior(new Texture(),files.room)
  inside.configure(new Texture())
  const layout=await files.distant()
  assert.equal(layout.children.length,cabins.length)
  inside.installDistant(layout)
  const room=modules.quest
  const door=room.openings.find(o=>o.destination===modules.crewlock)!
  const camera=new PerspectiveCamera(72,1.67,.023,200)
  camera.position.copy(door.center).addScaledVector(door.normal,-.54)
  camera.lookAt(door.center)
  camera.updateMatrixWorld()
  inside.visibleFrom(room,camera)
  const shell=inside.scene.getObjectByName('crewlock distant')!
  assert.ok(shell.visible)
  assert.ok(!inside.cabins.has('crewlock'))
  await inside.ensure('crewlock')
  inside.visibleFrom(room,camera)
  assert.ok(!shell.visible)
  assert.ok(inside.cabins.get('crewlock')!.visible)
})

test('a cold lab releases its static rack buffers and retains open lids, trays and their control bindings',async()=>{
  const inside=new Interior(new Texture(),files.room)
  inside.configure(new Texture())
  const fixtures=new Map<RoomId,Hull>()
  const stream=new CabinStream(inside,fixtures,()=>{},1)
  await stream.require('kibo')
  const size=stream.bytes
  assert.ok(size>5000000)
  const room=modules.kibo,hull=fixtures.get('kibo')!
  const n=hull.surfaces.length
  const parts=inside.mechanisms.rooms.get('kibo')!
  const door=parts.find(p=>p.motion.name==='Saibo stack')!
  const tray=parts.find(p=>p.motion.name==='Saibo tray 2')!
  const eye=room.world(.1,.467,door.origin.z+.26)
  for(const part of [door,tray]){
    assert.ok(part.toggle(eye))
    for(let i=0;i<30;i++)inside.mechanisms.update('kibo',.054,eye,hull)
    assert.equal(part.fraction,1)
  }
  const old=inside.cabins.get('kibo')!
  let freed=0
  old.children[0].traverse(o=>{
    if(o instanceof Mesh)o.geometry.addEventListener('dispose',()=>freed++)
  })
  await stream.require('quest')
  await stream.require('crewlock')
  const lock=modules.crewlock
  const before=stream.bytes
  stream.update(lock,lock.center,undefined,performance.now()+1e4)
  assert.ok(freed>1)
  assert.ok(!inside.cabins.has('kibo')&&!fixtures.has('kibo'))
  assert.equal(stream.bytes,before-size)
  assert.equal(inside.cabins.has('quest'),true)
  await stream.require('kibo')
  const reloaded=fixtures.get('kibo')!
  assert.equal(stream.bytes,before)
  assert.notEqual(hull===reloaded,true)
  assert.equal(reloaded.surfaces.length,n)
  assert.equal(inside.cabins.get('kibo')===old,true)
  assert.equal(inside.cabins.get('kibo')!.children[0].userData.id,'kibo')
  assert.equal(inside.mechanisms.rooms.get('kibo')===parts,true)
  assert.equal(tray.fraction,1)
  assert.equal(door.blocker,'Stow tray')
  const at=tray.bounds.getCenter(new Vector3()).applyMatrix4(tray.mount.matrixWorld)
  assert.equal(inside.mechanisms.resolve('kibo',eye,at.sub(eye).normalize(),reloaded)?.motion.name,tray.motion.name)
  assert.equal(tray.toggle(eye),true)
})
