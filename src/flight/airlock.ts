import {MathUtils,Matrix4,Quaternion,Vector3} from 'three'
import {questOrigin,questMouth} from '../station/quest'
import type {Hull} from './collision'

const {smoothstep}=MathUtils
const at=(y:number,z:number,x=0)=>new Vector3(questOrigin.x+x,questOrigin.y+y,questOrigin.z+z)
const home=at(.156,-.049)
const working=at(.085,-.206,.024)
const pulling=at(.114,-.048,.019)
const reach=1.18,turn=1.68,transfer=1.31,cycle=reach+turn+transfer
// Retreat above the swept top edge without drifting toward the sill.
const back=at(.438,-.122)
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
  readonly room='crewlock'
  readonly side=0
  readonly duration:number
  readonly position=new Vector3()
  readonly attitude=new Quaternion()
  private start:Vector3
  private rotation:Quaternion
  private align:number
  elapsed=0
  pressure=0
  cover=0
  lever=0
  grip=0
  pull=0
  hands=0
  field=0
  zoom=1
  get outside(){return this.position.y<questMouth.y-.017}
  get finished(){return this.elapsed>=this.duration}
  constructor(readonly outbound:boolean,eye:Vector3,rotation:Quaternion,private initialZoom=1){
    // A keyboard departure can start at the other end of the lock,
    // even facing the tunnel. Settle at the hatch before reaching.
    this.align=outbound?Math.max(eye.distanceTo(home),.57*rotation.angleTo(lookHome)):0
    this.duration=this.align+cycle+(outbound?6.57:7.84)
    this.start=eye.clone()
    this.rotation=rotation.clone()
    this.sample(0)
  }
  sample(elapsed:number){
    this.elapsed=elapsed
    const t=elapsed-this.align,end=this.duration-this.align
    const blend=(a:number,b:number)=>smoothstep(t,a,b)
    const interval=(a:number,b:number,c:number,d:number)=>blend(a,b)-blend(c,d)
    this.zoom=MathUtils.lerp(this.initialZoom,1,smoothstep(elapsed,0,Math.max(.65,this.align)))
    const eye=this.position.copy(this.start)
    const q=this.attitude.copy(this.rotation)
    if(this.align){
      const atHatch=smoothstep(elapsed,0,this.align)
      eye.lerp(home,atHatch)
      q.slerp(lookHome,atHatch)
    }
    // Reverse the same reach, grasp, turn and release on the way in.
    // Keep the eye within arm's reach until the knob is free again.
    const crankTime=this.outbound?t:end-t
    this.lever=smoothstep(crankTime,reach,reach+turn)
    this.grip=MathUtils.clamp(Math.min(crankTime/reach,(cycle-crankTime)/transfer),0,1)
    this.pull=MathUtils.clamp(Math.min((crankTime-reach-turn)/transfer,(cycle+.96-crankTime)/.666),0,1)
    if(this.outbound){
      // The pressure leaf stays open behind the blanket during EVA.
      // Only the thermal cover closes after the crew has cleared it.
      this.pressure=blend(cycle,cycle+1.43)
      this.cover=interval(cycle+1.48,cycle+2.87,cycle+4.49,cycle+5.55)
      eye.lerp(working,blend(0,.7)).lerp(pulling,blend(cycle-1.17,cycle-.17))
        .lerp(back,blend(cycle-.13,cycle+.7))
        .lerp(standby,blend(cycle+2.18,cycle+5.58)).lerp(space,blend(cycle+4.23,end))
      q.slerp(lookOut,blend(0,.7)).slerp(lookEarth,blend(cycle+3.84,end))
      this.hands=blend(cycle+4.15,cycle+5.27)
    }else{
      // Pull the blanket shut from inside, seat the pressure hatch,
      // then drive the six latches home with the high-side crank.
      this.cover=interval(2,3.2,5.21,6.38)
      this.pressure=1-blend(6.43,7.84)
      eye.lerp(standby,blend(0,3.32)).lerp(back,blend(2.69,5.7))
        .lerp(pulling,blend(7.14,7.97)).lerp(working,blend(8.01,9.01)).lerp(home,blend(end-.7,end))
      q.slerp(lookIn,blend(0,2.51)).slerp(lookForward,blend(3.66,5.2))
        .slerp(lookHome,blend(4.98,6.61))
      this.hands=1-blend(1.51,3.37)
    }
    this.field=smoothstep(questMouth.y-eye.y,-.66,.9)
    return this
  }
}
