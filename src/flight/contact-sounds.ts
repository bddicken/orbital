import {Vector3,type Mesh} from 'three'
import {pan,type StartVoice} from '../audio-voice'
import {flexible,type Impact} from './collision'
import type {Pilot} from './pilot'

// The same tap under a thermal blanket has no airborne treble outside.
// Inside, use the surface that actually stopped the drift.
function cue(mesh:Mesh,suited:boolean,other:number){
  if(suited)return flexible(mesh)?99:98
  const name=Array.isArray(mesh.material)?'':mesh.material.name
  switch(name){
    case 'soft':case 'laminate':case 'rubber':return 88+other
    case 'polymer':case 'screen':return 92+other
    case 'metal':case 'machined':case 'spun':case 'anodized':return 94+other
    case 'Cupola optics':case 'Pressure window':case 'film':
    case 'visor':case 'optical':case 'instrumentGlass':case 'window':return 96
    case 'netting':case 'braid':case 'tracer':case 'grip':return 97
    default:return 90+other
  }
}

export class ContactSounds {
  readonly impact:Impact={point:new Vector3(),speed:0}
  private previous=-Infinity
  private played=-Infinity
  private sequence=0
  constructor(private pilot:Pilot,private play:StartVoice){}
  update(now:number,suited:boolean){
    const {speed,point,mesh}=this.impact
    if(!mesh)return
    this.impact.speed=0
    this.impact.mesh=undefined
    // Hold the contact while pressing against the same wall, even
    // when the next impulse is too small to hear. A corner can only
    // produce one sound, from the largest inward speed this frame.
    const fresh=now-this.previous>.15
    this.previous=now
    if(!fresh||speed<.23||now-this.played<.27)return
    const pressure=Math.min(1,(speed-.23)/1.57)
    const level=(.19+.63*Math.sqrt(pressure))*(suited?.74:1)
    const side=pan(this.pilot,point)*(suited?.54:1)
    const rate=.98+.067*Math.sin(++this.sequence*2.29)-pressure*.06
    this.play(cue(mesh,suited,this.sequence%2),level,side,rate,false,undefined,point)
    this.played=now
  }
  clear(){
    this.impact.mesh=undefined
    this.impact.speed=0
    this.played=this.previous=-Infinity
  }
}
