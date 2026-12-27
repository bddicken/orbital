import {MathUtils,Quaternion,Vector3,type Group} from 'three'
import type {RailGrip} from '../flight/handrails'
import type {Pilot} from '../flight/pilot'

const {clamp,smoothstep}=MathUtils
const local=new Quaternion(),probe=new Vector3(),tip=new Vector3()
const shaft={point:new Vector3(),axis:new Vector3()}
const nearest=new Vector3(),span=new Vector3(),previous=new Vector3(),move=new Vector3()
const shell=new Vector3(),surface=new Vector3(),back=new Vector3(),correction=new Vector3()
// Overlapping spheres from the wrist ring to the fingertips.
const shape=[
  [0,0,-.019,.098],
  [0,0,-.116,.102],
  [-.017,-.023,-.195,.102],
  [0,-.026,-.263,.088],
]
const seated=.835

// Offsets are in the suit frame, in metres. A bar is an axis in that
// frame even when the underlying truss turns during a reach.
export class HandClearance {
  private shift=new Vector3()
  private free=1
  private guard=new Vector3()
  private center=new Vector3()
  private axis=new Vector3()
  constructor(private side:number){}
  reset(){this.free=1;this.shift.setScalar(0);this.guard.setScalar(0)}

  private locate(model:Group,pilot:Pilot,grip:RailGrip|undefined,palm:Vector3,wrist:Vector3,hand:Quaternion){
    local.copy(model.quaternion).invert()
    if(grip){
      this.center.copy(palm)
      this.axis.copy(grip.handAxis(this.side)).applyQuaternion(local)
      return true
    }
    // In free flight use the closest real shaft, including its ends.
    probe.set(0,-.022,-.151).applyQuaternion(hand).add(wrist).applyQuaternion(model.quaternion).add(model.position)
    if(!pilot.handrails.shaft(probe,.273,-.094,shaft))return false
    this.center.subVectors(shaft.point,model.position).applyQuaternion(local)
    this.axis.copy(shaft.axis).applyQuaternion(local)
    return true
  }

  avoid(model:Group,pilot:Pilot,grip:RailGrip|undefined,palm:Vector3,wrist:Vector3,hand:Quaternion,k:number,dt:number){
    const step=dt*1.77
    const held=k>.046?grip:undefined
    const byRail=k<seated&&this.locate(model,pilot,held,palm,wrist,hand)
    const guard=this.clearHull(model,pilot,wrist,hand,!!grip||byRail,dt)
    if(byRail||guard&&k<seated&&this.locate(model,pilot,held,palm,wrist,hand))this.slide(wrist,hand,k,step,dt)
    else this.shift.setLength(Math.max(0,this.shift.length()-step))
    wrist.add(this.shift)
    return guard||this.shift.lengthSq()>1e-10
  }

  // Give the shaft solver priority during a catch and release. Fade the
  // free hand back into contact with the hull over the next eighth second.
  private clearHull(model:Group,pilot:Pilot,wrist:Vector3,hand:Quaternion,reaching:boolean,dt:number){
    const {guard}=this
    if(reaching){
      this.free=0
      guard.setLength(Math.max(0,guard.length()-dt*1.32))
      wrist.add(guard)
      return guard.lengthSq()>1e-10
    }
    this.free=Math.min(1,this.free+dt*8)
    const strength=smoothstep(this.free,0,1)
    local.copy(model.quaternion).invert()
    back.copy(guard)
    guard.setLength(Math.max(0,guard.length()-.61*dt))
    for(let iter=0;iter<2;iter++){
      let moved=false
      for(const [x,y,z,r] of shape){
        shell.set(this.side*x,y,z).applyQuaternion(hand).add(wrist).add(guard)
          .applyQuaternion(model.quaternion).add(model.position)
        const radius=r*strength
        if(!pilot.hull.near(shell,radius,surface,true))continue
        const hit=correction.subVectors(shell,surface)
        const gap=hit.length()
        if(gap<1e-6)continue
        guard.addScaledVector(hit.applyQuaternion(local),(radius-gap)/gap)
        moved=true
      }
      if(!moved)break
    }
    guard.clampLength(0,.218*strength).sub(back).clampLength(0,dt*2.6).add(back)
    wrist.add(guard)
    return guard.lengthSq()>1e-10
  }

  // Project a capsule spanning cuff to fingers onto the section normal
  // to the bar. Include the extended thumb on its side of the palm.
  private slide(wrist:Vector3,hand:Quaternion,k:number,step:number,dt:number){
    const {axis,center,shift}=this
    const a=nearest.set(0,0,-.093).applyQuaternion(hand).add(wrist).sub(center).projectOnPlane(axis)
    span.set(0,-.044,-.178).applyQuaternion(hand).projectOnPlane(axis)
    const lengthSq=Math.max(1e-10,span.lengthSq())
    const u=clamp(-a.dot(span)/lengthSq,0,1)
    a.addScaledVector(span,u)
    const distance=a.length()
    tip.set(-.069*this.side,-.104,-.177).applyQuaternion(hand).add(wrist).sub(center)
    const support=distance-tip.dot(a)/Math.max(distance,.0001)
    const radius=Math.max(.103,support+.048)*(1-smoothstep(k,.68,seated))
    previous.copy(shift)
    move.copy(a).setLength(Math.max(0,radius-distance))
    shift.add(move.sub(shift).clampLength(0,step))
    if(shift.lengthSq()<1e-12)return
    // Approaching from behind the rail can pin the palm on the wrong
    // side. Slide toward the cuff along the tangent until the tips clear.
    if(k>.12&&shift.lengthSq()>.092**2){
      const stuck=smoothstep(shift.length(),.092,.193)
      const tangent=tip.set(0,0,1).applyQuaternion(hand).projectOnPlane(axis)
      tangent.addScaledVector(shift,-Math.max(0,tangent.dot(shift))/Math.max(1e-8,shift.lengthSq()))
      shift.addScaledVector(tangent,dt*2.57*stuck)
    }

    // Slide around the edge instead of reversing the offset when the
    // uncorrected wrist crosses the bar. Recheck the closest point.
    const end=probe.copy(shift).projectOnPlane(axis).add(a)
    const t=clamp(u-end.dot(span)/lengthSq,0,1)
    end.addScaledVector(span,t-u)
    if(end.lengthSq()<radius*radius)shift.add(end.setLength(radius-end.length()))
    // A resting hand can switch to the adjacent bar before the reach
    // starts. Bound this change independently of the contact response.
    if(k<.12)shift.sub(previous).clampLength(0,dt*3.33).add(previous)
  }

  // The final wrist roll can bring the thumb across the flange after
  // the palm is clear. Use the opposed thumb joint at this stage.
  oppose(wrist:Vector3,hand:Quaternion,k:number){
    if(k>=seated||k<=.2)return false
    tip.set(-.062*this.side,-.096,-.174).applyQuaternion(hand).add(wrist).sub(this.center).projectOnPlane(this.axis)
    const correction=.047-tip.length()
    if(correction<=0)return false
    wrist.add(tip.setLength(correction))
    return true
  }
}
