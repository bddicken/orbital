import type {Vector3} from 'three'
import {CabinReflections} from './station/cabin-reflections'
import {CabinCloth} from './flight/cabin-cloth'
import {ContactSounds} from './flight/contact-sounds'
import {SuitVentilation} from './flight/suit-ventilation'
import {SuitSounds,suitCues} from './flight/suit-sounds'
import type {Keepsake} from './discovery/keepsakes'
import {KeepsakeSounds} from './discovery/sounds'
import type {CabinMechanisms} from './station/mechanisms'
import {CabinSystems} from './station/cabin-systems'
import {CabinAcoustics} from './station/acoustics'
import {CabinFoley,cabinCues} from './station/cabin-foley'
import type {Pilot} from './flight/pilot'
import type {Mode} from './flight/controls'
import type {Passage} from './flight/airlock'
import type {PoiskPassage} from './flight/poisk-passage'

// One second per suit cue, including a quiet margin at each end. Sound
// stays with the astronaut, even when the camera orbits the suit.
const clips={
  detent:0,release:1,seal:2,hinge:3,fabric:4,stop:5,seat:6,lock:7,
  grip:8,unhook:9,snap:10,wind:11,rewind:12,peel:13,
  sleeve:24,pull:25,loosen:26,
  ...suitCues,
  catch:27,rollers:28,unseat:29,gasket:30,secure:31,
}
type Clip=keyof typeof clips
const effort:Partial<Record<Clip,number>>={
  leftGrip:.16,rightGrip:.16,boots:.12,brake:.19,
  grip:.16,unhook:.08,wind:.29,rewind:.29,rollers:.22,secure:.21,pull:.2,peel:.12,
}
type HatchMotion=Pick<Passage,'lever'|'pressure'|'cover'|'grip'|'pull'>

// Let a run of grips or a heavy crank turn build up effort. Coasting,
// moving the camera and the fan in the suit all have independent clocks.
class Breathing {
  private source:AudioBufferSourceNode
  private mix:GainNode
  private effort=0
  private last=0
  constructor(ctx:AudioContext,buffer:AudioBuffer,suit:GainNode){
    this.source=ctx.createBufferSource()
    this.source.buffer=buffer
    this.source.loop=true
    this.mix=ctx.createGain()
    this.source.connect(this.mix).connect(suit)
    this.source.start()
  }
  work(amount:number){
    const now=this.source.context.currentTime
    this.effort=Math.min(1,this.effort*Math.exp((this.last-now)/8)+amount)
    this.last=now
    // Approach the new pace over a breath, then recover on the audio
    // clock even when the picture is still. Never restart a breath.
    const adjust=(param:AudioParam,delta:number)=>{
      param.cancelScheduledValues(now)
      param.setTargetAtTime(1+delta*this.effort,now,1.2)
      param.setTargetAtTime(1,now+3,7)
    }
    adjust(this.source.playbackRate,.094)
    adjust(this.mix.gain,.46)
  }
}

