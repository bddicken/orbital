import {Euler,MathUtils,Quaternion,Vector3} from 'three'
import {Canadarm} from '../station/canadarm'
import type {Pilot} from './pilot'

// An illustrative transfer from the folded pose, through a station vista,
// to the limb. Angles are relative to the reference pose, in joint order.
// The player can turn in the restraint independently of the wrist.
const program=[
  [0,0,0,0,0,0,0],
  [-2,15,3,-25,12,-2,-5],
  [-3,25,5,-46,22,-6,-11],
  [-4,30,7,-60,48,9,-19],
  [-7,32,10,-67,73,30,-32],
  [-9,29,12,-66,95,44,-36],
].map(pose=>pose.map(MathUtils.degToRad))
const density=96
const last=program.length-1
const count=last*density
const angles=new Array<number>(7).fill(0)
const eyeHeight=1.582
const hinge=new Vector3(1,0,0),pivot=new Vector3(0,.936,.023)
const tip=new Vector3(),at=new Vector3()
const move=new Euler(0,0,0,'YXZ')
const local=new Quaternion()
const nominalTilt=-.512

export function articulation(u:number){
  const k=Math.min(last-1,Math.floor(u))
  const q=program[Math.max(0,k-1)],r=program[k],s=program[k+1],t=program[Math.min(k+2,last)]
  const w=u-k
  for(let i=0;i<7;i++){
    angles[i]=r[i]+.5*w*(s[i]-q[i]+w*(2*q[i]-5*r[i]+4*s[i]-t[i]+w*(3*(r[i]-s[i])+t[i]-q[i])))
  }
  return angles
}

// A degree of shoulder movement carries the crew farther than a degree of
// wrist rotation. Build a time table over the actual forward kinematics.
// Cap the helmet, boots and LEE speeds below 15 cm/s and limit the rate
// of rotation in the helmet, even through a near-stationary wrist turn.
let timing:Float64Array|undefined
function timeTable(){
  if(timing)return timing
  const arm=new Canadarm(),seconds=new Float64Array(count+1)
  const previous=[new Vector3(),new Vector3(),new Vector3()]
  const orientation=new Quaternion()
  for(let i=0;i<=count;i++){
    arm.pose(articulation(i/density))
    const points=[arm.feet,new Vector3(0,0,1.064).applyMatrix4(arm.wrist),
      new Vector3(0,eyeHeight,-.114).applyMatrix4(arm.platform)]
    let dt=orientation.angleTo(arm.orientation)/MathUtils.degToRad(1.39)
    for(let j=0;j<points.length;j++){
      dt=Math.max(dt,previous[j].distanceTo(points[j])/.141)
      previous[j].copy(points[j])
    }
    orientation.copy(arm.orientation)
    if(i)seconds[i]=seconds[i-1]+dt
  }
  timing=seconds
  return seconds
}

const ramp=4,linger=7
function accelerate(t:number){
  return .5*t-.5*ramp/Math.PI*Math.sin(Math.PI*t/ramp)
}

export class ArmRide {
  arm:Canadarm
  elapsed=0
  speed=0
  paused=false
  private yaw=0
  private tilt=nominalTilt
  private roll=0
  private lean=0
  readonly bend=new Quaternion()
  private braking=false
  private last=new Vector3()
  constructor(arm:Canadarm){this.arm=arm}
  get duration(){return timeTable()[count]+ramp}
  get cycle(){return 2*(this.duration+linger)}
  get progress(){
    const table=timeTable()
    const duration=this.duration
    const t=MathUtils.clamp(Math.min(this.elapsed,this.cycle-linger-this.elapsed),0,duration)
    const d=t<ramp?accelerate(t):duration-t<ramp?table[count]-accelerate(duration-t):t-ramp*.5
    let lo=0,hi=count
    while(hi-lo>1){
      const k=(lo+hi)>>1
      if(table[k]<=d)lo=k
      else hi=k
    }
    return (lo+(d-table[lo])/(table[hi]-table[lo]))/density
  }
  canBoard(pilot:Pilot,look:Vector3){
    if(pilot.inside||pilot.grip||pilot.ride)return false
    const d=tip.subVectors(this.arm.feet,pilot.position).length()
    if(d>2.32||tip.dot(look)<.935*d)return false
    return !pilot.hull.raycast(pilot.position,tip.normalize(),Math.max(0,d-.31))
  }
  resetLook(){
    this.yaw=Math.round(this.arm.swivel/(2*Math.PI))*2*Math.PI
    this.roll=0
    this.tilt=nominalTilt
  }
  private align(pilot:Pilot){
    // Shift the eye over the chest pack as the crew member leans down
    // to inspect the boots. Keep the foot and harness frames fixed.
    this.bend.setFromAxisAngle(hinge,-.478*this.lean)
    pilot.position.set(0,eyeHeight-.936,-.137).applyQuaternion(this.bend)
      .add(pivot).applyMatrix4(this.arm.platform)
    const head=MathUtils.clamp(this.yaw-this.arm.swivel,-.68,.68)
    local.setFromEuler(move.set(this.tilt,head,this.roll))
    pilot.target.multiplyQuaternions(this.arm.orientation,local)
  }
  board(pilot:Pilot,paused=false){
    pilot.stop()
    pilot.inside=false
    pilot.ride=this
    this.paused=paused
    this.speed=0
    this.braking=false
    this.lean=0
    this.resetLook()
    this.yaw=this.arm.swivel
    this.arm.pose(articulation(this.progress))
    pilot.hull.update()
    this.align(pilot)
    pilot.zoom=pilot.zoomTarget=1
    pilot.attitude.copy(pilot.target)
    at.set(-.245,.026,.017).applyMatrix4(this.arm.platform)
    pilot.tether.attachNear(pilot.position,at)
  }
  tick(pilot:Pilot,dt:number,dx:number,dy:number,bank:number,brake:boolean){
    if(brake&&!this.braking)this.paused=!this.paused
    this.braking=brake
    this.last.copy(this.arm.feet)
    if(!this.paused){
      this.elapsed=(this.elapsed+dt)%this.cycle
      this.arm.pose(articulation(this.progress))
    }
    this.speed=dt>0?this.last.distanceTo(this.arm.feet)/dt:0
    // Small glances turn the head. On a wider turn, let the adjustable
    // yaw plate take up the remainder so the boots stay in the catches.
    this.yaw+=dx
    const center=Math.round(this.yaw/(Math.PI*2))*Math.PI*2
    const target=this.yaw-.448*Math.sin(this.yaw-center)/(.546+Math.abs(Math.sin(this.yaw-center)))
    const delta=target-this.arm.swivel
    const turning=Math.abs(delta)>.00002
    if(turning)this.arm.turnTo(this.arm.swivel+MathUtils.clamp(delta*(1-Math.exp(-7*dt)),-1.97*dt,1.97*dt))
    if(!this.paused||turning)pilot.hull.update()
    this.tilt=MathUtils.clamp(this.tilt+dy,-1.688,1.398)
    this.lean=MathUtils.damp(this.lean,MathUtils.smoothstep(-this.tilt,.597,1.525),14,dt)
    this.roll=MathUtils.clamp(this.roll+bank*dt*.92,-.51,.51)
    this.align(pilot)
    pilot.attitude.slerp(pilot.target,1-Math.exp(-17*dt))
    pilot.tether.constrain(pilot.position,pilot.velocity)
  }
}
