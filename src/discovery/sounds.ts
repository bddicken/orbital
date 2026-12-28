import {Vector3} from 'three'
import type {Pilot} from '../flight/pilot'
import {pan,releaseVoice,type Voice} from '../station/cabin-foley'
import type {Keepsake} from './keepsakes'

type Start=(clip:number,gain:number,pan:number,rate:number,cycle?:boolean,duration?:number)=>Voice|undefined
// Offsets in the shared effects bank. One open chord per touch.
const guitar=[62,65,68,71] // E, A, G, D
const bell=58
const taps:Record<string,[number,number]>={
  tomatoes:[51,.87],'little-earth':[52,.52],'brick-station':[53,.83],
  'water-ball':[54,.44],gorilla:[60,.66],stockings:[61,.71],
}
const point=new Vector3()
type Playing={item:Keepsake;level:number;voice:Voice}
const range=(d:number)=>1/Math.max(1,.48+.72*d)

// Small objects are heard from the pilot's seat, including in a chase
// view. A moving chess piece or clapper owns its follow-up contact.
export class KeepsakeSounds {
  private strikes=new Map<Keepsake,'swing'|'return'|'land'>()
  private active=new Set<Playing>()
  private chord=0
  private last=-1
  constructor(private pilot:Pilot,private ctx:Pick<AudioContext,'currentTime'>,private start:Start){}

  touch(item:Keepsake){
    if(!item.room)return
    const id=item.egg.id
    switch(id){
      case 'chess':
        this.play(item,55,.85)
        this.strikes.set(item,'land')
        break
      case 'bell':
        this.play(item,bell,.85,1.96)
        if(item.parts.has('swing'))this.strikes.set(item,'swing')
        break
      case 'guitar':
        this.play(item,guitar[this.chord++%guitar.length],1.24,2.96)
        break
      case 'int-ball':
        // Tapping mid-turn restarts the manoeuvre on the same fans.
        for(const sound of this.active)if(sound.item===item)return
        this.play(item,57,.90,.99,true)
        break
      default:{
        const hit=taps[id]
        if(hit)this.play(item,hit[0],hit[1])
      }
    }
  }

  private play(item:Keepsake,clip:number,level:number,seconds=.99,loop=false){
    // A new stroke damps the previous note. A bell's two strikes can
    // ring together. Limit repeated hits to two simultaneous tails.
    let prior:Playing|undefined
    for(const sound of this.active){
      if(sound.item!==item)continue
      if(clip===bell){
        if(prior)this.release(prior)
        prior=sound
      }else this.release(sound)
    }
    item.world(point)
    const gain=level*range(point.distanceTo(this.pilot.position))
    const side=pan(this.pilot,point)
    const voice=this.start(clip,loop?0:gain,side,loop?.74:1,loop,seconds)
    if(!voice)return
    const sound={item,level,voice}
    this.active.add(sound)
    voice.source.addEventListener('ended',()=>this.active.delete(sound),{once:true})
  }
  private release(sound:Playing){
    releaseVoice(sound.voice)
    this.active.delete(sound)
  }
  update(){
    if(!this.active.size&&!this.strikes.size)return
    for(const [item,action] of this.strikes){
      if(!item.root.visible||item.room!==this.pilot.room.id){
        this.strikes.delete(item)
        continue
      }
      if(action==='land'){
        // A reset can return several men at once.
        if(item.pieces.some(man=>man.t<1))continue
        this.play(item,56,.85)
      }else if(action==='swing'){
        if(item.state.arc>.08)this.strikes.set(item,'return')
        else if(item.state.arcv<0)this.strikes.delete(item)
        continue
      }else{
        if(item.state.arc>0)continue
        this.play(item,bell,.61,1.96)
      }
      this.strikes.delete(item)
    }
    const now=this.ctx.currentTime
    if(now-this.last<.03)return
    this.last=now
    for(const sound of this.active){
      const {item,level,voice:{source,mix,balance}}=sound
      let gain=level
      if(source.loop){
        const t=item.state.trick/1.5
        if(t<=0||!item.root.visible||item.room!==this.pilot.room.id){this.release(sound);continue}
        // The fans apply torque to start the turn and then to brake.
        // The second derivative of the animated smoothstep changes sign
        // halfway through. Let the rotors coast through the reversal.
        const thrust=Math.sqrt(Math.abs(2*t-1))
        gain*=.25+.75*thrust
        source.playbackRate.setTargetAtTime(.78+.41*thrust,now,.084)
      }
      item.world(point)
      balance.pan.setTargetAtTime(pan(this.pilot,point),now,.04)
      mix.gain.setTargetAtTime(gain*range(point.distanceTo(this.pilot.position)),now,.04)
    }
  }
  clear(){
    this.strikes.clear()
    this.active.clear()
  }
}
