import { Vector3, Matrix3, MathUtils } from 'three'
import { json2satrec, propagate, eciToGeodetic, gstime, type OMMJsonObject } from 'satellite.js'
import {
  Body, GeoVector, MakeTime, Rotation_EQJ_EQD, SiderealTime,
} from 'astronomy-engine'
import bundled from './elements.json'

export const DAY = 86_400_000
const AU = 149_597_870.7
const R = 6378.137
const DEG = Math.PI / 180
const stamp = (s: string) => Date.parse(s.endsWith('Z') ? s : s+'Z')
const column = (a: Vector3, b: Vector3, c: Vector3) => new Matrix3().set(
  a.x,b.x,c.x, a.y,b.y,c.y, a.z,b.z,c.z,
)
const rotationZ = (angle: number) => {
  const c=Math.cos(angle), s=Math.sin(angle)
  return new Matrix3().set(c,-s,0, s,c,0, 0,0,1)
}

// Signed elevation in radians from the local WGS84 limb. Transform the
// ellipsoid into a sphere just as the sky shader does for each view ray.
export function limbAngle(position:Vector3,worldToEarth:Matrix3,direction:Vector3){
  const scaled=position.clone()
  scaled.z*=1.00336409
  const light=direction.clone().applyMatrix3(worldToEarth)
  light.z*=1.00336409
  const distance=scaled.length()
  return Math.asin(MathUtils.clamp(light.normalize().dot(scaled)/distance,-1,1))+Math.acos(R/distance)
}

export interface State {
  r: Vector3
  v: Vector3
}
interface RecordPoint extends State {
  t: number
}

export function validateElements(input: unknown): OMMJsonObject | undefined {
  const el = (Array.isArray(input) ? input[0] : input) as OMMJsonObject
  if (!el || +el.NORAD_CAT_ID !== 25544 || typeof el.EPOCH !== 'string' || !Number.isFinite(stamp(el.EPOCH))) return
  if (!(+el.MEAN_MOTION>14 && +el.MEAN_MOTION<17 && +el.ECCENTRICITY>=0 && +el.ECCENTRICITY<.02
    && +el.INCLINATION>50 && +el.INCLINATION<53)) return
  if (![el.MEAN_ANOMALY,el.ARG_OF_PERICENTER,el.RA_OF_ASC_NODE,el.BSTAR,el.MEAN_MOTION_DOT,el.MEAN_MOTION_DDOT]
    .every(value=>value!==null && Number.isFinite(+value))) return
  return el
}

