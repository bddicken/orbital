import {MathUtils,Vector3} from 'three'
import {pan,releaseVoice,type Voice} from '../audio-voice'
import type {Pilot} from '../flight/pilot'
import {berths} from './berths'
import {modules,transferRing,transitAt,type RoomId} from './layout'
import type {CabinMechanisms} from './mechanisms'

// Six four-second loops, each with 350 ms of overlap on either side.
const offsets={pump:0,fan:4,chiller:8,duct:12,supply:16,return:20}
type Machine={sound:keyof typeof offsets;at:Vector3;level:number;rate:number;cover?:string}
const {destiny,kibo,tranquility,zvezda,beam,quest}=modules
const ring=transferRing(zvezda),bay=(zvezda.length/2-ring)/10
// Room-local fittings, in the same frames as the rack faces and ducts.
const sources:Partial<Record<RoomId,Machine[]>>={
  destiny:[
    {sound:'pump',at:destiny.world(-1.16,.252,-2.752),level:1.07,rate:1,cover:'Pump access'},
    {sound:'chiller',at:destiny.world(-1.12,-.48,2.99),level:.89,rate:1.04},
  ],
  kibo:[
    {sound:'chiller',at:kibo.world(-1.28,.36,-2.99),level:.73,rate:.97},
    {sound:'pump',at:kibo.world(-1.31,.62,-.74),level:.47,rate:.82},
  ],
  tranquility:[
    {sound:'pump',at:tranquility.world(-.08,-1.24,-.54),level:.91,rate:.77,cover:'WRS 2 cover'},
    {sound:'chiller',at:tranquility.world(-.08,-1.24,-1.92),level:.83,rate:.91,cover:'WRS 1 cover'},
  ],
  zvezda:[
    {sound:'fan',at:zvezda.world(.677,-.21,ring+.5*bay+.29),level:1.11,rate:1},
    {sound:'duct',at:zvezda.world(-.792,.28,ring+2.5*bay-.106),level:.58,rate:.86},
  ],
  beam:[{sound:'duct',at:beam.world(-.469,-.308,1.089),level:.56,rate:.93}],
  quest:[{sound:'duct',at:quest.world(.427,1.13,.318),level:.63,rate:1.08}],
}
// Keep the relative spread measured between the four sleep stations
// (ICES-2024-354, Fig. 5) after adding the muffled aisle noise.
const fanLevel={Port:1,Starboard:1.01,Overhead:1.15,Deck:.81}
// Relative delivery of the low, medium and high settings, in m³/min
// (NASA 20100017014, p. 5). The recordings represent medium speed.
const flow=[1.8,2.3,2.6]
const vents=berths.map((berth,i)=>[
  {sound:'supply',at:berth.world(modules.harmony,0,.78,-.24),level:.71,rate:1+.003*i},
  {sound:'return',at:berth.world(modules.harmony,0,-.76,-.21),level:.49,rate:1-.004*i},
] satisfies Machine[])
const delta=new Vector3()
type Track=Voice&{
  filter?:BiquadFilterNode
  level:number
  side:number
  tone:number
  rate:number
  seen:number
}

