import {MathUtils,Matrix4,Quaternion,Vector3} from 'three'
import {questOrigin,questMouth} from '../station/quest'
import type {Hull} from './collision'

const {smoothstep}=MathUtils
const at=(y:number,z:number,x=0)=>new Vector3(questOrigin.x+x,questOrigin.y+y,questOrigin.z+z)
const home=at(.156,-.049)
// Pull toward the equipment lock while the top edge of the leaf passes.
const back=at(.405,-.197)
const standby=at(-2.831,-.098)
const space=at(-3.354,-.792,.911)
const up=new Vector3(0,1,0)
const along=new Vector3(0,0,-1)
const orientation=(direction:Vector3,vertical:Vector3)=>new Quaternion()
  .setFromRotationMatrix(new Matrix4().lookAt(new Vector3(),direction,vertical))
const lookOut=orientation(new Vector3(0,-1,.061),along)
const lookHome=orientation(new Vector3(0,-1.156,.11),along)
const lookIn=orientation(new Vector3(0,1,.044),new Vector3(0,0,1))
const lookForward=orientation(along,up)
const lookEarth=orientation(new Vector3(.548,-.437,-.703),up)

export function approachClear(eye:Vector3,hull:Hull){
  return eye.y<questMouth.y-.18&&!hull.obstruction(eye,standby,.23)
}

// A short guided drift, in station coordinates. Real EVA preparations
// and pressure changes take much longer and are outside this experience.
// Retract before the leaf sweeps in, keep the eye off the hinge side
// through the angled sill and move clear of the blanket before it closes.
export class Passage {
  readonly duration:number
  readonly position=new Vector3()
  readonly attitude=new Quaternion()
  private start:Vector3
  private rotation:Quaternion
  elapsed=0
  pressure=0
  cover=0
  lever=0
  hands=0
  field=0
  zoom=1
  get outside(){return this.position.y<questMouth.y-.017}
  get finished(){return this.elapsed>=this.duration}
  constructor(readonly outbound:boolean,eye:Vector3,rotation:Quaternion,private initialZoom=1){
    this.duration=outbound?6.98:8.56
    this.start=eye.clone()
    this.rotation=rotation.clone()
    this.sample(0)
  }
  sample(t:number){
    this.elapsed=t
    const blend=(a:number,b:number)=>smoothstep(t,a,b)
    const interval=(a:number,b:number,c:number,d:number)=>blend(a,b)-blend(c,d)
    this.zoom=MathUtils.lerp(this.initialZoom,1,blend(0,1.1))
    const eye=this.position.copy(this.start)
    const q=this.attitude.copy(this.rotation)
    if(this.outbound){
      this.lever=interval(.37,1.02,6.26,6.96)
      this.pressure=interval(1.04,2.47,5.21,6.26)
      this.cover=interval(2.02,3.41,5.03,6.09)
      eye.lerp(back,blend(0,1.04)).lerp(standby,blend(2.72,6.12)).lerp(space,blend(4.77,6.98))
      q.slerp(lookOut,blend(0,1.22)).slerp(lookEarth,blend(4.38,6.98))
      this.hands=blend(4.69,5.81)
    }else{
      this.lever=interval(.33,1.08,7.62,8.32)
      this.pressure=interval(1.12,2.45,6.21,7.62)
      this.cover=interval(2.49,3.69,5.54,6.71)
      eye.lerp(standby,blend(0,2.69)).lerp(back,blend(3.13,6.14)).lerp(home,blend(7.51,8.56))
      q.slerp(lookIn,blend(0,2.78)).slerp(lookForward,blend(4.49,6.08))
        .slerp(lookHome,blend(6.08,7.94))
      this.hands=1-blend(1.94,3.85)
    }
    this.field=smoothstep(questMouth.y-eye.y,-.66,.9)
    return this
  }
}
