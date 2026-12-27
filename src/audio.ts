import {CabinAcoustics} from './station/acoustics'
import {CabinFoley,cabinCues} from './station/cabin-foley'
import type {Pilot} from './flight/pilot'
import type {Mode} from './flight/controls'
import type {Passage} from './flight/airlock'
import type {PoiskPassage} from './flight/poisk-passage'

// One second per cue, including a quiet margin at each end. The sound
// stays with the astronaut, even when the camera orbits the suit.
const clips={
  detent:0,release:1,seal:2,hinge:3,fabric:4,stop:5,seat:6,lock:7,
  grip:8,unhook:9,snap:10,wind:11,rewind:12,peel:13,
  sleeve:24,pull:25,loosen:26,
  catch:27,rollers:28,unseat:29,gasket:30,secure:31,
}
type Clip=keyof typeof clips
type HatchMotion=Pick<Passage,'lever'|'pressure'|'cover'|'grip'|'pull'>

export class Ambience {
  private context?:AudioContext
  private cabin?:GainNode
  private suit?:GainNode
  private contacts?:AudioBuffer
  private effects?:GainNode
  private acoustics?:CabinAcoustics
  private foley:CabinFoley
  private playing=new Map<AudioBufferSourceNode,GainNode>()
  private pending?:Promise<void>
  private mode:Mode='orbit'
  private left?:boolean
  private right?:boolean
  enabled=false
  volume=.52
  constructor(private pilot:Pilot){
    this.foley=new CabinFoley(pilot,(cue,gain,pan,rate,cycle)=>this.sound(cabinCues[cue],gain,pan,rate,cycle))
  }
  get equipment(){
    if(this.mode==='inside'&&this.enabled&&this.contacts&&!document.hidden)return this.foley
  }
  listen(){
    if(!this.enabled||this.mode!=='inside'||document.hidden)return
    this.acoustics?.update(this.pilot.position,this.pilot.quarters)
    this.foley.update()
  }
  private async create() {
    const ctx=this.context!
    const load=async(file:string)=>{
      const response=await fetch('./audio/'+file+'.m4a?rev='+(file==='contact'?3:2))
      if(!response.ok)throw Error('Missing audio')
      return ctx.decodeAudioData(await response.arrayBuffer())
    }
    const loop=(buffer:AudioBuffer,room=false)=>{
      const source=ctx.createBufferSource()
      const mix=ctx.createGain()
      mix.gain.value=0
      source.buffer=buffer
      source.loop=true
      if(room)this.acoustics=new CabinAcoustics(ctx,source,mix)
      else source.connect(mix)
      mix.connect(ctx.destination)
      source.start()
      return mix
    }
    // A slow or missing effects file must not hold up the two loops.
    void load('contact').then(buffer=>{this.contacts=buffer}).catch(()=>{})
    const [cabin,suit]=await Promise.all([load('ambient'),load('helmet')])
    this.effects=ctx.createGain()
    this.effects.connect(ctx.destination)
    this.cabin=loop(cabin,true)
    this.suit=loop(suit)
  }
  async toggle() {
    this.enabled=!this.enabled
    if(this.enabled){
      try{
        this.context??=new AudioContext()
        await this.context.resume()
        this.pending??=this.create()
        await this.pending
      }catch(e){this.enabled=false;this.pending=undefined;throw e}
    }
    this.mix()
  }
  private quiet(){
    this.foley.clear()
    if(!this.playing.size)return
    const now=this.context!.currentTime
    for(const [source,mix] of this.playing){
      mix.gain.setTargetAtTime(0,now,.004)
      source.stop(now+.024)
    }
    this.playing.clear()
  }
  enter(mode:Mode){
    this.quiet()
    this.left=this.right=undefined
    this.mode=mode
    this.mix()
  }
  mix() {
    if(!this.context)return
    const at=this.context.currentTime
    const volume=(this.enabled&&!document.hidden)?this.volume:0
    if(!volume)this.quiet()
    const fade=volume?.18:.024
    this.effects?.gain.setTargetAtTime(volume,at,.008)
    this.cabin?.gain.setTargetAtTime(this.mode==='inside'?volume:0,at,fade)
    this.suit?.gain.setTargetAtTime(this.mode==='eva'?volume:0,at,fade)
  }
  private play(clip:Clip,level=1,pan=0,rate=1){
    if(this.mode==='eva')this.sound(clips[clip],level,pan,rate)
  }
  private sound(offset:number,level:number,pan:number,rate:number,cycle=false){
    const ctx=this.context
    if(!this.enabled||!this.contacts||!this.effects||!ctx||ctx.state!=='running'||document.hidden)return
    const source=ctx.createBufferSource(),mix=ctx.createGain(),balance=ctx.createStereoPanner()
    source.buffer=this.contacts
    source.playbackRate.value=rate
    balance.pan.value=pan
    mix.gain.value=level
    source.connect(mix).connect(balance).connect(this.effects)
    this.playing.set(source,mix)
    source.onended=()=>this.playing.delete(source)
    if(cycle){
      // A 120 ms crossfade is already printed across each loop point.
      source.loop=true
      source.loopStart=offset+.06
      source.loopEnd=offset+.94
      source.start(ctx.currentTime,source.loopStart)
    }else source.start(ctx.currentTime,offset,.99)
    return {source,mix,balance}
  }

