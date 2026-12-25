import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {test} from 'node:test'
import {inflateSync} from 'node:zlib'
import {DataTexture,Vector2,Vector3,type WebGLRenderer} from 'three'
import {grid,gridOrigin,gridScale,layers,StationLight} from '../src/render/station-light'
import {WorkLights,workMapSize,workSamples} from '../src/render/work-lights'
import {Terrain} from '../src/render/terrain'

test('fixed modules intercept Earthlight and bounce light from the illuminated side',()=>{
  const [w,h,d]=grid
  const bytes=inflateSync(readFileSync('public/models/station-light.bin'))
  assert.equal(bytes.length,w*h*d*layers*4)
  assert.ok(Math.max(w,h*layers,d)<=256)
  const probe=(x:number,y:number,z:number,layer:number)=>{
    const p=new Vector3(x,y,z).sub(gridOrigin).multiply(gridScale).addScalar(.5)
    const row=Math.floor(p.y*h)+h*(layer+layers*Math.floor(p.z*d))
    return bytes[4*(Math.floor(p.x*w)+w*row)+3]
  }
  // The upper face of the truss is screened from the planet. The
  // opposite face of Columbus has an unobstructed view of Earth.
  assert.ok(probe(0,4,0,0)>174)
  assert.ok(probe(10,-8,4,0)<20)
  assert.ok(probe(0,4,0,3)>probe(0,4,0,4)+46)
  assert.ok(probe(10,-8,4,4)>probe(10,-8,4,3)+70)
})

test('missing station transfer data leaves a neutral light field',async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response(new Uint8Array(7)))
  const lights=new StationLight()
  await lights.load()
  assert.deepEqual(Array.from(lights.map.value.image.data!),[128,128,128,0])
})

test('work lights wait for both station depth maps and address the correct layers',async t=>{
  const lights=new WorkLights()
  let loaded=false
  t.mock.method(globalThis,'fetch',async()=>new Response(loaded?
    readFileSync('public/models/work-lights.bin'):new Uint8Array(3)))
  await lights.load()
  lights.set(.73)
  assert.equal(lights.power.value,0)
  loaded=true
  await lights.load()
  lights.set(.73)
  assert.equal(lights.power.value,.73)
  const {width,height,depth,data}=lights.depth.value.image
  assert.equal(width,workMapSize)
  assert.equal(height,width)
  assert.equal(depth,workSamples*2)
  const center=(height+1)*width/2
  for(const [id,near,far] of [[0,3.8,4.16],[1,1.48,1.82]]){
    const values:number[]=lights.discs.value.map((_,i)=>data![center+(id*workSamples+i)*width*height]*16/65535)
    assert.ok(Math.min(...values)>near&&Math.max(...values)<far)
    assert.ok(Math.max(...values)-Math.min(...values)>.17,'each bulb sees different blockers')
  }
})

test('local night pages store 2x2 VIIRS samples in the correct hemisphere and channel order',()=>{
  const files=JSON.parse(readFileSync('public/earth/lights.json','utf8')) as string[]
  const pages=new Set(JSON.parse(readFileSync('public/earth/pages.json','utf8')))
  assert.deepEqual(readdirSync('public/earth/lights').filter(s=>s.endsWith('.bin')).map(s=>s.slice(0,-4)).sort(),files)
  assert.ok(files.length>500&&files.every(name=>pages.has(name)))
  function block(lat:number,lon:number){
    const x=Math.floor((180+lon)*240),y=Math.floor((90-lat)*240)
    const name=Math.floor(x/1350)+'-'+Math.floor(y/1350)
    const data=inflateSync(readFileSync('public/earth/lights/'+name+'.bin'))
    assert.equal(data.length,4*675**2)
    const first=4*(Math.floor(y%1350/2)*675+Math.floor(x%1350/2))
    return [...data.subarray(first,first+4)]
  }
  // Phoenix and Sydney blocks in the 2024 composite, ordered NW, NE, SW, SE.
  assert.deepEqual(block(33.45,-112.074),[206,211,186,192])
  assert.deepEqual(block(-33.868,151.20),[187,193,180,188])
})