// EME2000 ephemeris. Use the actual timestamps. NASA adds vectors close to
// maneuvers and at the endpoints, so the spacing isn't always 240 seconds.
export class Ephemeris {
  readonly points: RecordPoint[] = []
  readonly created: number
  constructor(text: string) {
    if(!/REF_FRAME\s*=\s*EME2000/.test(text)||!/OBJECT_ID\s*=\s*1998-067-?A/.test(text)||!/TIME_SYSTEM\s*=\s*UTC/.test(text))
      throw Error('Unexpected trajectory frame or spacecraft')
    this.created=stamp(/CREATION_DATE\s*=\s*(\S+)/.exec(text)?.[1] ?? '')
    for(const line of text.split(/\r?\n/)){
      if(!/^\d\d\d\d-/.test(line))continue
      const [iso,...fields]=line.trim().split(/\s+/)
      const t=stamp(iso), a=fields.map(Number)
      if(!Number.isFinite(t)||a.length!==6||!a.every(Number.isFinite))continue
      const r=new Vector3(...a.slice(0,3)),v=new Vector3(...a.slice(3))
      if(r.length()<6500||r.length()>7200||v.length()<7||v.length()>8.5)continue
      if(t>(this.points.at(-1)?.t??0))this.points.push({t,r,v})
    }
    if(!Number.isFinite(this.created)||this.points.length<2)throw Error('Invalid trajectory')
  }
  covers(ms: number) {
    return ms>=this.points[0].t && ms<=this.points.at(-1)!.t
  }
  sample(ms: number): State | undefined {
    if(!this.covers(ms))return
    let lo=0, hi=this.points.length-1
    while(hi-lo>1) {
      const mid=(hi+lo)>>1
      if(this.points[mid].t>ms)hi=mid
      else lo=mid
    }
    const a=this.points[lo], b=this.points[hi], dt=(b.t-a.t)/1000
    if(dt>301)return
    const u=(ms-a.t)/(b.t-a.t)
    // Quintic Hermite interpolation. Estimate endpoint accelerations using
    // the central field and J2 to keep the interpolating arc above the chord.
    const c0=a.r, c1=a.v.clone().multiplyScalar(dt), c2=acceleration(a.r).multiplyScalar(dt*dt*.5)
    const p=b.r.clone().sub(c0).sub(c1).sub(c2)
    const v=b.v.clone().multiplyScalar(dt).sub(c1).addScaledVector(c2,-2)
    const f=acceleration(b.r).multiplyScalar(dt*dt).addScaledVector(c2,-2)
    const c3=p.clone().multiplyScalar(10).addScaledVector(v,-4).addScaledVector(f,.5)
    const c4=p.clone().multiplyScalar(-15).addScaledVector(v,7).sub(f)
    const c5=p.multiplyScalar(6).addScaledVector(v,-3).addScaledVector(f,.5)
    const r=c0.clone().addScaledVector(c1,u).addScaledVector(c2,u*u).addScaledVector(c3,u**3).addScaledVector(c4,u**4).addScaledVector(c5,u**5)
    const speed=c1.addScaledVector(c2,2*u).addScaledVector(c3,3*u*u).addScaledVector(c4,4*u**3).addScaledVector(c5,5*u**4).divideScalar(dt)
    return {r,v:speed}
  }
}
function acceleration(r:Vector3) {
  const rr=r.lengthSq()
  const k=1.5*1.08262668e-3*R*R/rr
  const a=1-k*(5*r.z*r.z/rr-1)
  return new Vector3(a*r.x,a*r.y,(a+2*k)*r.z).multiplyScalar(-398600.4418/rr**1.5)
}
function orientation(ms:number) {
  const date=new Date(ms)
  const time=MakeTime(date)
  const gmst=gstime(date)
  const gast=SiderealTime(time)*Math.PI/12
  // Astronomy Engine provides true equator/equinox of date. SGP4 uses
  // true equator and MEAN equinox. ECF must agree for either path.
  const toTEME=rotationZ(gmst-gast).multiply(new Matrix3().fromArray(Rotation_EQJ_EQD(time).rot.flat()))
  return {time,gmst,toTEME}
}

export interface OrbitFrame {
  when: number
  lat: number
  lon: number
  km: number
  speed: number
  position: Vector3
  worldToEarth: Matrix3
  worldToStars: Matrix3
  sun: Vector3
  sunRadius:number
  moon: Vector3
  moonRadius: number
  solarElevation: number
  illumination: number
  period: number
  source: 'CelesTrak' | 'NASA' | 'Estimate'
  epoch: number
}

