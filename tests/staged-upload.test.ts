import assert from 'node:assert/strict'
import {test} from 'node:test'
import {DataTexture,MeshStandardMaterial,RedFormat,RGBAFormat,Texture,type WebGLRenderer} from 'three'
import {hurryUploads,pendingMaps,stageTexture} from '../src/render/staged-upload'

// Record what reaches the context, and when. Each timer turn stands in
// for an animation frame.
function fixture(){
  const calls:(string|number)[][]=[]
  const properties=new WeakMap<object,{__webglTexture?:object;__version?:number}>()
  const store=new Map<number,number|boolean>()
  let frames=0,lost=false
  const tick=setInterval(()=>frames++,0)
  const gl={
    TEXTURE_2D:1,RED:2,RG:3,RGBA:4,UNSIGNED_BYTE:5,HALF_FLOAT:6,FLOAT:7,NONE:0,
    UNPACK_ALIGNMENT:10,UNPACK_SKIP_ROWS:11,UNPACK_FLIP_Y_WEBGL:12,UNPACK_PREMULTIPLY_ALPHA_WEBGL:13,
    UNPACK_COLORSPACE_CONVERSION_WEBGL:14,
    isContextLost:()=>lost,
    generateMipmap:()=>{calls.push(['mipmap',frames])},
    texSubImage2D:(...a:unknown[])=>{
      const bytes=typeof a[9]==='number'
      calls.push(['rows',frames,a[3] as number,a[5] as number,bytes?a[9] as number:Number(store.get(11)??0)])
    },
  }
  const renderer={
    getContext:()=>gl,
    properties:{get:(key:object)=>{
      let entry=properties.get(key)
      if(!entry)properties.set(key,entry={})
      return entry
    }},
    state:{
      bindTexture:()=>{},unbindTexture:()=>{},
      pixelStorei:(name:number,value:number|boolean)=>{store.set(name,value)},
    },
    initTexture:(texture:Texture)=>{
      const entry=renderer.properties.get(texture)
      // Three allocates storage, sends the rows when they are ready and
      // then builds the mip chain.
      calls.push([texture.source.dataReady?'whole':'allocate',frames])
      gl.generateMipmap()
      entry.__webglTexture??={}
      entry.__version=texture.version
    },
  }
  return {calls,store,renderer:renderer as unknown as WebGLRenderer,
    lose(){lost=true},dispose(texture:Texture){delete renderer.properties.get(texture).__webglTexture},
    stop(){clearInterval(tick)}}
}

test('a large map reaches the GPU in contiguous rows over several frames, then its mip chain',async t=>{
  const f=fixture()
  t.after(f.stop)
  const size=4096
  const map=new DataTexture(new Uint8Array(size*size),size,size,RedFormat)
  map.generateMipmaps=true
  map.unpackAlignment=1
  map.needsUpdate=true
  await stageTexture(map,f.renderer)
  assert.deepEqual(f.calls[0].slice(0,1),['allocate'])
  const rows=f.calls.filter(c=>c[0]==='rows')
  // 16 MiB at 3 MiB a frame.
  assert.equal(rows.length,6)
  let next=0
  for(const [,,y,count,offset] of rows){
    assert.equal(y,next)
    assert.equal(offset,(y as number)*size)
    assert.ok((count as number)*size<=3*1048576)
    next+=count as number
  }
  assert.equal(next,size)
  assert.equal(new Set(rows.map(c=>c[1])).size,rows.length,'one strip per frame')
  const mips=f.calls.filter(c=>c[0]==='mipmap')
  assert.equal(mips.length,1,'no mip chain is built from empty storage')
  assert.equal(f.calls.at(-1),mips[0])
  assert.ok(mips[0][1]>rows.at(-1)![1])
  assert.equal(map.source.dataReady,true)
  assert.equal(f.store.get(12),false)
  // Nothing more to do for a resident map.
  const before=f.calls.length
  await stageTexture(map,f.renderer)
  assert.equal(f.calls.length,before)
  assert.deepEqual(pendingMaps(new MeshStandardMaterial({map}),f.renderer),[])
})

test('a decoded image is sent by skipping rows of the same bitmap',async t=>{
  const f=fixture()
  t.after(f.stop)
  class Bitmap{width=2048;height=2048}
  const prior=Object.getOwnPropertyDescriptor(globalThis,'ImageBitmap')
  Object.defineProperty(globalThis,'ImageBitmap',{value:Bitmap,configurable:true})
  t.after(()=>{
    if(prior)Object.defineProperty(globalThis,'ImageBitmap',prior)
    else Reflect.deleteProperty(globalThis,'ImageBitmap')
  })
  const map=new Texture(new Bitmap() as unknown as ImageBitmap)
  map.format=RGBAFormat
  map.generateMipmaps=false
  map.needsUpdate=true
  await stageTexture(map,f.renderer)
  const rows=f.calls.filter(c=>c[0]==='rows')
  assert.ok(rows.length>=5)
  for(const [,,y,,skipped] of rows)assert.equal(skipped,y)
  assert.equal(rows.reduce((n,c)=>n+(c[3] as number),0),2048)
  assert.equal(f.store.get(11),0,'row skipping must not leak into later uploads')
  assert.equal(f.calls.filter(c=>c[0]==='mipmap').length,0)
})

test('small maps share a frame and unsupported ones keep the ordinary upload',async t=>{
  const f=fixture()
  t.after(f.stop)
  const small=[0,1,2].map(()=>{
    const map=new DataTexture(new Uint8Array(4*128*128),128,128)
    map.generateMipmaps=false
    map.needsUpdate=true
    return map
  })
  await Promise.all(small.map(map=>stageTexture(map,f.renderer)))
  const whole=f.calls.filter(c=>c[0]==='whole')
  assert.equal(whole.length,3)
  assert.equal(new Set(whole.map(c=>c[1])).size,1)
  // A flipped typed array cannot be divided into strips.
  const flipped=new DataTexture(new Uint8Array(4096*4096),4096,4096,RedFormat)
  flipped.flipY=true
  flipped.needsUpdate=true
  await stageTexture(flipped,f.renderer)
  assert.equal(f.calls.filter(c=>c[0]==='rows').length,0)
  assert.equal(f.calls.filter(c=>c[0]==='whole').length,4)
})

test('a map released or a context lost part way stops the transfer',async t=>{
  const f=fixture()
  t.after(f.stop)
  const make=()=>{
    const map=new DataTexture(new Uint8Array(4096*4096),4096,4096,RedFormat)
    map.needsUpdate=true
    return map
  }
  const first=make()
  const work=stageTexture(first,f.renderer)
  while(f.calls.filter(c=>c[0]==='rows').length<2)await new Promise(resolve=>setTimeout(resolve,0))
  f.dispose(first)
  await work
  const sent=f.calls.filter(c=>c[0]==='rows').length
  assert.ok(sent<6)
  f.lose()
  await stageTexture(make(),f.renderer)
  assert.equal(f.calls.filter(c=>c[0]==='rows').length,sent)
})

test('behind a loading indicator the same map takes a single frame of rows',async t=>{
  const f=fixture()
  t.after(()=>{hurryUploads(false);f.stop()})
  hurryUploads(true)
  const map=new DataTexture(new Uint8Array(4096*4096),4096,4096,RedFormat)
  map.generateMipmaps=false
  map.needsUpdate=true
  await stageTexture(map,f.renderer)
  assert.equal(f.calls.filter(c=>c[0]==='rows').length,1)
})
