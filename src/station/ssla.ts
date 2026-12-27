import {Color,Vector3} from 'three'
import type {Hull} from '../flight/collision'
import type {Room,RoomId,XYZ} from './layout'

// SSLA presets, luminous intensity on axis in candela, and range of
// each mode. Relative tints use a camera balanced to general lighting.
// NASA JSC's controls and set points, NTRS 20160005080, pp. 8–10.
export const cabinPrograms={
  general:{name:'General',kelvin:4500,cd:210,minimum:119,maximum:340,white:new Color(1,.992,.981)},
  sleep:{name:'Pre-sleep',kelvin:2700,cd:90,minimum:46,maximum:130,white:new Color(1.548,.91,.43)},
  dark:{name:'Lights out',kelvin:0,cd:0,minimum:0,maximum:0,white:new Color(.54,.75,1)},
  alert:{name:'Alertness',kelvin:6500,cd:420,minimum:147,maximum:420,white:new Color(.775,1.004,1.396)},
}
export type Program=keyof typeof cabinPrograms
export const programs=Object.keys(cabinPrograms) as Program[]
export const screenLevel=(brightness:number)=>Math.min(1.08,.349+.651*brightness)
export const lightLabel=(key:Program)=>{
  const {kelvin,name}=cabinPrograms[key]
  return name+(kelvin?' · '+kelvin+' K':'')
}
export const keys=['brighter','dimmer','mode','power'] as const
export type LampKey=typeof keys[number]
export const keyPitch=.0305
export interface LampControls {at:XYZ;normal:XYZ;up:XYZ}
export interface KeyPlane {at:Vector3;normal:Vector3;right:Vector3;up:Vector3}
const local=new Vector3()

// All control heads mirror the cabin programme. Resolve their keycaps in
// the room's own orientation. This also works on rolled ceiling rails.
export class LuminaireControls {
  private setting:Program='general'
  private intensity=210
  private lastOn:Exclude<Program,'dark'>='general'
  private heads=new Map<RoomId,KeyPlane[]>()
  readonly indicators=new Vector3(4,0,0)
  get cd(){return this.intensity}
  get program(){return this.setting}
  set program(value:Program){
    this.setting=value
    this.intensity=cabinPrograms[value].cd
    if(value!=='dark')this.lastOn=value
    this.lenses()
  }
  private lenses(){
    const {maximum,minimum}=cabinPrograms[this.setting]
    this.indicators.x=this.setting==='general'?4:this.setting==='sleep'?5:this.setting==='alert'?6:0
    this.indicators.y=!this.intensity?0:this.intensity>=maximum?2:this.intensity<=minimum?3:0
  }
  next(){
    this.program=programs[(programs.indexOf(this.program)+1)%programs.length]
    return lightLabel(this.program)
  }
  label(key:LampKey){
    if(key==='power')return this.setting==='dark'?'Lights on':'Lights off'
    if(key==='mode')return 'Change mode'
    return key==='brighter'?'Brighter':'Dimmer'
  }
  press(key:LampKey){
    if(key==='power')this.program=this.setting==='dark'?this.lastOn:'dark'
    else if(key==='mode')this.program=this.setting==='general'?'sleep':this.setting==='sleep'?'alert':'general'
    else {
      if(this.setting==='dark')return lightLabel(this.setting)
      const {maximum,minimum}=cabinPrograms[this.setting]
      const step=Math.round((maximum-minimum)/8)
      this.intensity=Math.max(minimum,Math.min(maximum,this.intensity+(key==='brighter'?step:-step)))
      this.lenses()
      return this.intensity+' cd'
    }
    return lightLabel(this.setting)
  }
  mount(room:Room,controls:LampControls){
    const at=room.world(...controls.at)
    const normal=new Vector3(...controls.normal).applyQuaternion(room.rotation)
    const up=new Vector3(...controls.up).applyQuaternion(room.rotation)
    const right=up.clone().cross(normal)
    if(!this.heads.has(room.id))this.heads.set(room.id,[])
    this.heads.get(room.id)!.push({at,normal,up,right})
  }
  inRoom(id:RoomId):readonly KeyPlane[]{
    return this.heads.get(id)??[]
  }
  resolve(id:RoomId,eye:Vector3,ray:Vector3,hull?:Hull){
    const heads=this.heads.get(id)
    if(!heads)return
    for(const {at,normal,right,up} of heads){
      const cosine=normal.dot(ray)
      if(cosine>-.18||eye.distanceToSquared(at)>1.44)continue
      local.subVectors(eye,at)
      const distance=-normal.dot(local)/cosine
      if(distance<.001||distance>1.16)continue
      local.addScaledVector(ray,distance)
      if(Math.abs(local.dot(right))>.026)continue
      const row=Math.floor(2-local.dot(up)/keyPitch)
      if(row<0||row>=4||hull?.raycast(eye,ray,distance-.006))continue
      return keys[row]
    }
  }
}
