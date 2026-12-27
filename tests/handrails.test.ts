import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,CatmullRomCurve3,Group,Mesh,PerspectiveCamera,TubeGeometry,Vector2,Vector3} from 'three'
import {Pilot} from '../src/flight/pilot'
import {Gesture} from '../src/flight/gesture'
import type {Controls} from '../src/flight/controls'

const idle={key:()=>0,look:new Vector2(),stick:new Vector2(),sensitivity:1,zoom:0} as unknown as Controls
const forward=new Vector3(0,0,-1)
async function setup(length=.62,blocked=false){
 const pilot=new Pilot()
 const bar=new Mesh(new BoxGeometry(length,.035,.019))
 bar.position.z=-.62
 bar.userData.spans=[[-500*length,0,-620,500*length,0,-620]]
 const group=new Group()
 group.add(bar)
 if(blocked){
    const cover=new Mesh(new BoxGeometry(2,2,.035))
    cover.position.z=-.46
    group.add(cover)
 }
 pilot.handrails.load(group)
 pilot.inside=false
 pilot.tether.attach(pilot.position,new Vector3(.5,.5,1))
 await pilot.hull.prepare(group.children as Mesh[])
 return {pilot,group}
}
test('grips need a clear line of reach and enough length for both hands',async()=>{
 const {pilot}=await setup()
 assert.equal(pilot.handrailAt(forward)?.twoHands,true)
 assert.equal(pilot.handrailAt(new Vector3(.454,0,-1).normalize())?.twoHands,false)
 assert.equal(pilot.handrailAt(new Vector3(0,.4,-1).normalize()),undefined)
 pilot.position.z=.25
 assert.equal(pilot.grab(),false)
 const {pilot:short}=await setup(.236)
 assert.equal(short.handrailAt(forward)?.twoHands,false)
 const {pilot:covered}=await setup(.72,true)
 assert.equal(covered.grab(),false)
})

test('the safety hook and one planted palm sit beside each other in either order, even during articulation',async()=>{
 for(const clipFirst of [true,false]){
   const {pilot,group}=await setup(.38)
   if(clipFirst)assert.ok(pilot.clip())
   assert.ok(pilot.grab())
   const grip=pilot.grip!
   assert.ok(!grip.twoHands)
   if(!clipFirst)assert.ok(pilot.clip())
   assert.ok(pilot.tether.onRail)
   // The first placement stays put. Reversing the order swaps the
   // hand and hook rather than sliding a loaded attachment.
   assert.ok((clipFirst?pilot.anchor:grip.point).distanceTo(new Vector3(0,0,-.62))<.001)
   for(let i=0;i<40;i++){
     group.rotation.y=.004*i
     group.updateMatrixWorld(true)
     pilot.hull.update()
     pilot.tick(idle,1/60)
     assert.equal(pilot.grip,grip)
     const d=grip.point.distanceTo(pilot.anchor)
     assert.ok(d>.092&&d<.118)
     assert.ok(Math.abs(grip.axis.dot(pilot.tether.bar))>.999)
   }
 }
})

test('the hook fits between two palms and never replaces a loaded clip with an occupied spot',async()=>{
 const {pilot}=await setup()
 assert.ok(pilot.grab()&&pilot.grip?.twoHands)
 const palm=pilot.grip.hand(1,new Vector3())
 assert.ok(pilot.clip(palm.clone().normalize()))
 assert.ok(pilot.tether.onRail&&pilot.anchor.distanceTo(pilot.grip.point)<.001)
 assert.ok(pilot.grip.clearForHook(pilot.anchor))
 const {pilot:other}=await setup()
 assert.ok(other.clip(palm.normalize()))
 assert.ok(other.grab()&&!other.grip?.twoHands)
 assert.ok(other.grip?.clearForHook(other.anchor))
 const {pilot:short}=await setup(.18)
 const previous=short.anchor.clone()
 assert.ok(short.grab())
 assert.equal(short.clip(),false)
 assert.ok(short.anchor.equals(previous))
 short.stop()
 assert.ok(short.clip())
 assert.equal(short.grab(),false)
})