test('desktop and mobile city lights conserve average emission through shared tile boundaries',()=>{
  const cache=new Map<string,Buffer>()
  function power(code:number){
    const s=code/255,t=Math.min(1,Math.max(0,(s-.068)/.13))
    const light=s*t*t*(3-2*t)
    return .726*light*light+.018*light
  }
  for(const [folder,n] of [['',12],['small/',24]] as const){
    const field=inflateSync(readFileSync('public/earth/'+folder+'light-field.bin'))
    const w=86400/n
    assert.equal(field.length,w*w/2)
    for(const [lat,lon] of [[39.375,-76.617],[-33.75,151.16],[51.49,0],[33.45,-112.074]]){
      const i=Math.floor((lon+180)*240/n),j=Math.floor((90-lat)*240/n)
      let sum=0
      for(let y=j*n;y<(j+1)*n;y++)for(let x=i*n;x<(i+1)*n;x++){
        const id=Math.floor(x/1350)+'-'+Math.floor(y/1350)
        if(!cache.has(id))cache.set(id,inflateSync(readFileSync('public/earth/lights/'+id+'.bin')))
        const block=Math.floor(y%1350/2)*675+Math.floor(x%1350/2)
        sum+=power(cache.get(id)![4*block+x%2+2*(y%2)])
      }
      const avg=sum/(n*n),code=field[j*w+i]
      assert.ok(avg>.005)
      assert.ok(Math.abs(power(code)-avg)<.003)
    }
  }
})

test('night detail uploads on demand, preserves slot addresses and recovers after context loss',async t=>{
  const key='12-10',address=(12+64*10)*4
  const uploads:Vector2[]=[]
  const domElement=new EventTarget()
  const renderer={domElement,capabilities:{maxTextureSize:8192},
    copyTextureToTexture(texture:DataTexture,_dst:unknown,_src:unknown,at:Vector2){
      if(texture.image.width===675)uploads.push(at)
    }} as unknown as WebGLRenderer
  let missing=false
  t.mock.method(globalThis,'fetch',async (url:string)=>{
    if(url.endsWith('.json'))return Response.json([key])
    if(url.includes('/lights/')&&missing)return new Response(null,{status:404})
    if(url.includes('/relief/'))return new Response(null,{status:404})
    return new Response(readFileSync(url.replace('./','public/')))
  })
  const old=Object.getOwnPropertyDescriptor(globalThis,'createImageBitmap')
  t.after(()=>{
    if(old)Object.defineProperty(globalThis,'createImageBitmap',old)
    else Reflect.deleteProperty(globalThis,'createImageBitmap')
  })
  Object.defineProperty(globalThis,'createImageBitmap',{configurable:true,value:async()=>({width:2025,close(){}})})
  const terrain=new Terrain(renderer,false),point={lat:33.45,lon:-112.074}
  const data=terrain.table.image.data as Uint8Array
  let now=3000
  const step=async (dark:boolean,complete:()=>boolean)=>{
    for(let i=0;i<100;i++){
      terrain.update(point,now+=40,dark)
      if(complete())return
      await new Promise(resolve=>setTimeout(resolve,1))
    }
    assert.fail('Tile did not settle')
  }
  await step(false,()=>data[address+2]===255)
  const column=data[address],row=data[address+1]
  assert.equal(uploads.length,0)
  await step(true,()=>data[address]>>2===63)
  assert.equal(data[address]&3,column)
  assert.equal(uploads.length,1)
  assert.deepEqual(uploads[0],new Vector2(column*2025+1350,row*1350+675))
  missing=true
  domElement.dispatchEvent(new Event('webglcontextrestored'))
  assert.equal(data[address+3],0)
  await step(true,()=>data[address+2]===255)
  assert.equal(data[address]>>2,0)
  assert.equal(uploads.length,1)
})
