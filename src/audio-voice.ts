import {Vector3} from 'three'
import type {Pilot} from './flight/pilot'

export interface Voice{
  source:AudioBufferSourceNode
  mix:GainNode
  balance:StereoPannerNode
}
export type StartVoice<Cue=number>=(cue:Cue,gain:number,pan:number,rate:number,cycle?:boolean,seconds?:number,origin?:Vector3)=>Voice|undefined

const delta=new Vector3(),right=new Vector3()
export function pan(pilot:Pilot,point:Vector3){
  delta.subVectors(point,pilot.position)
  right.set(1,0,0).applyQuaternion(pilot.attitude)
  return .72*delta.dot(right)/Math.max(.36,delta.length())
}

export function releaseVoice({source,mix}:Voice){
  const now=source.context.currentTime
  mix.gain.setTargetAtTime(0,now,.012)
  source.stop(now+.072)
}
