import {unzlibSync} from 'three/addons/libs/fflate.module.js'

// The build tools store planar byte grids with a horizontal delta per
// channel. A data stream preserves RGB values where the fourth byte is zero.
export function restoreRows<T extends Uint8Array>(bytes:T,width:number,height:number){
  if(bytes.length!==width*height)throw Error('Wrong dimensions for raster data')
  for(let start=0;start<bytes.length;start+=width){
    const end=start+width
    for(let p=start+1;p<end;p++)bytes[p]+=bytes[p-1]
  }
  return bytes
}
export async function raster(path:string){
  const response=await fetch('./earth/'+path+'.bin')
  if(!response.ok)throw Error('Missing '+path+' data')
  return inflatedResponse(response)
}
export async function inflatedResponse(response:Response){
  if(response.body&&typeof DecompressionStream!=='undefined'){
    const stream=response.body.pipeThrough(new DecompressionStream('deflate'))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  }
  return new Uint8Array(unzlibSync(new Uint8Array(await response.arrayBuffer())))
}
