import {Quaternion} from 'three'
import type {Controls} from './controls'

// Holds just the last few direction samples. At 120 Hz, one mouse
// packet can span two refreshes. At 60 Hz, several can arrive together.
export class LookMotion {
  private path=Array.from({length:5},()=>({at:0,aim:new Quaternion()}))
  private sample=new Quaternion()
  private latency=0

  reset(){
    if(this.path[0].at)for(const point of this.path)point.at=0
  }

  follow(view:Quaternion,target:Quaternion,dt:number,now:number,controls?:Pick<Controls,'lookTime'|'priorLookTime'>){
    const path=this.path
    const at=controls?.lookTime??0,prior=controls?.priorLookTime??0
    // A new drag, a clock discontinuity or a paused tab starts fresh.
    const interrupted=at>0&&(at<=prior||at-prior>45)
    if(!prior||prior!==path[0].at||interrupted)this.reset()
    if(at){
      const point=path.pop()!
      point.at=at
      point.aim.copy(target)
      path.unshift(point)
    }
    const ms=dt*1000
    const interval=path[2].at?(path[0].at-path[2].at)/2:path[0].at-path[1].at
    if(at){
      // A browser can hold touch events for one or two refreshes. Keep
      // the same time offset across a drag while the last sample still
      // covers the next display tick. A faster packet can reduce it.
      const age=now-at,wait=Math.max(0,interval-ms)
      const offset=path[1].at?Math.max(age+wait-35,Math.min(this.latency,age)):age-16
      this.latency=Math.max(0,Math.min(50,offset))
    }
    // Initial motion, keyboard input and the end of a turn retain the
    // usual response. Never predict past the last received position.
    now-=this.latency
    const age=now-path[0].at
    if(!path[1].at||Math.abs(age)>40){
      view.slerp(target,1-Math.exp(-23*dt))
      return
    }
    // Interpolate about one packet behind the latest aim. For a later
    // packet, include its actual age in the remaining easing time.
    const delay=Math.min(35,Math.max(18,interval+2,age))
    const time=now-delay
    let goal=target
    for(let i=0;i<path.length-1;i++){
      const next=path[i],prev=path[i+1]
      if(time>=next.at||!prev.at)break
      goal=prev.aim
      if(prev.at<=time){
        goal=this.sample.slerpQuaternions(prev.aim,next.aim,(time-prev.at)/(next.at-prev.at))
        break
      }
    }
    // Include the sampling delay in the existing ~40 ms of easing.
    // For a constant-speed drag the angle to the sample represents
    // dt + (40 ms - delay), so this advances exactly one display step.
    view.slerp(goal,ms/(ms+40-delay))
  }
}
