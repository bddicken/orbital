import {DataTexture,HalfFloatType,LinearFilter,RGBAFormat} from 'three'

// Kilometres, with RGB extinction in inverse kilometres. Rows in the second
// part of the table hold mean incident radiance and diffuse irradiance.
export const R=6378.137, top=112
export const rayleigh=[.005802,.013558,.0331]
export const ozone=[.00065,.001881,.000085]
export const aerosol=.00444,aerosolAlbedo=.9
export const directWidth=384,directHeight=176
export const diffuseWidth=directWidth/2,diffuseHeight=directHeight/2
export const width=directWidth,height=directHeight+diffuseHeight
export const size=4*width*height

// Resolve the thin optical gradient at the horizon at every altitude.
// Direction cosine is relative to a radial normal. Map the dip-corrected
// value through a rational curve, concentrating texels near tangency.
export function direction(h:number,x:number){
  const dip=Math.sqrt(h*(2*R+h))/(R+h)
  const q=x*1.75-.8125
  const mu=.114*q/(1-Math.abs(q))-dip
  return Math.min(1,Math.max(-1,mu))
}
export function horizontal(h:number,mu:number){
  const d=mu+Math.sqrt(h*(2*R+h))/(R+h)
  return Math.min(1,Math.max(0,(d/(Math.abs(d)+.114)+.8125)/1.75))
}

export async function loadAir(){
  const response=await fetch('./data/atmosphere.bin')
  const bytes=await response.arrayBuffer()
  if(!response.ok||bytes.byteLength!==size*2)throw Error('Atmosphere tables are missing')
  const map=new DataTexture(new Uint16Array(bytes),width,height,RGBAFormat,HalfFloatType)
  map.minFilter=map.magFilter=LinearFilter
  map.needsUpdate=true
  return map
}
