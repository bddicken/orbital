import {Quaternion} from 'three'
import type {Controls} from './controls'

// Allow for a 30 Hz input device, with a little easing left even at
// the end of that interval. All sample times are in milliseconds.
const packet=34,response=37

// At 120 Hz, one mouse packet can span two refreshes. At 60 Hz,
// several can arrive together. Keep the time of each batch with its aim.
export class LookMotion {
  private path=Array.from({length:3},()=>({at:0,aim:new Quaternion()}))
  private sample=new Quaternion()
  private latency=0

  reset(){
    if(this.path[0].at)for(const point of this.path)point.at=0
  }

  follow(view:Quaternion,target:Quaternion,dt:number,now:number,controls?:Pick<Controls,'lookTime'|'priorLookTime'>){
    const path=this.path,ms=dt*1000
    const at=controls?.lookTime??0,prior=controls?.priorLookTime??0
    // A new drag, a clock discontinuity or a paused tab starts fresh.
    const interrupted=at>0&&(at<=prior||at-prior>45)
    if(!prior||prior!==path[0].at||interrupted)this.reset()
    if(at){
      const point=path.pop()!
      point.at=at
      point.aim.copy(target)
      path.unshift(point)
      // A browser can hold touch events for one or two refreshes. Keep
      // the same time offset across a drag while the last sample still
      // covers the next display tick. A faster packet can reduce it.
      const interval=path[2].at?(at-path[2].at)/2:at-path[1].at
      const age=now-at,wait=Math.max(0,interval-ms)
      const offset=path[1].at?Math.max(age+wait-packet,Math.min(this.latency,age)):age-16
      this.latency=Math.max(0,Math.min(50,offset))
    }
    // Initial motion, keyboard input and the end of a turn retain the
    // usual response. Never predict past the last received position.
    const [latest,previous,older]=path
    const age=now-this.latency-latest.at
    if(!previous.at||Math.abs(age)>40){
      view.slerp(target,1-Math.exp(-23*dt))
      return
    }
    // Average up to three fresh readings to soften whole-pixel mouse
    // steps. Give older samples less weight as the latest packet ages.
    this.sample.copy(previous.aim)
    let midpoint=previous.at
    if(older.at){
      this.sample.slerp(older.aim,.5)
      midpoint=(previous.at+older.at)*.5
    }
    const gap=latest.at-midpoint
    const weight=Math.max(0,Math.min(older.at?2/3:.5,(26-age)/gap))
    this.sample.slerp(latest.aim,1-weight)
    // The weighted sample already includes part of the response time.
    // A constant-speed turn advances by exactly one display step.
    const delay=Math.min(packet,age+weight*gap)
    view.slerp(this.sample,ms/(ms+response-delay))
  }
}
