import {Texture,TextureLoader} from 'three'

// Decompress before the first draw. Some of these maps store independent
// material channels in RGBA. Multiplying RGB by alpha would corrupt them.
// WebGL ignores flipY on ImageBitmap so orient it while decoding.
export async function cabinTexture(path:string,flipY=false){
  if(typeof createImageBitmap==='function'){
    const response=await fetch(path)
    if(!response.ok)throw Error('Missing cabin texture '+path)
    try{
      const bitmap=await createImageBitmap(await response.blob(),{
        colorSpaceConversion:'none',premultiplyAlpha:'none',imageOrientation:flipY?'flipY':'none',
      })
      const map=new Texture(bitmap)
      map.flipY=flipY
      map.needsUpdate=true
      return map
    }catch{/* Fall back to the browser's image loader for unsupported formats. */}
  }
  const map=await new TextureLoader().loadAsync(path)
  await map.image.decode?.().catch(()=>{})
  map.flipY=flipY
  return map
}
