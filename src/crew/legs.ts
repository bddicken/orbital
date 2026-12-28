import {Euler,MathUtils,Quaternion,Vector3} from 'three'
import type {FlightSpace} from '../flight/clearance'
import type {LegPose} from './pose'
import type {CrewRig} from './rig'

const {clamp}=MathUtils

// Extra hip, knee, ankle and abduction angles, in radians. Try movements
// of the toes first, then bending or closing a knee, then a full tuck.
// Each candidate uses the actor's true bone lengths and joint limits.
type Change=[number,number,number,number]
const changes:Change[]=[
  [0,0,0,0],[0,0,.29,0],[0,0,-.39,0],
  [.092,.052,.12,0],[-.117,.063,0,0],[0,0,0,-.13],[0,0,0,.18],
  [0,.23,.14,0],[.093,-.23,-.1,0],[-.226,.38,.083,0],
  [.195,.06,.16,-.089],[.32,-.173,.13,-.087],
  [-.293,-.077,-.11,0],[-.296,.521,.27,-.13],
  [0,.535,.13,.177],[0,-.446,-.084,.07],
  [-.322,.012,0,-.125],[-.309,.496,.105,.311],[.386,.135,.24,.07],
  [-.526,.44,.022,-.13],[-.5,.25,-.147,.17],[.18,-.47,-.24,-.122],
  // Try the lift without closing the knees first. The two legs search
  // independently and can otherwise both choose the same strip of space.
  [.097,.8,.18,0],[.097,.8,.18,-.093],[-.483,.926,.069,-.038],
  [-.574,1.24,-.159,.18],[-.682,.918,.23,.485],[-.62,.04,-.141,.022],
  [-.876,.733,.13,-.036],[-.945,1.36,-.143,-.033],
  [-1.12,1.872,.017,.08],[-1.26,1.948,.032,.495],
]
// When turning in a confined space the feet can swing towards
// the chest or behind the pelvis while one knee slips outboard.
const fullTuck=changes.length
for(const bend of [-1.54,-1.02,-.63,-.28,.02,.465])
  for(const knee of [-.31,.48,1.21,1.88,2.37])
    for(const roll of [0,-.18,.1,.45])changes.push([bend,knee,-.15,roll])

const x=new Vector3(1,0,0),y=new Vector3(0,1,0),z=new Vector3(0,0,1),costWeights=new Vector3(1,.625,.55)
const hip=new Vector3(),knee=new Vector3(),ankle=new Vector3(),toe=new Vector3()
const pelvis=new Quaternion(),swing=new Quaternion(),link=new Quaternion(),offset=new Quaternion()
const baseKnee=new Euler(),baseAnkle=new Euler(),testAnkle=new Euler()
const found=new Vector3(),best=new Vector3()
const nextHip=new Vector3(),nextPelvis=new Quaternion()

/** A knee can touch a bulkhead when both endpoints of the leg are in free
 * space. Resolve the connected thigh, shin and foot as a single chain. */
export class LegClearance {
  private angles=new Vector3()
  private previousHip=new Vector3()
  private previousPelvis=new Quaternion()
  private thigh=new Quaternion()
  private shin=new Quaternion()
  private ankle=new Quaternion()
  private lateral=0
  private choice=0
  private hold=0
  reset(){
    this.angles.setScalar(0)
    this.lateral=this.choice=this.hold=0
  }

