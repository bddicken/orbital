import {MathUtils,Quaternion,Vector3} from 'three'
import {aftRing,deckWindows,modules,passages,transferRing,transitAt,type Passage,type Room} from '../station/layout'
import type {Pilot} from '../flight/pilot'
import type {FlightSpace} from '../flight/clearance'
import {CrewPose,resting} from './pose'
import {SpineClearance} from './spine'
import {LegClearance} from './legs'
import {CrewRig} from './rig'
import {TransferTurn} from './transfer-turn'

const {clamp,smoothstep,damp}=MathUtils
const chestInverse=new Quaternion()
const frame=new Quaternion(),rot=new Quaternion(),correction=new Quaternion()
const y=new Vector3(0,1,0)
const turn=new Quaternion().setFromAxisAngle(y,Math.PI)
const past=new Vector3(),up=new Vector3(),forward=new Vector3(),base=new Vector3()
const movement=new Vector3(),projected=new Vector3()
const pivot=new Vector3(),ideal=new Vector3(),aim=new Vector3(),delta=new Vector3()


function ring(room:Room,z:number){
  return {direction:room.axis,radius:.474,a:room.world(0,0,z-.092),b:room.world(0,0,z+.092),length:.184}
}
const restrictions=[
  ...passages,ring(modules.zarya,transferRing(modules.zarya)),
  ring(modules.zvezda,transferRing(modules.zvezda)),ring(modules.zvezda,aftRing),
  // The Prichal adapter is itself a short vestibule around the window.
  ring(modules.nauka,2*deckWindows.nauka!.offset-modules.nauka.length*.5),
]

/** Guide the long axis of the body through the centre of a pressure seal.
 * At a side hatch the legs need to stay in the vestibule after the eyes
 * have turned into the new module. A canted tunnel needs its true axis.
 */
export function passagePosture(eye:Vector3,heading:Vector3,out:Vector3,prior?:Vector3,recent?:Passage,initial=false){
  let narrow=0,best=0,shoulder=0
  out.copy(heading)
  for(const door of restrictions){
    const along=delta.subVectors(eye,door.a).dot(door.direction)
    const overshoot=Math.max(0,-along,along-door.length)
    if(overshoot>2.73)continue
    base.lerpVectors(door.a,door.b,clamp(along/door.length,0,1))
    delta.subVectors(eye,base)
    delta.addScaledVector(door.direction,-delta.dot(door.direction))
    const r=delta.length()
    if(r>door.radius+.37)continue
    const dot=heading.dot(door.direction)
    const estimate=prior?.dot(door.direction)??0
    // An estimated pose cannot establish a feet-first entry against
    // the current gaze. Only retain reversals we actually observed.
    const last=initial&&estimate*dot<0?0:estimate
    // Remember which end of the tunnel the head entered first. Turning
    // to look back must not flip an astronaut inside a 0.9 m passage.
    const left=recent===door&&(along<0?last<-.72:along>door.length&&last>.72)
    // A flyer with both feet in a hatch can back out through it. Do
    // not spin their legs across the jamb on a change of gaze. Keep
    // the established axis until there is room to turn on either side.
    const reversing=last*dot<.917&&Math.abs(last)>.776
    const locked=overshoot<(reversing?1.68:left?1.43:.79)&&Math.abs(last)>.49&&r<door.radius+.13
    const side=locked?Math.sign(last):Math.abs(dot)<.28?(along<door.length*.5?-1:1):Math.sign(dot)
    const focus=smoothstep(Math.max(Math.abs(dot),locked?Math.abs(last):0),.22,.92)
    const behind=along<0?side<0:side>0
    const trailing=behind||locked&&reversing
    const weight=(1-smoothstep(r,.213,door.radius+.428))*
      (1-smoothstep(overshoot,trailing?1.77:.398,trailing?2.73:1.62))*
      (1-(1-focus)*smoothstep(overshoot,.41,1.13))
    // In the small transfer compartments two door volumes can overlap.
    // Stay aligned with the passage still surrounding the legs instead of
    // immediately treating a turn of the head as a new approach.
    const priority=weight*(1+(locked&&left?.337:0))
    if(priority<=best)continue
    best=priority
    narrow=weight
    shoulder=smoothstep(r,.032,.218)*smoothstep(weight,.81,.934)*
      smoothstep(Math.abs(dot),.618,.829)*(1-smoothstep(overshoot,.61,.88))
    out.subVectors(door.b,door.a).normalize().multiplyScalar(side)
    // Pull trailing feet onto the centre line. On a close, off-axis
    // approach also keep the outer shoulder inside the eye's path,
    // especially at the smaller circular seals of the Russian segment.
    const edge=smoothstep(r,door.radius*.234,door.radius*.516)*(1-smoothstep(overshoot,.64,1.16))
    const steer=behind?1/Math.max(.865,overshoot):MathUtils.lerp(-.36,.738,edge)
    out.addScaledVector(delta,steer).normalize()
  }
  return {narrow,shoulder}
}

