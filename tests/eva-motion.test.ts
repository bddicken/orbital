import assert from 'node:assert/strict'
import {test} from 'node:test'
import {BoxGeometry,DataTexture,Group,Mesh,MeshStandardMaterial,Quaternion,Vector2,Vector3} from 'three'
import {Profile} from '../src/flight/profile'
import {Pilot} from '../src/flight/pilot'
import {EvaBoom} from '../src/flight/eva-camera'
import {HandClearance} from '../src/crew/hand-clearance'
import {FlightSpace} from '../src/flight/clearance'
import {EvaMotion,HandContact} from '../src/flight/eva-motion'
import {ChestDisplay} from '../src/crew/dcm'
import {Balance,flightEye} from '../src/crew/emu-balance'
import type {Controls} from '../src/flight/controls'

const controls=(...keys:string[])=>({
  key:(...list:string[])=>Number(list.some(k=>keys.includes(k))),
  look:new Vector2(),stick:new Vector2(),sensitivity:1,zoom:0,
}) as unknown as Controls
const idle=controls()
function outside(){
  const pilot=new Pilot()
  pilot.inside=false
  pilot.tether.attach(pilot.position,new Vector3(1,1,1))
  return pilot
}

test('the collar stops a fast downward swipe at the display without restricting roll or free flight',()=>{
  const pilot=outside(),bank=new Group()
  bank.userData.spans=[[-340,0,-610,340,0,-610]]
  pilot.handrails.load(bank)
  assert.ok(pilot.grab())
  const grip=pilot.grip!
  const down=controls()
  down.look.y=540
  pilot.tick(down,1/60)
  for(let i=0;i<26;i++)pilot.tick(idle,1/60)
  assert.ok(Math.abs(pilot.forward.dot(grip.collar)+.845)<.0002)
  assert.ok(pilot.forward.z<-.52,'no inversion through the neck opening')
  const before=pilot.attitude.clone(),forward=pilot.forward
  for(let i=0;i<35;i++)pilot.tick(controls('KeyE'),1/60)
  assert.ok(pilot.attitude.angleTo(before)>.45)
  assert.ok(forward.distanceTo(pilot.forward)<.001)
  pilot.stop()
  pilot.target.identity()
  pilot.attitude.identity()
  pilot.tick(down,1/60)
  for(let i=0;i<26;i++)pilot.tick(idle,1/60)
  assert.ok(pilot.forward.z>0&&pilot.forward.y<-.97)
})

test('fast free-flight swipes keep both chest timers in reach and the shoulders behind the eye',()=>{
  const displays=[true,false].map(orlan=>new ChestDisplay(orlan).mesh.position.clone().sub(flightEye))
  for(const hz of [16,30,60,120,144])for(const [x,y] of [[960,0],[-880,424],[0,665],[0,-665]]){
    const pilot=outside(),body=new Balance(),input=controls()
    const dt=1/hz,steps=Math.round(hz*2/15)
    body.align(pilot,dt,true)
    let peak=0
    for(let i=0;i<hz;i++){
      input.look.set(i<steps?x/steps:0,i<steps?y/steps:0)
      pilot.tick(input,dt)
      pilot.evaMotion.sample(pilot.position,pilot.attitude,pilot.velocity,dt)
      const eye=pilot.attitude.clone()
      body.align(pilot,dt,false)
      assert.deepEqual(pilot.attitude,eye,'the body never redirects the view')
      const gaze=pilot.forward.applyQuaternion(body.pose.clone().invert())
      const angle=Math.acos(-gaze.z)
      assert.ok(angle<=(x?1.221:1.012),'sightline inside the helmet')
      if(angle>peak&&x===0&&y>0&&angle>.8){
        for(const point of displays)assert.ok(gaze.angleTo(point)<.54,'LCD in frame')
      }
      peak=Math.max(peak,angle)
    }
    assert.ok(peak>(x===0&&y>0?.8:.72),'retain head movement ahead of the torso')
    assert.ok(pilot.attitude.angleTo(body.pose)<.12,'body settles after the turn')
  }
})