test('a clip beside a glove follows the bend and clears the shield on the near side',async()=>{
 const points=Array.from({length:21},(_,i)=>{
   const a=(i-10)*.065
   return new Vector3(0,.52*Math.sin(a),-.62-.52*(1-Math.cos(a)))
 })
 for(const covered of [false,true]){
   const pilot=new Pilot(),group=new Group()
   pilot.inside=false
   const arc=new Mesh(new TubeGeometry(new CatmullRomCurve3(points),64,.013,12))
   arc.userData.gripPaths=[points.flatMap(p=>p.toArray().map(v=>Math.round(v*1000)))]
   group.add(arc)
   if(covered){
     const plate=new Mesh(new BoxGeometry(.14,.046,.027))
     plate.position.set(0,-.09,-.495)
     group.add(plate)
   }
   pilot.handrails.load(group)
   await pilot.hull.prepare(group.children as Mesh[])
   assert.ok(pilot.grab()&&!pilot.grip?.twoHands)
   assert.ok(pilot.clip()&&pilot.tether.onRail)
   assert.ok(pilot.grip?.clearForHook(pilot.anchor))
   assert.ok((covered?1:-1)*pilot.anchor.y>.095)
   assert.ok(pilot.anchor.z<-.628)
   const localAxis=new Vector3(0,-.1-pilot.anchor.z,-pilot.anchor.y).normalize()
   assert.ok(pilot.tether.bar.dot(localAxis)>.999)
 }
})

test('a glove sees the ends of rotating bars across cell boundaries while a hook needs room',()=>{
 const {handrails:rails,hull,attitude}=new Pilot(),bank=new Group()
 const spans=Array.from({length:41},(_,i)=>[-1240,0,2400*(i-20),1240,0,2400*(i-20)])
 bank.userData.spans=spans
 rails.load(bank)
 const reusable={point:new Vector3(),axis:new Vector3()}
 for(const angle of [0,.76,-1.22]){
   bank.position.set(-3,7.5,-.081)
   bank.rotation.set(.18*angle,angle,-.6*angle)
   bank.updateMatrixWorld(true)
   for(const span of spans){
     const z=span[2]*.001
     for(const side of [-1,1]){
       const end=new Vector3(side*1.28,.017,z).applyMatrix4(bank.matrixWorld)
       assert.equal(rails.shaft(end),undefined)
       assert.equal(rails.shaft(end,.224,-.063,reusable),reusable)
       assert.ok(reusable.point.distanceTo(end)<.01701)
       const at=new Vector3(0,0,z).applyMatrix4(bank.matrixWorld)
       const eye=new Vector3(0,.01,z+side*.814).applyMatrix4(bank.matrixWorld)
       const grip=rails.pick(eye,at.clone().sub(eye).normalize(),attitude,hull)
       assert.ok(grip&&grip.point.distanceTo(at)<.00001)
     }
   }
   // A search larger than arm's reach must still work outside the bins.
   const far=new Vector3(0,3.1,0).applyMatrix4(bank.matrixWorld)
   assert.ok(rails.shaft(far,3.2))
 }
})

test('hands and hook follow the curve between clamps, including after the rail turns',()=>{
 const {handrails:rails,hull,attitude}=new Pilot(),bank=new Group()
 const r=.659
 const at=(a:number)=>new Vector3(r*Math.sin(a),0,-.62+r*(Math.cos(a)-1))
 const tangent=(a:number)=>new Vector3(Math.cos(a),0,-Math.sin(a))
 // Both ends are beyond arm's reach. Only the arc between them is close.
 const path=Array.from({length:41},(_,i)=>at((i-20)*.05))
 bank.userData.gripPaths=[path.flatMap(p=>p.toArray().map(n=>Math.round(n*1000)))]
 // Exercise spatial cells as well as the bank's outer bounds.
 bank.userData.spans=Array.from({length:32},(_,i)=>[-400,0,-3000-i*500,400,0,-3000-i*500])
 rails.load(bank)
 const hold=rails.pick(new Vector3(),forward,attitude,hull)
 assert.ok(hold?.twoHands)
 assert.ok(!rails.shaft(at(.98)))
 assert.ok(rails.shaft(at(.98),.038,.01))
 assert.ok(!rails.shaft(at(1.04)))
 assert.ok(rails.shaft(at(1.04),.038,-.042))
 for(const angle of [0,.08,.165]){
   bank.rotation.y=angle
   bank.updateMatrixWorld(true)
   assert.ok(hold.follow())
   for(const s of [-1,1]){
     const a=s*.112/r
     const point=at(a).applyMatrix4(bank.matrixWorld)
     const axis=tangent(a).transformDirection(bank.matrixWorld)
     assert.ok(hold.hand(s,new Vector3()).distanceTo(point)<.001)
     assert.ok(hold.handAxis(s).dot(axis)>.9998)
     const hook=rails.shaft(point)
     assert.ok(hook&&hook.point.distanceTo(point)<.001&&hook.axis.dot(axis)>.9998)
   }
 }
 const resting=hold.hand(-1,new Vector3()),axis=hold.handAxis(-1).clone()
 bank.position.x+=.27
 bank.updateMatrixWorld(true)
 assert.ok(!hold.follow())
 assert.ok(hold.hand(-1,new Vector3()).equals(resting)&&hold.handAxis(-1).equals(axis))
})

