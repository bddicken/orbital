import assert from 'node:assert/strict'
import {Group,Matrix4,PerspectiveCamera,Quaternion,Texture,Vector2,Vector3} from 'three'
import {CrewRig} from '../src/crew/rig'
import type {Operator} from '../src/crew/operator'
import {FloatBody} from '../src/crew/float'
import {Gauntlet} from '../src/crew/gauntlet'
import {Spacewalker} from '../src/crew/emu'
import {flightEye} from '../src/crew/emu-balance'
import {Profile} from '../src/flight/profile'
import {FlightSpace} from '../src/flight/clearance'
import {ChaseCamera} from '../src/flight/chase'
import {Harness} from '../src/flight/harness'
import {TetherFittings} from '../src/flight/tether-fittings'
import {ArmRide,articulation} from '../src/flight/robotics'
import {type Pilot,sorties,type Sortie} from '../src/flight/pilot'
import {cabins,accessible,type Opening} from '../src/station/layout'
import type {Controls} from '../src/flight/controls'
import type {Canadarm} from '../src/station/canadarm'
import {railChecker} from './rail-contact'
import {connections} from './attachments'

export function cabinTravel(scene:Group,pilot:Pilot,idle:Controls,hz:number,aspect:number,crew:Operator[],
  manual?:{input:Controls,offset:number},only?:Opening){
  const rig=new CrewRig(scene)
  const space=new FlightSpace(),chase=new ChaseCamera(),body=new FloatBody(rig)
  const camera=new PerspectiveCamera(76+Math.max(0,1-aspect)*21,aspect,.021,800)
  const profile=new Profile(),dt=1/hz
  const last=new Quaternion(),p=new Vector3()
  const joints=rig.limbs.flatMap(l=>[l.thigh,l.knee,l.foot,l.arm,l.elbow])
  const rotations=joints.map(()=>new Quaternion())
  const hip=new Vector3(),knee=new Vector3(),ankle=new Vector3(),toe=new Vector3()
  const otherKnee=new Vector3(),otherAnkle=new Vector3()
  let seconds=0
  const draw=(id:string)=>{
    space.update(pilot)
    const other=pilot.crew.get(pilot.room.id)
    if(other)assert.ok(other.profile.gap(pilot.position)>.202,id+' clear of other crew')
    last.copy(rig.model.quaternion)
    const narrow=body.update(pilot,space,dt)
    profile.crew(rig)
    const show=chase.place(camera,pilot,space,narrow,dt,profile)
    camera.updateMatrixWorld()
    assert.ok(show>.74,id+' actor stays visible')
    assert.ok(chase.distance<3.19,id+' follow distance')
    assert.ok(accessible(camera.position,.034),id+' lens inside cabin')
    assert.ok(space.free(camera.position,camera.position,.034),id+' lens clearance')
    assert.ok(space.free(pilot.position,camera.position,.012),id+' open sightline')
    // The eye and lens can both be in the clear while a leg swings
    // through the end cap, or hangs up on the far side of a seal.
    for(const limb of rig.limbs){
      rig.world(limb.thigh,hip)
      rig.world(limb.knee,knee)
      rig.world(limb.foot,ankle)
      if(limb===rig.limbs[0]){
        otherKnee.copy(knee)
        otherAnkle.copy(ankle)
      }else{
        // Both sides can clear the cabin by closing into the same space.
        assert.ok(knee.distanceTo(otherKnee)>.16,id+' knees overlap')
        assert.ok(ankle.distanceTo(otherAnkle)>.112,id+' ankles overlap')
      }
      rig.landmark(limb.foot,0,-.052,.193,toe)
      assert.ok(space.free(hip,knee,.04),id+' thigh clearance')
      assert.ok(space.free(knee,ankle,.04),id+' shin clearance')
      assert.ok(space.free(ankle,toe,.035),id+' foot clearance')
    }
    const eyes=rig.eyes(p).applyQuaternion(rig.model.quaternion).add(rig.model.position)
    assert.ok(eyes.distanceTo(pilot.position)<1e-5,id+' eye alignment')
    eyes.project(camera)
    assert.ok(eyes.z<1&&Math.abs(eyes.x)<1&&Math.abs(eyes.y)<1,id+' eyes in frame')
  }
  for(const room of cabins)for(const door of room.openings){
    if(only&&door!==only)continue
    const id=room.id+' to '+door.destination.id
    pilot.enter(room.id)
    if(manual){
      const vertical=Math.abs(door.normal.dot(room.up))>.96
      const shift=vertical?room.across:new Vector3().crossVectors(room.up,door.normal).normalize()
      const target=door.center.clone().addScaledVector(shift,-.11*manual.offset)
      pilot.position.copy(door.center).addScaledVector(door.normal,-.591).addScaledVector(shift,.246*manual.offset)
      pilot.target.setFromRotationMatrix(new Matrix4().lookAt(pilot.position,target,vertical?room.axis:room.up))
      pilot.attitude.copy(pilot.target)
    }
    body.reset()
    chase.reset()
    draw(id)
    if(!manual){
      if(aspect<1&&['destiny','crewlock','nauka'].includes(room.id)){
        assert.ok(!profile.blocksLight(camera.position,camera.getWorldDirection(p)),id+' clear portrait framing')
      }
      pilot.cross(door)
    }else if(['cupola','bishop','crewlock'].includes(room.id)){
      for(const {foot} of rig.limbs){
        const at=rig.world(foot,p)
        assert.ok(at.sub(pilot.position).dot(door.normal)>.74,id+' feet in the hatch')
      }
    }
    const far=door.destination.openings.find(h=>h.connection===door.connection)!
    let tail=0
    for(let i=0;i<20*hz;i++){
      seconds+=dt
      for(const job of crew)job.update(seconds)
      joints.forEach((bone,k)=>rotations[k].copy(bone.quaternion))
      pilot.tick(manual&&!tail?manual.input:idle,dt)
      draw(id+' at '+i)
      assert.ok(last.angleTo(rig.model.quaternion)<4.75*dt,id+' smooth body turn')
      joints.forEach((bone,k)=>{
        assert.ok(rotations[k].angleTo(bone.quaternion)<8.51*dt,id+' smooth '+bone.name+' at '+i)
      })
      const arrived=manual?p.subVectors(pilot.position,far.center).dot(door.normal)>.316:!pilot.traveling
      if(arrived&&++tail>hz*.46)break
    }
    assert.equal(pilot.room.id,door.destination.id,id)
    assert.ok(tail>0&&!pilot.traveling,id+' arrived')
  }
}

