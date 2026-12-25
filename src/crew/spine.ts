import {Quaternion, Vector3} from 'three'
import type {FlightSpace} from '../flight/clearance'
import type {CrewRig} from './rig'

const reference=new Vector3(),preferred=new Vector3(),point=new Vector3(),earlier=new Vector3()
const tangent=new Vector3(),side=new Vector3(),sample=new Vector3(),choice=new Vector3()
const previous=new Vector3(),limit=new Vector3(),fitted=new Vector3()
const aligned=new Quaternion(),inverse=new Quaternion()
const ring=Array.from({length:10},(_,i)=>{
  const a=i*.2*Math.PI
  return [Math.cos(a),Math.sin(a)]
})

/** Project the pelvis onto the sphere centred at the eyes. A simple
 * contact push shortens the torso and then stretches it straight back
 * through the wall. Instead search along the sphere for the closest
 * reachable posture, with a bias toward the previously clear direction. */
export class SpineClearance {
  private anchor=new Vector3()
  private direction=new Vector3()
  private orientation=new Quaternion()
  private pose=new Quaternion()

  solve(rig:CrewRig,eye:Vector3,space:FlightSpace,dt:number,wake:boolean){
    rig.world(rig.bones.pelvis,preferred)
    const length=reference.subVectors(preferred,eye).length()
    reference.divideScalar(length)
    previous.copy(wake?reference:this.direction)
    earlier.subVectors(this.anchor,eye).normalize()
    choice.copy(reference)
    const clear=(dir:Vector3,r:number,extra=0)=>{
      point.copy(eye).addScaledVector(dir,length+extra)
      return space.free(eye,point,r)
    }
    // Check the caudal end too. A few centimetres of lead let the flyer
    // bend away from a hatch lip before getting to the actual surface.
    const open=clear(reference,.202,.084)
    if(!open){
      let cost=Infinity
      const test=(candidate:Vector3,extra=0)=>{
        const loss=candidate.distanceToSquared(reference)+
          .61*candidate.distanceToSquared(previous)+extra
        if(loss>=cost)return
        if(!clear(candidate,.185,.029))return
        const score=loss+(clear(candidate,.196,.104)?0:.108)
        if(score<cost){
          choice.copy(candidate)
          cost=score
        }
      }
      test(previous)
      if(!wake)test(earlier)
      point.copy(preferred)
      space.push(eye,point,.216)
      sample.subVectors(point,eye).normalize()
      test(sample)
      // Steer along the plane of contact. Test both sides so a hatch
      // edge sliding from shoulder to hip does not trap the torso.
      tangent.copy(sample).addScaledVector(reference,-sample.dot(reference))
      if(tangent.lengthSq()<.001){
        tangent.set(0,1,0).applyQuaternion(rig.model.quaternion)
        tangent.addScaledVector(reference,-tangent.dot(reference))
        if(tangent.lengthSq()<.001)tangent.set(1,0,0).applyQuaternion(rig.model.quaternion)
      }
      tangent.normalize()
      side.crossVectors(reference,tangent).normalize()
      for(const angle of [.124,.287,.512,.781,1.11,1.43]){
        const c=Math.cos(angle),s=Math.sin(angle)
        if(2-2*c>cost)break
        for(const [u,v] of ring){
          sample.copy(reference).multiplyScalar(c).addScaledVector(tangent,s*u).addScaledVector(side,s*v)
          test(sample)
        }
      }
    }
    // Let clothing clear a corner before unwinding the compensating tilt.
    const rate=open?8.47:14.8
    fitted.lerpVectors(previous,choice,wake?1:1-Math.exp(-rate*dt)).normalize()
    if(!clear(fitted,.172)){
      for(let i=1;i<=5;i++){
        limit.lerpVectors(fitted,choice,i*.2).normalize()
        if(clear(limit,.171)){
          fitted.copy(limit)
          break
        }
      }
    }
    this.pose.setFromUnitVectors(reference,fitted)
    aligned.copy(rig.model.quaternion).premultiply(this.pose)
    // A different clear solution can be on the far side of the hatch.
    // Limit the angular rate of the entire torso, including the change
    // in bank when two successive pelvis directions nearly oppose.
    if(wake)this.orientation.copy(aligned)
    else this.orientation.rotateTowards(aligned,dt*4.74)
    inverse.copy(rig.model.quaternion).invert()
    this.direction.copy(reference).applyQuaternion(inverse).applyQuaternion(this.orientation)
    this.anchor.copy(eye).addScaledVector(this.direction,length)
    rig.place(eye,this.orientation)
  }
}

