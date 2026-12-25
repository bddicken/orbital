import type {PixelReply,PixelRequest} from './pixel-worker'
import {unpackResponse,type ResponseRows} from './response-rows'

export interface Pixels {width:number;height:number;pixels:Uint8ClampedArray}

// One long-lived worker serves every small light map. Starting a worker
// per image would cost more than decoding most of them.
let worker:Worker|undefined
let unavailable=typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined'||typeof createImageBitmap==='undefined'
let next=0
const jobs=new Map<number,{resolve:(reply:PixelReply)=>void;reject:(error:Error)=>void}>()

function fail(){
  unavailable=true
  worker?.terminate()
  worker=undefined
  const error=Error('Pixel worker unavailable')
  for(const job of jobs.values())job.reject(error)
  jobs.clear()
}
type Task=PixelRequest extends infer R?R extends unknown?Omit<R,'job'|'url'>:never:never
function request(path:string,task:Task){
  return new Promise<PixelReply>((resolve,reject)=>{
    try{
      if(!worker){
        worker=new Worker(new URL('./pixel-worker.ts',import.meta.url),{type:'module'})
        worker.onerror=e=>{e.preventDefault();fail()}
        worker.onmessageerror=fail
        worker.onmessage=({data}:{data:PixelReply})=>{
          const job=jobs.get(data.job)
          if(!job)return
          jobs.delete(data.job)
          if(data.error)job.reject(Error(data.error))
          else job.resolve(data)
        }
      }
      const job=next++
      jobs.set(job,{resolve,reject})
      // A worker resolves relative addresses against its own script.
      worker.postMessage({job,url:new URL(path,document.baseURI).href,...task} as PixelRequest)
    }catch(error){
      fail()
      reject(error as Error)
    }
  })
}

// Browsers without module workers or an offscreen canvas read on this
// thread. Prefer a software canvas there as well: it needs no GPU round trip.
async function local(path:string){
  const image=new Image()
  image.src=path
  await image.decode()
  const {naturalWidth:width,naturalHeight:height}=image
  const canvas=document.createElement('canvas')
  canvas.width=width
  const context=canvas.getContext('2d',{willReadFrequently:true})!
  return {image,width,height,read(y:number,rows:number){
    if(canvas.height!==rows)canvas.height=rows
    else context.clearRect(0,0,width,rows)
    context.drawImage(image,0,y,width,rows,0,0,width,rows)
    return context.getImageData(0,0,width,rows).data
  }}
}

/** Unassociated RGBA bytes of an image, top row first. */
export async function readPixels(path:string):Promise<Pixels>{
  if(!unavailable){
    try{
      const {width,height,pixels}=await request(path,{kind:'rgba'})
      return {width:width!,height:height!,pixels:pixels!}
    }catch(error){
      if(!unavailable)throw error
    }
  }
  const {width,height,read}=await local(path)
  return {width,height,pixels:read(0,height)}
}

/** The first-bounce table of a room, regrouped for accumulation. */
export async function readResponse(path:string,panes:number):Promise<ResponseRows>{
  if(!unavailable){
    try{
      const {size,count,values}=await request(path,{kind:'response',panes})
      return {size:size!,count:count!,values:values!}
    }catch(error){
      if(!unavailable)throw error
    }
  }
  const {width,height,read}=await local(path)
  return unpackResponse(panes,width,height,read)
}