// Check the delivered cards, tabs, binding and band after skinning. Tiny
// gaps at a print boundary are visible edge-on when the elbow bends.
function cuff(body:Spacewalker,eye:Vector3){
  const points:number[]=[],indices:number[]=[],print:number[]=[]
  const v=new Vector3(),n=new Vector3()
  let sleeve=-1
  for(const m of body.meshes){
    const {attributes:{skinIndex,skinWeight},index}=m.geometry
    if(!index||Array.isArray(m.material))continue
    const bone=m.skeleton.bones.indexOf(body.bones.ElbowL)
    const label=m.material.name==='emu-print'
    const ids=new Map<number,number>()
    for(let i=0;i<skinIndex.count;i++){
      if(skinIndex.getX(i)!==bone&&!(skinWeight.getY(i)>0&&skinIndex.getY(i)===bone))continue
      // The sleeve blends across the elbow. The book is rigid.
      if(m.material.name==='emu-soft'&&skinWeight.getY(i)>.1&&skinWeight.getY(i)<.9)sleeve=points.length/3
      ids.set(i,points.length/3)
      m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld)
      points.push(v.x,v.y,v.z)
    }
    for(let i=0;i<index.count;i+=3){
      const a=ids.get(index.getX(i)),b=ids.get(index.getX(i+1)),c=ids.get(index.getX(i+2))
      if(a===undefined||b===undefined||c===undefined)continue
      indices.push(a,b,c)
      if(label)print.push(a,b,c)
    }
  }
  const root=connections(points,indices)
  assert.ok(sleeve>=0)
  const cloth=root(sleeve)
  assert.ok(print.length&&print.every(i=>root(i)===cloth),'checklist and index tabs secured to the sleeve')
  const a=new Vector3(),b=new Vector3(),c=new Vector3()
  let area=0
  for(let i=0;i<print.length;i+=3){
    a.fromArray(points,3*print[i])
    b.fromArray(points,3*print[i+1]).sub(a)
    c.fromArray(points,3*print[i+2]).sub(a)
    n.crossVectors(b,c)
    area+=n.length()/2
    assert.ok(n.normalize().dot(v.copy(eye).sub(a).normalize())>.43,'card faces the wearer')
  }
  assert.ok(Math.abs(area-.1143*.0984-5*.0127*.0186)<.0002,'printed area of the page and five tabs')
}