test('head roll and a fixed look on push-off never whip the body around',()=>{
  const pilot=outside(),body=new Balance(),dt=1/60
  body.align(pilot,dt,true)
  pilot.attitude.setFromAxisAngle(new Vector3(0,0,1),2.8)
  const before=body.pose.clone()
  body.align(pilot,dt,false)
  assert.ok(before.angleTo(body.pose)<3.72*dt)
  pilot.attitude.identity()
  const bank=new Group()
  bank.userData.spans=[[-340,0,-610,340,0,-610]]
  pilot.handrails.load(bank)
  assert.ok(pilot.grab())
  body.align(pilot,dt,true)
  pilot.attitude.setFromAxisAngle(new Vector3(0,1,0),2.84)
  for(let i=0;i<60;i++){
    if(i===15)pilot.stop()
    before.copy(body.pose)
    body.align(pilot,dt,false)
    assert.ok(before.angleTo(body.pose)<3.72*dt,'no jump as grip releases')
  }
})

test('the live 12-character chest readout updates only on elapsed second boundaries',()=>{
  const display=new ChestDisplay()
  const map=display.mesh.material.map!
  assert.ok(map instanceof DataTexture)
  const original=map.version
  assert.ok(map.image.data instanceof Uint8Array)
  const initial=map.image.data.slice()
  display.update(.999)
  assert.equal(map.version,original)
  display.update(3661)
  assert.equal(map.version,original+1)
  assert.notDeepEqual(initial,map.image.data)
  display.update(0)
  assert.deepEqual(initial,map.image.data)
})

test('assisted EVA acceleration, coasting and braking cover the same distance across frame rates',()=>{
  const run=(hz:number)=>{
    const pilot=outside()
    const tick=(keys:Controls,seconds:number)=>{
      for(let i=0;i<Math.round(hz*seconds);i++)pilot.tick(keys,1/hz)
    }
    tick(controls('KeyW'),.5)
    assert.ok(pilot.velocity.length()>1.3&&pilot.velocity.length()<1.98)
    tick(controls('KeyD','ShiftLeft'),1)
    tick(controls('KeyW','Space'),1.5)
    tick(idle,.5)
    tick(controls('KeyX'),.5)
    assert.equal(pilot.velocity.length(),0)
    return pilot.position
  }
  const reference=run(120)
  for(const hz of [20,30,60,90,144])assert.ok(run(hz).distanceTo(reference)<.0002)
})

test('unassisted EVA preserves momentum when fast thrust ends and the view turns',()=>{
  const pilot=outside()
  pilot.assist=false
  const push=controls('ShiftLeft','KeyW')
  for(let i=0;i<60;i++)pilot.tick(push,1/60)
  const v=pilot.velocity.clone(),start=pilot.position.clone()
  assert.ok(v.length()>4.5)
  const turn=controls('ArrowRight','KeyE')
  for(let i=0;i<120;i++)pilot.tick(turn,1/60)
  assert.ok(pilot.velocity.distanceTo(v)<1e-8)
  assert.ok(pilot.position.distanceTo(start.addScaledVector(v,2))<1e-8)
})

test('hands and boots lag acceleration, settle in coast and recover from a camera jump',()=>{
  const run=(hz:number)=>{
    const motion=new EvaMotion(),p=new Vector3(),v=new Vector3(),q=new Quaternion()
    motion.sample(p,q,v,1/hz)
    for(let i=0;i<hz/2;i++){
      v.x+=3/hz
      p.addScaledVector(v,1/hz)
      motion.sample(p,q,v,1/hz)
    }
    const response=motion.lag.x
    assert.ok(response<-.012&&response>-.04)
    for(let i=0;i<hz;i++){
      p.addScaledVector(v,1/hz)
      q.setFromAxisAngle(new Vector3(0,1,0),(i+1)/hz)
      motion.sample(p,q,v,1/hz)
    }
    assert.ok(motion.turn.y>.97)
    assert.ok(motion.lag.length()<.00005&&motion.effort<.002)
    p.z+=7
    motion.sample(p,q,v,1/hz)
    assert.equal(motion.turn.length()+motion.lag.length(),0)
    return response
  }
  assert.ok(Math.abs(run(30)-run(120))<1e-8)
})

test('a moving rail carries the eye offset, work direction and push-off velocity',()=>{
  const pilot=outside(),bank=new Group()
  bank.userData.spans=[[-340,0,-610,340,0,-610]]
  pilot.handrails.load(bank)
  assert.ok(pilot.grab())
  const grip=pilot.grip!
  const original=grip.offset.clone(),initial=grip.facing.clone()
  for(let i=1;i<=60;i++){
    bank.position.x=.002*i
    bank.rotation.y=.002*i
    bank.updateMatrixWorld(true)
    pilot.tick(idle,1/60)
  }
  assert.equal(pilot.grip,grip)
  assert.ok(grip.offset.distanceTo(original.applyQuaternion(bank.quaternion))<1e-8)
  assert.ok(grip.facing.angleTo(initial.premultiply(bank.quaternion))<1e-6)
  assert.ok(grip.carry.x>.119&&grip.carry.x<=.121)
  assert.ok(pilot.pushOff())
  assert.ok(pilot.velocity.distanceTo(grip.offset.clone().setLength(.857).add(grip.carry))<1e-8)
})

