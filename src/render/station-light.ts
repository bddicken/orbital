import {Data3DTexture,LinearFilter,Vector3} from 'three'
import {inflatedResponse} from '../raster'

// Probe spacing in metres. Stack the seven volumes on Y, keeping every
// dimension below the WebGL 2 minimum limit of 256 texels.
export const grid=[88,36,48] as const,spacing=.8125,center=[-12,-8,0] as const
export const layers=7
const [w,h,d]=grid
export const gridScale=new Vector3(1/w,1/h,1/d).divideScalar(spacing)
export const gridOrigin=new Vector3(...center)

function volume(bytes:Uint8Array<ArrayBuffer>,width:number,height:number,depth:number){
  const field=new Data3DTexture(bytes,width,height,depth)
  field.name='Station reflected light'
  field.minFilter=field.magFilter=LinearFilter
  field.needsUpdate=true
  return field
}

export class StationLight {
  readonly map={value:volume(new Uint8Array([128,128,128,0]),1,1,1)}
  async load(){
    try{
      const response=await fetch('./models/station-light.bin?rev=10')
      if(!response.ok)return
      const field=await inflatedResponse(response)
      if(field.length!==w*h*d*4*layers)return
      this.map.value=volume(field,w,h*layers,d)
    }catch{/* Use unoccluded Earthlight if the optional probes are unavailable. */}
  }
}
