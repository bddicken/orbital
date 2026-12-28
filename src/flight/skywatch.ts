import {MathUtils,Vector3} from 'three'
import type {Orbit,OrbitFrame} from '../orbit'
import {equator} from '../earth'
import {bins,charts,greenHeight,oval,type Forecast} from '../weather/aurora'
import {sorties,type Sortie} from './pilot'
import type {Hull} from './collision'

const radius=equator+greenHeight

interface Arc {position:Vector3; strength:number}
interface SkyView {
  when:number
  direction:Vector3
  northern:boolean
  score:number
}

// Score a fixed forecast against a sequence of simulated station positions.
// Sample the lower, brighter green layer of each arc. Account for darkness
// at the arc, lighting at the observer and the intervening ellipsoid.
function locations(values:Uint8Array){
  return charts.map(pole=>{
    const field=oval(values,pole),list:Arc[]=[]
    for(let i=0;i<bins;i+=2){
      const strength=field[i*4+2]
      if(strength<7)continue
      const a=i*Math.PI*2/bins,r=field[i*4]
      const position=new Vector3(Math.cos(a)*Math.sin(r),Math.sin(a)*Math.sin(r),Math.cos(r))
        .applyMatrix3(pole).multiplyScalar(radius)
      position.z/=1.00336409
      list.push({position,strength})
    }
    return list
  })
}

function view(frame:OrbitFrame,arcs:Arc[]):SkyView|undefined{
  if(frame.sun.y>-.23||Math.abs(frame.lat)<11||!arcs.length)return
  const sun=frame.sun.clone().applyMatrix3(frame.worldToEarth)
  const origin=frame.position
  const near=new Vector3(),d=new Vector3()
  const focus=new Vector3(),best=new Vector3()
  let total=0,peak=0
  for(const arc of arcs){
    const {position,strength}=arc
    const dark=1-MathUtils.smoothstep(position.dot(sun)/radius,-.206,.023)
    if(dark<.02)continue
    d.subVectors(position,origin)
    const length=d.length()
    if(length>4130)continue
    d.multiplyScalar(1/length)
    near.copy(origin).addScaledVector(d,MathUtils.clamp(-origin.dot(d),0,length))
    near.z*=1.00336409
    const vis=MathUtils.smoothstep(near.length(),6387,6439)
    const w=strength*strength*dark*vis/(length+470)
    if(w>peak){
      best.copy(d)
      peak=w
    }
    focus.addScaledVector(d,w)
    total+=w
  }
  if(total<.07||peak<.01)return
  const direction=focus.normalize().lerp(best,.35).normalize().applyMatrix3(frame.worldToEarth.clone().transpose())
  const score=total*(.11+.89*MathUtils.smoothstep(-frame.sun.y,.23,.451))
  return {direction,score,when:frame.when,northern:frame.lat>0}
}

export function findAurora(orbit:Orbit,from:number,forecast:Forecast){
  const paths=locations(forecast.values)
  if(!paths.some(p=>p.length))return
  let best:SkyView|undefined
  const check=(delta:number)=>{
    const frame=orbit.frame(from+delta)
    const v=view(frame,paths[frame.lat>0?0:1])
    if(!v)return
    // Prefer a nearby opportunity while still allowing a brighter, better
    // aligned pass to win across several successive orbits.
    v.score*=1/(1+delta/13_800_000)
    if(!best||v.score>best.score)best=v
  }
  for(let dt=0;dt<86_400_000;dt+=90_000){
    check(dt)
    if(dt>=6*3600_000&&best&&best.score>1.48)break
  }
  const coarse=best?.when
  if(coarse!==undefined)for(let i=-5;i<=5;i++)check(Math.max(0,coarse-from+i*15_000))
  return best
}

// Use an existing, tested tether attachment. Reject a view if the center
// is obscured, and test a small fan to account for the wings and truss.
export function clearView(direction:Vector3,hull:Hull){
  const candidates:Sortie[]=['arrays','kibo','cupola','quest','truss','aft','poisk']
  const right=direction.clone().cross(new Vector3(0,1,0)).normalize()
  const up=right.clone().cross(direction).normalize()
  const probe=new Vector3()
  let best=candidates[0],highest=-Infinity
  for(const id of candidates){
    const here=new Vector3(...sorties[id].start)
    let score=.02*direction.dot(here)
    for(const x of [-.38,-.19,0,.19,.38])for(const y of [-.18,0,.18]){
      probe.copy(direction).addScaledVector(right,x).addScaledVector(up,y).normalize()
      if(hull.raycast(here,probe,130))score-=x===0&&y===0?100:y===0?3:1
    }
    if(score>highest){best=id;highest=score}
  }
  return best
}