export class Ambience {
  private context?:AudioContext
  private cabin?:GainNode
  private suit?:GainNode
  private contacts?:AudioBuffer
  private effects?:GainNode
  private acoustics?:CabinAcoustics
  private reflections?:CabinReflections
  private systems?:CabinSystems
  private loadCabin?:()=>void
  private loadBreath?:()=>void
  private ventilation?:SuitVentilation
  private orlan=false
  private sleep?:number
  private breathing?:Breathing
  private foley:CabinFoley
  private objects?:KeepsakeSounds
  private playing=new Map<AudioBufferSourceNode,GainNode>()
  private mode:Mode='orbit'
  private movement:SuitSounds
  private contact:ContactSounds
  private cloth:CabinCloth
  enabled=false
  volume=.52
  constructor(private pilot:Pilot){
    this.cloth=new CabinCloth(pilot,this.sound.bind(this))
    this.contact=new ContactSounds(pilot,this.sound.bind(this))
    this.movement=new SuitSounds(pilot,this.play.bind(this))
    this.foley=new CabinFoley(pilot,(cue,...args)=>this.sound(cabinCues[cue],...args))
  }
  get equipment(){
    if(this.mode==='inside'&&this.enabled&&this.contacts&&!document.hidden)return this.foley
  }
  touch(item:Keepsake){
    if(this.equipment&&this.context?.state==='running')this.objects?.touch(item)
  }
  listen(controls?:CabinMechanisms){
    if(!this.enabled||this.mode!=='inside'||document.hidden)return
    if(this.context){
      this.contact.update(this.context.currentTime,false)
      this.cloth.update(this.context.currentTime)
    }
    this.systems?.update(this.pilot,controls)
    this.acoustics?.update(this.pilot.position,this.pilot.quarters)
    this.foley.update()
    this.objects?.update()
    this.reflections?.update(this.playing.size>0)
  }
  private create() {
    const ctx=this.context!
    const load=async(file:string,revision:number)=>{
      const response=await fetch('./audio/'+file+'.m4a?rev='+revision)
      if(!response.ok)throw Error('Missing audio')
      return ctx.decodeAudioData(await response.arrayBuffer())
    }
    const bus=()=>{
      const mix=ctx.createGain()
      mix.gain.value=0
      mix.connect(ctx.destination)
      return mix
    }
    this.objects=new KeepsakeSounds(this.pilot,ctx,this.sound.bind(this))
    this.effects=bus()
    this.reflections=new CabinReflections(this.pilot,ctx,this.effects)
    void load('contact',11).then(buffer=>{this.contacts=buffer}).catch(()=>{})
    // Decode only the surroundings we actually visit. Keep the wearer
    // on an independent clock when changing the life support hardware.
    this.loadCabin=()=>{
      this.loadCabin=undefined
      const room=this.cabin=bus()
      void load('ambient',2).then(buffer=>{
        const source=ctx.createBufferSource()
        source.buffer=buffer
        source.loop=true
        this.acoustics=new CabinAcoustics(ctx,source,room)
        source.start()
      }).catch(()=>{})
      void load('systems',1).then(buffer=>{
        this.systems=new CabinSystems(ctx,buffer,room)
      }).catch(()=>{})
    }
    const helmet=this.suit=bus()
    this.ventilation=new SuitVentilation(ctx,helmet,orlan=>orlan?load('orlan',1):load('helmet',3))
    this.loadBreath=()=>{
      this.loadBreath=undefined
      void load('breath',1).then(buffer=>{this.breathing=new Breathing(ctx,buffer,helmet)}).catch(()=>{})
    }
  }
  async toggle() {
    this.enabled=!this.enabled
    if(this.enabled){
      try{
        this.context??=new AudioContext()
        clearTimeout(this.sleep)
        this.sleep=undefined
        await this.context.resume()
      }catch(e){this.enabled=false;throw e}
    }
    this.mix()
  }
  private quiet(){
    this.pilot.impact=undefined
    this.contact.clear()
    this.cloth.clear()
    this.systems?.clear()
    this.reflections?.clear()
    this.movement.clear()
    this.foley.clear()
    this.objects?.clear()
    if(!this.playing.size)return
    const now=this.context!.currentTime
    for(const [source,mix] of this.playing){
      mix.gain.setTargetAtTime(0,now,.004)
      source.stop(now+.024)
    }
    this.playing.clear()
  }
  enter(mode:Mode,orlan=false){
    this.quiet()
    this.orlan=orlan
    this.mode=mode
    this.mix()
  }
  mix() {
    const ctx=this.context
    if(!ctx)return
    const at=ctx.currentTime
    const volume=this.enabled&&!document.hidden&&this.mode!=='orbit'?this.volume:0
    clearTimeout(this.sleep)
    if(!volume){
      this.quiet()
      // Let fades and short release tails finish before stopping the
      // device. Resume from a gesture or from the next audible view.
      this.sleep=window.setTimeout(()=>{void ctx.suspend().catch(()=>{})},210)
    }else{
      if(this.sleep!==undefined){
        this.sleep=undefined
        void ctx.resume().catch(()=>{})
      }
      if(!this.effects)this.create()
      this.pilot.impact=this.contact.impact
      if(this.mode==='inside')this.loadCabin?.()
      else this.loadBreath?.()
    }
    this.ventilation?.select(volume&&this.mode==='eva'?this.orlan:undefined)
    const fade=volume?.18:.024
    this.effects?.gain.setTargetAtTime(volume,at,.008)
    this.cabin?.gain.setTargetAtTime(this.mode==='inside'?volume:0,at,fade)
    this.suit?.gain.setTargetAtTime(this.mode==='eva'?volume:0,at,fade)
  }
  private play(clip:Clip,level=1,pan=0,rate=1,cycle=false){
    if(this.mode!=='eva')return
    const work=effort[clip]
    if(work&&this.enabled&&!document.hidden)this.breathing?.work(work)
    return this.sound(clips[clip],level,pan,rate,cycle)
  }
  private sound(offset:number,level:number,pan:number,rate:number,cycle=false,seconds=.99,origin?:Vector3){
    const ctx=this.context
    if(!this.enabled||!this.contacts||!this.effects||!ctx||ctx.state!=='running'||document.hidden)return
    const source=ctx.createBufferSource(),mix=ctx.createGain(),balance=ctx.createStereoPanner()
    source.buffer=this.contacts
    source.playbackRate.value=rate
    balance.pan.value=pan
    mix.gain.value=level
    const bus=this.mode==='inside'?this.reflections?.input(origin):undefined
    source.connect(mix).connect(balance).connect(bus??this.effects)
    this.playing.set(source,mix)
    source.onended=()=>this.playing.delete(source)
    if(cycle){
      // A 120 ms crossfade is already printed across each loop point.
      source.loop=true
      source.loopStart=offset+.06
      source.loopEnd=offset+.94
      source.start(ctx.currentTime,source.loopStart)
    }else source.start(ctx.currentTime,offset,seconds)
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
      if(pressure<.001&&pose.pressure>=.001)this.play('seal',.83)
      if(pressure<.03&&pose.pressure>=.03)this.play('hinge',.51)
      if(cover<.015&&pose.cover>=.015)this.play('peel',.93,-.07,.83)
      if(cover<.156&&pose.cover>=.156)this.play('fabric',1.12,.08,.88)
      if(cover<.984&&pose.cover>=.984)this.play('stop',.57)
    }else{
      if(cover>.984&&pose.cover<=.984)this.play('fabric',.95,.08,1.04)
      if(cover>.025&&pose.cover<=.025)this.play('stop',.53)
      if(pressure>.17&&pose.pressure<=.17)this.play('hinge',.32,0,.87)
      if(pressure>.015&&pose.pressure<=.015)this.play('seat')
      if(lever>.962&&pose.lever<=.962)this.play('rewind',.88,0,.81)
      if(lever>.173&&pose.lever<=.173)this.play('lock')
    }
  }
  walk(dt:number,left:number,right:number){
    if(this.mode!=='eva'||!this.enabled||!this.context||document.hidden)return
    this.contact.update(this.context.currentTime,true)
    if(this.contacts&&this.context.state==='running')this.movement.update(dt,left,right)
  }
  lamp(on:boolean){
    this.play(on?'lampOn':'lampOff',on?.62:.71,.18,1)
  }
  clip(distance:number){
    this.movement.resetLine()
    // At a remote attachment only the impulse at the harness is felt.
    if(distance<1.1)this.play('snap',.92,-.17)
    else this.play('harness',.66,-.21,.94)
  }
}
