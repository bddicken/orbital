import {releaseVoice,type StartVoice,type Voice} from '../audio-voice'
import type {Pilot} from './pilot'
import {tetherMax} from './tether'

export const suitCues={
  lampOn:74,lampOff:75,boots:76,free:77,payout:78,takeUp:79,brake:80,
  leftGrip:81,rightGrip:82,leftSlip:83,rightSlip:84,joint:85,pivot:86,harness:87,
}
type Cue=keyof typeof suitCues
type Start=StartVoice<Cue>

// These vibrations arrive through the suit. They stay at the harness
// or foot plate when the wearer turns to look at the station.
class Drive {
  private voice?:Voice
  private cue?:Cue
  private next=0
  private gain=-1
  private rate=-1
  constructor(private start:Start,private side:number){}
  get active(){return !!this.voice}
  run(cue:Cue,gain:number,rate:number){
    if(this.cue!==cue)this.stop()
    if(!this.voice){
      this.voice=this.start(cue,0,this.side,rate,true)
      if(!this.voice)return
      this.cue=cue
      this.gain=-1
      this.rate=rate
      this.next=0
    }
    const {source,mix}=this.voice,now=source.context.currentTime
    if(now<this.next)return
    this.next=now+.026
    if(Math.abs(this.rate-rate)>.004){
      source.playbackRate.setTargetAtTime(rate,now,.043)
      this.rate=rate
    }
    if(Math.abs(this.gain-gain)>.002){
      mix.gain.setTargetAtTime(gain,now,.034)
      this.gain=gain
    }
  }
  stop(){
    if(this.voice)releaseVoice(this.voice)
    this.voice=undefined
  }
}

export class SuitSounds {
  private left?:boolean
  private right?:boolean
  private riding?:boolean
  private swivel=0
  private distance=NaN
  private bends=0
  private speed=0
  private loaded=false
  private line:Drive
  private joint:Drive
  private pivot:Drive
  constructor(private pilot:Pilot,private play:Start){
    this.line=new Drive(play,-.26)
    this.joint=new Drive(play,0)
    this.pivot=new Drive(play,.07)
  }
  private hand(held:boolean|undefined,closure:number,left:boolean){
    // The thumb has to clear the bar before a palm can take weight.
    // Do not trigger again while the fingers are still unfolding.
    const closed=closure>(held?.025:.13)
    if(held!==undefined&&held!==closed){
      const side=left?-1:1
      if(closed){
        const leading=this.pilot.grip?.side===side
        this.play(left?'leftGrip':'rightGrip',leading?.91:.72,.27*side,leading?.96:1.04)
      }else{
        const push=this.pilot.velocity.length()>.6
        this.play(left?'leftSlip':'rightSlip',push?.83:.59,.25*side,push?1.15:.97)
      }
    }
    return closed
  }
  update(dt:number,left:number,right:number){
    this.left=this.hand(this.left,left,true)
    this.right=this.hand(this.right,right,false)
    const ride=this.pilot.ride
    if(this.riding!==!!ride){
      // A preset or a resumed view starts with the boots already fixed.
      if(this.riding!==undefined)this.play(ride?'boots':'free',.81,.04,1)
      this.riding=!!ride
      this.swivel=ride?.arm.swivel??0
      this.resetLine()
    }
    if(ride){
      const turn=dt>0?Math.abs(ride.arm.swivel-this.swivel)/dt:0
      this.swivel=ride.arm.swivel
      if(turn>.092){
        const v=Math.min(1,turn/1.97)
        this.pivot.run('pivot',.081+.24*v,.68+.42*v)
      }else this.pivot.stop()
      if(ride.speed>.004){
        const v=Math.min(1,ride.speed/.15)
        this.joint.run('joint',.279*Math.sqrt(v),.63+.48*v)
      }else this.joint.stop()
    }else{
      this.joint.stop()
      this.pivot.stop()
      this.reel(dt)
    }
  }
  private reel(dt:number){
    const d=this.pilot.distance,bends=this.pilot.tether.bends
    const delta=d-this.distance
    const rerouted=this.bends!==bends
    this.distance=d
    this.bends=bends
    // Ignore topology changes, jumps between sites and the small spring
    // deflection while braced on a rail. A viewpoint rotation has no travel.
    const jump=!(dt>0)||!Number.isFinite(delta)||rerouted||Math.abs(delta)>dt*6+.005
    const atBrake=d>tetherMax-.24
    if(jump)this.loaded=atBrake
    if(d<tetherMax-.62)this.loaded=false
    if(jump||this.pilot.grip||this.left||this.right){
      this.speed=0
      this.line.stop()
      return
    }
    this.speed+=(delta/dt-this.speed)*-Math.expm1(-dt*19)
    if(!this.loaded&&this.speed>.14&&atBrake){
      this.loaded=true
      this.play('brake',.74,-.22,1)
    }
    const v=Math.abs(this.speed)
    if(v<(this.line.active?.044:.093)){this.line.stop();return}
    const load=Math.min(1,Math.sqrt((v-.044)/2.6))
    this.line.run(this.speed>0?'payout':'takeUp',.47*load,.54+.94*load)
  }
  resetLine(){
    this.distance=NaN
    this.line.stop()
  }
  clear(){
    this.left=this.right=this.riding=undefined
    this.resetLine()
    this.joint.stop()
    this.pivot.stop()
  }
}
