import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,Group,Matrix3,Matrix4,Mesh,MeshBasicMaterial,PerspectiveCamera,Vector2,Vector3} from 'three'
import {Hull} from '../src/flight/collision'
import {orbitNear} from '../src/render/orbit-depth'
import {Profile} from '../src/flight/profile'
import {visibleDisc} from '../src/render/sun-glare'
import {comparisonTarget,lightUp,ShadowHistory,ShadowPose,ShadowView,tiles,tileScale} from '../src/render/shadow-view'
import {SkyView} from '../src/render/sky-view'
import {Orbit} from '../src/orbit'
import {stationWindows} from '../src/station/window-layout'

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
  assert.equal(visibleDisc(eye,ray,.00465,hull,{actor:body}),1)
  assert.equal(visibleDisc(new Vector3(0,0,3),ray,.00465,hull,{actor:body}),0)
  body.add(new Vector3(-.1,0,-.44),new Vector3(.1,0,-.53),.079)
  assert.equal(visibleDisc(eye,ray,.00465,hull,{actor:body}),0)
  assert.equal(visibleDisc(eye,ray.negate(),.00465,hull,{actor:body}),1)
  body.add(new Vector3(.05,0,-.2),new Vector3(.05,0,.32),.06)
  assert.ok(body.blocksLight(eye,ray))
})

test('glare clears the window bore, a transparent pane and the moving station beyond it',async()=>{
  const hull=new Hull(),cabin=new Hull()
  const {center,outward,right,depth,bottom}=stationWindows('kibo')[0]
  const eye=center.clone().addScaledVector(outward,-.66)
  const shutter=new Mesh(new BoxGeometry(.19,.19,.002))
  const pane=new Mesh(new BoxGeometry(.04,.04,.04),new MeshBasicMaterial({transparent:true}))
  pane.position.copy(center).addScaledVector(outward,-depth)
  pane.updateMatrixWorld()
  await cabin.prepare([pane])
  await hull.prepare([shutter])
  const test=(origin=eye,dir=outward)=>visibleDisc(origin,dir,.00465,hull,{port:{id:'kibo'},cabin})
  // The cut clears the hull skin. A thin plate just outside the cut
  // already blocks the Sun, even inside the ordinary camera ray bias.
  shutter.position.copy(center).addScaledVector(outward,.001)
  shutter.updateMatrixWorld()
  assert.equal(test(),1)
  for(const offset of [.012,.17]){
    shutter.position.copy(center).addScaledVector(outward,offset)
    shutter.updateMatrixWorld()
    assert.equal(test(),0)
  }
  shutter.position.copy(center).addScaledVector(outward,1.3)
  shutter.updateMatrixWorld()
  assert.equal(test(),0)
  shutter.position.addScaledVector(right,.4)
  shutter.updateMatrixWorld()
  assert.equal(test(),1)
  pane.material.transparent=false
  assert.equal(test(),0)
  pane.material.transparent=true
  const rim=eye.clone().addScaledVector(right,bottom*.5)
  const partial=test(rim)
  assert.ok(partial>.3&&partial<.7)
  assert.equal(test(rim.clone().addScaledVector(right,.01)),0)
  const farToSide=rim.clone().addScaledVector(right,1.)
  assert.equal(test(farToSide,center.clone().sub(farToSide).normalize()),0)
  // The dome has six distinct trapezoidal bores and a circular one.
  const shutters=Array(7).fill(0)
  for(const [i,p] of stationWindows('cupola').entries()){
    const origin=p.center.clone().addScaledVector(p.outward,-.34)
    const dome=()=>visibleDisc(origin,p.outward,.00465,hull,{port:{id:'cupola',shutters}})
    assert.equal(dome(),0)
    shutters[i]=1
    assert.equal(dome(),1)
    shutters[i]=0
  }
})

test('an exterior shell cut away at the window cannot extinguish the solar disc there',async()=>{
  const hull=new Hull(),shell=new Mesh(new BoxGeometry(.31,.31,.31))
  await hull.prepare([shell])
  for(const id of ['cupola','poisk'] as const){
    const {center,outward}=stationWindows(id)[0]
    const eye=center.clone().addScaledVector(outward,-.5)
    shell.position.copy(center).addScaledVector(outward,.27)
    shell.updateMatrixWorld()
    const seen=()=>visibleDisc(eye,outward,.00465,hull,{port:{id}})
    shell.userData.windowShell=id
    assert.equal(seen(),1)
    shell.userData.windowShell=id==='poisk'?'cupola':'poisk'
    assert.equal(seen(),0)
    shell.userData.fixedDome=true
    assert.equal(seen(),id==='cupola'?1:0)
    shell.userData.fixedDome=false
  }
})

