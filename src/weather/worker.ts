import {downloadHaze,forecastRun} from './forecast'
import {nx,ny,observationTime,service,thermalUrl} from './source'

async function analysis(time:number,field:string,bands:number,load:()=>Promise<Uint8Array<ArrayBuffer>>){
  // One entry per field. HTTP ranges have no portable browser cache.
  let storage:Cache|undefined
  const key=new URL('./orbital-'+field+'.bin',self.location.href).href
  try{
    storage=await caches.open('orbital-gfs-v3')
    const saved=await storage.match(key)
    if(saved&&Number(saved.headers.get('X-Valid-Time'))===time){
      const data=new Uint8Array(await saved.arrayBuffer())
      if(data.length===nx*ny*bands)return data
    }
  }catch{/* Storage is optional in private windows. */}
  const data=await load()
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
    // Optional fields get the same short grace period. They can fail
    // independently, and never mix in data from an older forecast.
    const forecast=forecastRun(time)
    const primary=analysis(time,'weather',8,forecast.layers)
    const aerosol=analysis(time,'haze',1,()=>downloadHaze(time)).catch(()=>undefined)
    const towers=analysis(time,'convection',4,forecast.convection).catch(()=>undefined)
    const [layers,ir]=await Promise.all([primary,mosaic(time,data.side)])
    const timeout=new Promise<undefined>(resolve=>setTimeout(resolve,1200))
    const [haze,convection]=await Promise.all([Promise.race([aerosol,timeout]),Promise.race([towers,timeout])])
    const transfer=[layers.buffer,ir.buffer]
    if(haze)transfer.push(haze.buffer)
    if(convection)transfer.push(convection.buffer)
    self.postMessage({time,layers,ir,haze,convection},{transfer})
  }catch{self.postMessage({time:0})}
}