export class Orbit {
  elements=validateElements(bundled)!
  epoch=stamp(this.elements.EPOCH)
  sat=json2satrec(this.elements)
  tables: Ephemeris[]=[]
  revision=0
  get period() {return DAY / +this.elements.MEAN_MOTION}
  setElements(data:unknown) {
    const element=validateElements(data)
    if(!element||stamp(element.EPOCH)<this.epoch)return false
    const sat=json2satrec(element)
    if(!propagate(sat,new Date(stamp(element.EPOCH))))return false
    this.elements=element
    this.epoch=stamp(element.EPOCH)
    this.sat=sat
    this.revision++
    return true
  }
  addTable(txt:string) {
    const eph=new Ephemeris(txt)
    this.tables=[eph,...this.tables.filter(t=>t.created!==eph.created)].sort((a,b)=>b.created-a.created).slice(0,3)
    this.revision++
  }
  state(ms:number, toTEME?:Matrix3) {
    const table=this.tables.find(t=>t.covers(ms))
    // Prefer fresh vectors. After an unplanned boost a new GP record may
    // reflect a different trajectory than an older multi-day prediction.
    if(table && (table.created>this.epoch-3*3600_000 || Math.abs(ms-this.epoch)>2*DAY)){
      const oem=table.sample(ms)
      if(oem){
        const transform=toTEME??orientation(ms).toTEME
        return {r:oem.r.applyMatrix3(transform),v:oem.v.applyMatrix3(transform),source:'NASA' as const,epoch:table.created}
      }
    }
    const age=ms-this.epoch
    // If no network is available long after installation, replay a bounded
    // orbit rather than letting a stale drag estimate predict reentry.
    const t=Math.abs(age)>10*DAY ? this.epoch+age%this.period : ms
    const result=propagate(this.sat,new Date(t))
    if(!result)throw Error('No orbital state for this time')
    const {position:p, velocity:v}=result
    return {r:new Vector3(p.x,p.y,p.z),v:new Vector3(v.x,v.y,v.z),
      source: Math.abs(age)>2*DAY ? 'Estimate' as const : 'CelesTrak' as const, epoch:this.epoch}
  }
  earthPosition(ms:number) {
    return this.state(ms).r.applyMatrix3(rotationZ(-gstime(new Date(ms))))
  }
  ground(ms:number) {
    const {r}=this.state(ms)
    const g=eciToGeodetic(r,gstime(new Date(ms)))
    return {lat:g.latitude/DEG,lon:g.longitude/DEG}
  }
  frame(ms:number):OrbitFrame {
    const {time,toTEME,gmst}=orientation(ms)
    const {r,v,source,epoch}=this.state(ms,toTEME)
    const g=eciToGeodetic(r,gmst)
    const up=r.clone().normalize(),right=v.clone().cross(up).normalize(),forward=up.clone().cross(right)
    const toTEMELocal=column(forward,up,right)
    const worldToEarth=rotationZ(-gmst).multiply(toTEMELocal)
    const worldToStars=toTEME.clone().transpose().multiply(toTEMELocal)
    const observer=r.clone().applyMatrix3(toTEME.clone().transpose())
    const fromStars=worldToStars.clone().transpose()
    const direction=(body:Body)=>{
      const p=GeoVector(body,time,true)
      return new Vector3(p.x,p.y,p.z).multiplyScalar(AU).sub(observer).applyMatrix3(fromStars)
    }
    const sun=direction(Body.Sun), moon=direction(Body.Moon)
    const sunRadius=Math.asin(695700/sun.length())
    sun.normalize()
    const moonRadius=Math.asin(1737.4/moon.length())
    moon.normalize()
    const position=r.applyMatrix3(rotationZ(-gmst))
    const delta=limbAngle(position,worldToEarth,sun)
    const solarElevation=delta/DEG
    // Fraction of the solar disk above the geometric limb.
    const q=MathUtils.clamp(delta/sunRadius,-1,1)
    const illumination=(Math.acos(-q)+q*Math.sqrt(1-q*q))/Math.PI
    return {when:ms,lat:g.latitude/DEG,lon:g.longitude/DEG,km:g.height,speed:v.length(),position,
      worldToEarth,worldToStars,sun,sunRadius,moon,moonRadius,solarElevation,illumination,period:this.period,source,epoch}
  }
  // True geometric solar limb crossing at station altitude. High beta angle
  // orbits can remain sunlit for a full revolution.
  crossing(start:number,rising:boolean) {
    const sign=rising?1:-1
    const step=this.period/96
    let prev=sign*this.frame(start).solarElevation
    for(let i=1;i<=98;i++){
      let hi=start+i*step,lo=hi-step
      const next=sign*this.frame(hi).solarElevation
      if(prev<=0&&next>0){
        while(hi-lo>50){
          const m=(hi+lo)/2
          if(sign*this.frame(m).solarElevation>0)hi=m
          else lo=m
        }
        return (hi+lo)/2
      }
      prev=next
    }
    return null
  }
}

export class FlightTime {
  private base=0
  private at=0
  revision=0
  live=true
  rate=1
  read(now=Date.now()) {
    return this.live ? now : this.base+(now-this.at)*this.rate
  }
  seek(ms:number,rate=this.rate,now=Date.now()) {
    this.revision++
    this.live=false
    this.base=ms
    this.at=now
    this.rate=rate
  }
  setRate(speed:number,now=Date.now()) {
    this.seek(this.read(now),speed,now)
  }
  reset() {this.revision++;this.live=true; this.rate=1}
}