test('the 16 mm solar blanket seam stays sampled as it crosses a 33 mm shadow texel',()=>{
  const up=new Vector3(),sun=new Vector3(0,1,0)
  lightUp(sun,up)
  const right=up.clone().cross(sun)
  const pitch=136/4096
  // Count texel centres in one metre of the seam at many sub-texel
  // offsets. An aligned grid alternates between no light and a full row.
  for(let phase=0;phase<32;phase++){
    let samples=0
    for(let x=-22;x<=22;x++)for(let y=-22;y<=22;y++){
      const along=(right.x*x+up.x*y)*pitch
      const across=(right.z*x+up.z*y+phase/32)*pitch
      if(Math.abs(along)<.5&&Math.abs(across)<.008)samples++
    }
    assert.ok(Math.abs(samples*pitch**2-.016)<.003)
  }
  const next=new Vector3()
  lightUp(new Vector3(.0001,1,-.0002).normalize(),next)
  assert.ok(up.distanceTo(next)<.001)
})

test('only successive sunlight samples blend, even when paused, seeking or reversing',()=>{
  const history=new ShadowHistory(),projection=new Matrix4().makeTranslation(1,2,3)
  history.capture(projection,100,8000,true)
  assert.deepEqual(history.state.toArray(),[1,0])
  history.capture(projection,700,8600,true)
  projection.identity()
  assert.equal(history.previous.elements[12],1)
  assert.deepEqual(history.state.toArray(),[0,1])
  history.advance(960,8600)
  assert.equal(history.state.y,.5)
  history.advance(1220,8600)
  assert.equal(history.state.y,0)
  history.capture(projection,1250,8800,true)
  history.advance(1260,8900)
  assert.equal(history.state.y,.5)
  history.capture(projection,1270,45000,true)
  assert.equal(history.state.y,0)
  history.capture(projection,1280,44600,true)
  history.advance(1290,44500)
  assert.equal(history.state.y,.75)
  history.settle()
  history.advance(1300,44400)
  assert.equal(history.state.y,0)
  history.capture(projection,1400,44300,false)
  assert.equal(history.state.y,0)
  history.reset()
  history.capture(projection,1500,44200,true)
  assert.deepEqual(history.state.toArray(),[1,0])
})

