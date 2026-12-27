import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Texture,type WebGLRenderer} from 'three'
import type {GLTF} from 'three/addons/loaders/GLTFLoader.js'
import {MobileMaps,mobileFile} from '../src/render/mobile-maps'

class Bitmap {
  closed=false
  constructor(public width:number,public height=width){}
  close(){this.closed=true}
}
function model(){
  const image=new Bitmap(512),a=new Texture(image as ImageBitmap)
  a.flipY=false
  const b=a.clone(),fine=new Texture(new Bitmap(1024) as ImageBitmap)
  fine.flipY=false
  const file={parser:{
    associations:new Map([[a,{textures:0}],[b,{textures:0}],[fine,{textures:1}]]),
    json:{textures:[{extensions:{EXT_texture_webp:{source:0}}},{source:1}],
      images:[{bufferView:0,mimeType:'image/webp',extras:{full:[3,20]}},{bufferView:1,mimeType:'image/webp'}]},
    getDependency:async()=>new ArrayBuffer(10),
  }} as unknown as GLTF
  const uploaded:Texture[]=[]
  const renderer={properties:{has:(t:Texture)=>t===b},getContext:()=>({isContextLost:()=>false}),
    initTexture:(t:Texture)=>uploaded.push(t)} as unknown as WebGLRenderer
  return {image,a,b,fine,file,uploaded,maps:new MobileMaps(renderer)}
}
const frame=()=>new Promise(resolve=>setImmediate(resolve))

test('Basic starts without originals or resizes, then restores shared and loose maps on demand',async()=>{
  const saved={ImageBitmap:globalThis.ImageBitmap,createImageBitmap:globalThis.createImageBitmap,
    fetch:globalThis.fetch,requestAnimationFrame:globalThis.requestAnimationFrame}
  const {image,a,b,fine,file,uploaded,maps}=model()
  const decoded:Bitmap[]=[],requests:string[]=[]
  const full='./models/markings.webp?rev=4'
  try{
    Object.assign(globalThis,{ImageBitmap:Bitmap,
      requestAnimationFrame:(callback:FrameRequestCallback)=>queueMicrotask(()=>callback(1)),
      async createImageBitmap(source:Blob){
        const result=new Bitmap(source.size===10?512:1024)
        decoded.push(result)
        return result
      },
      async fetch(url:string){
        requests.push(url)
        return new Response(new Uint8Array(url===full?20:url===mobileFile('full.bin')?23:10))
      },
    })
    maps.select(true)
    const sheet=await maps.load(full)
    await maps.prepare([file])
    assert.deepEqual(requests,[mobileFile('markings.webp')])
    assert.equal(decoded.length,1)
    assert.equal(sheet.width,512)
    assert.equal(a.image,image)
    assert.equal(b.image,image)
    maps.select(false)
    await frame()
    assert.equal(decoded.length,3)
    assert.ok(image.closed)
    assert.equal(a.image,b.image)
    assert.equal(a.width,1024)
    assert.equal(sheet.width,1024)
    assert.equal((fine.image as Bitmap).closed,false)
    assert.deepEqual(uploaded,[b])
    maps.select(true)
    await frame()
    assert.equal(a.width,512)
    assert.equal(sheet.width,512)
    assert.equal(a.image,b.image)
    maps.select(false)
    await frame()
    assert.equal(a.width,1024)
    assert.deepEqual(requests,[mobileFile('markings.webp'),mobileFile('full.bin'),full])
    assert.equal(decoded.length,7)
  }finally{Object.assign(globalThis,saved)}
})

test('a failed or superseded higher detail download leaves the compact texture open',async()=>{
  const saved={ImageBitmap:globalThis.ImageBitmap,createImageBitmap:globalThis.createImageBitmap,
    fetch:globalThis.fetch,requestAnimationFrame:globalThis.requestAnimationFrame}
  const {image,a,file,maps}=model()
  let complete!:(value:Bitmap)=>void
  try{
    Object.assign(globalThis,{ImageBitmap:Bitmap,
      requestAnimationFrame:(callback:FrameRequestCallback)=>queueMicrotask(()=>callback(1)),
      createImageBitmap:()=>new Promise(resolve=>{complete=resolve}),
      fetch:async()=>new Response('',{status:503}),
    })
    maps.select(true)
    await maps.prepare([file])
    maps.select(false)
    await frame()
    assert.equal(a.image,image)
    maps.select(true)
    await frame()
    globalThis.fetch=async()=>new Response(new Uint8Array(23))
    maps.select(false)
    await frame()
    maps.select(true)
    const stale=new Bitmap(1024)
    complete(stale)
    await frame()
    assert.equal(a.image,image)
    assert.equal(image.closed,false)
    assert.equal(stale.closed,true)
  }finally{Object.assign(globalThis,saved)}
})