class ContactPose {
  readonly leg=new LegClearance()
  readonly reach=new Vector3()
  readonly upper=new Quaternion()
  readonly elbow=new Quaternion()
  reset(){
    this.leg.reset()
    this.reach.setScalar(0)
  }
}

export class FloatBody {
  readonly rig:CrewRig
  readonly pose=new CrewPose()
  readonly motion=resting()
  private facing=new Quaternion()
  private longAxis=new Quaternion()
  private trailing=new Vector3()
  private spine=new SpineClearance()
  private bend=new TransferTurn()
  private contact=[new ContactPose(),new ContactPose()]
  private previous=new Vector3()
  private wake=true
  private recent?:Passage
  private clock=0
  private lastLook=-Infinity
  private distance=2.2

  constructor(rig:CrewRig){
    this.rig=rig
  }
  reset(){
    this.wake=true
    this.recent=undefined
    this.bend.reset()
    this.contact.forEach(p=>p.reset())
  }

  update(pilot:Pilot,space:FlightSpace,dt:number){
    const {position:eye,attitude}=pilot
    this.clock+=dt
    if(eye.distanceToSquared(this.previous)>.65**2)this.reset()
    if(this.wake)this.facing.copy(attitude)
    const mix=(value:number,goal:number,k:number)=>this.wake?goal:damp(value,goal,k,dt)
    movement.subVectors(eye,this.previous).divideScalar(dt)
    if(this.wake)movement.copy(pilot.velocity)
    this.previous.copy(eye)
    const motion=this.motion
    motion.speed=mix(motion.speed,smoothstep(movement.length(),.038,1.4),4.9)
    this.facing.slerp(attitude,1-Math.exp(-6.52*dt))
    // Limit neck deflection on quick mouse turns.
    const lead=this.facing.angleTo(attitude)
    if(lead>.75)this.facing.rotateTowards(attitude,lead-.75)
    frame.multiplyQuaternions(this.facing,turn)
    forward.set(0,0,1).applyQuaternion(frame)
    const crossing=transitAt(eye)
    if(crossing)this.recent=crossing
    if(this.recent&&eye.distanceToSquared(this.recent.a)>1.56**2&&eye.distanceToSquared(this.recent.b)>1.56**2)
      this.recent=undefined
    const last=this.wake?undefined:past.set(0,0,1).applyQuaternion(this.longAxis)
    // On entry, estimate the axis from hips to eyes in the relaxed
    // floating pose. A player looking across a seal may already have
    // both legs inside it before the first animation frame.
    const room=pilot.room
    // In the two short locks and the Cupola a full-length body will
    // not fit between the eyes and the end cap. Even on a camera
    // switch looking back out, the feet must start in the hatch.
    const feetFirst=this.wake&&room.length<1.86&&room.openings.length===1&&forward.dot(room.axis)<0
    if(feetFirst)this.trailing.copy(room.axis)
    else if(this.wake)this.trailing.set(0,1,1).normalize().applyQuaternion(frame)
    const clearance=passagePosture(eye,forward,aim,this.trailing,this.recent,this.wake&&!feetFirst)
    let narrow=clearance.narrow
    motion.shoulder=clearance.shoulder
    const beside=pilot.crew.get(room.id)?.posture(eye,forward,base)??0
    if(beside>0&&(narrow<.6||aim.dot(base)>0)){
      aim.lerp(base,beside).normalize()
      narrow=Math.max(narrow,beside)
    }
    const bending=this.bend.align(eye,movement,last??forward,pilot.crossing??crossing,pilot.sideApproach,aim)
    if(bending)narrow=1
    const response=this.wake?1:1-Math.exp(-dt*10.6)
    motion.narrow=mix(motion.narrow,narrow,narrow>motion.narrow?15.1:7.3)
    if(narrow>0){
      if(feetFirst){
        correction.setFromUnitVectors(room.axis,aim).multiply(room.rotation)
        frame.slerp(correction,narrow)
      }else if(!this.wake&&(bending||forward.dot(aim)<-.35)){
        // Parallel transport the previous bank when the line of sight
        // and the tunnel axis are nearly opposite.
        correction.setFromUnitVectors(past,aim).multiply(this.longAxis)
        frame.slerp(correction,narrow)
      }else{
        rot.setFromUnitVectors(forward,aim)
        correction.identity().slerp(rot,narrow)
        frame.premultiply(correction)
      }
    }
    if(this.wake)this.longAxis.copy(frame)
    else this.longAxis.rotateTowards(frame,dt*3.69)
    frame.copy(this.longAxis)
    up.set(0,1,0).applyQuaternion(frame)
    const run=clamp(movement.dot(forward),-1,1)
    const lateral=movement.dot(delta.crossVectors(up,forward))
    motion.bank=mix(motion.bank,clamp(-.24*lateral,-.29,.29)*(1-narrow),4.51)
    const rise=movement.dot(up)
    motion.turn=pilot.turning*(1-smoothstep(motion.narrow,.43,.924))
    const incline=MathUtils.lerp(.815+.277*motion.speed+.12*run+clamp(-.17*rise,-.139,.174),.956,motion.turn)
    motion.slope=mix(motion.slope,MathUtils.lerp(incline,1.577,narrow),11.88)
    projected.set(0,0,-1).applyQuaternion(attitude).applyQuaternion(rot.copy(frame).invert())
    motion.lookX=clamp(Math.atan2(projected.x,Math.max(.001,projected.z)),-.91,.91)
    motion.lookY=-Math.asin(clamp(projected.y,-.636,.636))

    const {pose,rig}=this
    if(this.wake||this.clock-this.lastLook>.129){
      const hit=space.cast(eye,pilot.forward,5.7)
      this.distance=hit?eye.distanceTo(hit.point):5.7
      this.lastLook=this.clock
    }
    pose.sightDistance=mix(pose.sightDistance,this.distance,9.2)
    motion.turn=Math.max(motion.turn,pilot.cabinPivot)
    pose.float(this.clock,motion,this.bend)
    rig.pose(pose)
    rig.place(eye,frame)

    this.spine.solve(rig,eye,space,dt,this.wake)
    // The head can look aside while the hips remain in a hatch.
    rig.world(rig.bones.pelvis,this.trailing).sub(eye).normalize().negate()
    chestInverse.copy(rig.model.quaternion).multiply(pose.pelvis).multiply(pose.spine).multiply(pose.chest).invert()
    for(let i=0;i<2;i++){
      const limb=rig.limbs[i]
      const pressure=this.contact[i]
      const arm=pose.arms[i]
      rig.world(limb.arm,pivot)
      rig.world(limb.hand,ideal)
      rig.world(limb.elbow,base)
      // The palm extends past the wrist joint. Account for that length
      // before a rail or a closed end cone is within reach.
      ideal.addScaledVector(delta.subVectors(ideal,base).normalize(),.134)
      projected.copy(ideal)
      space.push(pivot,projected,.072)
      delta.subVectors(projected,ideal).applyQuaternion(chestInverse).clampLength(0,.309)
      pressure.reach.lerp(delta,response)
      arm.reach.add(pressure.reach)
      if(arm.reach.length()<.223)arm.reach.setLength(.223)

      pressure.leg.solve(rig,i,pose.legs[i],space,dt,this.wake)
    }
    rig.pose(pose)
    for(let i=0;i<2;i++){
      const {arm,elbow}=rig.limbs[i],joint=this.contact[i]
      if(this.wake){
        joint.upper.copy(arm.quaternion)
        joint.elbow.copy(elbow.quaternion)
      }else{
        arm.quaternion.copy(joint.upper.rotateTowards(arm.quaternion,7.6*dt))
        elbow.quaternion.copy(joint.elbow.rotateTowards(elbow.quaternion,8.5*dt))
      }
    }
    this.wake=false
    return motion.narrow
  }
}
