import {MathUtils,Quaternion,Vector3} from 'three'
import type {Profile} from './profile'
import type {Pilot} from './pilot'
import type {FlightSpace} from './clearance'

const waist=new Vector3(),bar=new Vector3()
const from=new Vector3(),to=new Vector3(),step=new Vector3()
const arc=new Quaternion(),turn=new Quaternion()
const acceleration=32

// Alternate clear views can be on opposite sides of the helmet. Limit
// the change of velocity and swing around the pilot instead of cutting
// straight through the visor. Collision checks still get the final say.
export class EvaBoom {
  private velocity=new Vector3()
  reset(){this.velocity.setScalar(0)}

  guide(end:Vector3,start:Vector3,move:Vector3,goal:Vector3,eye:Vector3,offset:Vector3,dt:number){
    step.copy(this.velocity).multiplyScalar(dt)
    end.copy(move).sub(step).clampLength(0,acceleration*dt*dt).add(step).add(start)
    const distance=offset.length()
    if(distance<.16)return
    to.subVectors(end,eye)
    const r=to.length()
    const length=Math.max(r,Math.min(.845,distance,eye.distanceTo(goal)))
    const angle=offset.angleTo(to),limit=2.42*dt
    if(angle>limit&&r>1e-6){
      from.copy(offset).normalize()
      arc.setFromUnitVectors(from,to.normalize())
      turn.identity().slerp(arc,limit/angle)
      end.copy(eye).addScaledVector(from.applyQuaternion(turn),length)
    }else if(length>r){
      if(r<1e-6)to.copy(offset)
      end.copy(eye).add(to.setLength(length))
    }
  }
  retreat(offset:Vector3,dt:number){
    const radial=offset.dot(this.velocity)/Math.max(.001,offset.length())
    return dt*Math.max(.84,acceleration*dt-radial)
  }
  // A collision correction during an orbit around the suit can reverse
  // the boom in one frame. Ease into the correction only when both the
  // new sightline and the sweep from the previous lens are still clear.
  stabilize(start:Vector3,end:Vector3,eye:Vector3,body:Profile,space:FlightSpace,radius:number,dt:number){
    step.copy(this.velocity).multiplyScalar(dt)
    from.subVectors(end,start).sub(step)
    const limit=42*dt*dt
    if(from.lengthSq()<=limit*limit)return
    to.copy(start).add(step).add(from.clampLength(0,limit))
    const safe=(p:Vector3)=>body.gap(p)>.126&&p.distanceToSquared(eye)>.36**2&&
      space.free(eye,p,radius*.731)&&space.free(start,p,radius*.6)
    if(safe(to))end.copy(to)
    else{
      for(const w of [.33,.67]){
        from.lerpVectors(to,end,w)
        if(safe(from)){end.copy(from);break}
      }
    }
  }
  settle(start:Vector3,end:Vector3,maxSpeed:number,dt:number){
    if(dt>0)this.velocity.subVectors(end,start).divideScalar(dt).clampLength(0,maxSpeed)
  }
}

// A beam between the lens and chest can hide the work even when the
// ray to the eyes is clear. Only score candidates that can still win.
export function evaOcclusion(lens:Vector3,pilot:Pilot,space:FlightSpace,body:Profile,gap:number){
  let loss=.66*(1-MathUtils.smoothstep(gap,.136,.58))
  if(!space.free(body.center,lens,.089))loss+=.388
  waist.lerpVectors(body.head,body.center,1.78)
  if(!space.free(waist,lens,.065))loss+=.151
  if(pilot.grip){
    // Stop in front of the shaft, avoiding a hit on the handrail itself.
    bar.copy(pilot.grip.offset).setLength(.091).add(pilot.grip.point)
    if(!space.free(bar,lens,.042))loss+=.331
  }
  return loss
}
