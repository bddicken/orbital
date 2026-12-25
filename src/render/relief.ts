import {DataTexture,LinearFilter,LinearMipmapLinearFilter,RedFormat,RepeatWrapping} from 'three'
import {raster,restoreRows} from '../raster'

// ETOPO has 675 or 1350 posts per tile. The extra ring belongs to its neighbors,
// so sampling exactly at an edge gives the same result from either side.
export const reliefPage=1352
export const standardPage=677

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
