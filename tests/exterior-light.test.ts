import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {test} from 'node:test'
import {inflateSync} from 'node:zlib'
import {DataTexture,Vector2,Vector3,type WebGLRenderer} from 'three'
import {compactGrid,grid,incident,layers,StationLight} from '../src/render/station-light'
import {WorkLights,workMapSize,workSamples} from '../src/render/work-lights'
import {Terrain} from '../src/render/terrain'

test('solar return is continuous and conserves energy from zenith to the limb',()=>{
  const lights=new StationLight()
  function weights(v:Vector3){
    lights.point(v)
    const values=new Float64Array(16)
    for(const {x,y,z,w} of lights.sun.value){
      const k=x*9+z*3+y
      assert.ok(k>=0&&k<16&&w>=0&&w<=1)
      values[k]+=w
    }
    assert.equal(values[0],0,'the Earth mask cannot contribute energy')
    assert.ok(Math.abs(values.reduce((s,w)=>s+w,0)-1)<1e-8)
    return values
  }
  for(const [i,v] of incident.entries())assert.ok(weights(v)[i+1]>.99999)
  for(let i=0;i<2048;i++){
    const y=1-1.4*i/2048,phi=2.399963*i,r=Math.sqrt(1-y*y)
    const dir=new Vector3(r*Math.cos(phi),y,r*Math.sin(phi))
    const a=weights(dir),b=weights(dir.add(new Vector3(.00001,0,-.00001)).normalize())
    assert.ok(a.every((w,j)=>Math.abs(w-b[j])<.0001))
  }
})

function probeOffset(x:number,y:number,z:number,layer:number,size:readonly number[]){
  const [w,h,d]=size
  const column=x+Math.floor(layer/9)*w
  const row=y+(layer%3)*h
  const slice=z+(Math.floor(layer/3)%3)*d
  return 4*(column+2*w*(row+3*h*slice))
}

for(const limited of [false,true]){
  const size=limited?compactGrid:grid
  const model=limited?'station-light-small.bin':'station-light.bin'
  test(model+' screens Earth and returns both sunlight and Earthlight',async t=>{
    const [w,h,d]=size
    const packed=readFileSync('public/models/'+model)
    const bytes=inflateSync(packed)
    assert.equal(bytes.length,w*h*d*layers*4)
    if(limited)assert.ok(bytes.length<=4257792) // Previous mobile texture budget.
    const requests:string[]=[]
    t.mock.method(globalThis,'fetch',async(url:string)=>{
      requests.push(url.split('?')[0])
      return new Response(packed)
    })
    const lights=new StationLight()
    await lights.load(limited)
    assert.deepEqual(requests,['./models/'+model])
    const {width,height,depth}=lights.map.value.image
    assert.deepEqual([width,height,depth],[w*2,h*3,d*3])
    assert.ok(Math.max(width,height,depth)<=256)
    const u=lights.uniforms
    const coords=(x:number,y:number,z:number)=>{
      const p=new Vector3(x,y,z)
      const extra=p.clone().sub(u.uProbeCore.value).clamp(new Vector3(),u.uProbeSpan.value)
      return p.sub(u.uProbeOrigin.value).add(extra.multiply(u.uProbeExtra.value)).multiply(u.uProbeScale.value)
    }
    const probe=(x:number,y:number,z:number,layer:number)=>{
      const p=coords(x,y,z)
      return bytes[probeOffset(Math.floor(p.x*w),Math.floor(p.y*h),Math.floor(p.z*d),layer,size)+3]
    }
    // The upper face of the truss is screened from the planet. The
    // opposite face of Columbus has an unobstructed view of Earth.
    assert.ok(probe(0,4,0,0)>174)
    assert.ok(probe(10,-8,4,0)<20)
    // Overhead sunlight returns off the truss. A low Sun on the
    // Columbus side reaches its underside, as does the planet below.
    assert.ok(probe(0,4,0,1)>probe(0,4,0,11)+25)
    assert.ok(probe(10,-8,4,11)>probe(10,-8,4,1)+15)
    assert.ok(probe(10,-8,4,16)>probe(0,4,0,16)+30)
    // Both ends of the fixed truss, Dragon and Soyuz lie inside the grid.
    for(const [x,y,z] of [[0,3,-23],[0,3,23],[11,8,0],[-23,-25,0]]){
      assert.ok(probe(x,y,z,0)>100)
      const p=coords(x,y,z)
      assert.ok(p.toArray().every((v,i)=>Math.min(v,1-v)*size[i]>3))
    }
  })

  test(model+' keeps the two work areas separate and resolves the direction of the return',()=>{
    const field=inflateSync(readFileSync('public/models/'+model))
    const [w,h,d]=size
    const [unity,destiny]=new WorkLights().bounds.value
    assert.ok(unity.x+unity.w/2<destiny.x-destiny.w/2)
    // The split axis must have the largest texel pitch. Its half-texel
    // inset is also the fade margin on the other two axes in workBounce.
    assert.ok(w%2===0&&w/2<=Math.min(h,d))
    const sample=(i:number,x:number,y:number,z:number)=>{
      const box=i?destiny:unity
      const cell=(at:number,center:number,count:number)=>Math.floor(((at-center)/box.w+.5)*count)
      const offset=probeOffset(cell(x,box.x,w/2)+i*w/2,cell(y,box.y,h),cell(z,box.z,d),17,size)
      return field.subarray(offset,offset+4)
    }
    // Sample in metres. The bright shield at Unity sends more light back
    // than darker equipment. Opposite sides of the two work areas are lit.
    const dark=sample(0,-9.15,-3.14,-2.32),bright=sample(0,-10.28,-3.85,-.91)
    assert.ok(dark[3]>(limited?20:30)&&dark[3]<65&&bright[3]>2*dark[3])
    assert.ok(bright[2]>(limited?135:145))
    const b=sample(1,5.63,-3.87,2.13)
    assert.ok(b[3]>(limited?155:180)&&b[2]<50)
    assert.ok(sample(0,-14.07,-8.15,-5.16)[3]<4)
    assert.ok(sample(1,1.47,-7.45,-.14)[3]<4)
  })
}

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
