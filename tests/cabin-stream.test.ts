import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,PerspectiveCamera,ShaderLib,Texture,Vector2,Vector3,WebGLCubeRenderTarget,
  type WebGLProgramParametersWithUniforms,type WebGLRenderer} from 'three'
import {Hull} from '../src/flight/collision'
import {Orbit} from '../src/orbit'
import {geometryBuffers} from '../src/render/cabin-buffers'
import {CabinReflections} from '../src/render/cabin-reflections'
import {CabinStream} from '../src/station/cabin-stream'
import {Pilot} from '../src/flight/pilot'
import {arrivalView,cabinFov,frameWindow} from '../src/flight/cabin-arrival'
import {fittingsInRange} from '../src/station/fittings'
import {windows} from '../src/station/viewpoints'
import type {Controls} from '../src/flight/controls'
import {cabins,deckWindows,modules,transitAt,type RoomId} from '../src/station/layout'
import {Interior} from '../src/station/interior'
import {cabinAssets} from './cabin-assets'

const files=cabinAssets(new URL('../public/interior/',import.meta.url))
test('the Zvezda Earth view fits the complete aperture across the short edge of a phone',()=>{
  const port=deckWindows.zvezda!
  for(const aspect of [390/844,440/736,.78,1,1.6,2.2]){
    const pose=frameWindow(windows.service,aspect)
    assert.equal(pose.up,'forward')
    const distance=pose.eye[1]+modules.zvezda.radius+port.depth
    const half=distance*Math.tan(cabinFov(aspect)*Math.PI/360)/pose.zoom*Math.min(1,aspect)
    const diameter=port.radius/half
    assert.ok(diameter>.9&&diameter<.98,String(diameter))
    assert.deepEqual(arrivalView('zvezda',aspect,windows.service).neighbours,[])
  }
})
test('a direct cabin arrival prepares only the adjoining rooms visible at the chosen pose',()=>{
  const pilot=new Pilot()
  pilot.enter('destiny')
  pilot.attitude.multiply(pilot.attitude.clone().setFromAxisAngle(new Vector3(0,1,0),Math.PI))
  const stop=pilot.park()
  for(const aspect of [1.6,.53]){
    assert.deepEqual(arrivalView('destiny',aspect).neighbours,['harmony'])
    assert.deepEqual(arrivalView('destiny',aspect,undefined,stop).neighbours,['unity'])
    assert.deepEqual(arrivalView('destiny',aspect,windows.worf).neighbours,[])
    assert.deepEqual(arrivalView('destiny',aspect,undefined,undefined,true).neighbours,[])
    assert.deepEqual(arrivalView('unity',aspect,undefined,undefined,true).neighbours,['zarya'])
    assert.deepEqual(arrivalView('kibo',aspect).neighbours,[])
    assert.deepEqual(arrivalView('tranquility',aspect).neighbours,['bishop','cupola'])
  }
  assert.deepEqual(stop,pilot.park())
})
test('a phone waits for visible racks through the hatch only within its detail range',()=>{
  const destiny=arrivalView('destiny',.53)
  assert.equal(fittingsInRange('harmony',destiny.eye,'auto',true),false)
  assert.equal(fittingsInRange('harmony',destiny.eye,'auto',false),true)
  assert.equal(fittingsInRange('harmony',destiny.eye,'ultra',true),true)
  const node=arrivalView('tranquility',.53)
  assert.equal(fittingsInRange('bishop',node.eye,'auto',true),false)
  assert.equal(fittingsInRange('cupola',node.eye,'auto',true),true)
  assert.equal(fittingsInRange('cupola',node.eye,'fast',true),false)
})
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

test('compact streaming follows motion and a requested hatch without loading both ends of a long lab',async()=>{
  const room=modules.destiny
  const eye=room.world(0,0,-2.71)
  const far=room.openings.find(door=>door.destination.id==='harmony')!
  const calls:RoomId[]=[]
  const fixtures=new Map<RoomId,Hull>([[room.id,new Hull()]])
  const source={indexCabin:async(id:RoomId)=>{calls.push(id)}}
  const stream=new CabinStream(source,fixtures)
  stream.update(room,eye,undefined,0,eye)
  assert.deepEqual(calls,[],'do not fetch the room behind a stationary arrival')
  stream.update(room,eye,undefined,100,room.start)
  // The automatic queue releases its slot in a completion callback.
  await new Promise<void>(resolve=>setImmediate(resolve))
  assert.ok(fixtures.has('unity'))
  stream.update(room,eye,undefined,250,eye)
  assert.deepEqual(calls,['unity'])
  stream.update(room,eye,undefined,500,far.center)
  assert.deepEqual(calls,['unity','harmony'])
  await stream.require('harmony')
  fixtures.delete('harmony')
  stream.update(room,eye,'harmony',750,eye)
  assert.deepEqual(calls,['unity','harmony','harmony'])
  await stream.require('harmony')
})

