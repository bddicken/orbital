import {Euler,MathUtils,Quaternion,Vector3,type Bone} from 'three'
import type {Pilot} from '../flight/pilot'
import type {Balance} from './emu-balance'

const {damp,clamp}=MathUtils
const {sin,cos}=Math
const hip=new Vector3(),knee=new Vector3(),heel=new Vector3(),toe=new Vector3()
const basis=new Quaternion(),link=new Quaternion(),joint=new Quaternion()
const hipAngle=new Euler(0,0,0,'ZXY'),kneeAngle=new Euler(),change=new Vector3()
const toClip=new Vector3(),along=new Vector3(),axis=new Vector3(),bendAway=new Quaternion()
export const waistClip=new Vector3(-.217,-.109,-.215)

// Changes to hip flexion, knee flexion and abduction in the pressure
// garment. Each boot can brace independently against nearby hardware.
const motions=[
  [0,0,0],[0,.16,0],[0,-.22,0],[.119,0,0],[-.125,0,0],
  [0,0,-.126],[0,0,.173],[-.074,.195,.107],[.159,-.082,.084],
  [.25,.17,-.15],[0,.39,0],[-.237,.145,-.149],[-.21,.17,.181],
  [.243,-.22,0],[0,-.329,.287],[0,.336,.294],
  [-.301,.332,0],[-.217,.618,.03],[.422,-.212,.026],
  [.357,.138,.301],[-.416,-.116,.278],[.538,-.057,-.2],
  [-.379,.511,.273],[.327,.636,.313],[.68,.325,.267],
  [-.626,.198,.136],[.777,-.287,.132],[-.48,.751,.319],
] as const

export class PressureLeg {
  readonly hip:Bone
  readonly knee:Bone
  readonly ankle:Bone
  private tuck=0
  private correction=new Vector3()
  private choice=0
  private hold=0
  constructor(bones:Record<string,Bone>,private side:number){
    const k=side>0?'R':'L'
    this.hip=bones['Hip'+k]
    this.knee=bones['Knee'+k]
    this.ankle=bones['Ankle'+k]
  }

  pose(balance:Balance,pilot:Pilot,dt:number,first:boolean){
    const {side:s}=this
    if(first||pilot.ride){
      this.choice=this.hold=this.tuck=0
      this.correction.setScalar(0)
    }
    if(pilot.ride){
      // The foot restraint carries both boots at their bind positions.
      this.hip.quaternion.identity()
      this.knee.quaternion.identity()
      this.ankle.quaternion.identity()
      return
    }
    const t=balance.clock*.853+1.53*s
    this.tuck=first?balance.tuck:damp(this.tuck,balance.tuck,9.97,dt)
    const {lag,turn}=pilot.evaMotion
    const loose=(1.-.6*this.tuck)*(1.-.74*balance.gripBlend)
    const lift=.181+.117*s+.073*sin(t*.76)+.223*balance.speed+.398*this.tuck
      +loose*(-1.27*lag.z+.043*turn.x-.036*s*turn.y)
    const angle=.152+.059*cos(t*.73)+.067*s+.084*balance.speed+.16*this.tuck
      +loose*s*(1.32*lag.x-.038*turn.z)
    const bend=.313+.088*sin(t*.911)+.172*s+.264*balance.speed+.611*this.tuck
      +loose*(1.47*lag.y+.044*Math.abs(turn.y))
    this.ankle.rotation.set(-.157-.141*balance.speed+.054*cos(t)-loose*lag.z,
      s*.052-.059*loose*turn.y,s*.049-.043*loose*turn.z,'YXZ')
    const axes=(x:number,y:number,z:number)=>{
      hipAngle.set(clamp(lift+x,-.424,1.104),-.11*s,clamp(angle+z,-.019,.571)*s)
      kneeAngle.set(-clamp(bend+y,-.101,1.317),.037*s,0)
      joint.setFromEuler(hipAngle)
      // The safety hook projects forward of the left hip. As the leg
      // folds, keep the thigh outside it during both the clearance
      // search and the subsequent interpolation into that pose.
      if(s<0){
        toClip.subVectors(waistClip,this.hip.position)
        along.copy(this.knee.position).normalize().applyQuaternion(joint)
        const limit=Math.sqrt(Math.max(0,toClip.lengthSq()-.158**2))
        const dot=toClip.dot(along)
        if(dot>limit){
          axis.crossVectors(toClip,along)
          const turn=Math.atan2(.158,limit)-Math.atan2(axis.length(),dot)
          if(axis.lengthSq()<1e-10)axis.set(1,0,0)
          joint.premultiply(bendAway.setFromAxisAngle(axis.normalize(),turn))
        }
      }
    }
    let best=0
    if(balance.nearby){
      const waist=this.hip.parent!
      basis.setFromRotationMatrix(waist.matrixWorld)
      hip.copy(this.hip.position).applyMatrix4(waist.matrixWorld)
      const {hull}=pilot
      const test=(id:number,margin:number)=>{
        const [x,y,z]=motions[id]
        axes(x,y,z)
        link.multiplyQuaternions(basis,joint)
        knee.copy(this.knee.position).applyQuaternion(link).add(hip)
        if(hull.obstruction(hip,knee,.134+margin))return 0
        link.multiply(joint.setFromEuler(kneeAngle))
        heel.copy(this.ankle.position).applyQuaternion(link).add(knee)
        if(hull.obstruction(knee,heel,.119+margin))return 1
        link.multiply(this.ankle.quaternion)
        toe.set(0,-.091,-.157).applyQuaternion(link).add(heel)
        heel.add(change.set(0,-.055,.046).applyQuaternion(link))
        return hull.obstruction(heel,toe,.118+margin)?2:3
      }
      this.hold-=dt
      const chosen=this.choice
      if(chosen&&this.hold>0&&test(chosen,0)===3)best=chosen
      else{
        const initial=test(0,.021)
        if(initial<3){
          if(chosen&&test(chosen,.005)===3)best=chosen
          else{
            let score=initial,cost=0
            for(let i=1;i<motions.length;i++){
              const [x,y,z]=motions[i]
              if(initial===0&&!x&&!z)continue
              const effort=x*x+y*y*.46+z*z*1.45+.827*change.set(x,y,z).distanceToSquared(this.correction)
              if(score===3&&effort>=cost)continue
              const clear=test(i,.008)
              if(clear>score||clear===score&&effort<cost){
                best=i;cost=effort;score=clear
              }
              if(i>8&&score===3&&cost<.183)break
            }
            this.hold=.28
          }
        }
      }
    }
    this.choice=best
    this.correction.lerp(change.fromArray(motions[best]),first?1:1-Math.exp(-dt*(best?18:5.68)))
    axes(this.correction.x,this.correction.y,this.correction.z)
    this.hip.quaternion.copy(joint)
    this.knee.rotation.copy(kneeAngle)
  }
}
