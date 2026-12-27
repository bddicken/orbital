import {MathUtils,Matrix4,Quaternion,Vector3} from 'three'
import {bodyRadius,modules,poiskHatchZ,poiskPorts} from '../station/layout'
import type {Hull} from './collision'

const {smoothstep,clamp}=MathUtils
const room=modules.poisk
const reach=1.12,turn=1.04,transfer=1.36,cycle=reach+turn+transfer
const withdraw=2.52,clear=cycle+withdraw
const normal=new Vector3(),origin=new Vector3(),matrix=new Matrix4()
const direction=(x:number,y:number,z:number,up=room.up)=>{
  normal.set(x,y,z).applyQuaternion(room.rotation)
  return new Quaternion().setFromRotationMatrix(matrix.lookAt(origin,normal,up))
}

function route(side:number){
  const at=(x:number,y:number,z:number)=>room.world(side*x,y,poiskHatchZ+z)
  return {
    side,
    home:at(.186,-.034,-side*.049),
    working:at(.291,.045,-side*.214),
    pull:at(.382,-.029,side*.047),
    back:at(-.313,-.112,.118),
    standby:at(2.198,0,0),
    space:at(3.369,-.55,1.143),
    // Midpoint of the clear stretch between two clamps on the fixed
    // hoop. Keep the hook off both of the moving rectangular handles.
    clip:at(1.256,-.659*Math.sin(.35),.659*Math.cos(.35)),
    face:direction(side,.038,side*.073),
    key:direction(side,.333,-side*.167),
    watch:direction(side,.01,-.125),
    through:direction(side,0,.039),
    along:direction(0,-1,0,room.axis),
    inward:direction(-side,0,0,room.axis),
    look:direction(-side,.245,-.441,room.axis),
  }
}
const routes=poiskPorts.map(({side})=>route(side))
const port=(side:number)=>routes[side>0?1:0]

// A distant map visit or a pilot behind an antenna need not have a
// direct path to the sill. Only guide a return along a clear approach.
export function poiskApproach(eye:Vector3,side:number,hull:Hull){
  const path=port(side)
  return normal.subVectors(eye,room.center).dot(room.across)*side>1.22&&
    !hull.obstruction(eye,path.standby,.225)
}

export function poiskDeparture(eye:Vector3,side:number,hull:Hull){
  return !hull.obstruction(eye,port(side).home,bodyRadius-.008)
}

// A detached plug has to clear the suit before forward drift starts.
// On return, the visitor crosses the sill first, turns, then draws the
// same door home. Preparation and changes of pressure are abbreviated.
export class PoiskPassage {
  readonly room='poisk'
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
  get outside(){return normal.subVectors(this.position,room.center).dot(room.across)*this.side>1.234}
  // A visitor can start from the Zvezda end of the bay. Leave room
  // for the helmet to clear the inboard port before fitting its plug.
  get isolated(){return !this.outbound||normal.subVectors(this.position,room.start).dot(room.axis)>.49}
  get finished(){return this.elapsed>=this.duration}
  get clip(){return port(this.side).clip}
  constructor(readonly outbound:boolean,readonly side:number,eye:Vector3,rotation:Quaternion,
    private initialZoom=1,private alreadyOpen=false){
    const p=port(side)
    this.align=outbound?Math.max(eye.distanceTo(p.home),.648*rotation.angleTo(p.face)):
      Math.max(alreadyOpen?1.44:2.92,.819*eye.distanceTo(p.standby),.73*rotation.angleTo(p.inward))
    this.duration=this.align+clear+(outbound?4.86:4.42)
    this.start=eye.clone()
    this.rotation=rotation.clone()
    this.sample(0)
  }
  sample(elapsed:number){
    this.elapsed=elapsed
    const p=port(this.side),t=elapsed-this.align
    const time=this.outbound?t:this.duration-elapsed
    const blend=(a:number,b:number)=>smoothstep(time,a,b)
    const approach=smoothstep(elapsed,0,Math.max(this.align,.001))
    this.zoom=MathUtils.lerp(this.initialZoom,1,smoothstep(elapsed,0,Math.max(.65,this.align)))
    this.lever=!this.outbound&&!this.alreadyOpen&&t<0?smoothstep(approach,0,.07):blend(reach,reach+turn)
    this.grip=clamp(Math.min(time/reach,(cycle-time)/transfer),0,1)
    this.pull=clamp(Math.min((time-reach-turn)/transfer,(cycle+1.45-time)/.67),0,1)
    // On direct visits from another worksite the cabin crew draws in
    // the plug as the visitor approaches. No sound travels across the gap.
    this.pressure=this.outbound||this.alreadyOpen||t>=0?clamp((time-cycle)/withdraw,0,1):
      smoothstep(approach,.07,.964)
    const eye=this.position.copy(p.home).lerp(p.working,blend(0,.94))
      .lerp(p.pull,blend(cycle-1.24,cycle-.09)).lerp(p.back,blend(cycle+.212,cycle+1.695))
    const q=this.attitude.copy(p.face).slerp(p.key,blend(0,.944))
      .slerp(p.face,blend(cycle-1.246,cycle-.071)).slerp(p.watch,blend(cycle,cycle+1.459))
    if(this.outbound){
      if(t<0){
        eye.lerp(this.start,1-approach)
        q.slerp(this.rotation,1-approach)
      }
      eye.lerp(p.standby,blend(clear-.21,clear+3.08)).lerp(p.space,blend(clear+2.237,clear+4.86))
      q.slerp(p.through,blend(clear-.609,clear+1.16))
        .slerp(p.along,blend(clear+1.692,clear+3.568))
        .slerp(p.look,blend(clear+3.12,clear+4.86))
      this.hands=blend(clear+2.02,clear+3.14)
    }else{
      eye.lerp(p.standby,blend(clear+1.026,clear+4.42)).lerp(this.start,1-approach)
      q.slerp(p.along,blend(clear-.014,clear+1.365))
        .slerp(p.inward,blend(clear+1.017,clear+2.468)).slerp(this.rotation,1-approach)
      this.hands=blend(clear+3.641,clear+4.59)
    }
    const x=normal.subVectors(eye,room.center).dot(room.across)*this.side
    this.field=smoothstep(x,.671,1.936)
    return this
  }
}
