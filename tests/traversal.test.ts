import assert from 'node:assert/strict'
import {test} from 'node:test'
import {BoxGeometry,Mesh,Vector2,Vector3} from 'three'
import {accessible,cabins,findPath,locate,modules,passages} from '../src/station/layout'
import {Pilot,sorties,tetherMax,type Sortie} from '../src/flight/pilot'
import {Hull} from '../src/flight/collision'
import type {Controls} from '../src/flight/controls'

const input=(...keys:string[])=>({
  key:(...codes:string[])=>codes.some(k=>keys.includes(k))?1:0,
  look:new Vector2(),stick:new Vector2(),sensitivity:1,zoom:0,
}) as Controls
const forward=new Vector3(0,0,-1)
const idle=input()
const push=input('KeyW')
const p=new Vector3()
test('all cabins have accessible spawns, local coordinates and paths to the airlock',()=>{
  assert.equal(cabins.length,19)
  assert.equal(passages.length,cabins.length-1)
  for(const r of cabins){
    const astronaut=new Pilot()
    astronaut.enter(r.id)
    assert.ok(accessible(astronaut.position),r.name)
    assert.equal(astronaut.room.id,r.id)
    assert.ok(r.local(r.world(.1,.2,.3)).distanceTo(new Vector3(.1,.2,.3))<1e-10)
    const path=findPath(r.id,'crewlock')
    if(r.id==='crewlock')assert.deepEqual(path,[])
    else assert.equal(path.at(-1)?.destination.id,'crewlock')
  }
})

test('each connector is contiguous and belongs only to its two modules',()=>{
  for(const gate of passages) {
    for(let i=0;i<=100;i++){
      p.lerpVectors(gate.a,gate.b,i/100)
      assert.ok(accessible(p),gate.from.id+' to '+gate.to.id)
      assert.ok([gate.from,gate.to].includes(locate(p)))
    }
  }
  assert.equal(accessible(new Vector3(0,100,0)),false)
  assert.equal(accessible(modules.destiny.world(1.16,0,0)),false)
})

for(const mode of ['guided','manual']){
  test(mode+' travel works in both directions through every hatch',()=>{
    let crossed=0
    for(const room of cabins)for(const gate of room.openings){
      const a=new Pilot()
      a.enter(room.id)
      a.stop()
      a.position.copy(gate.center).addScaledVector(gate.normal,-Math.min(.94,room.length*.5))
      a.target.setFromUnitVectors(forward,gate.normal)
      a.attitude.copy(a.target)
      const desc=room.id+' to '+gate.destination.id
      assert.equal(a.opening?.destination.id,gate.destination.id,desc)
      if(mode==='guided')a.cross(gate)
      const manualTime=(gate.connection.length+1.82)
      for(let n=0;n<(mode==='guided'?550:Math.ceil(60*manualTime));n++){
        a.tick(mode==='guided'?idle:push,1/60)
        assert.ok(accessible(a.position),desc+' left the pressure shell')
        if(mode==='guided'&&!a.traveling)break
      }
      assert.ok(!a.traveling,desc)
      assert.equal(a.room.id,gate.destination.id,desc)
      assert.ok(gate.destination.distance(a.position)<.01,desc)
      crossed++
    }
    assert.equal(crossed,2*passages.length)
  })
}

test('float with and without damping, stop, roll and reorient',()=>{
  const pilot=new Pilot()
  pilot.enter('zvezda')
  pilot.assist=false
  const start=pilot.position.clone()
  for(let i=0;i<40;i++)pilot.tick(push,.0125)
  const v=pilot.velocity.length()
  for(let i=0;i<40;i++)pilot.tick(idle,.0125)
  assert.ok(pilot.velocity.length()>.9*v)
  assert.ok(start.distanceTo(pilot.position)>.3)
  const brake=input('KeyX')
  for(let i=0;i<40;i++)pilot.tick(brake,.015)
  assert.ok(pilot.velocity.length()<.003)
  const roll=input('KeyQ'),q=pilot.attitude.clone()
  for(let i=0;i<60;i++)pilot.tick(roll,1/60)
  assert.ok(q.angleTo(pilot.attitude)>.7)
  pilot.level()
  for(let i=0;i<40;i++)pilot.tick(idle,1/60)
  assert.ok(q.angleTo(pilot.attitude)<1e-6)
  pilot.assist=true
  for(let i=0;i<30;i++)pilot.tick(push,1/60)
  for(let i=0;i<200;i++)pilot.tick(idle,1/60)
  assert.equal(pilot.velocity.length(),0)
})

