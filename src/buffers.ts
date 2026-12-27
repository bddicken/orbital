// WebKit can retain large backing stores after a model or weather
// field is unpacked. Return owned buffers before the next collection.
// Older engines can collect them normally.
export function releaseBuffer(buffer:ArrayBufferLike){
  if(buffer.byteLength<16384||!(buffer instanceof ArrayBuffer))return
  if('transfer' in buffer&&typeof buffer.transfer==='function'){
    try{buffer.transfer(0)}catch{/* An engine-owned buffer cannot be detached. */}
  }
}
