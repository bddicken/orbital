import {MathUtils,Vector3} from 'three'
import type {OrbitFrame} from '../orbit'
import type {Shutters} from './cupola'
import {PoiskShades} from './poisk'
import {modules,type RoomId} from './layout'
import {WindowGlints} from '../render/window-glints'
import {SkyReflections} from '../render/sky-reflections'
import {CabinSun} from '../render/cabin-sun'
import {OccupiedSun} from '../render/occupied-sun'
import {windowsOf,receivesSun,type Aperture,type WindowCovers} from './window-layout'

// Sample the portion of the sky admitted by a recessed aperture. The
// solver already accounts for the geometric loss inside the barrel.
// Normalise these weights, which only describe the view through it.
function sightlines(id:RoomId,glass:Aperture){
  const room=modules[id]
  const outward=glass.outward.clone().applyQuaternion(room.rotation)
  const up=glass.up.clone().applyQuaternion(room.rotation)
  const right=up.clone().cross(outward)
  const width=(glass.bottom+glass.top)/2
  const n=320
  const rays=new Float32Array(4*n)
  let total=0
  for(let i=0;i<n;i++){
    const r=Math.sqrt((i+.5)/n),a=2.39996322973*i
    const x=r*Math.cos(a),y=r*Math.sin(a),z=Math.sqrt(1-r*r)
    const ray=outward.clone().multiplyScalar(z).addScaledVector(right,x).addScaledVector(up,y)
    // Fraction of the outer opening visible along this direction.
    const dx=Math.abs(x)*glass.depth/(width*z)
    const dy=Math.abs(y)*glass.depth/(glass.height*z)
    const d=Math.min(1,Math.hypot(dx,dy))
    const fraction=glass.round?2*(Math.acos(d)-d*Math.sqrt(1-d*d))/Math.PI:
      Math.max(0,1-dx)*Math.max(0,1-dy)
    ray.toArray(rays,4*i)
    rays[4*i+3]=fraction
    total+=fraction
  }
  for(let i=3;i<rays.length;i+=4)rays[i]/=total
  return rays
}

// Integrate a diffuse, cloudy Earth over the outward hemisphere. A
// tangent view can still see sunlit ground after local sunset. Keep the
// Sun's direct beam on its own shadow pass. No Earth textures are needed.
export function skyColor(rays:Float32Array,frame:Pick<OrbitFrame,'km'|'sun'>,out:Vector3){
  const r=1+frame.km/6378.137
  const sun=frame.sun
  let white=0,haze=0
  for(let j=0;j<rays.length;j+=4){
    const y=rays[j+1],weight=rays[j+3]
    if(y>=0||weight<=0)continue
    const disc=1-r*r*(1-y*y)
    if(disc<-.013)continue
    const t=-r*y-Math.sqrt(Math.max(0,disc))
    const incidence=sun.x*rays[j]*t+sun.y*(r+y*t)+sun.z*rays[j+2]*t
    const visible=weight*MathUtils.smoothstep(disc,-.013,.008)
    const day=Math.max(0,incidence)
    white+=visible*day
    haze+=visible*MathUtils.smoothstep(incidence,-.137,.19)*(.084+.313*(1-day)*(1-day))
  }
  return out.set(.79*white+.338*haze,.899*white+.582*haze,white+haze)
}

export class Daylight {
  readonly weights:Vector3[]
  readonly solar?:CabinSun
  readonly glints?:WindowGlints
  private samples:Float32Array[]
  private previous=new Vector3(9,0,0)
  private revision=-1
  private altitude=0
  constructor(readonly id:RoomId,portable=false){
    if(!portable&&receivesSun(id))this.solar=new CabinSun(id)
    this.samples=windowsOf(id).map(aperture=>sightlines(id,aperture))
    this.weights=this.samples.map(()=>new Vector3())
    if(!portable&&this.weights.length)this.glints=new WindowGlints(this)
  }
  update(frame:OrbitFrame,shutters?:WindowCovers){
    const revision=shutters?.revision??0
    if(this.revision===revision&&this.previous.distanceToSquared(frame.sun)<1.e-7&&
      Math.abs(this.altitude-frame.km)<.1)return
    this.previous.copy(frame.sun)
    this.altitude=frame.km
    this.revision=revision
    for(let i=0;i<this.samples.length;i++){
      const open=shutters?.transmission(i)??1
      const value=this.weights[i]
      if(open<=0)value.setScalar(0)
      else skyColor(this.samples[i],frame,value).multiplyScalar(open*2.39)
    }
  }
}

export class WindowFields {
  readonly openings:{at:Vector3;area:number;sky:Vector3}[]=[]
  private rooms=new Map<RoomId,Daylight>()
  shutters?:Shutters
  readonly poisk=new PoiskShades()
  portable=false
  readonly occupied=new OccupiedSun()
  private active?:CabinSun
  private reflected?:SkyReflections
  get solar(){return this.active}
  select(id:RoomId,enabled:boolean){
    const room=enabled?this.rooms.get(id):undefined
    // The dome illuminates the open hatch and the passage directly
    // above it. Crossing the pressure ring must not reset its field.
    const solar=enabled&&id==='tranquility'?this.rooms.get('cupola')?.solar:room?.solar
    if(this.active===solar&&this.reflected===room?.glints?.reflected)return
    if(this.active!==solar){
      this.active?.release()
      this.occupied.release()
    }
    if(this.reflected!==room?.glints?.reflected)this.reflected?.release()
    this.active=solar
    this.reflected=room?.glints?.reflected
  }
  register(id:RoomId){
    let entry=this.rooms.get(id)
    if(!entry){
      entry=new Daylight(id,this.portable)
      if(!entry.weights.length)throw Error('Missing cabin window '+id)
      for(const [i,{center,height,round,bottom,top}] of windowsOf(id).entries()){
        const area=round?Math.PI*(bottom/2)**2:height*(bottom+top)*.5
        this.openings.push({at:center.applyMatrix4(modules[id].transform),area,sky:entry.weights[i]})
      }
      this.rooms.set(id,entry)
    }
    return entry
  }
  weights(id:RoomId){return this.rooms.get(id)?.weights}
  reflections(id:RoomId){return this.rooms.get(id)?.glints}
  brightness(id:RoomId){
    const ports=this.rooms.get(id)?.weights
    if(!ports?.length)return 0
    let power=0
    for(const sky of ports)power+=sky.y
    return power/ports.length
  }
  private covers(id:RoomId){
    return id==='cupola'?this.shutters:id==='poisk'?this.poisk:undefined
  }
  update(frame:OrbitFrame){
    this.active?.update(frame,this.covers(this.active.id))
    for(const field of this.rooms.values()){
      field.update(frame,this.covers(field.id))
    }
    this.reflected?.update()
  }
}
