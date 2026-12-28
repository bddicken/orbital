import {Euler,MathUtils,Quaternion,Vector3} from 'three'
import {SuitFit} from './emu-fit'
import type {Pilot} from '../flight/pilot'

const direction=new Vector3(),outward=new Vector3(),step=new Vector3()
const offset=new Vector3(),normal=new Vector3(),axle=new Vector3()
const turn=new Quaternion(),facing=new Quaternion(),target=new Quaternion(),relative=new Quaternion(),angles=new Euler()
const {clamp,damp,smoothstep}=MathUtils

// Circumscribed sections of the pack, hard upper torso and mini-workstation,
// measured from the helmet eye. The head has its own continuous collision
// check in Pilot.move. Points are swung about the eye without scaling.
const volumes=[
  [0,-.648,.147,.235],[0,-.524,-.171,.167],
  [-.134,-.667,.405,.171],[.134,-.667,.405,.171],
  [-.114,-.153,.416,.168],[.114,-.153,.416,.168],
  [-.276,-.267,.108,.126],[.276,-.267,.108,.126],
  [0,-.086,.011,.256],
] as const

export const flightEye=new Vector3(0,1.582,-.114)
export const packPoint=new Vector3(0,-.305,.383)

export class Balance {
  speed=0
  clock=0
  tuck=0
  nearby=false
  readonly pose=new Quaternion()
  private readonly fit=new SuitFit()
  private bank=0
  private phase=0
  private drift=0
  private sight=new Vector3()

  // A quick swipe can outrun the shoulders. Keep the sightline in the
  // helmet opening as the body follows, leaving room to read the timer
  // below the visor. Only swing the suit, never twist it with head roll.
  private followLook(look:Vector3){
    direction.copy(look).applyQuaternion(relative.copy(this.pose).invert())
    if(direction.z<-.75)return
    axle.set(direction.y,-direction.x,0)
    const sine=axle.length()
    if(sine<1e-6)axle.set(0,1,0)
    else axle.divideScalar(sine)
    const swing=Math.atan2(sine,-direction.z)
    const limit=1.22-.21*axle.x*axle.x
    if(swing<=limit-.27)return
    // Ease into the stop. A release or a change of hull clearance can
    // leave a large error with a stationary eye. Never snap to catch up.
    const travel=this.sight.angleTo(look)
    const extra=Math.max(swing-limit,.5*travel*smoothstep(swing,limit-.27,limit))
    this.pose.multiply(turn.setFromAxisAngle(axle,Math.min(extra,travel)))
  }

  private clear(pilot:Pilot,q:Quaternion){
    const at=pilot.position
    const surface=pilot.hull.near(at,1.96)
    this.nearby=!!surface
    this.tuck=0
    if(!surface)return
    const distance=outward.subVectors(surface,at).length()
    if(distance>.0001)outward.divideScalar(distance)
    // At a horizontal handrail use the station surface below the bar,
    // not a plane tangent to the bar itself.
    if(distance<1.2){
      for(let iter=0;iter<3;iter++){
        let correction=0
        for(const [x,y,z,r] of volumes){
          offset.set(x,y,z).applyQuaternion(q)
          const amount=offset.dot(outward)+r+.036-distance
          if(amount<.002||offset.lengthSq()<.002)continue
          const a=offset.angleTo(outward)
          const dest=Math.acos(clamp((distance-r-.04)/offset.length(),-1,1))
          if(dest-a<=correction)continue
          normal.crossVectors(outward,offset)
          if(normal.lengthSq()<.00001)normal.set(1,0,0).applyQuaternion(q)
          axle.copy(normal).normalize()
          correction=dest-a
        }
        if(correction<.002)break
        q.premultiply(turn.setFromAxisAngle(axle,Math.min(.547,correction)))
      }
    }
    // Estimate clearance at the boots before the knees reach a wall.
    offset.set(0,-1.492,.097).applyQuaternion(q)
    const foot=offset.dot(outward)
    this.tuck=smoothstep(foot-distance,-.299,.324)
  }

  align(pilot:Pilot,dt:number,wake:boolean){
    this.clock+=dt
    const t=this.clock
    const ride=pilot.ride
    const {effort,turn:spin,lag}=pilot.evaMotion
    const speed=.27*smoothstep(pilot.velocity.length(),.035,3.5)+.73*effort
    direction.copy(pilot.velocity).applyQuaternion(relative.copy(pilot.attitude).invert())
    const lean=clamp(-direction.z*.061+lag.z*4.49+spin.x*.046,-.61,.73)
    const roll=clamp(-direction.x*.054+lag.x*1.87-spin.z*.048,-.321,.321)
    this.drift=wake?lean:damp(this.drift,lean,3.54,dt)
    this.bank=wake?roll:damp(this.bank,roll,4.12,dt)
    this.speed=wake?speed:damp(this.speed,speed,3.64,dt)
    this.phase=wake?Number(!!pilot.grip):damp(this.phase,pilot.grip?1:0,6.5,dt)
    this.nearby=false
    if(ride){
      this.pose.copy(ride.arm.orientation).multiply(ride.bend)
      this.sight.set(0,0,-1).applyQuaternion(pilot.attitude)
      this.tuck=0
      return
    }
    if(pilot.grip){
      // Keep both shoulders facing the work even if the player turns
      // their head. Follow the orientation of a rotating handrail.
      target.copy(pilot.grip.facing)
      target.multiply(turn.setFromEuler(angles.set(.186-.73*lag.z,.025*Math.sin(.617*t),.012*Math.cos(.61*t))))
    }else{
      target.copy(pilot.attitude).multiply(turn.setFromEuler(angles.set(
        .042-.468*this.drift+.03*Math.sin(.738*t),.026*Math.sin(.572*t)-.032*spin.y,
        this.bank+.038*Math.sin(.667*t),'YXZ')))
    }
    facing.copy(target)
    this.clear(pilot,target)
    if(this.nearby)this.fit.place(pilot,target,facing,t,wake)
    if(wake)this.pose.copy(target)
    else{
      const difference=this.pose.angleTo(target)
      const speed=this.nearby?4.39:3.71
      // Keep the shoulders planted for the first part of release.
      // The safety correction below can still move the backpack clear.
      const unload=pilot.grip?dt:dt*(1-.95*MathUtils.smoothstep(this.phase,.59,.97))
      this.pose.rotateTowards(target,Math.min(speed*unload,difference*(1-Math.exp(-unload*10.81))))
      if(this.nearby&&difference>.017){
        // Preserve visual inertia through a turn, except for the part of
        // the lag that would push the pack across the adjacent surface.
        const d=step.subVectors(targetPoint(this.pose,pilot.position),pilot.position).dot(outward)
        const goal=offset.copy(packPoint).applyQuaternion(target).dot(outward)
        // The nearest surface may change from a wide panel to a narrow
        // stanchion. Its tangent plane must never turn the whole body in
        // a single frame, even if the preferred clearance pose changes.
        if(d>goal+.19)this.pose.rotateTowards(target,Math.min(1.46*dt,(d-goal-.19)*.57))
      }
    }
    step.set(0,0,-1).applyQuaternion(pilot.attitude)
    if(!wake&&!pilot.grip&&this.phase<.02&&(!this.nearby||facing.angleTo(target)<.08))this.followLook(step)
    this.sight.copy(step)
  }
  get gripBlend(){return this.phase}
}

function targetPoint(q:Quaternion,eye:Vector3){
  return offset.copy(packPoint).applyQuaternion(q).add(eye)
}
