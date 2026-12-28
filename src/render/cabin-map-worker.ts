// The full-resolution surface light field can be over 16 million pixels.
// Read the requested channels off the drawing thread with
// a small readback strip, then transfer the finished bytes without copying.
self.onmessage=async({data:{blob,channels}}:{data:{blob:Blob;channels:1|2}})=>{
  try{
    const bitmap=await createImageBitmap(blob,{colorSpaceConversion:'none'})
    try{
      const {width,height}=bitmap,rows=128
      const context=new OffscreenCanvas(width,rows).getContext('2d',{alpha:false,willReadFrequently:true})!
      const pixels=new Uint8Array(width*height*channels)
      for(let y=0;y<height;y+=rows){
        const n=Math.min(rows,height-y)
        context.drawImage(bitmap,0,y,width,n,0,0,width,n)
        const rgba=context.getImageData(0,0,width,n).data
        if(channels===1){
          for(let i=0;i<width*n;i++)pixels[y*width+i]=rgba[4*i]
        }else{
          for(let i=0,j=2*y*width;i<rgba.length;i+=4){
            pixels[j++]=rgba[i]
            pixels[j++]=rgba[i+1]
          }
        }
      }
      self.postMessage({width,height,pixels},{transfer:[pixels.buffer]})
    }finally{bitmap.close()}
  }catch{self.postMessage(null)}
}