test('holding cancels residual drift, follows slow articulation and lets go on a large jump',async()=>{
 const {pilot,group}=await setup()
 pilot.velocity.set(.5,-.1,.2)
 assert.ok(pilot.grab())
 for(let i=0;i<56;i++){
   group.position.x=i*.002
   group.rotation.y=.002*i
   group.updateMatrixWorld(true)
   pilot.hull.update()
   pilot.tick(idle,1/60)
   assert.ok(pilot.grip)
   const center=group.localToWorld(new Vector3(0,0,-.62))
   assert.ok(pilot.grip.point.distanceTo(center)<1e-6)
   assert.ok(pilot.position.distanceTo(center.clone().add(pilot.grip.offset))<1e-6)
   assert.equal(pilot.velocity.length(),0)
 }
 const before=pilot.position.clone()
 group.position.x+=2
 group.updateMatrixWorld(true)
 pilot.hull.update()
 pilot.tick(idle,1/60)
 assert.ok(!pilot.grip)
 assert.ok(before.equals(pilot.position))
})
test('push-off coasts in the direction away from the rail, with optional braking assist',async()=>{
 for(const assist of [true,false]){
   const {pilot}=await setup()
   pilot.assist=assist
   assert.ok(pilot.grab())
   assert.ok(pilot.pushOff())
   assert.equal(pilot.pushOff(),false)
   for(let i=0;i<60;i++)pilot.tick(idle,1/60)
   assert.ok(pilot.position.z>.8)
   for(let i=0;i<240;i++)pilot.tick(idle,1/60)
   if(assist)assert.equal(pilot.velocity.length(),0)
   else assert.ok(pilot.velocity.z>.8)
 }
})

test('glove placement follows the handrail independently of helmet roll',async()=>{
 const {pilot}=await setup()
 assert.ok(pilot.grab())
 const camera=new PerspectiveCamera()
 for(const side of [-1,1]){
    const hand=new Group()
    const pose=new Gesture(side)
    for(let i=0;i<100;i++){
      camera.rotation.z=i*.042
      camera.updateMatrixWorld()
      hand.position.set(side*.28,-.26,-.42)
      hand.quaternion.identity()
      const curl=pose.pose(hand,camera,pilot,1/60,.4)
      if(i>30){
        assert.equal(curl,1)
        const center=new Vector3(0,-.0432,-.0945).applyQuaternion(hand.quaternion).add(hand.position).applyMatrix4(camera.matrixWorld)
        assert.ok(center.distanceTo(new Vector3(side*.112,0,-.62))<1e-6)
      }
    }
 }
})
test('gloves retract at a wall, then return to their resting pose',async()=>{
 const pilot=new Pilot(),camera=new PerspectiveCamera()
 const wall=new Mesh(new BoxGeometry(3,3,.05))
 wall.position.z=-.415
 wall.updateMatrixWorld()
 await pilot.hull.prepare([wall])
 const hand=new Group(),pose=new Gesture(1)
 const tick=()=>{
    hand.position.set(.29,-.284,-.455)
    hand.quaternion.identity()
    pose.pose(hand,camera,pilot,1/60,.4)
 }
 tick()
 assert.ok(hand.position.z>-.24)
 wall.position.z=-1.4
 wall.updateMatrixWorld()
 pilot.hull.update()
 tick()
 assert.ok(hand.position.z>-.33)
 for(let i=0;i<65;i++)tick()
 assert.ok(hand.position.z<-.454)
})