test('a catch takes up incoming drift without feeding it back into the moving rail',()=>{
  const run=(hz:number)=>{
    const pilot=outside(),bank=new Group()
    bank.userData.spans=[[-340,0,-610,340,0,-610]]
    pilot.handrails.load(bank)
    pilot.velocity.set(.72,0,0)
    assert.ok(pilot.grab())
    const grip=pilot.grip!,samples:number[]=[]
    for(let i=1;i<=2*hz;i++){
      bank.position.x=.08*i/hz
      bank.updateMatrixWorld(true)
      pilot.tick(idle,1/hz)
      assert.equal(pilot.grip,grip)
      assert.ok(Math.abs(grip.point.x-bank.position.x)<1e-9)
      assert.ok(grip.carry.x>=0&&grip.carry.x<=.080001)
      if(i%(hz/6)===0)samples.push(pilot.position.x-bank.position.x)
    }
    assert.ok(samples[0]>.028&&samples[0]<.031)
    assert.ok(samples[1]<samples[0]&&samples[1]>.009)
    assert.ok(Math.abs(samples.at(-1)!)<1e-8)
    assert.ok(pilot.pushOff())
    assert.ok(Math.abs(pilot.velocity.x-.08)<1e-6&&Math.abs(pilot.velocity.z-.857)<1e-6)
    return samples
  }
  const reference=run(60)
  for(const hz of [24,30,90,144])run(hz).forEach((s,i)=>assert.ok(Math.abs(s-reference[i])<1e-8))
})

test('the catch cannot drive the helmet through a panel or overextend a grip',async()=>{
  const pilot=outside(),bank=new Group()
  bank.userData.spans=[[-340,0,-807,340,0,-807]]
  pilot.handrails.load(bank)
  const wall=new Mesh(new BoxGeometry(.02,2,2))
  wall.position.x=.37
  wall.updateMatrixWorld()
  await pilot.hull.prepare([wall])
  for(const direction of [new Vector3(4,0,0),new Vector3(0,0,4)]){
    pilot.position.setScalar(0)
    pilot.velocity.copy(direction)
    assert.ok(pilot.grab())
    let max=0
    for(let i=0;i<60;i++){
      pilot.tick(idle,1/60)
      assert.ok(pilot.grip)
      assert.ok(pilot.position.x<.0151)
      assert.ok(pilot.grip.point.distanceTo(pilot.position)<.81501)
      max=Math.max(max,pilot.position.length())
    }
    assert.ok(max>.006)
    pilot.stop()
  }
})

test('releasing fingers follow articulation but stay put across a time jump',()=>{
  for(const jump of [false,true]){
    const pilot=outside(),bank=new Group(),hand=new HandContact()
    bank.userData.spans=[[-340,0,-610,340,0,-610]]
    pilot.handrails.load(bank)
    assert.ok(pilot.grab())
    const grip=pilot.grip!,last=grip.point.clone()
    hand.update(grip,1,1/60,true)
    if(!jump)pilot.pushOff()
    bank.position.x=jump?2:.003
    bank.rotation.z=.002
    bank.updateMatrixWorld()
    pilot.tick(idle,1/60)
    assert.equal(pilot.grip,undefined)
    assert.equal(hand.update(undefined,1,1/60),1)
    assert.equal(hand.grip,grip)
    if(!jump)last.applyMatrix4(bank.matrixWorld)
    assert.ok(grip.point.distanceTo(last)<1e-8)
  }
})

