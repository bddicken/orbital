import {Vector3} from 'three'
import type {Pilot} from '../flight/pilot'
import {modules} from './layout'
import {spindles} from './shutter-controls'
import type {Mechanism} from './mechanisms'
import type {QuarterDoor} from './quarters'

export const cabinCues={
  pawl:14,wheel:15,detent:16,catch:17,hinge:18,latch:19,rollers:20,seat:21,switch:22,stop:23,
}
type Cue=keyof typeof cabinCues
export interface Voice{
  source:AudioBufferSourceNode
  mix:GainNode
  balance:StereoPannerNode
}
type Play=(cue:Cue,gain:number,pan:number,rate:number,cycle:boolean)=>Voice|undefined

const at=new Vector3(),delta=new Vector3(),right=new Vector3()
function pan(pilot:Pilot,point:Vector3){
  delta.subVectors(point,pilot.position)
  right.set(1,0,0).applyQuaternion(pilot.attitude)
  return .72*delta.dot(right)/Math.max(.36,delta.length())
}

// Only actual motion reports travel. Selecting a view, preparing a
// room or trying to open a blocked rack cannot produce contact sounds.
export class CabinFoley {
  private running=new Map<object,{voice:Voice;frame:number}>()
  private frame=0
  private wheel={range:Infinity,from:0,to:0,point:at.clone()}
  constructor(private pilot:Pilot,private play:Play){}
  shutter(index:number,from:number,to:number){
    if(this.pilot.room.id!=='cupola')return
    // The grouped shutter control can drive all seven at once. Listen
    // to the nearest moving spindle, avoiding seven phase-locked copies.
    const point=spindles[index].face,range=point.distanceTo(this.pilot.position)
    if(range>=this.wheel.range)return
    this.wheel.range=range
    this.wheel.point.copy(point)
    this.wheel.from=from
    this.wheel.to=to
  }
  rack(part:Mechanism,from:number){
    part.bounds.getCenter(at).applyMatrix4(part.mount.matrixWorld)
    const wheel=part.id==='destiny'&&part.motion.shade===0
    this.motion(part,wheel?'wheel':part.motion.angle?'hinge':'rollers',from,part.fraction,at,
      wheel?.77:part.motion.shade!==undefined?.49:.83)
  }
  door(door:QuarterDoor,from:number){
    this.motion(door,'hinge',from,door.fraction,door.berth.world(modules.harmony),1)
  }
  button(ray:Vector3){
    right.set(1,0,0).applyQuaternion(this.pilot.attitude)
    this.play('switch',.86,.67*ray.dot(right),1,false)
  }
  private motion(key:object,kind:'wheel'|'hinge'|'rollers',from:number,to:number,point:Vector3,level:number){
    const range=point.distanceTo(this.pilot.position)
    if(range>3.5)return
    const side=pan(this.pilot,point),gain=level/Math.max(1,.39+.72*range)
    const rate=to>from?1:.92
    if(from===0||from===1)this.play(kind==='wheel'?'pawl':'catch',.84*gain,side,rate,false)
    if(to===0||to===1){
      const cue=kind==='wheel'?'detent':to===1?'stop':kind==='hinge'?'latch':'seat'
      this.play(cue,gain,side,rate,false)
      return
    }
    let sound=this.running.get(key)
    if(!sound){
      const voice=this.play(kind,0,side,rate,true)
      if(!voice)return
      sound={voice,frame:this.frame}
      this.running.set(key,sound)
    }
    sound.frame=this.frame
    const {source,mix,balance}=sound.voice,now=source.context.currentTime
    // The bearings and gears slow as they approach the end stops.
    const speed=Math.sqrt(4*to*(1-to))
    source.playbackRate.setTargetAtTime(rate*(.65+.45*speed),now,.047)
    balance.pan.setTargetAtTime(side,now,.04)
    mix.gain.setTargetAtTime(gain*(.32+.68*speed),now,.029)
  }
  update(){
    const wheel=this.wheel
    if(wheel.range!==Infinity){
      this.motion(wheel,'wheel',wheel.from,wheel.to,wheel.point,.81)
      wheel.range=Infinity
    }
    // Also stop on a mid-stroke obstruction or a partial shutter angle.
    for(const [key,sound] of this.running){
      if(sound.frame===this.frame)continue
      const {mix,source}=sound.voice,now=source.context.currentTime
      mix.gain.setTargetAtTime(0,now,.012)
      source.stop(now+.072)
      this.running.delete(key)
    }
    this.frame++
  }
  clear(){
    this.running.clear()
    this.wheel.range=Infinity
  }
}