test('a phone passing through Harmony does not load both side labs or repeatedly fetch an evicted lab',async()=>{
  const room=modules.harmony
  const calls:RoomId[]=[]
  const fixtures=new Map<RoomId,Hull>()
  const stream=new CabinStream({
    indexCabin:async id=>{calls.push(id)},cost:()=>50,release:()=>true,
  },fixtures,()=>{},43)
  await stream.require('harmony')
  let now=performance.now()
  const fly=async(eye:Vector3,ahead:Vector3,target?:RoomId)=>{
    stream.update(room,eye,target,now+=300,ahead)
    await new Promise<void>(resolve=>setImmediate(resolve))
  }
  const junction=room.sides[0].axisPoint
  for(let i=-3;i<=1.7;i+=.2){
    const eye=junction.clone().addScaledVector(room.axis,i)
    await fly(eye,eye.clone().addScaledVector(room.axis,2))
  }
  assert.deepEqual(calls,['harmony'])
  const kibo=room.openings.find(h=>h.destination.id==='kibo')!
  for(let i=0;i<8;i++)await fly(junction,kibo.center)
  assert.deepEqual(calls,['harmony','kibo'],'the selected door stays first after its download completes')
  const wall=room.world(-.5,0,2.7)
  for(let i=0;i<25;i++)await fly(wall,wall.clone().addScaledVector(kibo.normal,.4*(i%2)))
  assert.ok(!fixtures.has('kibo'))
  assert.deepEqual(calls,['harmony','kibo'],'sliding at a wall cannot restart a download')
  await fly(wall,wall,'columbus')
  assert.deepEqual(calls,['harmony','kibo','columbus'])
  stream.waiting('kibo')
  await stream.require('kibo')
  assert.ok(fixtures.has('kibo'),'actual crossings always take priority')
})