test('hands take turns in the reach, plant on a view change, and open before withdrawing',()=>{
  const pilot=outside(),bank=new Group()
  bank.userData.spans=[[-340,0,-610,340,0,-610]]
  pilot.handrails.load(bank)
  assert.ok(pilot.grab())
  const left=new HandContact(),right=new HandContact()
  const lead=right.update(pilot.grip,1,.14)
  assert.ok(lead>left.update(pilot.grip,-1,.14))
  assert.equal(left.update(pilot.grip,-1,1/60,true),1)
  assert.equal(left.curl(.4),1)
  assert.ok(pilot.pushOff())
  assert.ok(left.update(pilot.grip,-1,.053)>.98)
  assert.ok(left.curl(.4)<.67)
  for(let i=0;i<30;i++)left.update(pilot.grip,-1,1/60)
  assert.equal(left.grip,undefined)
  assert.equal(left.curl(.4),.4)
})

test('a cable can graze a sleeve between samples even with both ends and the midpoint clear',()=>{
  const shape=new Profile(),origin=new Vector3(),top=new Vector3(0,.4,0)
  shape.begin(origin,top)
  shape.add(origin,top,.128)
  const a=new Vector3(-.23,.35,.13),b=new Vector3(1.01,.35,.13)
  for(const point of [a,b,a.clone().lerp(b,.5)])assert.ok(shape.gap(point)>.01)
  assert.ok(!shape.intersects(a,b,0))
  assert.ok(shape.intersects(a,b,.004))
  assert.ok(shape.intersects(b,a,.004))
  // Parallel axes, capsule ends, and a point-like obstruction.
  assert.ok(shape.intersects(new Vector3(.134,1,0),new Vector3(.134,-.1,0),.008))
  assert.ok(!shape.intersects(new Vector3(0,.55,0),new Vector3(0,.8,0),.01))
  shape.begin(origin,top)
  shape.add(top,top,.124)
  assert.ok(shape.intersects(a,b,.016))
  assert.ok(!shape.intersects(a,a,.016))
  assert.ok(shape.intersects(top,top,0))
})

test('an EVA pan softens a sudden reversal only along a clear sightline',async()=>{
  const boom=new EvaBoom(),body=new Profile(),space=new FlightSpace(),pilot=outside()
  const eye=new Vector3(),start=new Vector3(0,0,2),end=new Vector3(-.2,0,2)
  body.begin(eye,eye)
  body.add(eye,new Vector3(0,-.5,0),.25)
  space.update(pilot)
  const dt=1/60
  boom.settle(new Vector3(-.05,0,2),start,6,dt)
  boom.stabilize(start,end,eye,body,space,.08,dt)
  assert.ok(end.x>0&&end.x<.05)
  const panel=new Mesh(new BoxGeometry(.18,1,.2))
  panel.position.set(.06,0,1.5)
  panel.updateMatrixWorld()
  await pilot.hull.prepare([panel])
  assert.ok(!space.free(eye,end,.05))
  end.set(-.2,0,2)
  boom.stabilize(start,end,eye,body,space,.08,dt)
  assert.ok(space.free(eye,end,.05))
  assert.ok(space.free(start,end,.048))
  assert.ok(end.x<0)
})

test('free gloves clear a panel smoothly and the contact query looks behind the handrail',async()=>{
  const pilot=outside(),body=new Group(),panel=new Mesh(new BoxGeometry(1,1,.04))
  panel.position.z=-.313
  const shaft=new Mesh(new BoxGeometry(.31,.04,.04),new MeshStandardMaterial())
  shaft.material.name='EVA handrail'
  shaft.position.z=-.16
  for(const part of [panel,shaft])part.updateMatrixWorld()
  await pilot.hull.prepare([panel,shaft])
  const point=new Vector3(),reuse=new Vector3()
  assert.equal(pilot.hull.near(point,.4,reuse),reuse)
  assert.ok(Math.abs(reuse.z+.14)<1e-5)
  assert.equal(pilot.hull.near(point,.4,reuse,true),reuse)
  assert.ok(Math.abs(reuse.z+.293)<1e-5)
  for(const rate of [30,60,120]){
    const clearance=new HandClearance(1)
    const hand=new Quaternion(),wrist=new Vector3()
    let last=0
    for(let i=0;i<rate/4;i++){
      wrist.setScalar(0)
      clearance.avoid(body,pilot,undefined,point,wrist,hand,0,1/rate)
      assert.ok(wrist.z>=last-1e-6&&wrist.z-last<=2.6/rate+1e-6)
      last=wrist.z
    }
    assert.ok(Math.abs(last-.058)<1e-5)
    clearance.reset()
    wrist.set(1.5,0,0)
    assert.ok(!clearance.avoid(body,pilot,undefined,point,wrist,hand,0,1/rate))
    assert.equal(wrist.z,0)
  }
})
