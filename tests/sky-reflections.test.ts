import assert from 'node:assert/strict'
import test from 'node:test'
import {DataUtils,Vector3} from 'three'
import {SkyReflectionMap,SkyReflections} from '../src/render/sky-reflections'

const pane=128*86*4
const color=(n:number)=>2*(n/255)**2
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<Math.max(.00000004,.0006*b),a+' != '+b)

test('window reflections mix in linear light and a closed shutter contributes nothing',()=>{
  const bytes=new Uint8ClampedArray(2*pane)
  bytes.set([127,24,1],0)
  bytes.set([4,239,201],pane)
  const map=new SkyReflectionMap(bytes,2)
  const data=map.texture.image.data as Uint16Array
  const read=(i:number)=>DataUtils.fromHalfFloat(data[i])
  const w=[new Vector3(.3,.5,.56),new Vector3(.4,.6,.84)]
  assert.equal(map.update(w),true)
  near(read(0),color(127)*.3+color(4)*.4)
  near(read(1),color(24)*.5+color(239)*.6)
  near(read(2),color(1)*.56+color(201)*.84)
  assert.equal(map.update(w),false)
  w[1].setScalar(0)
  assert.equal(map.update(w),true)
  near(read(2),color(1)*.56)
  w[0].setScalar(.0001)
  map.update(w)
  w[0].setScalar(0)
  assert.equal(map.update(w),true)
  assert.deepEqual([read(0),read(1),read(2),read(3)],[0,0,0,1])
})

test('every roughness uses the right footprint, including the single texel mip',()=>{
  const bytes=new Uint8ClampedArray(pane)
  let start=0
  for(let i=0;i<8;i++){
    bytes[start]=16*(i+1)
    start+=4*(128>>i)*Math.max(1,64>>i)
  }
  const map=new SkyReflectionMap(bytes,1)
  map.update([new Vector3(1,1,1)])
  const mips=map.texture.mipmaps!
  assert.equal(mips.length,8)
  for(const [i,mip] of mips.entries()){
    const data=(mip as {data:Uint16Array}).data
    assert.equal(data.length,4*(128>>i)*Math.max(1,64>>i))
    near(DataUtils.fromHalfFloat(data[0]),color(16*(i+1)))
  }
  assert.throws(()=>new SkyReflectionMap(bytes,2))
})

test('a reflection request finishing after changing rooms releases its texture',async()=>{
  const map=new SkyReflectionMap(new Uint8ClampedArray(pane),1)
  let disposed=false
  map.texture.addEventListener('dispose',()=>disposed=true)
  const field=new SkyReflections('destiny',[new Vector3(1,1,1)],async()=>map)
  const dark=field.sampler.value
  field.update()
  field.release()
  await Promise.resolve()
  assert.equal(disposed,true)
  assert.equal(field.sampler.value,dark)
})

