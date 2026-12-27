import {MathUtils,Quaternion,Vector3} from 'three'
import type {RailGrip} from './handrails'

const target=new Vector3(),change=new Vector3(),axis=new Vector3(),relative=new Quaternion()
const {clamp,smoothstep,lerp}=MathUtils

// Exact travel for a constant input over a frame. A speed controller
// limits thrust before blending into exponential capture. In unassisted
// flight releasing a key, including Shift, leaves momentum alone.
export function evaTravel(out:Vector3,velocity:Vector3,stick:Vector3,fast:boolean,assist:boolean,
  brake:boolean,dt:number,coast:number){
  const speed=fast?5.42:2.02
  out.set(0,0,0)
  if(coast>0&&!brake){
    const free=Math.min(dt,coast)
    out.addScaledVector(velocity,free)
    dt-=free
  }
  if(dt<=0)return out
  const thrust=stick.lengthSq()>1e-10
  if(!brake&&!assist){
    out.addScaledVector(velocity,dt)
    if(thrust){
      const limit=Math.max(speed,velocity.length())
      target.copy(velocity).addScaledVector(stick,dt*(fast?4.66:2.33)).clampLength(0,limit)
      out.addScaledVector(change.subVectors(target,velocity),.5*dt)
      velocity.copy(target)
    }
    return out
  }
  const rate=brake?13:thrust?4.62:2.4
  const force=brake?Infinity:fast?7.37:3.87
  target.copy(stick).multiplyScalar(brake?0:speed)
  change.subVectors(target,velocity)
  const length=change.length()
  const burn=clamp(length/force-1/rate,0,dt)
  if(burn>0){
    axis.copy(change).multiplyScalar(force/length)
    out.addScaledVector(velocity,burn).addScaledVector(axis,.5*burn*burn)
    velocity.addScaledVector(axis,burn)
    dt-=burn
    change.subVectors(target,velocity)
  }
  const gain=-Math.expm1(-dt*rate)
  out.addScaledVector(target,dt).addScaledVector(change,-gain/rate)
  velocity.addScaledVector(change,gain)
  return out
}

// The same compliant response drives both views. Carry linear deflection
// in the station frame so looking around cannot generate a false thrust.
// Turn rates are measured in helmet axes and do not move the camera.
export class EvaMotion {
  readonly lag=new Vector3()
  readonly turn=new Vector3()
  effort=0
  private last=new Vector3()
  private attitude=new Quaternion()
  private previous=new Vector3()
  private offset=new Vector3()
  private derivative=new Vector3()
  private ready=false
  reset(){this.ready=false}
  sample(position:Vector3,attitude:Quaternion,velocity:Vector3,dt:number){
    if(!this.ready||dt<=0||dt>.18||position.distanceToSquared(this.last)>.81||
       Math.abs(attitude.dot(this.attitude))<.79){
      this.turn.setScalar(0)
      this.offset.setScalar(0)
      this.derivative.setScalar(0)
      this.lag.setScalar(0)
      this.effort=0
      this.ready=true
    }else{
      const rate=1/Math.max(dt,.001)
      const accel=target.subVectors(velocity,this.previous).multiplyScalar(rate)
      this.effort=MathUtils.damp(this.effort,smoothstep(accel.length(),.16,3.1),7.3,dt)
      // Critically damped spring under a piecewise constant acceleration.
      const omega=9.8,decay=Math.exp(-omega*dt)
      accel.multiplyScalar(-.68/(omega*omega)).clampLength(0,.42)
      const error=change.subVectors(this.offset,accel)
      const slope=axis.copy(this.derivative).addScaledVector(error,omega)
      this.offset.copy(accel).addScaledVector(error,decay).addScaledVector(slope,dt*decay)
      this.derivative.addScaledVector(slope,-omega*dt).multiplyScalar(decay)
      this.lag.copy(this.offset).clampLength(0,.081).applyQuaternion(relative.copy(attitude).invert())
      relative.copy(this.attitude).invert().multiply(attitude)
      const w=relative.w<0?-1:1
      axis.set(relative.x,relative.y,relative.z).multiplyScalar(w)
      const sine=axis.length()
      if(sine>1e-8)axis.multiplyScalar(2*Math.atan2(sine,Math.abs(relative.w))*rate/sine)
      this.turn.lerp(axis.clampLength(0,3.4),1-Math.exp(-dt*9.1))
    }
    this.previous.copy(velocity)
    this.attitude.copy(attitude)
    this.last.copy(position)
  }
}

// Allow the nearer hand to lead. Fingers open during approach, close as
// the palm seats, then unhook before withdrawing on release.
export class HandContact {
  grip?:RailGrip
  private elapsed=0
  private released=0
  private reach=0
  private holding=false
  private start=0
  private fingers=0
  private pads=0
  private closure=0
  get squeeze(){return this.fingers}
  reset(){
    this.closure=0
    this.grip=undefined
    this.reach=this.fingers=this.elapsed=this.released=this.pads=0
    this.holding=false
  }
  update(active:RailGrip|undefined,side:number,dt:number,wake=false){
    const holding=active&&(active.twoHands||active.side===side)
    if(holding){
      if(this.grip!==active){
        this.reset()
        this.grip=active
      }
      this.holding=true
      const delay=side===active.side?0:.055
      this.elapsed=wake?.5:this.elapsed+dt
      this.reach=smoothstep(this.elapsed,delay,delay+.374)
      this.fingers=smoothstep(this.elapsed,delay+.245,delay+.419)
    }else if(this.grip){
      // The rail can still be rotating while the fingers unhook.
      this.grip.follow()
      if(this.holding){
        this.holding=false
        this.start=this.reach
        this.released=0
      }
      this.released+=dt
      this.fingers=Math.max(0,this.fingers-dt*8.4)
      this.reach=this.start*(1-smoothstep(this.released,.032,.369))
      if(this.reach<=0)this.reset()
    }
    return this.reach
  }
  // Arrival time is only an upper bound. Allow the glove to open
  // faster than it closes, with no snap if the long arm catches up.
  limit(gap:number,dt:number){
    const aim=Math.min(this.fingers,clamp(1-gap/.037,0,1))
    this.fingers=this.closure=clamp(aim,this.closure-dt*10.2,this.closure+dt*8.34)
  }
  curl(rest:number){
    return lerp(lerp(rest,.052,smoothstep(this.reach,.01,.693)),1,this.fingers)
  }
  press(aperture:number[],parent:Quaternion,hand:Quaternion){
    this.pads=0
    const grip=this.grip
    if(!grip?.fit||this.fingers<=0)return
    relative.multiplyQuaternions(parent,hand).invert()
    const f=this.fingers
    // Temporarily lift the silicone pads from the lips as the fingers
    // wrap. At full grip only the measured contact pressure remains.
    this.pads=Math.min(1,(grip.fit.pressure(aperture,grip.wide,relative)+1.38*(1-f))*f)
  }
  morph(weights:number[],curl:number){
    // Preserve the two original targets for free flight and cached
    // gloves. On approach, oppose the thumb before closing the fingers.
    const rail=weights.length>2?smoothstep(this.reach,.136,.642):0
    weights[0]=(1-Math.abs(2*curl-1))*(1-rail)
    weights[1]=lerp(Math.max(0,2*curl-1),this.fingers,rail)
    if(weights.length>2)weights[2]=rail*(1-this.fingers)
    if(weights.length>3)weights[3]=this.pads
  }
}
