import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Texture,type WebGLRenderer} from 'three'
import type {GLTF} from 'three/addons/loaders/GLTFLoader.js'
import {MobileMaps} from '../src/render/mobile-maps'

test('phone detail resizes shared maps once and restores only resident views from compressed data',async()=>{
  class Bitmap {
    closed=false
    constructor(public width=1024,public height=1024){}
    close(){this.closed=true}
  }
  const saved={ImageBitmap:globalThis.ImageBitmap,createImageBitmap:globalThis.createImageBitmap,
    HTMLImageElement:globalThis.HTMLImageElement,requestAnimationFrame:globalThis.requestAnimationFrame}
  const image=new Bitmap()
  const make=(data:Bitmap,name:string)=>{
    const t=new Texture(data as ImageBitmap)
    t.flipY=false
    t.name=name
    return t
  }
  const a=make(image,'wall'),b=a.clone()
  const fine=make(new Bitmap(),'IROSA_Diffuse'),small=make(new Bitmap(256,256),'decal')
  const file={parser:{
    associations:new Map([a,b,fine,small].map(t=>[t,{textures:0}])),
    json:{textures:[{extensions:{EXT_texture_webp:{source:0}}}],images:[{bufferView:0,mimeType:'image/webp'}]},
    getDependency:async()=>new ArrayBuffer(10),
  }} as unknown as GLTF
  const uploaded:Texture[]=[],decoded:unknown[]=[]
  const renderer={properties:{has:(t:Texture)=>t===b},getContext:()=>({isContextLost:()=>false}),
    initTexture:(t:Texture)=>uploaded.push(t)} as unknown as WebGLRenderer
  const maps=new MobileMaps(renderer)
  const frame=()=>new Promise(resolve=>setImmediate(resolve))
  try{
    Object.assign(globalThis,{ImageBitmap:Bitmap,HTMLImageElement:class {},
      requestAnimationFrame:(callback:FrameRequestCallback)=>queueMicrotask(()=>callback(1)),
      async createImageBitmap(source:unknown,options:ImageBitmapOptions){
        decoded.push(source)
        return new Bitmap(options.resizeWidth,options.resizeHeight)
      },
    })
    maps.select(true)
    await maps.prepare([file],[])
    assert.equal(decoded.length,1)
    assert.equal(decoded[0],image)
    assert.ok(image.closed)
    const compact=a.image as Bitmap
    assert.equal(compact,b.image)
    assert.equal(compact.width,512)
    assert.equal(fine.width,1024)
    assert.equal(small.width,256)
    uploaded.length=0
    maps.select(false)
    maps.select(true)
    await frame()
    assert.equal(a.image,compact)
    assert.equal(compact.closed,false)
    maps.select(false)
    await frame()
    assert.ok(decoded.at(-1) instanceof Blob)
    assert.ok(compact.closed)
    assert.equal(a.image,b.image)
    assert.equal(a.width,1024)
    assert.deepEqual(uploaded,[b])
    globalThis.createImageBitmap=async()=>{throw Error('unsupported resize')}
    maps.select(true)
    await frame()
    assert.equal(a.width,1024)
    assert.equal((a.image as Bitmap).closed,false)
  }finally{Object.assign(globalThis,saved)}
})
