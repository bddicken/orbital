import {Color,MathUtils,Vector3} from 'three'
import type {OrbitFrame} from '../orbit'
import {boundaryScale,loftedScale,loftedFraction,ozone,R,rayleigh,sulfateDepth,sulfatePeak,sulfateWidth} from './air'
import {clearDepth} from '../weather/source'

export interface Sunlight {
  direction:Vector3
  color:Color
  mean:number
  night:number
}

const refractivity=.000277
const heightScale=8
const bend0=refractivity*Math.sqrt(2*Math.PI*R/heightScale)
const bands=13
const weights=Array.from({length:bands},(_,i)=>Math.sqrt(1-((2*i+1)/bands-1)**2))
const sum=weights.reduce((a,b)=>a+b)
const up=new Vector3(0,1,0)

// Bending for a nearly tangent ray in an exponential atmosphere. The
// impact parameter b = n(r) r is conserved along a refracted path. Invert
// the apparent ray direction to find the lowest altitude on that path.
function rayHeight(alpha:number,dip:number,r:number){
  let low=0,high=150
  if(alpha<dip-Math.acos(R*(1+refractivity)/r)-bend0)return -1
  for(let i=0;i<18;i++){
    const h=(low+high)*.5
    const density=Math.exp(-h/heightScale)
    const angle=dip-Math.acos((R+h)*(1+refractivity*density)/r)-bend0*density
    if(angle>alpha)high=h
    else low=h
  }
  return (low+high)*.5
}

// Integrate a triangular layer along both halves of a parabolic
// approximation to the grazing path. Clipped ramps avoid sampling steps.
function layerPath(h:number,peak:number,width:number){
  const ramp=(top:number)=>Math.pow(Math.max(0,top-h),1.5)
  return 4/(3*width)*Math.sqrt(2*(R+h))*(ramp(peak+width)-2*ramp(peak)+ramp(peak-width))
}
function aerosolPath(h:number,scale:number){
  return Math.sqrt(2*Math.PI*(R+h)/scale)*Math.exp(-h/scale)
}

type Column=(lat:number,lon:number)=>number
// Near the tangent the height rises by s²/(2R), so each exponential
// layer samples a Gaussian swath of weather. Integrate the two swaths
// separately. At this resolution the solar disc can share their centre.
function tangentColumns(frame:OrbitFrame,depth:Column){
  const pos=frame.position.clone(),ray=frame.sun.clone().applyMatrix3(frame.worldToEarth)
  pos.z*=1.00336409
  ray.z*=1.00336409
  ray.normalize()
  pos.addScaledVector(ray,-pos.dot(ray))
  let low=0,high=0,wLow=0,wHigh=0
  for(let s=-480;s<=480;s+=24){
    const x=pos.x+s*ray.x,y=pos.y+s*ray.y,z=(pos.z+s*ray.z)*1.00336409
    const tau=depth(Math.atan2(z,Math.hypot(x,y))*180/Math.PI,Math.atan2(y,x)*180/Math.PI)
    const h=s*s/(2*R)
    const a=Math.exp(-h/boundaryScale),b=Math.exp(-h/loftedScale)
    low+=tau*a
    high+=tau*b
    wLow+=a
    wHigh+=b
  }
  return [low/wLow,high/wHigh]
}

const cache=new WeakMap<OrbitFrame,Sunlight>()
export function stationSun(frame:OrbitFrame,depth?:Column):Sunlight{
  const cached=cache.get(frame)
  if(cached)return cached
  const {sun,solarElevation:alt,sunRadius}=frame
  const state={direction:sun.clone(),color:new Color(1,1,1),mean:1,night:0}
  cache.set(frame,state)
  if(alt>3.5)return state
  state.color.setRGB(0,0,0)
  state.night=1-MathUtils.smoothstep(alt,-1.15,.4)
  state.mean=0
  if(alt< -1.5)return state
  const pos=frame.position
  const r=Math.hypot(pos.x,pos.y,pos.z*1.00336409)
  const dip=Math.acos(R/r)
  const cos=Math.cos(dip)
  const c=state.color
  let offset=0
  const alpha=alt*Math.PI/180
  const clear=clearDepth-sulfateDepth
  const [low,high]=depth?tangentColumns(frame,depth):[clear,clear]
  for(let i=0;i<bands;i++){
    const da=((2*i+1)/bands-1)*sunRadius
    const h=rayHeight(alpha+da,dip,r)
    if(h<0)continue
    const density=Math.exp(-h/heightScale)
    const bend=bend0*density
    const b=(R+h)*(1+refractivity*density)
    const derivative=(1+refractivity*density*(1-(R+h)/heightScale))/Math.sqrt(r*r-b*b)
    const distortion=derivative/(derivative+bend/heightScale)
    const path=Math.sqrt(2*Math.PI*(R+h)*heightScale)*density
    const haze=low*(1-loftedFraction)*aerosolPath(h,boundaryScale)+
      high*loftedFraction*aerosolPath(h,loftedScale)+sulfateDepth/sulfateWidth*layerPath(h,sulfatePeak,sulfateWidth)
    const O=layerPath(h,25,15)
    const w=weights[i]*distortion/sum
    const channel=(k:number)=>w*Math.exp(-rayleigh[k]*path-haze-ozone[k]*O)
    const red=channel(0),green=channel(1),blue=channel(2)
    const power=.2126*red+.7152*green+.0722*blue
    c.r+=red
    c.g+=green
    c.b+=blue
    state.mean+=power
    offset+=power*(bend+da)
  }
  if(state.mean>1e-9){
    const elevation=offset/state.mean
    state.direction.addScaledVector(up,elevation/cos).normalize()
  }
  return state
}
