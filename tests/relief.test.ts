import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync,readdirSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {restoreRows} from '../src/raster'
import {reliefPage,standardPage} from '../src/render/relief'

const raw=(name:string)=>inflateSync(readFileSync('public/earth/'+name+'.bin'))
const page=(key:string)=>{
  const data=raw('relief/'+key)
  const w=Math.sqrt(data.length)
  assert.ok(w===reliefPage||w===standardPage)
  return {w,data:restoreRows(data,w,w)}
}
const height=(c:number)=>c<20?-.5*(1-c/20)**2:(.2+2.8*(c-20)/235)**2-.04
const sample=(lat:number,lon:number)=>{
  const x=64*(.5+lon/360),y=32*(.5-lat/180)
  const {w,data}=page(Math.floor(x)+'-'+Math.floor(y))
  const p=1+Math.floor((x%1)*(w-2)),q=1+Math.floor((y%1)*(w-2))
  return height(data[p+q*w])
}
test('terrain atlas has one elevation field and one image per mapped tile',()=>{
  const list=JSON.parse(readFileSync('public/earth/pages.json','utf8')).sort()
  assert.equal(new Set(list).size,list.length)
  for(const [dir,extension] of [['relief','.bin'],['tiles','.webp']]){
    const names=readdirSync('public/earth/'+dir).filter(path=>path.endsWith(extension))
    assert.deepEqual(names.map(name=>name.split('.')[0]).sort(),list)
  }
})

test('coarse and local ETOPO data agree with topography in both hemispheres',()=>{
  // East of Greenwich, west of Greenwich, and north/south of the equator.
  assert.ok(sample(27.989,86.926)>7.6)
  assert.ok(sample(-32.654,-70.011)>5.48)
  assert.ok(sample(31.52,35.48)<-.31)
  assert.ok(sample(-3.077,37.355)>5.02)
  for(const [name,w] of [['relief',7200],['small/relief',3600]] as const){
    const map=restoreRows(raw(name),w,w/2)
    const at=(lat:number,lon:number)=>height(map[Math.floor((.5-lat/180)*w/2)*w+Math.floor((.5+lon/360)*w)])
    assert.ok(at(28,86.9)>5)
    assert.ok(at(-33,-70)>2)
    assert.equal(at(-24,-130),-.5)
    assert.ok(at(-80,60)>2)
  }
})

test('elevation gutters are continuous across four adjacent high-relief pages',()=>{
  for(const x of [46,47])for(const y of [10,11]){
    const a=page(x+'-'+y)
    assert.equal(a.w,reliefPage)
    const n=a.w
    if(x===46){
      const b=page('47-'+y).data
      for(let i=0;i<n;i++)for(let j=0;j<2;j++)assert.equal(a.data[(i+1)*n-2+j],b[i*n+j])
    }
    if(y===10){
      const b=page(x+'-11').data
      assert.deepEqual(a.data.subarray((n-2)*n),b.subarray(0,2*n))
    }
  }
  assert.throws(()=>restoreRows(new Uint8Array(6),2,4))
})
