import {MathUtils,Matrix3,Quaternion,Vector3} from 'three'
import {sitePosition,surfaceNormal,type Location} from '../earth'
import {DAY,type Orbit,type OrbitFrame} from '../orbit'
import {modules} from '../station/layout'
import type {Pilot} from './pilot'
import type {Hull} from './collision'

export type Target=Location & {name:string;region:string;id?:string}
export type Pass={
  target:Target
  when:number
  from:number
  until:number
  clear?:boolean
  range:number
  angle:number
  sunlight:number
  source:OrbitFrame['source']
}
export const horizonDays=2
const {radToDeg,degToRad,clamp}=MathUtils
const step=90_000
const limits={pass:57,follow:60.5}
const dome=modules.cupola
const threshold=Math.cos(degToRad(limits.follow))
const portrait=new Quaternion().setFromRotationMatrix(dome.transform)
  .multiply(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),Math.PI))

function closest(orbit:Orbit,point:Vector3,center:number) {
  // Within a pass the station-to-target range is locally convex. Reuse one
  // distance at each step of the golden-section search. Times are in ms.
  const f=(t:number)=>orbit.earthPosition(t).distanceToSquared(point)
  const phi=(Math.sqrt(5)-1)*.5
  let l=center-step,r=center+step
  let a=r-(r-l)*phi,b=l+(r-l)*phi
  let fa=f(a),fb=f(b)
  while(r-l>40){
    if(fa<fb){
      r=b;b=a;fb=fa
      a=r-(r-l)*phi;fa=f(a)
    }else{
      l=a;a=b;fa=fb
      b=l+(r-l)*phi;fb=f(b)
    }
  }
  return Math.round((l+r)*.5)
}

export class PassFinder {
  private revision=-1
  private origin=NaN
  private path:Vector3[]=[]
  constructor(private orbit:Orbit,private hull?:Hull){}
  find(target:Target,start:number):Pass[]{
    const origin=Math.floor(start/step)*step-step
    const end=start+horizonDays*DAY
    // Bound the latitude even for unusually high ISS orbits. The angle
    // limit below is applied to every individual approach.
    if(Math.abs(target.lat)>63)return []
    if(this.origin!==origin||this.revision!==this.orbit.revision){
      this.revision=this.orbit.revision
      this.origin=origin
      this.path=Array.from({length:Math.ceil(horizonDays*DAY/step)+4},(_,i)=>this.orbit.earthPosition(origin+i*step))
    }
    const point=sitePosition(target)
    const normal=surfaceNormal(target)
    const ranges=this.path.map(p=>p.distanceToSquared(point))
    const passes:Pass[]=[]
    for(let i=1;i<ranges.length-1;i++){
      if(ranges[i]>2000**2||ranges[i-1]<ranges[i]||ranges[i+1]<=ranges[i])continue
      const when=closest(this.orbit,point,origin+i*step)
      if(when<start||when>end)continue
      const {position,worldToEarth,sun,source}=this.orbit.frame(when)
      const delta=point.clone().sub(position)
      const angle=radToDeg(delta.angleTo(position.clone().negate()))
      if(angle>limits.pass||normal.dot(delta)>=0)continue
      const sunlight=radToDeg(Math.asin(clamp(normal.dot(sun.applyMatrix3(worldToEarth)),-1,1)))
      const pass={target,when,from:when-160_000,until:when+160_000,range:delta.length(),angle,sunlight,source}
      const visible=this.clearInterval(pass,normal)
      if(visible&&visible.when>=start&&visible.when<=end)passes.push(visible)
    }
    return passes
  }

  private clearInterval(pass:Pass,normal:Vector3){
    // Cygnus and the Russian visiting vehicles can sit between the
    // observer and an oblique target. Find the best continuous part of
    // each approach. Leave a margin around solar panels and booms.
    const camera={position:new Vector3(),target:new Quaternion(),attitude:new Quaternion()}
    const a=new Vector3(),b=new Vector3(),dir=new Vector3()
    const sight=new Observation(pass)
    const interval=4000
    let first:number|undefined
    let best:Pass|undefined
    let score=-Infinity
    const limit=pass.until
    for(let t=pass.from;t<=limit+interval;t+=interval){
      const frame=this.orbit.frame(t)
      let clear=t<=limit&&sight.aim(camera,frame)
      if(clear&&this.hull){
        dir.set(0,0,-1).applyQuaternion(camera.target)
        a.copy(sight.lens).addScaledVector(dir,1.45)
        b.copy(sight.lens).addScaledVector(dir,48)
        clear=!this.hull.obstruction(a,b,.216)
      }
      if(clear){first??=t;continue}
      if(first===undefined)continue
      const until=t-interval
      const span=until-first
      if(span>=28_000&&until>pass.when-120_000&&first<pass.when+120_000){
        const cushion=Math.min(24_000,span*.5)
        const when=clamp(pass.when,first+cushion,until-cushion)
        const value=Math.min(64_000,span)*.34-Math.abs(when-pass.when)
        if(value>score){
          const view=this.orbit.frame(when)
          sight.aim(camera,view)
          const sunlight=radToDeg(Math.asin(clamp(normal.dot(view.sun.applyMatrix3(view.worldToEarth)),-1,1)))
          best={...pass,when,from:first,until,range:sight.range,angle:sight.angle,sunlight,source:view.source}
          score=value
        }
      }
      first=undefined
    }
    return best
  }
}

// Start with the station's direction of travel at the top of the window.
// Parallel transport this frame from nadir, avoiding a roll singularity
// when passing directly over the target.
export class Observation {
  readonly lens=new Vector3()
  private readonly point:Vector3
  private readonly inverse=new Matrix3()
  private readonly gaze=new Vector3()
  private readonly shift=new Vector3()
  range=0
  angle=0
  constructor(readonly pass:Pass){
    this.point=sitePosition(pass.target)
  }
  aim(pilot:Pick<Pilot,'position'|'target'|'attitude'>,frame:OrbitFrame){
    if(frame.when<this.pass.from||frame.when>this.pass.until)return false
    const toLocal=this.inverse.copy(frame.worldToEarth).transpose()
    const look=this.gaze.subVectors(this.point,frame.position).applyMatrix3(toLocal)
    const cosine=look.dot(dome.axis)/look.length()
    if(cosine<threshold)return false
    // A handheld camera can reach much closer to the scratch pane
    // than the crew member's head. Aim from its entrance pupil and keep
    // both behind the trim, leaning across the window on oblique passes.
    const lean=this.shift.copy(look).multiplyScalar(1/look.dot(dome.axis)).sub(dome.axis)
      .multiplyScalar(-.148).clampLength(0,.215)
    pilot.position.copy(dome.center).addScaledVector(dome.axis,.169).add(lean)
    this.lens.copy(pilot.position).addScaledVector(dome.axis,.193)
    look.addScaledVector(this.lens,-.001)
    this.range=look.length()
    look.normalize()
    this.angle=radToDeg(look.angleTo(dome.axis))
    pilot.target.setFromUnitVectors(dome.axis,look).multiply(portrait)
    pilot.attitude.copy(pilot.target)
    return true
  }
}
