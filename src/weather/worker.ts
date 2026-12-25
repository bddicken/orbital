import {downloadForecast} from './forecast'
import {nx,ny,observationTime,service,thermalUrl} from './source'

async function analysis(time:number){
  // Single entry per origin. HTTP ranges have no portable browser cache.
  let storage:Cache|undefined
  const key=new URL('./orbital-weather.bin',self.location.href).href
  try{
    storage=await caches.open('orbital-gfs-v3')
    const saved=await storage.match(key)
    if(saved&&Number(saved.headers.get('X-Valid-Time'))===time){
      const data=new Uint8Array(await saved.arrayBuffer())
      if(data.length===nx*ny*8)return data
    }
  }catch{/* Storage is optional in private windows. */}
  const data=await downloadForecast(time)
  try{
    await storage?.put(key,new Response(data.slice().buffer,{headers:{'X-Valid-Time':String(time)}}))
  }catch{/* Foreground memory is sufficient. */}
  return data
}

async function mosaic(time:number,side:number){
  const hemispheres=await Promise.all([false,true].map(async east=>{
    const res=await fetch(thermalUrl(east,time,side),{cache:'force-cache',signal:AbortSignal.timeout(165_000)})
    if(!res.ok||!res.headers.get('Content-Type')?.startsWith('image/jpeg'))throw Error('No thermal image')
    return res.blob()
  }))
  // Copy a strip at a time so even an 8K map only needs a small readback
  // buffer. Only the red channel of the grayscale image goes to the GPU.
  const rows=128
  const c=new OffscreenCanvas(side,rows).getContext('2d',{willReadFrequently:true,alpha:false})!
  const image=new Uint8Array(side*side*2)
  for(const [i,blob] of hemispheres.entries()){
    const bitmap=await createImageBitmap(blob,{colorSpaceConversion:'none'})
    try{
      if(bitmap.width!==side||bitmap.height!==side)throw Error('Unexpected satellite image dimensions')
      for(let y=0;y<side;y+=rows){
        c.drawImage(bitmap,0,-y)
        const {data}=c.getImageData(0,0,side,rows)
        for(let r=0;r<rows;r++){
          const offset=((y+r)*2+i)*side
          for(let j=0;j<side;j++)image[offset+j]=data[(r*side+j)*4]
        }
      }
    }finally{bitmap.close()}
  }
  return image
}
self.onmessage=async({data}:{data:{after:number;side:number}})=>{
  try{
    const capabilities=await fetch(service+'GetCapabilities',{cache:'no-cache',signal:AbortSignal.timeout(16_000)})
    if(!capabilities.ok)throw Error('No weather catalogue')
    const time=observationTime(await capabilities.text())
    if(time<=data.after){self.postMessage({time});return}
    const [layers,ir]=await Promise.all([analysis(time),mosaic(time,data.side)])
    self.postMessage({time,layers,ir},{transfer:[layers.buffer,ir.buffer]})
  }catch{self.postMessage({time:0})}
}