  // Trigger on travel, so stalls, skipped frames and a paused orbital
  // clock cannot separate an impact from its mechanism. Only the near
  // half of each cycle transmits vibration through the suit.
  hatch(pose:Passage|PoiskPassage,{lever,pressure,cover,grip,pull}:HatchMotion){
    if(pose.finished)return
    // The right glove transfers from the rubber knob to a bare metal
    // pull. The fabric moves before the pads make the first contact.
    if(pose.outbound?grip<.17&&pose.grip>=.17:pull<.23&&pose.pull>=.23)
      this.play('sleeve',.54,.24,pose.outbound?.92:1.04)
    if(grip<.81&&pose.grip>=.81)this.play('grip',.54,.13,1.09)
    if(grip>.92&&pose.grip<=.92)this.play('unhook',.43,.11,1.12)
    if(pull<.79&&pose.pull>=.79)this.play('pull',.61,.07,pose.outbound?1.02:1.12)
    if(pull>.96&&pose.pull<=.96)this.play('loosen',.45,.09,pose.outbound?1.19:1.04)
    if(pose.room==='poisk'){
      // Only the key and the first part of the withdrawal are felt
      // through the glove. A free plug has neither hinge nor blanket.
      if(pose.outbound){
        if(lever<.009&&pose.lever>=.009)this.play('catch',.76,-.14,1.14)
        if(lever<.722&&pose.lever>=.722)this.play('rollers',.91,-.16,1.14)
        if(pressure<.005&&pose.pressure>=.005)this.play('unseat',.85,.094,1.13)
      }else{
        if(pressure>.167&&pose.pressure<=.167)this.play('gasket',.93,.094,1.05)
        if(lever>.309&&pose.lever<=.309)this.play('secure',.97,-.14)
      }
    }else if(pose.outbound){
      if(lever<.015&&pose.lever>=.015)this.play('detent',.81)
      if(lever<.054&&pose.lever>=.054)this.play('wind',.9,0,.8)
      // The release and seating clips include the short take-up ahead
      // of the impact. Their strongest transients land at the stops.
      if(lever<.895&&pose.lever>=.895)this.play('release')
      if(pressure<.01&&pose.pressure>=.01)this.play('seal',.83)
      if(pressure<.48&&pose.pressure>=.48)this.play('hinge',.65)
      if(cover<.015&&pose.cover>=.015)this.play('peel',.93,-.07,.83)
      if(cover<.156&&pose.cover>=.156)this.play('fabric',1.12,.08,.88)
      if(cover<.984&&pose.cover>=.984)this.play('stop',.57)
    }else{
      if(cover>.984&&pose.cover<=.984)this.play('fabric',.95,.08,1.04)
      if(cover>.025&&pose.cover<=.025)this.play('stop',.53)
      if(pressure>.9&&pose.pressure<=.9)this.play('hinge',.38,0,.87)
      if(pressure>.015&&pose.pressure<=.015)this.play('seat')
      if(lever>.962&&pose.lever<=.962)this.play('rewind',.88,0,.81)
      if(lever>.173&&pose.lever<=.173)this.play('lock')
    }
  }
  // Finger closure is limited by the thumb clearing the bar. A brief
  // reach that never seats a glove should not make a contact sound.
  hands(left:number,right:number){
    this.left=this.hand(this.left,left,-1)
    this.right=this.hand(this.right,right,1)
  }
  private hand(held:boolean|undefined,closure:number,side:number){
    const closed=closure>(held?.025:.13)
    if(held!==undefined&&held!==closed)
      this.play(closed?'grip':'unhook',.79,.26*side,1+.055*side)
    return closed
  }
  clip(distance:number){
    // At a remote attachment only the impulse at the harness is felt.
    if(distance<1.1)this.play('snap',.92,-.17)
    else this.play('grip',.48,-.21,.72)
  }
}
