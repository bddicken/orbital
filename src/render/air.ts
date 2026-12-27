import {DataTexture,HalfFloatType,LinearFilter,RGBAFormat} from 'three'

// Kilometres, with RGB extinction in inverse kilometres. Rows in the second
// part of the table hold mean incident radiance and diffuse irradiance.
export const R=6378.137, top=112
// Effective linear sRGB coefficients from tools/fit-atmosphere.py.
// The blue ozone term reaches the nonnegative limit in the fit. The
// actual absorption spectrum extends into blue wavelengths.
export const rayleigh=[.0060181,.0125274,.0290902]
export const ozone=[.0026846,.0016212,0]
// Split the column between the boundary layer, transported particles
// and a thin background layer above the weather. Each profile has unit
// vertical integral. The forecast supplies the optical depth, not height.
export const boundaryScale=1.2,loftedScale=3.8,loftedFraction=.2
export const sulfatePeak=20,sulfateWidth=8,sulfateDepth=.003
export const aerosolAlbedo=.9,pathScale=256
export function aerosolProfile(h:number){
  return (1-loftedFraction)/boundaryScale*Math.exp(-h/boundaryScale)+
    loftedFraction/loftedScale*Math.exp(-h/loftedScale)
}
export function sulfate(h:number){
  return sulfateDepth/sulfateWidth*Math.max(0,1-Math.abs(h-sulfatePeak)/sulfateWidth)
}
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
  const response=await fetch('./data/atmosphere.bin?rev=3')
  const bytes=await response.arrayBuffer()
  if(!response.ok||bytes.byteLength!==size*2)throw Error('Atmosphere tables are missing')
  const map=new DataTexture(new Uint16Array(bytes),width,height,RGBAFormat,HalfFloatType)
  map.minFilter=map.magFilter=LinearFilter
  map.needsUpdate=true
  return map
}