  solve(rig:CrewRig,i:number,leg:LegPose,space:FlightSpace,dt:number,wake:boolean){
    const limb=rig.limbs[i],sign=i?-1:1
    const pivot=rig.bones.pelvis
    rig.world(limb.thigh,hip)
    pelvis.multiplyQuaternions(rig.model.quaternion,pivot.quaternion)
    // Anticipate the sweep of the foot as the torso rotates. Keeping
    // one clear solution for both instants lets the knee start moving
    // before a sock would touch the lip.
    const ahead=wake?0:.102/Math.max(.008,dt)
    nextHip.subVectors(hip,this.previousHip).multiplyScalar(ahead).clampLength(0,.284)
    const moving=!wake&&(nextHip.lengthSq()>.024**2||this.previousPelvis.angleTo(pelvis)*ahead>.03)
    nextHip.add(hip)
    if(moving)nextPelvis.copy(this.previousPelvis).slerp(pelvis,1+ahead)
    this.previousHip.copy(hip)
    this.previousPelvis.copy(pelvis)
    const reference=leg.hip
    baseKnee.setFromQuaternion(leg.knee)
    baseAnkle.setFromQuaternion(leg.foot)
    const thigh=(bend:number,lateral:number)=>{
      const flex=clamp(reference.x+bend,-2.104,.285)
      const spread=sign*clamp(reference.z*sign+lateral,-.218,.66)
      return swing.setFromAxisAngle(y,reference.y)
        .multiply(offset.setFromAxisAngle(x,flex))
        .multiply(offset.setFromAxisAngle(z,spread))
    }
    const fold=(value:number)=>clamp(baseKnee.x+value,.056,2.515)
    const point=(value:number)=>clamp(baseAnkle.x+value,-.206,1.183)
    const evaluate=(id:number,margin:number)=>{
      const [bend,curl,pitch,roll]=changes[id]
      const now=available(bend,curl,pitch,roll,margin)
      if(now<3||!moving)return now
      return available(bend,curl,pitch,roll,.009,nextHip,nextPelvis)===3?3:2.5
    }
    const available=(bend:number,curl:number,pitch:number,roll:number,margin:number,start=hip,rotation=pelvis)=>{
      link.multiplyQuaternions(rotation,thigh(bend,roll))
      knee.copy(limb.knee.position).applyQuaternion(link).add(start)
      if(!space.free(start,knee,.106+margin))return 0
      link.multiply(offset.setFromAxisAngle(x,fold(curl)))
      ankle.copy(limb.foot.position).applyQuaternion(link).add(knee)
      if(!space.free(knee,ankle,.082+margin))return 1
      link.multiply(offset.setFromEuler(testAnkle.set(point(pitch),baseAnkle.y,baseAnkle.z)))
      toe.set(0,-.058,.188).applyQuaternion(link).add(ankle)
      if(!space.free(ankle,toe,.062+margin))return 2
      return 3
    }
    let pick=this.choice
    this.hold-=dt
    if(!(pick&&this.hold>0&&evaluate(pick,.005)===3)){
      const block=evaluate(0,.044)
      if(block===3)pick=0
      else if(!pick||evaluate(pick,.008)!==3){
        let score=block,penalty=0
        pick=0
        for(let k=1;k<changes.length;k++){
          const [bend,curl,pitch,roll]=changes[k]
          // No ankle-only motion can free a knee.
          if(block<2&&bend===0&&roll===0&&(block===0||curl===0))continue
          const cost=found.set(bend,curl*.625,pitch*.55).lengthSq()+roll*roll*1.63
            +.93*found.distanceToSquared(best.copy(this.angles).multiply(costWeights))
            +1.7*(this.lateral-roll)**2
          if(score===3&&cost>=penalty)continue
          const clear=evaluate(k,.006)
          if(clear>score||(clear===score&&cost<penalty)){
            score=clear;penalty=cost;pick=k
          }
          if(score===3&&k>8&&(penalty<.25||k>=fullTuck))break
        }
        this.hold=.22
      }
    }
    this.choice=pick
    const [bend,curl,pitch,roll]=changes[pick]
    const fraction=wake?1:1-Math.exp(-dt*(pick?24:7))
    this.angles.lerp(found.set(bend,curl,pitch),fraction)
    this.lateral+=(roll-this.lateral)*fraction
    if(!wake&&available(this.angles.x,this.angles.y,this.angles.z,this.lateral,0)<3){
      for(let i=1;i<=5;i++){
        const t=i*.2
        best.copy(this.angles).lerp(found,t)
        const rollNow=this.lateral+(roll-this.lateral)*t
        if(available(best.x,best.y,best.z,rollNow,.003)===3){
          this.angles.copy(best)
          this.lateral=rollNow
          break
        }
      }
    }
    leg.thigh.copy(thigh(this.angles.x,this.lateral))
    leg.knee.setFromAxisAngle(x,fold(this.angles.y))
    leg.foot.setFromEuler(baseAnkle.set(point(this.angles.z),baseAnkle.y,baseAnkle.z))
    if(wake){
      this.thigh.copy(leg.thigh)
      this.shin.copy(leg.knee)
      this.ankle.copy(leg.foot)
    }else{
      leg.thigh.copy(this.thigh.rotateTowards(leg.thigh,7.2*dt))
      leg.knee.copy(this.shin.rotateTowards(leg.knee,8.5*dt))
      leg.foot.copy(this.ankle.rotateTowards(leg.foot,6.5*dt))
    }
  }
}