export async function spacewalk(load:(id:string)=>Promise<Group>,pilot:Pilot,arm:Canadarm,orlan=false){
  const [scene,glove,hardware]=await Promise.all([
    load(orlan?'crew/orlan':'crew/emu'),load(orlan?'orlan-glove':'eva-glove'),load('tether'),
  ])
  const body=new Spacewalker(scene,[-1,1].map(side=>{
    const g=new Group()
    g.add(glove.clone())
    g.scale.x=side
    return new Gauntlet(g,new Texture(),()=>{})
  }),orlan)
  const space=new FlightSpace(),chase=new ChaseCamera()
  const camera=new PerspectiveCamera(65.7,1.612,.046,800)
  const dt=1/30
  const p=new Vector3(),q=new Vector3()
  const points=Array.from({length:61},()=>new Vector3())
  const lead=new Harness(61),fittings=new TetherFittings()
  fittings.install(hardware)
  const {tether}=pilot
  assert.ok(body.visor)
  body.helmetView(true)
  assert.equal(body.visor.layers.test(camera.layers),false,'the wearer sees through the outer shell')
  assert.ok(body.visor.layers.isEnabled(1),'the helmet still casts into the crew map')
  assert.ok(body.meshes.some(mesh=>mesh.layers.test(camera.layers)),'the torso stays visible')
  body.helmetView(false)
  assert.ok(body.visor.layers.test(camera.layers),'chase camera sees the visor')
  assert.equal(body.legs.length,2)
  assert.equal(body.lights.length>0,true)
  let t=0
  const draw=(id:string,reset=false)=>{
    if(reset){chase.reset();body.reset()}
    space.update(pilot)
    body.update(pilot,dt)
    const show=chase.place(camera,pilot,space,0,dt,body.outline)
    camera.updateMatrixWorld()
    assert.ok(show>.74,id+' suit stays visible')
    assert.ok(!pilot.hull.near(camera.position,.046),id+' lens outside station')
    assert.ok(!pilot.hull.obstruction(pilot.position,camera.position,.014),id+' sightline')
    p.copy(flightEye).applyMatrix4(body.model.matrixWorld)
    assert.ok(p.distanceTo(pilot.position)<1e-5,id+' flight eye')
    const n=61-tether.count
    lead.route(points,n,body,pilot,t+=dt,0)
    for(let i=n;i<61;i++)points[i].copy(tether.guide(60-i))
    fittings.fit(points,tether)
    assert.ok(fittings.object.visible,id+' visible safety line')
    assert.ok(fittings.first<fittings.last)
    assert.ok(Math.abs(fittings.from.distanceTo(body.harness)-.096)<1e-5,id+' waist clip')
    assert.ok(Math.abs(fittings.to.distanceTo(tether.guide(1))-.19)<1e-5,id+' reel')
  }
  const axes=[new Vector3(1,0,0),new Vector3(0,0,1),new Vector3(-.1,.86,.52).normalize(),new Vector3(0,1,0)]
  for(const id of Object.keys(sorties) as Sortie[]){
    pilot.exit(id)
    draw(id,true)
    if(!orlan&&id==='quest')cuff(body,pilot.position)
    if(id!=='quest')assert.ok(tether.onRail,id+' starts at a modeled handrail')
    const home=pilot.attitude.clone()
    for(let j=0;j<axes.length*96;j++){
      pilot.attitude.copy(home).multiply(new Quaternion().setFromAxisAngle(axes[Math.floor(j/96)],2*Math.PI*j/96))
      draw(id)
      assert.ok(body.outline.gap(body.harness)>.009,id+' waist hook clear of the thigh')
      let length=0
      for(let k=fittings.first;k<fittings.last;k++){
        const a=k===fittings.first?fittings.from:points[k]
        const b=k+1===fittings.last?fittings.to:points[k+1]
        const radius=length<.19?.01365:.00353
        assert.ok(!pilot.hull.obstruction(a,b,radius),id+' cable struck hull at '+j+' / '+k)
        for(const f of [0,.5,1])assert.ok(body.outline.gap(q.lerpVectors(a,b,f))>radius-.003,
          id+' cable penetrated suit at '+j+' / '+k)
        length+=a.distanceTo(b)
      }
    }
  }
  pilot.exit('rail')
  const last=new Quaternion(),pan=new Vector2()
  const controls={pan,look:new Vector2(),stick:new Vector2(),sensitivity:1,zoom:0,key:()=>0} as unknown as Controls
  draw('rail orbit',true)
  for(let i=0;i<174;i++){
    last.copy(camera.quaternion)
    pan.set(i>10&&i<141?9.26:0,Math.cos(i*.128)*7.3)
    chase.control(controls,dt)
    draw('rail orbit')
    assert.ok(last.angleTo(camera.quaternion)<4.55*dt,'camera cut through the helmet on a pan')
  }
  pan.set(0,0)
  draw('Destiny',true)
  assert.ok(pilot.grab())
  const grip=pilot.grip!
  assert.ok(grip.twoHands)
  const section=railChecker(await load('station'))
  const checkRail=section(grip.point)
  for(let j=0;j<52;j++){
    if(j>19)pilot.attitude.multiply(new Quaternion().setFromAxisAngle(q.set(0,0,1),.032))
    draw('Destiny')
    if(!orlan&&j===18)cuff(body,pilot.position)
    if(j<20)for(const a of body.arms)checkRail(a.glove.root,j>15)
    if(j>17)for(const a of body.arms){
      const hand=a.glove.contact(p).applyMatrix4(body.model.matrixWorld)
      assert.ok(hand.distanceTo(grip.hand(a.side,q))<.001,'fingers remain on the rail')
    }
  }
  const resting=pilot.park(),anchor=pilot.anchor.clone()
  pilot.enter('harmony')
  pilot.resume(resting)
  assert.equal(pilot.grip,grip)
  assert.ok(pilot.anchor.distanceTo(anchor)<1e-6,'line still attached to its handrail')
  assert.ok(pilot.position.distanceTo(resting.position)<1e-5,'return to the same stance')
  assert.ok(pilot.pushOff())
  for(let j=0;j<12;j++){
    pilot.tick(controls,dt)
    draw('push-off')
    for(const a of body.arms)checkRail(a.glove.root,false)
  }
  const ride=new ArmRide(arm)
  ride.board(pilot)
  for(let k=0;k<=28;k++){
    ride.elapsed=ride.duration*k/28
    ride.tick(pilot,dt,.021,-.033,0,false)
    draw('Canadarm2',k===0)
    for(const [i,leg] of body.legs.entries()){
      const boot=p.setFromMatrixPosition(leg.ankle.matrixWorld)
      const plate=q.set(i?.126:-.126,.148,.005).applyMatrix4(arm.platform)
      assert.ok(boot.distanceTo(plate)<.0005,'boot remains in restraint')
    }
  }
  ride.paused=true
  const aboard=pilot.park()
  pilot.enter('kibo')
  pilot.resume(aboard)
  assert.equal(pilot.ride,ride)
  assert.equal(pilot.ride?.paused,true)
  assert.ok(pilot.position.distanceTo(aboard.position)<1e-6)
  pilot.stop()
  arm.turnTo(0)
  arm.pose(articulation(0))
  pilot.hull.update()

  // Oblique approaches to a cart, the truss and a lab rail. These used
  // to change the nearest tangent plane and reverse the wrist mid-swing.
  for(const [x,y,z,qx,qy,qz,qw] of [
    [2.129773,-1.592598,-8.180506,.293666,-.551505,.780003,.034603],
    [.350274,-.859488,8.50842,.97867,.039012,-.098117,.17623],
    [11.924415,-6.957076,-1.943848,.970108,-.195423,.046038,.13631],
    [-.668205,.227137,24.691229,.902863,.279917,-.042143,-.323588],
  ])for(const hz of [30,60,120]){
    pilot.stop()
    pilot.evaMotion.reset()
    pilot.position.set(x,y,z)
    pilot.target.set(qx,qy,qz,qw).normalize()
    pilot.attitude.copy(pilot.target)
    body.reset()
    body.update(pilot,1/hz)
    assert.ok(pilot.grab())
    const hold:NonNullable<Pilot['grip']>=pilot.grip!
    assert.ok(hold.fit)
    const hands=body.arms.filter(a=>hold.twoHands||a.side===hold.side)
    const wrist=hands.map(a=>a.glove.root.quaternion.clone())
    for(let i=0;i<hz;i++){
      if(i===Math.floor(hz*.6))pilot.stop()
      last.copy(body.model.quaternion)
      body.update(pilot,1/hz)
      assert.ok(last.angleTo(body.model.quaternion)<5.86/hz)
      for(const [index,a] of hands.entries()){
        assert.equal(a.glove.aperture.length,60)
        assert.ok(wrist[index].angleTo(a.glove.root.quaternion)<14.01/hz)
        wrist[index].copy(a.glove.root.quaternion)
        if(i>=hz*.5&&pilot.grip){
          const at=a.glove.contact(p).applyMatrix4(body.model.matrixWorld)
          assert.ok(at.distanceTo(hold.hand(a.side,q))<.001)
        }
      }
    }
  }
  // The long reach to the far cart, opposed thumb on a sideways
  // approach, cuff at the end of a shaft, and a moving push-off.
  for(const [x,y,z,qx,qy,qz,qw,hz,launch] of [
    [1.391652,.11795,-.721813,-.211626,-.254605,.743379,.581187,60,0],
    [11.307563,-6.614611,2.11888,.780039,.592081,.083481,-.184416,100,0],
    [-.582054,-.209171,-4.621733,.898705,-.158599,-.159836,.376335,60,0],
    [2.584363,-.69179,-8.427787,.524061,.412918,.734142,.126072,100,0],
    [6.380929,-5.998139,-1.708217,.278476,-.466086,-.49543,.678059,30,1],
  ]){
    pilot.stop()
    pilot.evaMotion.reset()
    pilot.position.set(x,y,z)
    pilot.target.set(qx,qy,qz,qw).normalize()
    pilot.attitude.copy(pilot.target)
    body.reset()
    body.balance.clock=0
    body.update(pilot,1/hz)
    assert.ok(pilot.grab())
    const held:NonNullable<Pilot['grip']>=pilot.grip!
    const test=section(held.point)
    const hands=body.arms.filter(a=>held.twoHands||a.side===held.side)
    const previous=hands.map(a=>a.glove.contact(new Vector3()).applyMatrix4(body.model.matrixWorld))
    const drop=Math.round(hz*5/6)
    pilot.tether.attach(pilot.position,held.point)
    for(let j=0;j<drop+.47*hz;j++){
      if(j===drop){
        if(launch)assert.ok(pilot.pushOff())
        else pilot.stop()
      }
      if(launch&&j>=drop)pilot.move(1/hz)
      body.update(pilot,1/hz)
      for(const [index,arm] of hands.entries()){
        const at=arm.glove.contact(p).applyMatrix4(body.model.matrixWorld)
        assert.ok(at.distanceTo(previous[index])<7.7/hz,'discontinuous wrist in a reach')
        previous[index].copy(at)
        if(j<.55*hz||j>=drop)test(arm.glove.root,false,5)
        if(j>=.59*hz&&j<drop)assert.ok(at.distanceTo(held.hand(arm.side,q))<.001)
      }
    }
  }
  pilot.stop()
}