// The continuous cabin recording supplies the diffuse noise floor.
// Allocate positional sources only while within earshot of the hardware.
export class CabinSystems {
  private tracks=new Map<Machine,Track>()
  private frame=0
  private next=0
  constructor(private ctx:AudioContext,private buffer:AudioBuffer,private output:AudioNode){}
  private start(item:Machine,side:number,tone:number,rate:number):Track{
    const ctx=this.ctx,source=ctx.createBufferSource(),mix=ctx.createGain(),balance=ctx.createStereoPanner()
    const offset=offsets[item.sound]
    source.buffer=this.buffer
    source.loop=true
    source.loopStart=offset+.35
    source.loopEnd=offset+3.65
    source.playbackRate.value=rate
    mix.gain.value=0
    balance.pan.value=side
    const filter=item.cover||item.sound==='fan'?ctx.createBiquadFilter():undefined
    if(filter){
      if(item.sound==='fan'){
        filter.type='highshelf'
        filter.frequency.value=760
        filter.gain.value=tone
      }else{
        filter.type='lowpass'
        filter.frequency.value=tone
        filter.Q.value=-3
      }
      source.connect(filter).connect(mix)
    }else source.connect(mix)
    mix.connect(balance).connect(this.output)
    // Resume mid-revolution. Two cabinets using the same motor recording
    // should not start phase-locked whenever a hatch comes into view.
    const phase=Math.abs(item.at.x+item.at.y*.77+item.at.z*.31)
    source.start(ctx.currentTime,source.loopStart+(ctx.currentTime*rate+phase)%3.3)
    const track={source,mix,balance,filter,side,level:0,tone,rate,seen:this.frame}
    this.tracks.set(item,track)
    return track
  }
  private hear(item:Machine,pilot:Pilot,weight:number,opening=1,speed=1,at=item.at,axis?:Vector3){
    const d=pilot.position.distanceTo(at)
    if(d>3.8)return
    const falloff=(1-MathUtils.smoothstep(d,2.2,3.8))/Math.sqrt(1+1.35*d*d)
    // Airflow is brighter directly in the outlet stream. The low motor
    // tone carries around the sides of the shroud as well.
    const air=axis?(1-MathUtils.smoothstep(d,.48,1.55))*
      MathUtils.smoothstep(delta.subVectors(pilot.position,at).dot(axis)/Math.max(.01,d),.45,.955):0
    const gain=weight*item.level*falloff*(.71+.29*opening)*speed*speed*(1+.43*air)
    if(gain<.009)return
    const side=pan(pilot,at)
    const tone=item.sound==='fan'?5.6*air:890+opening*5950
    const rate=item.rate*speed
    const track=this.tracks.get(item)??this.start(item,side,tone,rate)
    track.seen=this.frame
    const now=this.ctx.currentTime
    // The rotors coast down a little longer than they take to spin up.
    // The visible blower already carries its own inertia.
    const ramp=item.sound==='fan'?.031:rate===track.rate?.08:rate>track.rate?.19:.29
    if(rate!==track.rate){
      track.source.playbackRate.setTargetAtTime(rate,now,ramp)
      track.rate=rate
    }
    if(Math.abs(track.level-gain)>.002){
      track.mix.gain.setTargetAtTime(gain,now,ramp)
      track.level=gain
    }
    if(Math.abs(track.side-side)>.004){
      track.balance.pan.setTargetAtTime(side,now,.044)
      track.side=side
    }
    if(track.filter&&Math.abs(track.tone-tone)>(axis?.04:15)){
      const param=axis?track.filter.gain:track.filter.frequency
      param.setTargetAtTime(tone,now,.055)
      track.tone=tone
    }
  }
  private room(id:RoomId,pilot:Pilot,weight:number,controls?:CabinMechanisms){
    if(weight<.004)return
    const items=sources[id]
    if(items)for(const item of items){
      if(item.sound==='fan'&&controls?.blower){
        const {speed,outlet,airflow}=controls.blower
        this.hear(item,pilot,weight,1,speed,outlet,airflow)
        continue
      }
      const cover=item.cover&&controls?.rooms.get(id)?.find(p=>p.motion.name===item.cover)
      this.hear(item,pilot,weight,cover?cover.fraction:item.cover?0:1)
    }
    if(id==='harmony'&&pilot.quarters){
      const inside=pilot.quarters.current(pilot.position)
      const depth=inside?MathUtils.smoothstep(-inside.berth.local(modules.harmony,pilot.position).z,0,.44):0
      for(const [i,door] of pilot.quarters.doors.entries()){
        const leak=.24*door.fraction*(1-depth)
        const gain=(leak+(door===inside?depth:0))*fanLevel[door.berth.name]
        if(!gain)continue
        const dial=controls?.rooms.get(id)?.find(p=>p.motion.fan===i)
        const speed=flow[Math.round((dial?.fraction??.5)*2)]/flow[1]
        this.hear(vents[i][0],pilot,weight*gain,1,speed)
        if(door===inside&&depth)this.hear(vents[i][1],pilot,weight*depth*fanLevel[door.berth.name],1,speed)
      }
    }
  }
  update(pilot:Pilot,controls?:CabinMechanisms){
    const now=this.ctx.currentTime
    if(now<this.next)return
    this.next=now+.037
    this.frame++
    const tube=transitAt(pilot.position)
    if(tube){
      const z=delta.subVectors(pilot.position,tube.a).dot(tube.direction)
      const t=MathUtils.smoothstep(z,0,tube.length)
      this.room(tube.from.id,pilot,1-t,controls)
      this.room(tube.to.id,pilot,t,controls)
    }else this.room(pilot.room.id,pilot,1,controls)
    for(const [item,track] of this.tracks){
      if(track.seen===this.frame)continue
      releaseVoice(track)
      this.tracks.delete(item)
    }
  }
  clear(){
    for(const track of this.tracks.values())releaseVoice(track)
    this.tracks.clear()
    this.next=0
  }
}
