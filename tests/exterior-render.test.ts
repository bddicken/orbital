import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,Group,Matrix3,Mesh,PerspectiveCamera,Vector2,Vector3} from 'three'
import {Hull} from '../src/flight/collision'
import {Profile} from '../src/flight/profile'
import {visibleDisc} from '../src/render/sun-glare'
import {ShadowPose,ShadowView} from '../src/render/shadow-view'
import {SkyView} from '../src/render/sky-view'
import {Orbit} from '../src/orbit'

test('solar glare fades across a moving wing edge, including along the polar axis',async()=>{
  const hull=new Hull(),wing=new Mesh(new BoxGeometry(4,4,.012))
  const eye=new Vector3(),ray=new Vector3(0,0,-1)
  await hull.prepare([wing])
  const sweep=(x:number)=>{
    wing.position.set(x,0,-21)
    wing.updateMatrixWorld()
    hull.update()
    return visibleDisc(eye,ray,.00465,hull)
  }
  assert.equal(sweep(0),0)
  const half=sweep(2)
  assert.ok(half>.3&&half<.7)
  assert.equal(sweep(2.2),1)
  assert.equal(sweep(-.1),0)
  assert.equal(visibleDisc(eye,ray.negate(),.00465,hull),1)
})

test('the fast glare path sees raised gloves from inside the helmet and the outer shell from chase',()=>{
  const hull=new Hull(),body=new Profile()
  const eye=new Vector3(),head=new Vector3(0,0,.068),ray=new Vector3(0,0,-1)
  body.begin(head,new Vector3(0,-.42,.1))
  body.add(head,head,.222,true)
  assert.equal(visibleDisc(eye,ray,.00465,hull,body),1)
  assert.equal(visibleDisc(new Vector3(0,0,3),ray,.00465,hull,body),0)
  body.add(new Vector3(-.1,0,-.44),new Vector3(.1,0,-.53),.079)
  assert.equal(visibleDisc(eye,ray,.00465,hull,body),0)
  assert.equal(visibleDisc(eye,ray.negate(),.00465,hull,body),1)
  body.add(new Vector3(.05,0,-.2),new Vector3(.05,0,.32),.06)
  assert.ok(body.blocksLight(eye,ray))
})

test('a wing rotating through cached depth cannot pass behind its own shadow on either map',()=>{
  const alpha=new Group(),beta=new Group(),camera=new PerspectiveCamera()
  alpha.add(beta)
  beta.position.set(-3.4,.58,-48.4)
  const pose=new ShadowPose(beta),near=new ShadowView(3.28,2048)
  const sun=new Vector3(-.2344,.9687,.0812).normalize()
  const tip=new Vector3(-31.64,2.44,0)
  let farPoint=new Vector3(),closePoint=new Vector3()
  let maxShift=0
  for(let i=0;i<=120;i++){
    alpha.rotation.z=.237+i*.00002
    beta.rotation.x=-1.489+i*.000009
    alpha.updateMatrixWorld()
    const current=tip.clone().applyMatrix4(beta.matrixWorld)
    camera.position.copy(current).addScaledVector(sun,2.48)
    camera.lookAt(current)
    camera.rotateZ(i*.03)
    camera.updateMatrixWorld()
    if(i%31===0)farPoint=current.clone()
    if(i%17===0){
      near.project(current,sun)
      pose.captureLocal(near)
      closePoint=current.clone().applyMatrix4(near.fromWorld)
    }
    pose.view(camera,i%31===0,true)
    maxShift=Math.max(maxShift,farPoint.distanceTo(current))
    assert.ok(current.clone().applyMatrix4(pose.toCast.value).distanceTo(farPoint)<1e-9)
    const eye=current.applyMatrix4(camera.matrixWorldInverse)
    assert.ok(eye.applyMatrix4(pose.localFromEye.value).distanceTo(closePoint)<1e-9)
  }
  assert.ok(maxShift>.018)
})

test('close shadows keep the same texel phase when shifting the light footprint or rolling the camera',()=>{
  const shadow=new ShadowView(3.28,2048)
  const eye=new PerspectiveCamera()
  const center=new Vector3(-38.3,2.7,9.3)
  const sun=new Vector3(.01,.967,.042).normalize()
  const world=new Vector3(-38,1.9,9.13)
  const at=()=>{
    eye.updateMatrixWorld()
    shadow.view(eye)
    return world.clone().applyMatrix4(eye.matrixWorldInverse).applyMatrix4(shadow.fromEye.value).multiplyScalar(2048)
  }
  shadow.project(center,sun)
  eye.position.copy(center)
  const first=at()
  assert.ok(!shadow.moved(center,sun))
  eye.rotateY(1.27).rotateX(.31).rotateZ(.56)
  assert.ok(first.distanceTo(at())<1e-8)
  center.add(new Vector3(.38,.07,-.43))
  assert.ok(shadow.moved(center,sun))
  shadow.project(center,sun)
  const d=at().sub(first)
  assert.ok(Math.abs(d.x-Math.round(d.x))<1e-7)
  assert.ok(Math.abs(d.y-Math.round(d.y))<1e-7)
  assert.ok(shadow.moved(center,sun.clone().applyAxisAngle(new Vector3(0,0,1),.001)))
  shadow.reset()
  assert.ok(shadow.moved(center,sun))
})

