import {DataTexture,LinearFilter,LinearMipmapLinearFilter,RedFormat,RepeatWrapping} from 'three'
import {raster,restoreRows} from '../raster'

// ETOPO has 675 or 1350 posts per tile. The extra ring belongs to its neighbors,
// so sampling exactly at an edge gives the same result from either side.
export const reliefPage=1352
export const standardPage=677

// Approximate the GPU's quarter-degree mip footprint at the Sun's
// tangent. Four posts suffice for the broad swath used by stationSun.
export function modelHeight(map:DataTexture,lat:number,lon:number){
  const {data,width,height}=map.image
  const post=(x:number,y:number)=>{
    const i=Math.floor(width*(.5+(lon+x)/360))
    const j=Math.max(0,Math.min(height-1,Math.floor(height*(.5-(lat+y)/180))))
    return data![j*width+(i+width)%width]
  }
  const d=.0625
  const code=.25*(post(-d,-d)+post(-d,d)+post(d,-d)+post(d,d))
  return code<=20?0:(.2+2.8*(code-20)/235)**2-.04
}

export async function elevationField(path:string,width:number,height=width){
  const data=await raster(path)
  if(width===reliefPage&&data.length===standardPage**2)return restoreRows(data,standardPage,standardPage)
  return restoreRows(data,width,height)
}

export async function loadRelief(limited:boolean){
  const w=limited?3600:7200
  const values=await elevationField(limited?'small/relief':'relief',w,w/2)
  const map=new DataTexture(values,w,w/2,RedFormat)
  map.wrapS=RepeatWrapping
  map.minFilter=LinearMipmapLinearFilter
  map.magFilter=LinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}
