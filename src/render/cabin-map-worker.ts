// The full-resolution surface light field can be over 16 million pixels.
// Only the red channel is sampled. Convert it off the drawing thread with
// a small readback strip, then transfer the finished bytes without copying.
self.onmessage=async({data}:{data:Blob})=>{
  try{
    const bitmap=await createImageBitmap(data,{colorSpaceConversion:'none'})
    try{
      const {width,height}=bitmap,rows=128
      const context=new OffscreenCanvas(width,rows).getContext('2d',{alpha:false,willReadFrequently:true})!
      const pixels=new Uint8Array(width*height)
      for(let y=0;y<height;y+=rows){
        const n=Math.min(rows,height-y)
        context.drawImage(bitmap,0,y,width,n,0,0,width,n)
        const rgba=context.getImageData(0,0,width,n).data
        for(let i=0;i<width*n;i++)pixels[y*width+i]=rgba[4*i]
      }
      self.postMessage({width,height,pixels},{transfer:[pixels.buffer]})
    }finally{bitmap.close()}
  }catch{self.postMessage(null)}
}
