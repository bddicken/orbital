import {Color,MathUtils,Vector3} from 'three'
import {limbAngle,type OrbitFrame} from '../orbit'
import {boundaryScale,loftedScale,loftedFraction,ozone,R,rayleigh,sulfateDepth,sulfatePeak,sulfateWidth} from './air'
import {clearDepth} from '../weather/source'

export interface ApparentDisc {
  direction:Vector3
  color:Color
  mean:number
  radiusX:number
  radiusY:number
}

export interface Sunlight extends ApparentDisc {
  night:number
}

const refractivity=.000277
const heightScale=8
const bend0=refractivity*Math.sqrt(2*Math.PI*R/heightScale)
const bands=13
// Integrate the limb-darkening curve used to draw the Sun over each
// strip. The second moments of the clear disc set the unit radius.
const strips=Array.from({length:bands},(_,i)=>{
  const y=(2*i+1)/bands-1
  const width=Math.sqrt(1-y*y)
  const edge=.483*width,core=.517*Math.PI/4*width*width
  return {y,weight:edge+core,xx:(edge/3+core/4)*width*width/(edge+core)}
})
const sum=strips.reduce((a,s)=>a+s.weight,0)
const horizontal=strips.reduce((a,s)=>a+s.weight*s.xx,0)/sum
const vertical=strips.reduce((a,s)=>a+s.weight*s.y*s.y,0)/sum
const up=new Vector3(0,1,0)

// Direct light across the limb passes through hundreds of kilometres
// of ozone. Three individual wavelengths miss much of the absorption
// in the red primary. Fit the transmitted solar spectrum in linear sRGB
// over tangent heights of 0–60 km, retaining the two optical columns.
const beamRayleigh=[.00702,.014876,.031601]
const beamOzone=[.002557,.001541,0]
// The sky shader already integrates the scattering model along the ray.
// Correct only its view of the two discs by the difference in depth.
const difference=(a:number[],b:number[])=>'vec3('+a.map((v,i)=>(v-b[i]).toFixed(7)).join(',')+')'
export const limbCorrection={
  LIMB_RAY:difference(beamRayleigh,rayleigh),LIMB_OZONE:difference(beamOzone,ozone),
}

// Tangents in station coordinates. Roll of the observer's head must
// not rotate the flattened solar image relative to the limb.
export function discAxes(direction:Vector3,x:Vector3,y:Vector3){
  if(Math.abs(direction.y)>.9999)x.set(0,0,1)
  else x.copy(up)
  x.cross(direction).normalize()
  y.crossVectors(direction,x)
}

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

function throughLimb(pos:Vector3,source:Vector3,radius:number,alt:number,columns?:number[]):ApparentDisc{
  const state={direction:source.clone(),color:new Color(1,1,1),mean:1,radiusX:radius,radiusY:radius}
  if(alt>3.5)return state
  state.color.setRGB(0,0,0)
  state.mean=0
  if(alt< -1.5)return state
  const r=Math.hypot(pos.x,pos.y,pos.z*1.00336409)
  const dip=Math.acos(R/r)
  const cos=Math.cos(dip)
  const c=state.color
  let offset=0,xx=0,yy=0
  const alpha=alt*Math.PI/180
  const clear=clearDepth-sulfateDepth
  const [low,high]=columns??[clear,clear]
  for(const strip of strips){
    const da=strip.y*radius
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
    const w=strip.weight*distortion/sum
    const channel=(k:number)=>w*Math.exp(-beamRayleigh[k]*path-haze-beamOzone[k]*O)
    const red=channel(0),green=channel(1),blue=channel(2)
    const power=.2126*red+.7152*green+.0722*blue
    c.r+=red
    c.g+=green
    c.b+=blue
    state.mean+=power
    offset+=power*(bend+da)
    // Horizontal variance and the vertical second moment about the
    // true centre before correcting for refraction.
    xx+=power*strip.xx
    yy+=power*(bend+da)**2
  }
  if(state.mean>1e-9){
    const elevation=offset/state.mean
    state.direction.addScaledVector(up,elevation/cos).normalize()
    // Match the two variances with an ellipse, normalizing by the same
    // quadrature of the unobscured disc. No extra rays in the renderer.
    state.radiusX=radius*Math.sqrt(xx/(state.mean*horizontal))
    state.radiusY=Math.sqrt(Math.max(0,yy/state.mean-elevation**2)/vertical)
  }
  return state
}

const cache=new WeakMap<OrbitFrame,Sunlight>()
export function stationSun(frame:OrbitFrame,depth?:Column):Sunlight{
  const cached=cache.get(frame)
  if(cached)return cached
  const {position,sun,solarElevation:alt,sunRadius}=frame
  const columns=depth&&alt>=-1.5&&alt<=3.5?tangentColumns(frame,depth):undefined
  const disc=throughLimb(position,sun,sunRadius,alt,columns)
  const state=Object.assign(disc,{night:1-MathUtils.smoothstep(alt,-1.15,.4)})
  cache.set(frame,state)
  return state
}

export function stationMoon({position,worldToEarth,moon,moonRadius}:OrbitFrame){
  const alt=MathUtils.radToDeg(limbAngle(position,worldToEarth,moon))
  return throughLimb(position,moon,moonRadius,alt)
}

// Exposure for exterior surfaces. Share the shadow maps between the two
// bodies, fading the outgoing light to zero before changing direction.
// Work lamps stay visible through the first red sliver of sunrise.
export function exteriorLight(frame:OrbitFrame){
  const sun=stationSun(frame)
  const solar=sun.mean>.0015
  const source=solar?sun:stationMoon(frame)
  const work=1-MathUtils.smoothstep(sun.mean,.0015,.14)
  const phase=.5*(1-frame.sun.dot(frame.moon))
  // The eye loses its dark adaptation as the incident light rises.
  // These are display-relative levels, including a moonlit exposure.
  const adaptation=(1-sun.mean)/(1+12*sun.mean)
  // Recover the shaded side of the vehicle as the sky darkens. Leave
  // the exposure of sunlit surfaces, the Moon and work lights alone.
  const shadows=.17+.27*(1-sun.mean)+.23*adaptation
  const gain=solar?
    5.02*(1+.97*adaptation)*MathUtils.smoothstep(sun.mean,.0015,.005):
    1.08*phase**3*(1-MathUtils.smoothstep(sun.mean,.0001,.0015))
  const {r,g,b}=source.color
  const peak=Math.max(r,g,b)
  const color=new Color(solar?0xfffbf6:0xcddfff).multiply(source.color).multiplyScalar(1/(peak||1))
  return {source,color,intensity:peak*gain,work,adaptation,shadows}
}
