import {Vector3} from 'three'
import {pan,type StartVoice} from '../audio-voice'
import {bagX,bagZ,berths,type Berth} from '../station/berths'
import {modules,transitAt,type Passage} from '../station/layout'
import type {Pilot} from './pilot'

// Sleep restraints hang at the side of each berth. Use the same
// attachment line as the quilted bags in the cabin model.
const bags=new Map(berths.map(b=>[b,b.world(modules.harmony,bagX,0,bagZ)]))

export class CabinCloth {
  private previous=new Vector3()
  private delta=new Vector3()
  private last=-Infinity
  private played=-Infinity
  private tunnel?:Passage
  private near?:Berth
  private index=0
  constructor(private pilot:Pilot,private play:StartVoice){}
  update(now:number){
    const eye=this.pilot.position,dt=now-this.last
    if(dt<=0)return
    this.last=now
    if(eye.equals(this.previous)&&Number.isFinite(dt))return
    const delta=this.delta.subVectors(eye,this.previous)
    this.previous.copy(eye)
    const continuous=dt<.23&&delta.lengthSq()<.45**2
    // Shoulders draw in as the eyes enter the seal. Moving only the
    // camera, starting in the tunnel or pausing there stays quiet.
    const tube=transitAt(eye)
    if(continuous&&tube&&tube!==this.tunnel&&now-this.played>.91){
      const speed=delta.dot(tube.direction)/dt
      if(Math.abs(speed)>.19){
        const amount=Math.min(1,Math.abs(speed)*.55)
        const clip=100+this.index++%4,side=clip%2?.18:-.18
        this.play(clip,(tube.round?.54:.47)*Math.sqrt(amount),side,.81+.21*amount)
        this.played=now
      }
    }
    this.tunnel=tube
    const berth=!tube&&eye.distanceToSquared(modules.harmony.center)<12?this.pilot.berth?.berth:undefined
    if(!berth){this.near=undefined;return}
    const local=berth.local(modules.harmony,eye),bag=bags.get(berth)!
    const close=this.near===berth
    const touching=(local.x-bagX)**2+(local.z-bagZ)**2<(close?.46:.397)**2
    if(continuous&&touching!==close&&now-this.played>.61){
      const speed=delta.length()/dt
      if(speed>.072){
        const gain=Math.sqrt(Math.min(1,speed*1.18))
        this.play(touching?104:105,(touching?.34:.56)*gain,pan(this.pilot,bag),.92+.12*gain,false,undefined,bag)
        this.played=now
      }
    }
    this.near=touching?berth:undefined
  }
  clear(){
    this.near=this.tunnel=undefined
    this.last=this.played=-Infinity
  }
}
