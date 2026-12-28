import {MathUtils,Vector3} from 'three'
import type {OrbitFrame} from '../orbit'
import {Shutters} from './cupola'
import {PoiskShades} from './poisk'
import {WorfShutter} from './worf'
import {KiboShutters} from './kibo-shutters'
import {ServiceCover} from './service-window'
import type {RoomId} from './layout'
import {WindowGlints} from '../render/window-glints'
import {SkyReflections} from '../render/sky-reflections'
import {CabinSun} from '../render/cabin-sun'
import {OccupiedSun} from '../render/occupied-sun'
import type {EarthSample} from '../render/earthshine'
import type {WindowShadows} from '../render/window-shadows'
import {skySamples,windowTransfers,type WindowTransfer} from '../render/window-transfer'
import {stationSun} from '../render/solar'
import {inflatedResponse} from '../raster'
import {incidentSun,stationWindows,receivesSun,sunWhite,type Aperture,type WindowCovers} from './window-layout'

// Sample the portion of the sky admitted by a recessed aperture. The
// solver already accounts for the geometric loss inside the barrel.
// Normalise these weights, which only describe the view through it.
export function sightlines(glass:Aperture&{right:Vector3}){
  const {outward,up,right}=glass
  const width=(glass.bottom+glass.top)/2
  const n=skySamples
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

// The first tile of earth-filter.frag is centred on nadir. Use the same
// bore weights as the analytic sky. Decode linear energy before summing.
// The Earth shader lights diffuse ground with 1.37 times its albedo and
// encodes sqrt(.48 * radiance). Convert back to cabin irradiance / pi.
function earthColor(rays:Float32Array,{pixels,side}:EarthSample,out:Vector3){
  let r=0,g=0,b=0
  const center=.5*(side-1)
  for(let i=0;i<rays.length;i+=4){
    const x=rays[i],y=rays[i+1],z=rays[i+2],w=rays[i+3]
    if(y>=-.15||w<=0)continue
    const k=center/(Math.abs(x)-y+Math.abs(z))
    const p=4*(Math.round(center+x*k)+side*Math.round(center+z*k))
    r+=w*pixels[p]**2
    g+=w*pixels[p+1]**2
    b+=w*pixels[p+2]**2
  }
  return out.set(r,g,b).multiplyScalar(incidentSun/(Math.PI*1.37*.48*255*255))
}

const reflected=new Vector3()
export class Daylight {
  readonly weights:Vector3[]
  readonly solar?:CabinSun
  readonly glints?:WindowGlints
  private samples:Float32Array[]
  private uncovered:Float32Array[]=[]
  private returned:number[]=[]
  private previous=new Vector3(9,0,0)
  private revision=-2
  private altitude=0
  private map?:EarthSample
  private colors:Vector3[]=[]
  private mix=0
  constructor(readonly id:RoomId,portable=false,private hull?:WindowTransfer[]){
    if(!portable&&receivesSun(id))this.solar=new CabinSun(id)
    this.samples=stationWindows(id).map((glass,i)=>{
      const rays=sightlines(glass)
      if(!hull)return rays
      const samples=hull[i].sky(rays)
      if(hull[i].moving){
        const source=samples.slice()
        source.set(rays)
        this.uncovered.push(source)
      }
      return samples
    })
    this.weights=this.samples.map(()=>new Vector3())
    if(!portable&&this.weights.length)this.glints=new WindowGlints(this)
  }
  update(frame:OrbitFrame,shutters?:WindowCovers,map?:EarthSample,mix=0){
    const revision=shutters?.revision??-1
    if(this.map===map&&this.mix===mix&&this.revision===revision&&this.previous.distanceToSquared(frame.sun)<1.e-7&&
      Math.abs(this.altitude-frame.km)<.1)return
    const moved=this.revision!==revision&&this.uncovered.length>0
    if(moved&&this.hull){
      const lids=shutters instanceof Shutters||shutters instanceof KiboShutters?shutters.open:undefined
      for(const [i,rays] of this.samples.entries()){
        const opening=shutters instanceof WorfShutter||shutters instanceof ServiceCover?
          1-shutters.closed:lids?.[i]??1
        this.returned[i]=this.hull[i].shade(this.uncovered[i],rays,opening,lids?.[6]??1)
      }
    }
    if(map&&(map!==this.map||moved)){
      for(const [i,rays] of this.samples.entries())earthColor(rays,map,this.colors[i]??=new Vector3())
    }
    this.map=map
    this.mix=mix
    this.previous.copy(frame.sun)
    this.altitude=frame.km
    this.revision=revision
    const sun=this.hull&&stationSun(frame)
    for(let i=0;i<this.samples.length;i++){
      const open=shutters&&!this.uncovered.length?shutters.transmission(i):1
      const value=this.weights[i]
      if(open<=0)value.setScalar(0)
      else{
        skyColor(this.samples[i],frame,value).multiplyScalar(2.39)
        // Night lights are boosted for viewing the surface from orbit.
        // Don't let them turn a dark window into a source of daylight.
        if(map)value.lerp(this.colors[i],mix*MathUtils.smoothstep(value.y,.001,.074))
        if(this.hull&&sun&&sun.mean>0){
          this.hull[i].reflected(sun.direction,reflected)
          reflected.x*=sun.color.r*sunWhite.r
          reflected.y*=sun.color.g*sunWhite.g
          reflected.z*=sun.color.b*sunWhite.b
          value.addScaledVector(reflected,(this.returned[i]??1)*incidentSun/Math.PI)
        }
        value.multiplyScalar(open)
      }
    }
  }
}

export class WindowFields {
  readonly openings:{at:Vector3;outward:Vector3;area:number;light:Vector3}[]=[]
  private rooms=new Map<RoomId,Daylight>()
  private hull?:Map<RoomId,WindowTransfer[]>
  shutters?:Shutters
  readonly poisk=new PoiskShades()
  readonly worf=new WorfShutter()
  readonly kibo=new KiboShutters()
  readonly service=new ServiceCover()
  planet?:EarthSample
  private first?:number
  portable=false
  readonly occupied=new OccupiedSun()
  private active?:CabinSun
  private reflected?:SkyReflections
  get solar(){return this.active}
  async prepare(){
    try{
      const response=await fetch('./interior/light/exterior.bin?rev=14')
      if(response.ok)this.hull=windowTransfers(await inflatedResponse(response))
    }catch{
      // A missed download leaves the unobstructed sky estimate in use.
    }
  }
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
      entry=new Daylight(id,this.portable,this.hull?.get(id))
      if(!entry.weights.length)throw Error('Missing cabin window '+id)
      for(const [i,{center,outward,height,round,bottom,top}] of stationWindows(id).entries()){
        const area=round?Math.PI*(bottom/2)**2:height*(bottom+top)*.5
        this.openings.push({at:center,outward,area,light:entry.weights[i]})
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
  covers(id:RoomId){
    switch(id){
      case 'cupola':return this.shutters
      case 'poisk':return this.poisk
      case 'destiny':return this.worf
      case 'kibo':return this.kibo
      case 'zvezda':return this.service
    }
  }
  update(frame:OrbitFrame,shadows?:WindowShadows,now=performance.now()){
    this.active?.update(frame,this.covers(this.active.id),shadows)
    // The exterior view can stop drawing when looking back into the room.
    // Fade out the last measurement as the ground moves on. A time jump
    // or a different orbit must never carry yesterday's light with it.
    const age=this.planet&&this.planet.epoch===frame.epoch?Math.abs(frame.when-this.planet.when):Infinity
    const map=age<18000?this.planet:undefined
    let mix=0
    if(map){
      this.first??=now
      mix=.86*MathUtils.smoothstep(now-this.first,0,430)*(1-MathUtils.smoothstep(age,3000,18000))
    }else this.first=undefined
    for(const field of this.rooms.values()){
      field.update(frame,this.covers(field.id),map,mix)
    }
    this.reflected?.update()
  }
}