test('rapid pans, time jumps and new orbital elements force a fresh Earth sample',()=>{
  const frame=new Orbit().frame(Date.parse('2026-12-24T06:30Z'))
  const camera=new Matrix3(),angle=new Vector2(.88,.55)
  const view=new SkyView()
  assert.ok(!view.reuse(frame,camera,angle))
  view.save(frame,camera,angle.clone().multiplyScalar(1.06))
  assert.ok(view.reuse(frame,camera,angle))
  assert.ok(!view.reuse({...frame,epoch:frame.epoch+1},camera,angle))
  assert.ok(!view.reuse({...frame,when:frame.when+295},camera,angle))
  assert.ok(!view.reuse(frame,camera,angle.clone().multiplyScalar(1.07)))
  const lens=new PerspectiveCamera()
  lens.rotateX(.3)
  lens.updateMatrixWorld()
  assert.ok(!view.reuse(frame,new Matrix3().setFromMatrix4(lens.matrixWorld),angle))
  view.reset()
  assert.ok(!view.reuse(frame,camera,angle))
})

test('a padded Earth image anticipates a turn but never samples past the trailing edge',()=>{
  const frame=new Orbit().frame(Date.parse('2026-12-24T06:30Z'))
  const view=new SkyView(),angle=new Vector2(.84,.49)
  const lens=new PerspectiveCamera()
  const at=(yaw:number)=>{
    lens.rotation.y=yaw
    lens.updateMatrixWorld()
    return new Matrix3().setFromMatrix4(lens.matrixWorld)
  }
  const guard=angle.clone().addScalar(.08)
  for(const sign of [-1,1]){
    view.save(frame,at(0),guard,new Vector2(sign*.055,0))
    assert.ok(view.reuse(frame,at(0),angle))
    assert.ok(view.reuse(frame,at(-sign*.05),angle))
    assert.ok(!view.reuse(frame,at(sign*.05),angle))
    assert.ok(!view.reuse(frame,at(-sign*.09),angle))
  }
  view.save(frame,at(0),guard)
  assert.ok(view.shift.equals(new Vector2()))
})

test('Earth samples stay fixed in terrestrial coordinates while the sky tracks inertial directions',()=>{
  const orbit=new Orbit(),view=new SkyView(),camera=new PerspectiveCamera()
  const stamp=Date.parse('2026-12-24T06:13Z')
  const angle=new Vector2(.66,.36)
  for(let i=0;i<12;i++){
    const start=orbit.frame(stamp+i*437000)
    const end=orbit.frame(start.when+164)
    camera.rotation.set(.76,i*.638,.16)
    camera.updateMatrixWorld()
    const first=new Matrix3().setFromMatrix4(camera.matrixWorld)
    view.save(start,first,angle.clone().multiplyScalar(1.07))
    camera.rotateY(.004)
    camera.updateMatrixWorld()
    assert.ok(view.reuse(end,new Matrix3().setFromMatrix4(camera.matrixWorld),angle))
    const ray=new Vector3(.36,-.97,-.08).normalize()
    const z=ray.dot(view.axis),b=ray.dot(view.eye)
    const d=view.clearance/(-b+Math.sqrt(b*b-(1+.0067395*z*z)*view.clearance))
    const target=ray.clone().applyMatrix3(end.worldToEarth).multiplyScalar(d).add(end.position)
    assert.ok(Math.abs(Math.hypot(target.x,target.y,target.z*1.00336409)-6382.137)<.0002)
    const ground=target.sub(start.position).normalize().applyMatrix3(start.worldToEarth.clone().transpose())
    const fromEye=first.transpose()
    const sample=ray.clone().applyMatrix3(view.ground).addScaledVector(view.offset,1/d).normalize()
    assert.ok(sample.distanceTo(ground.applyMatrix3(fromEye))<1e-10)
    const sky=ray.clone().applyMatrix3(end.worldToStars).applyMatrix3(start.worldToStars.clone().transpose())
    assert.ok(ray.clone().applyMatrix3(view.stars).distanceTo(sky.applyMatrix3(fromEye))<1e-10)
  }
})
