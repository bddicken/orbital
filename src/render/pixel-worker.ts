import {unpackResponse} from './response-rows'

// Reading a decoded image back on the drawing thread waits for the GPU
// process, which is busy with the frame. Decode and read here instead and
// transfer the finished bytes. A software canvas keeps readback local.
export type PixelRequest={job:number;url:string}&({kind:'rgba'}|{kind:'response';panes:number})
export type PixelReply={job:number;error?:string;width?:number;height?:number;
  pixels?:Uint8ClampedArray;size?:number;count?:number;values?:Uint8Array}

self.onmessage=async({data}:{data:PixelRequest})=>{
  const {job}=data
  try{
    const response=await fetch(data.url)
    if(!response.ok)throw Error('Missing image')
    const bitmap=await createImageBitmap(await response.blob(),{colorSpaceConversion:'none'})
    try{
      const {width,height}=bitmap
      const rows=data.kind==='rgba'?Math.min(height,256):48
      const context=new OffscreenCanvas(width,rows).getContext('2d',{willReadFrequently:true})!
      const read=(y:number,n:number)=>{
        context.clearRect(0,0,width,n)
        context.drawImage(bitmap,0,y,width,n,0,0,width,n)
        return context.getImageData(0,0,width,n).data
      }
      if(data.kind==='response'){
        const {size,count,values}=unpackResponse(data.panes,width,height,read)
        self.postMessage({job,size,count,values} satisfies PixelReply,{transfer:[values.buffer]})
        return
      }
      const pixels=new Uint8ClampedArray(4*width*height)
      for(let y=0;y<height;y+=rows){
        const n=Math.min(rows,height-y)
        pixels.set(read(y,n),4*width*y)
      }
      self.postMessage({job,width,height,pixels} satisfies PixelReply,{transfer:[pixels.buffer]})
    }finally{bitmap.close()}
  }catch(error){
    self.postMessage({job,error:String(error)} satisfies PixelReply)
  }
}
