import {pan,releaseVoice,type StartVoice,type Voice} from '../audio-voice'
import {Vector3,type Mesh} from 'three'
import type {Tasks} from '../crew/tasks'
import type {Workstations} from './workstations'
import type {Pilot} from '../flight/pilot'
import {modules} from './layout'
import {beltSpeed,slatPitch} from './treadmill-drive'
import {serviceCatch} from './service-window'
import {spindles} from './shutter-controls'
import type {Mechanism} from './mechanisms'
import type {QuarterDoor} from './quarters'

export const cabinCues={
  pawl:14,wheel:15,detent:16,catch:17,hinge:18,latch:19,rollers:20,seat:21,switch:22,stop:23,belt:32,
  curtain:106,curtainReturn:107,hem:108,lift:109,lower:110,fit:111,
  key:33,return:34,membrane:35,selector:36,rocker:37,relay:38,
  screw:39,index:40,jaw:41,clamp:42,fold:43,strip:44,press:45,wheels:46,glide:47,stage:48,basket:49,snap:50,
}
type Cue=keyof typeof cabinCues
// Each pair follows the mechanism's zero and one endpoints. The window
// cover starts parked open. The quilted pump cover only fastens shut.
const contacts={
  wheel:{start:['pawl','pawl'],run:'wheel',end:['detent','detent']},
  cover:{start:['catch','catch'],run:'hinge',end:['stop','latch']},
  hinge:{start:['catch','catch'],run:'hinge',end:['latch','stop']},
  rollers:{start:['catch','catch'],run:'rollers',end:['seat','stop']},
  wheels:{start:['catch','catch'],run:'wheels',end:['seat','index']},
  glide:{start:['snap','snap'],run:'glide',end:['basket','snap']},
  fold:{start:['strip',null],run:'fold',end:['press',null]},
  stage:{start:['relay','relay'],run:'stage',end:['index','index']},
} as const
const roller=modules.tranquility.world(-1.097,-.699,-1.92325)
// The 880 ms loop contains nine slat contacts.
const beltRate=beltSpeed*.88/(9*slatPitch)
const at=new Vector3(),right=new Vector3()
// Only actual motion reports travel. Selecting a view, preparing a
// room or trying to open a blocked rack cannot produce contact sounds.
export class CabinFoley {
  private running=new Map<object,{voice:Voice;frame:number;lifting?:boolean}>()
  private frame=0
  private operatorTask?:Tasks
  private operatorTime=-Infinity
  private depressed:(Vector3|undefined)[]=[undefined,undefined]
  private key=0
  private exposures=0
  private wheel={range:Infinity,from:0,to:0,point:at.clone()}
  constructor(private pilot:Pilot,private play:StartVoice<Cue>){}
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
    if(part.id==='zvezda'&&part.motion.shade===0){
      // The yellow catch on the opposite rim releases first. During
      // travel the sound stays with the pin, including on reversal.
      const point=from===1||part.fraction===1?serviceCatch:part.mount.getWorldPosition(at)
      this.motion(part,'cover',from,part.fraction,point,.67)
      return
    }
    if(part.motion.name==='Kobairo exchange'){
      this.exchange(part,from)
      return
    }
    part.bounds.getCenter(at).applyMatrix4(part.mount.matrixWorld)
    const {name,angle,shift,contained,carrier,hoses}=part.motion
    if(part.motion.blower){
      if((from>=.5)!==(part.fraction>=.5)){
        this.play('rocker',.71,pan(this.pilot,at),part.fraction>=.5?.89:1.06,false,undefined,at)
      }
      return
    }
    if(part.motion.fan!==undefined){
      // The return from high to low passes the centre detent.
      const to=part.fraction
      if(to===0||to===1||from>.5&&to<=.5||from<.5&&to>=.5){
        this.play('selector',.76,pan(this.pilot,at),.91+.16*to,false,undefined,at)
      }
      return
    }
    if(part.id==='quest'&&name.startsWith('EMU ')){
      this.helmetCover(part,from)
      return
    }
    if(name==='Pump access'){
      this.motion(part,'fold',from,part.fraction,at,.82)
      return
    }
    if(contained){
      this.motion(part,'stage',from,part.fraction,at,.76)
      return
    }
    if(!angle){
      // Short sample trays slide on guides. Long freezer slides and
      // extended benches carry a heavier load on rolling bearings.
      const travel=Math.hypot(...shift)
      const kind=carrier||hoses||travel>.45?'wheels':travel<.32?'glide':'rollers'
      this.motion(part,kind,from,part.fraction,at,kind==='glide'?.74:.85)
      return
    }
    const wheel=(part.id==='destiny'||part.id==='kibo')&&part.motion.shade!==undefined
    this.motion(part,wheel?'wheel':'hinge',from,part.fraction,at,
      wheel?.77:part.motion.shade!==undefined?.49:.83)
  }
  door(door:QuarterDoor,from:number){
    this.motion(door,'hinge',from,door.fraction,door.berth.world(modules.harmony),1)
  }
  button(ray:Vector3){
    right.set(1,0,0).applyQuaternion(this.pilot.attitude)
    this.play('switch',.86,.67*ray.dot(right),1,false)
  }
  control(panel:Mesh,kind:ReturnType<Workstations['control']>){
    if(!kind)return
    panel.getWorldPosition(at)
    const gain=1/Math.max(1,.45+.61*at.distanceTo(this.pilot.position))
    const side=pan(this.pilot,at)
    if(kind==='keyboard')this.play(this.key++%2?'return':'key',.96*gain,side,1,false,undefined,at)
    else if(kind==='curtain')this.play(this.exposures++%2?'curtainReturn':'curtain',.86*gain,side,1,false,undefined,at)
    else this.play(kind,(kind==='relay'?.66:.83)*gain,side,1,false,undefined,at)
  }
  // Read the same fingertip travel as the hand solver. Seed silently
  // after boarding, a pause, or a model change, even on a held key.
  operator(task:Tasks|undefined,now:number){
    const live=task===this.operatorTask&&now-this.operatorTime<230&&now>=this.operatorTime
    this.operatorTask=task
    this.operatorTime=now
    if(!task||task.site.person==='lev')return
    const typing=task.site.person==='rae'
    for(let i=0;i<2;i++){
      const previous=this.depressed[i],tip=task.contact[i]
      this.depressed[i]=tip
      if(!live||!tip||tip===previous)continue
      task.site.world(tip,at)
      const range=at.distanceTo(this.pilot.position)
      if(range>=2.65)continue
      const gain=.67*(1-(range/2.65)**2)/Math.max(1,.45+.65*range)
      const rate=1+.057*Math.sin(tip.x*173+tip.y*101)
      this.play(typing?i?'return':'key':'membrane',gain,pan(this.pilot,at),rate,false,undefined,at)
    }
  }
  private helmetCover(part:Mechanism,from:number){
    const to=part.fraction,lifting=to>from
    const side=pan(this.pilot,at),gain=.83/Math.max(1,.39+.72*at.distanceTo(this.pilot.position))
    if(from===0)this.play('hem',gain,side,1,false,undefined,at)
    if(to===0)this.play('fit',gain,side,1,false,undefined,at)
    if(to===0||to===1)return
    // One rustle per stroke. Let the elastic come loose before the
    // cloth moves. Reversing mid-lift fades the previous stroke.
    const active=this.running.get(part)
    if(active){
      if(active.lifting===lifting){
        active.frame=this.frame
        return
      }
      releaseVoice(active.voice)
      this.running.delete(part)
    }else if(lifting?from>=.14:from<=.94)return
    if(lifting?to<.14:to>.94)return
    const voice=this.play(lifting?'lift':'lower',gain,side,1,false,undefined,at)
    if(voice)this.running.set(part,{voice,frame:this.frame,lifting})
  }
  private exchange(part:Mechanism,from:number){
    const to=part.fraction,advance=to>from
    if(from===0||from===1){
      const bank=part.followers.find(p=>p.motion.indicators)
      if(bank){
        bank.bounds.getCenter(at).applyMatrix4(bank.mount.matrixWorld)
        const range=at.distanceTo(this.pilot.position)
        if(range<3.5)this.play('membrane',.75/Math.max(1,range),pan(this.pilot,at),1,false)
      }
    }
    // The two opposing jaws and the opposed locks act in pairs. Read
    // one of each, in order, including the pauses between strokes.
    for(const link of part.followers){
      const lock=link.motion.name==='Kobairo lock 1'
      if(!lock&&link.motion.name!=='Kobairo grip 1')continue
      link.bounds.getCenter(at).applyMatrix4(link.mount.matrixWorld)
      const range=at.distanceTo(this.pilot.position)
      if(range>3.5)continue
      const side=pan(this.pilot,at),gain=.78/Math.max(1,.39+.72*range)
      const strokes=link.motion.travel
      if(!strokes)continue
      // A low frame rate can put the end of one stroke and the start
      // of the next in the same update. Play them in travel order.
      for(let i=0;i<strokes.length;i++){
        const stroke=strokes[advance?i:strokes.length-1-i]
        const {start,end,delta}=stroke
        const t=(to-start)/(end-start)
        const span=Math.hypot(...delta)
        const rate=(advance?1:.935)*(span>.3?.87:1.17)
        if(advance?from<end&&to>=end:from>start&&to<=start){
          this.play(lock?'clamp':span<.03?'jaw':'index',gain,side,advance?1:1.08,false)
        }else if(t>0&&t<1){
          const speed=4*t*(1-t)
          this.loop(stroke,span<.03?'stage':'screw',side,gain*(.32+.9*speed),rate*(.8+.26*speed))
        }
      }
    }
  }
  private motion(key:object,kind:keyof typeof contacts,from:number,to:number,point:Vector3,level:number){
    const range=point.distanceTo(this.pilot.position)
    if(range>3.5)return
    const side=pan(this.pilot,point),gain=level/Math.max(1,.39+.72*range)
    const rate=to>from?1:.92
    const {start,run,end}=contacts[kind]
    if((from===0||from===1)&&start[from])this.play(start[from],.84*gain,side,rate,false)
    if(to===0||to===1){
      if(end[to])this.play(end[to],gain,side,rate,false)
      return
    }
    // The bearings and gears slow as they approach the end stops.
    const speed=Math.sqrt(4*to*(1-to))
    this.loop(key,run,side,gain*(.32+.68*speed),rate*(.65+.45*speed))
  }
  treadmill(fraction:number){
    if(fraction<=0||this.pilot.room.id!=='tranquility')return
    const range=roller.distanceTo(this.pilot.position)
    const gain=.98*fraction**.78/Math.max(1,.31+.79*range)
    this.loop(roller,'belt',pan(this.pilot,roller),gain,Math.max(.1,beltRate*fraction))
  }
  private loop(key:object,cue:Cue,side:number,gain:number,rate:number){
    let sound=this.running.get(key)
    if(!sound){
      const voice=this.play(cue,0,side,rate,true)
      if(!voice)return
      sound={voice,frame:this.frame}
      this.running.set(key,sound)
    }
    sound.frame=this.frame
    const {source,mix,balance}=sound.voice,now=source.context.currentTime
    source.playbackRate.setTargetAtTime(rate,now,.047)
    balance.pan.setTargetAtTime(side,now,.04)
    mix.gain.setTargetAtTime(gain,now,.029)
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
      releaseVoice(sound.voice)
      this.running.delete(key)
    }
    this.frame++
  }
  clear(){
    this.operatorTask=undefined
    this.running.clear()
    this.wheel.range=Infinity
  }
}