test('exterior collider resolves normal motion on moving and scaled hardware',async()=>{
  const mesh=new Mesh(new BoxGeometry(4,2,1))
  mesh.scale.setScalar(.5)
  mesh.position.set(0,0,-5)
  mesh.updateMatrixWorld()
  const hull=new Hull()
  await hull.prepare([mesh])
  assert.equal(hull.raycast(new Vector3(),forward,4),undefined)
  assert.ok(Math.abs(hull.raycast(new Vector3(),forward)!.z+4.75)<1e-5)
  const point=new Vector3(0,0,-4.65),v=new Vector3(1,0,-1)
  hull.resolve(point,v,.3)
  assert.ok(point.z>=-4.45)
  assert.equal(v.z,0)
  assert.equal(v.x,1)
  mesh.position.x=9
  mesh.updateMatrixWorld()
  hull.update()
  assert.equal(hull.raycast(new Vector3(),forward),undefined)
})

test('all spacewalk origins are within reach and radial thrust cannot exceed tether length',()=>{
  const pilot=new Pilot()
  for(const id of Object.keys(sorties) as Sortie[]){
    pilot.exit(id)
    assert.ok(pilot.distance<tetherMax,id)
    assert.equal(pilot.canEnter,id==='quest'||id==='poisk')
    pilot.velocity.subVectors(pilot.position,pilot.anchor).setLength(5)
    for(let n=0;n<500;n++)pilot.move(.025)
    assert.ok(pilot.distance<=tetherMax+1e-6)
    assert.ok(pilot.velocity.length()<.01)
  }
})

test('a direct guided route connects each pair of distinct cabins and can be interrupted',()=>{
  let count=0
  for(const origin of cabins){
    for(const target of cabins){
      if(origin===target)continue
      const pilot=new Pilot()
      pilot.enter(origin.id)
      pilot.glide(target.id)
      assert.equal(pilot.destination?.id,target.id)
      for(let n=0;n<3000&&pilot.traveling;n++){
        pilot.tick(idle,.04)
        assert.ok(accessible(pilot.position),origin.id+' to '+target.id+' at '+pilot.position.toArray())
      }
      assert.ok(!pilot.traveling)
      assert.equal(pilot.room.id,target.id)
      count++
    }
  }
  assert.equal(count,cabins.length*(cabins.length-1))
  const pilot=new Pilot()
  pilot.enter('zvezda')
  pilot.glide('logistics')
  pilot.tick(idle,.04)
  pilot.tick(input('KeyX'),.04)
  assert.ok(!pilot.traveling)
  assert.ok(!pilot.destination)
})

test('resuming a view keeps the cabin pose and stops residual drift',()=>{
  for(const room of cabins){
    const a=new Pilot()
    a.enter(room.id)
    a.tick(input('KeyQ','KeyW'),.041)
    a.zoom=2.03
    const cabin=a.park()
    assert.ok(!cabin.position.equals(new Vector3()))
    a.exit()
    a.resume(cabin)
    assert.equal(a.room.id,room.id)
    assert.equal(a.velocity.length(),0)
    assert.equal(a.zoomTarget,2.03)
    a.tick(idle,.016)
    assert.ok(a.position.distanceTo(cabin.position)<1e-9)
    assert.ok(a.attitude.angleTo(cabin.attitude)<1e-6)
  }
})

test('a remote camera cannot clip a safety line through an obstruction',async()=>{
  const a=new Pilot()
  const wall=new Mesh(new BoxGeometry(8,8,1))
  wall.position.set(0,0,-4)
  wall.updateMatrixWorld()
  await a.hull.prepare([wall])
  a.position.set(0,0,0)
  assert.ok(!a.clip(forward,new Vector3(0,0,-6)))
  assert.ok(a.clip(forward,new Vector3(0,0,-3.5)))
  assert.ok(a.anchor.distanceTo(new Vector3(0,0,-3.5))<1e-6)
})

