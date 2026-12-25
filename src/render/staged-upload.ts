import {
  FloatType,HalfFloatType,RedFormat,RGBAFormat,RGFormat,UnsignedByteType,
  type Material,type Texture,type WebGLRenderer,
} from 'three'

// A map that finishes streaming while its room is on screen would be sent
// to the GPU whole by the first draw that samples it. Sixteen megapixels
// hold that frame, and the one after it, for tens of milliseconds. Send
// the rows a few megabytes per frame instead and hand the texture over
// only when the last one and the mip chain are in place.
const steady=3*1048576
// Nothing is animating behind a loading indicator. Finish sooner.
const hurried=40*1048576
let budget=steady

let target:WebGLRenderer|undefined
let queue:Promise<void>=Promise.resolve()

export function installUploads(renderer:WebGLRenderer){target=renderer}
/** Trade smoothness for speed while the view is not being redrawn. */
export function hurryUploads(hurry:boolean){budget=hurry?hurried:steady}

// Continue in a background tab, where animation frames stop.
const frame=()=>new Promise<void>(resolve=>{
  if(typeof requestAnimationFrame!=='function'){setTimeout(resolve,0);return}
  let done=false
  const finish=()=>{if(!done){done=true;resolve()}}
  requestAnimationFrame(finish)
  setTimeout(finish,250)
})

// Count what this frame has already been asked to carry, so that many
// small maps share a frame and a large one never joins a full frame.
let spent=0,epoch=0
async function reserve(bytes:number){
  if(performance.now()-epoch>20)spent=0
  if(spent&&spent+bytes>budget){
    await frame()
    spent=0
  }
  if(!spent)epoch=performance.now()
  spent+=bytes
}

interface Pixels {width:number;height:number;data?:ArrayBufferView&{BYTES_PER_ELEMENT:number}}

/** Resolves once the texture is resident. Configure its format, filters
 * and colour space first. Without a renderer, or for a kind of texture
 * this cannot split, the ordinary upload at first use still applies. */
export function stageTexture(texture:Texture,renderer=target){
  if(!renderer)return Promise.resolve()
  const work=queue.then(()=>upload(renderer,texture)).catch(()=>{})
  queue=work
  return work
}

const slots=['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','alphaMap','lightMap','bumpMap'] as const
/** The maps a material samples that have yet to reach the GPU. */
export function pendingMaps(material:Material,renderer:WebGLRenderer,least=512){
  const maps:Texture[]=[]
  for(const slot of slots){
    const texture=(material as Material&Partial<Record<typeof slots[number],Texture|null>>)[slot]
    const image=texture?.image as {width?:number}|undefined
    if(!texture||!image||!(image.width!>=least)||maps.includes(texture))continue
    const state=renderer.properties?.get(texture) as {__webglTexture?:WebGLTexture;__version?:number}|undefined
    if(!state?.__webglTexture||state.__version!==texture.version)maps.push(texture)
  }
  return maps
}

async function upload(renderer:WebGLRenderer,texture:Texture){
  const gl=renderer.getContext() as WebGL2RenderingContext
  if(gl.isContextLost?.())return
  const image=texture.image as Pixels|undefined
  const channels=texture.format===RedFormat?1:texture.format===RGFormat?2:texture.format===RGBAFormat?4:0
  const size=texture.type===UnsignedByteType?1:texture.type===HalfFloatType?2:texture.type===FloatType?4:0
  const bitmap=typeof ImageBitmap!=='undefined'&&image instanceof ImageBitmap
  const data=image?.data
  // Plain two-dimensional maps only: an image decoded off this thread, or
  // a typed array. Anything else keeps Three's own upload.
  const kind=texture as Texture&Partial<Record<'isCompressedTexture'|'isCubeTexture'|'isDataArrayTexture'|
    'isData3DTexture'|'isDepthTexture'|'isVideoTexture'|'isFramebufferTexture'|'isRenderTargetTexture',boolean>>
  const plain=!kind.isCompressedTexture&&!kind.isCubeTexture&&!kind.isDataArrayTexture&&!kind.isData3DTexture&&
    !kind.isDepthTexture&&!kind.isVideoTexture&&!kind.isFramebufferTexture&&!kind.isRenderTargetTexture
  // Rows of a typed array cannot be flipped a strip at a time.
  const splittable=!!image&&!!channels&&!!size&&(bitmap||!!data&&data.BYTES_PER_ELEMENT===size&&!texture.flipY)&&
    !texture.mipmaps.length&&plain
  // Already resident and current: nothing to send.
  const known=renderer.properties?.get(texture) as {__webglTexture?:WebGLTexture;__version?:number}|undefined
  if(known?.__webglTexture&&known.__version===texture.version)return
  const rowBytes=image?image.width*channels*size:0
  if(!splittable||!known||rowBytes*image.height<=steady){
    const {width=0,height=0}=image??{}
    await reserve(Math.min(steady,width*height*4))
    if(!gl.isContextLost?.())renderer.initTexture(texture)
    return
  }
  // Allocate every level, and leave both the rows and the mip chain to us.
  // Generating levels from storage that has no rows yet would first make
  // the driver clear all of it.
  const source=texture.source,generate=gl.generateMipmap
  source.dataReady=false
  gl.generateMipmap=()=>{}
  try{renderer.initTexture(texture)}
  finally{
    gl.generateMipmap=generate
    source.dataReady=true
  }
  const resident=()=>(renderer.properties.get(texture) as {__webglTexture?:WebGLTexture}).__webglTexture
  const handle=resident()
  if(!handle)return
  const format=channels===1?gl.RED:channels===2?gl.RG:gl.RGBA
  const type=size===1?gl.UNSIGNED_BYTE:size===2?gl.HALF_FLOAT:gl.FLOAT
  const {state}=renderer
  // A released room disposes its maps. A lost context invalidates them.
  const current=()=>!gl.isContextLost()&&resident()===handle
  for(let y=0,n=0;y<image.height;y+=n){
    n=Math.min(Math.max(4,Math.floor(budget/rowBytes)),image.height-y)
    await reserve(n*rowBytes)
    if(!current())return
    state.bindTexture(gl.TEXTURE_2D,handle)
    state.pixelStorei(gl.UNPACK_ALIGNMENT,texture.unpackAlignment)
    // An earlier image may have left these set. An ImageBitmap ignores them.
    state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
    state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,texture.premultiplyAlpha)
    state.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
    if(data)gl.texSubImage2D(gl.TEXTURE_2D,0,0,y,image.width,n,format,type,data,y*image.width*channels)
    else{
      // An ImageBitmap carries its own orientation and alpha handling.
      state.pixelStorei(gl.UNPACK_SKIP_ROWS,y)
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,y,image.width,n,format,type,image as unknown as ImageBitmap)
      state.pixelStorei(gl.UNPACK_SKIP_ROWS,0)
    }
    state.unbindTexture()
  }
  if(texture.generateMipmaps&&texture.type!==FloatType){
    // Filtering every level touches the whole map once more.
    await reserve(budget)
    if(!current())return
    state.bindTexture(gl.TEXTURE_2D,handle)
    gl.generateMipmap(gl.TEXTURE_2D)
    state.unbindTexture()
  }
}