test('a compact cache can evict a distant neighbour but keeps both sides of every transfer tunnel',async()=>{
  for(const room of cabins)for(const {destination,center,connection} of room.openings){
    const fixtures=new Map<RoomId,Hull>()
    const stream=new CabinStream({indexCabin:async()=>{},release:()=>true,cost:()=>1},fixtures,()=>{},1)
    await stream.require(room.id)
    await stream.require(destination.id)
    const crossing=connection.a.clone().lerp(connection.b,.5)
    const now=performance.now()+5000
    stream.update(room,crossing,undefined,now,crossing)
    assert.ok(fixtures.has(room.id)&&fixtures.has(destination.id),room.id+' to '+destination.id)
    if(center.distanceTo(room.center)>2.5){
      stream.update(room,room.center,undefined,now+3000,room.center)
      assert.ok(!fixtures.has(destination.id))
    }
  }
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

test('an incompatible airlock cannot publish a room with a missing door or poison the next visit',async()=>{
  for(const id of ['poisk','crewlock'] as const){
    let attempt=0
    const inside=new Interior(new Texture(),async(room,returning)=>{
      const model=await files.room(room)
      if(returning)model.remove(...model.children.filter(o=>!o.userData.id))
      else if(++attempt===1){
        const door=model.children.find(({userData:d})=>id==='poisk'?
          d.poisk?.side===1&&d.poisk.part==='panel':d.hatch==='leaf')!
        model.remove(door)
      }else if(attempt===2)model.add(new Mesh())
      return model
    })
    inside.configure(new Texture())
    await assert.rejects(inside.ensure(id),/Missing (Poisk panel|Quest pressure hatch)/)
    await assert.rejects(inside.ensure(id),/Unknown cabin part/)
    assert.equal(inside.ready(id),false)
    assert.equal(inside.mechanisms.rooms.has(id),false)
    await inside.ensure(id)
    assert.ok(inside.release(id))
    await inside.ensure(id)
    const group=inside.cabins.get(id)
    assert.ok(group)
    if(id==='poisk')for(const door of inside.poiskDoors){
      assert.equal(door.panel.parent,group)
      assert.ok(door.panel.children.some(o=>o.userData.poisk?.part==='panel'))
    }
    else assert.equal(inside.hatch.door.parent,group)
  }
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
  let finish!:()=>void,started!:()=>void
  const linked=new Promise<void>(resolve=>{finish=resolve})
  const preparing=new Promise<void>(resolve=>{started=resolve})
  inside.prepare=async group=>{
    assert.equal(group.name,'crewlock')
    started()
    await linked
  }
  const fixtures=new Map<RoomId,Hull>()
  const stream=new CabinStream(inside,fixtures)
  let redraws=0
  inside.invalidate=()=>redraws++
  const loading=stream.require('crewlock')
  await preparing
  inside.visibleFrom(room,camera)
  assert.ok(shell.visible)
  assert.ok(!inside.cabins.get('crewlock')!.visible)
  assert.ok(!fixtures.has('crewlock'))
  assert.equal(redraws,0)
  finish()
  await loading
  assert.equal(redraws,1)
  inside.visibleFrom(room,camera)
  assert.ok(fixtures.has('crewlock'))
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
  const fixed=geometryBuffers(old.children[0])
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
  const live=geometryBuffers(old)
  assert.ok([...live].every(b=>b.byteLength>0))
  if('transfer' in ArrayBuffer.prototype)assert.ok([...fixed].some(b=>!b.byteLength))
  assert.equal(hull.surfaces.length,0)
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

test('a visor upload keeps the neighbouring racks attached until its last batch returns',async()=>{
  const inside=new Interior(new Texture(),files.room)
  inside.configure(new Texture())
  const fixtures=new Map<RoomId,Hull>()
  const stream=new CabinStream(inside,fixtures,()=>{},1)
  await stream.require('unity')
  const neighbor=inside.cabins.get('unity')!
  const before=geometryBuffers(neighbor)
  let visited=false
  inside.prepare=async(_,id)=>{
    if(id!=='quest')return
    visited=true
    assert.ok(inside.needsVisor(id))
    stream.update(modules.nauka,modules.nauka.center,undefined,performance.now()+10000,modules.nauka.center)
    assert.ok(inside.cabins.get('unity')===neighbor)
    assert.ok([...before].every(b=>b.byteLength))
  }
  await stream.require('quest')
  assert.ok(visited)
  stream.update(modules.nauka,modules.nauka.center,undefined,performance.now()+20000,modules.nauka.center)
  assert.ok(!inside.cabins.has('unity')&&!fixtures.has('unity'))
})

test('airlocks capture the finished cabin once per visor pair and graphics context',async t=>{
  const inside=new Interior(new Texture(),files.room)
  inside.configure(new Texture())
  inside.lighting.program='dark'
  const frame=new Orbit().frame(Date.UTC(2026,8,22,13))
  const renderer={} as WebGLRenderer
  let captures=0,disposed=0
  t.mock.method(CabinReflections.prototype,'select',()=>{})
  t.mock.method(CabinReflections.prototype,'airlock',()=>{
    captures++
    assert.ok(inside.lighting.lamps.g>8)
    assert.deepEqual(inside.lighting.balance.toArray(),[1,1,1])
    const target=new WebGLCubeRenderTarget(256)
    target.addEventListener('dispose',()=>disposed++)
    return target
  })
  for(const id of ['quest','poisk'] as const){
    const before=captures
    const draw=()=>inside.reflect(renderer,frame,modules[id],false)
    assert.ok(!inside.needsVisor(id))
    inside.prepare=async()=>{
      assert.ok(!inside.ready(id)&&inside.needsVisor(id))
      draw()
      assert.equal(captures,before)
    }
    await inside.indexCabin(id,new Hull())
    inside.lighting.program='dark'
    inside.lighting.invalidate()
    draw()
    assert.ok(inside.lighting.lamps.g<.03)
    inside.lighting.program='alert'
    draw()
    assert.ok(!inside.needsVisor(id))
    assert.equal(captures,before+1)
    // Installing a local capture must preserve the cabin shaders. A
    // cloned standard material can have the right map but lose both
    // occlusion and the light coming through the two Poisk windows.
    let found=false
    inside.cabins.get(id)!.traverse(o=>{
      if(!(o instanceof Mesh)||o.material.name!=='visor')return
      const shader={uniforms:{},defines:{},vertexShader:ShaderLib.standard.vertexShader,
        fragmentShader:ShaderLib.standard.fragmentShader} as unknown as WebGLProgramParametersWithUniforms
      o.material.onBeforeCompile(shader,renderer)
      assert.ok(o.material.envMap&&shader.uniforms.uProbeWhite)
      assert.ok(shader.uniforms.uCabinTint&&shader.uniforms.uPanelDepth)
      assert.ok(id==='poisk'?shader.uniforms.uViewLight:shader.uniforms.uDisplay)
      assert.equal(shader.uniforms.cabinFromWorld.value,modules[id].inverse)
      assert.ok(shader.uniforms.cabinProbe.value.length()>0)
      found=true
    })
    assert.ok(found)
  }
  inside.resetGraphics()
  assert.equal(disposed,2)
  assert.ok(inside.needsVisor('quest')&&inside.needsVisor('poisk'))
  inside.reflect(renderer,frame,modules.quest,false)
  assert.equal(captures,3)
})

test('a transfer uses the complete collision tree while instrument and lighting programs are still linking',async()=>{
  const room=modules.quest,id='crewlock'
  const door=room.openings.find(o=>o.destination===modules[id])!
  const inside=new Interior(new Texture(),files.room)
  inside.configure(new Texture())
  inside.installDistant(await files.distant())
  let finish!:()=>void,begin!:()=>void
  const effects=new Promise<void>(resolve=>{finish=resolve})
  const building=new Promise<void>(resolve=>{begin=resolve})
  inside.prepare=async()=>{begin();await effects}
  const pilot=new Pilot()
  pilot.enter(room.id)
  pilot.position.copy(door.center).addScaledVector(door.normal,-.71)
  pilot.fixtures.set(room.id,new Hull())
  const stream=new CabinStream(inside,pilot.fixtures,()=>{},1)
  pilot.waitForCabin=name=>stream.waiting(name)
  pilot.glide(id)
  const now=performance.now()
  stream.update(room,pilot.position,id,now)
  await building
  // A direct selection still has to wait for the final view. Give the
  // collision builder time to complete, without resolving that view.
  let complete=false
  const selected=stream.require(id).then(()=>{complete=true})
  for(let i=0;i<200&&!pilot.fixtures.has(id);i++){
    await new Promise(resolve=>setTimeout(resolve,1))
    stream.update(room,pilot.position,id,now+i+1)
  }
  assert.ok(!complete)
  const hull=pilot.fixtures.get(id)!
  assert.ok(hull.surfaces.length>2)
  const bytes=inside.cost(id)
  assert.ok(bytes>0)
  assert.equal(stream.bytes,bytes)
  inside.showCabins(new Set([id]))
  const cabin=inside.cabins.get(id)!
  const shell=inside.scene.getObjectByName(id+' distant')!
  const passage=inside.scene.getObjectByName(id+' transit')!
  assert.ok(!shell.visible&&!cabin.visible&&passage.visible)
  const meshes=new Set<Mesh['geometry']>()
  cabin.traverse(o=>{if(o instanceof Mesh)meshes.add(o.geometry)})
  assert.ok(passage.children.length>2)
  for(const child of passage.children)assert.ok(child instanceof Mesh&&meshes.has(child.geometry))
  for(let i=0;i<300&&pilot.traveling;i++)pilot.tick(controls(),1/30)
  assert.equal(pilot.room.id,id)
  assert.equal(pilot.traveling,undefined)
  assert.equal(stream.active,1)
  stream.update(modules.kibo,modules.kibo.center,undefined,now+10000)
  assert.equal(pilot.fixtures.get(id),hull)
  assert.ok(!complete)
  finish()
  await selected
  // Finishing the shaders during a crossing must not swap the full
  // transit geometry back to the shell while the fittings are pending.
  inside.fittings!.awaited=()=>true
  inside.showCabins(new Set([id]))
  assert.ok(!shell.visible&&cabin.visible)
  assert.equal(passage.parent,null)
  assert.equal(stream.active,0)
  assert.equal(stream.bytes,bytes)
  assert.equal(pilot.fixtures.get(id),hull)
})
