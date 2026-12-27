import {test} from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'

test('the silicon coating table keeps separate cover and wafer reflections across the limb',async()=>{
  const {data,info}=await sharp('public/models/glass.webp').raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height,info.channels],[128,130,3])
  const power=(x:number,y:number,c:number)=>(data[3*(y*info.width+x)+c]/255)**2
  for(let c=0;c<3;c++){
    // The cover reflects all incident light at grazing incidence.
    // At normal incidence the coated glass reflects about 1–2%.
    assert.equal(power(0,0,c),1)
    assert.ok(power(127,0,c)>.01&&power(127,0,c)<.02)
    for(let y=1;y<info.height;y++){
      assert.equal(power(0,y,c),0)
      for(let x=1;x<info.width;x++){
        assert.ok(power(x,0,c)+power(x,y,c)<=1)
        assert.ok(Math.abs(power(x,y,c)-power(x-1,y,c))<.005)
      }
    }
  }
  // At nominal thickness the top of the wafer returns more blue.
  assert.ok(power(127,65,2)>2*power(127,65,0))
  assert.ok(power(127,1,2)<power(127,1,0))
})

test('silicon collector pairs register the front fingers and rear pads with all four through contacts',async()=>{
  const {data,info:{width,height,channels}}=await sharp('public/models/collectors.webp').raw().toBuffer({resolveWithObject:true})
  assert.equal(height,2*width)
  assert.equal(channels,3)
  const row=(y:number)=>data.subarray(y*width*channels,(y+1)*width*channels)
  const sample=(u:number,v:number)=>row(Math.floor(v*width)).subarray(Math.floor(u*width)*channels)
  for(let y=0;y<width;y++)assert.deepEqual(row(y),row(height-1-y))
  for(const u of [.25,.75])for(const v of [.25,.75,1.25,1.75]){
    const center=sample(u,v),ring=sample(u+.026,v)
    assert.ok(center[1]>0&&ring[1]>2*center[1])
    assert.equal(center[2]+ring[2],0)
    // A radial trace crosses the middle of each land's horizontal axis.
    assert.ok(sample(u+.069,v)[2]>0)
  }
  // At the last mip level all three channels should still represent
  // the fractional area of clear foil, tabs and fine front collectors.
  const mean=[0,0,0]
  for(let i=0;i<data.length;i++)mean[i%3]+=data[i]/(255*width*height)
  assert.ok(mean[0]>.3&&mean[0]<.36)
  assert.ok(mean[1]>.04&&mean[1]<.055)
  assert.ok(mean[2]>.018&&mean[2]<.026)
})