test('a wing rotating through cached depth cannot pass behind its own shadow on either map',()=>{
  const alpha=new Group(),beta=new Group(),camera=new PerspectiveCamera()
  alpha.add(beta)
  beta.position.set(-3.4,.58,-48.4)
  const pose=new ShadowPose(beta),near=new ShadowView(3.28,2048)
  const sun=new Vector3(-.2344,.9687,.0812).normalize()
  const tip=new Vector3(-31.64,2.44,0)
  const history=new ShadowHistory(),projection=new Matrix4().makeScale(.25,.5,.75)
  let farPoint=new Vector3(),closePoint=new Vector3(),oldFar:Vector3|undefined,oldClose:Vector3|undefined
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
    if(i%31===0){
      history.capture(projection,i*15,i*15,true)
      if(i)oldFar=farPoint.clone().applyMatrix4(projection)
      farPoint=current.clone()
    }
    if(i%17===0){
      if(i)oldClose=closePoint
      near.project(current,sun)
      pose.captureLocal(near)
      closePoint=current.clone().applyMatrix4(near.fromWorld)
    }
    pose.view(camera,i%31===0,true,history)
    maxShift=Math.max(maxShift,farPoint.distanceTo(current))
    assert.ok(current.clone().applyMatrix4(pose.toCast.value).distanceTo(farPoint)<1e-9)
    if(oldFar)assert.ok(current.clone().applyMatrix4(pose.previousFromWorld.value).distanceTo(oldFar)<1e-9)
    const eye=current.applyMatrix4(camera.matrixWorldInverse)
    if(oldClose)assert.ok(eye.clone().applyMatrix4(pose.oldLocalFromEye.value[0]).distanceTo(oldClose)<1e-9)
    assert.ok(eye.applyMatrix4(pose.localFromEye.value[0]).distanceTo(closePoint)<1e-9)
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

test('orbit depth separates layered panels and keeps the corners clear of a moving wing',async()=>{
  const camera=new PerspectiveCamera(40,1.7,.088,800)
  const hull=new Hull(),wing=new Mesh(new BoxGeometry(1,2,.1))
  camera.position.z=66
  wing.position.z=34
  wing.scale.set(1.3,.86,2)
  wing.updateMatrixWorld()
  assert.equal(orbitNear(camera,hull,1),.088)
  await hull.prepare([wing])
  const near=orbitNear(camera,hull,1)
  // Two millimetres of separation in a 24-bit depth buffer.
  const steps=near*camera.far/(camera.far-near)*(1/80-1/80.002)*2**24
  assert.ok(steps>30)
  for(const aspect of [.45,1.7,3.9]){
    camera.aspect=aspect
    camera.updateProjectionMatrix()
    let prior=Infinity
    for(let i=0;i<=120;i++){
      wing.position.z=34+i*.26
      wing.updateMatrixWorld()
      hull.update()
      camera.near=orbitNear(camera,hull,1)
      camera.updateProjectionMatrix()
      const corner=new Vector3(1,-1,-1).applyMatrix4(camera.projectionMatrixInverse).length()
      assert.ok(corner<camera.position.z-wing.position.z-.1)
      assert.ok(camera.near<=prior+1e-8)
      if(i)assert.ok(prior-camera.near<.27)
      prior=camera.near
    }
  }
  wing.position.z=65.8
  wing.updateMatrixWorld()
  hull.update()
  assert.equal(orbitNear(camera,hull,1),.088)
})

test('the close-shadow blend stays on the same surfaces across cache refreshes',()=>{
  const shadow=new ShadowView(3.28,1024)
  const light=new Vector3(.39,.52,-.76).normalize()
  const focus=new Vector3(-28,.53,14)
  const plate=focus.clone().add(new Vector3(1.4,-.2,1.5))
  const sample=()=>{
    shadow.follow(focus)
    return plate.clone().applyMatrix4(shadow.fromWorld).sub(shadow.blendCenter.value)
  }
  shadow.project(focus,light)
  const initial=sample()
  focus.x+=.37
  assert.ok(!shadow.moved(focus,light))
  const cached=sample()
  assert.ok(cached.distanceTo(initial)>.03)
  const {x,y}=shadow.blendCenter.value
  assert.ok(Math.max(Math.abs(x-.5),Math.abs(y-.5))+.433<.496)
  shadow.project(focus,light)
  assert.ok(sample().distanceTo(cached)<1e-10)
})

test('three nested close maps share one texture and cover the hull out to twenty metres',()=>{
  const shared=comparisonTarget(),size=2048
  const views=tileScale.map((scale,i)=>new ShadowView(3.28/scale,size,shared,i,tiles))
  const center=new Vector3(4,-3,-9),light=new Vector3(.3,.9,-.2).normalize()
  for(const [i,view] of views.entries()){
    assert.equal(view.lag(center,light),Infinity)
    view.project(center,light)
    assert.equal(view.lag(center,light),0)
    const target=view.bind()
    assert.equal(target,shared)
    assert.deepEqual([target.width,target.height],[size*tiles,size])
    assert.deepEqual(target.viewport.toArray(),[i*size,0,size,size])
    assert.deepEqual(target.scissor.toArray(),target.viewport.toArray())
    assert.ok(target.scissorTest)
  }
  // The transition ends at .4 of the width. The map may trail the eye by
  // 1.6 refresh steps before it must be drawn again.
  for(const [i,{lens}] of views.entries()){
    const width=2*lens.right,lead=1.6*.38*lens.right/3.28
    assert.ok(.4+lead/width<.495)
    const next=views[i+1]
    if(next)assert.ok(.4*width<.312*2*next.lens.right)
  }
  const outer=views[tiles-1].lens
  assert.ok(.312*2*outer.right>13&&2*outer.right/size<136/4096)
  // Wider maps wait longer for the same movement.
  const moved=center.clone().add(new Vector3(.5,0,0))
  assert.deepEqual(views.map(view=>view.moved(moved,light)),[true,false,false])
  // Redrawing one tile must leave its last cast and the others intact.
  for(const view of views){
    view.history.capture(view.fromWorld,0,0,false)
    view.project(center,light,true)
  }
  views[1].history.capture(views[1].fromWorld,600,600,true)
  assert.equal(shared.height,2*size)
  assert.deepEqual(views.map(view=>view.bind().scissor.toArray()),[
    [0,size,size,size],[size,0,size,size],[2*size,size,size,size],
  ])
})
