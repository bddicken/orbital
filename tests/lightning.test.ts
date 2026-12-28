import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {DataTexture} from 'three'
import {restoreRows} from '../src/raster'
import {modelHeight} from '../src/render/relief'
import {Storms,flashLimit,pulse} from '../src/weather/lightning'
import {nx,ny,bundledTime} from '../src/weather/source'
import {unpackForecast} from '../src/weather/weather'

const forecast=unpackForecast(inflateSync(readFileSync('public/earth/convection.bin')),4)
const heights=restoreRows(inflateSync(readFileSync('public/earth/relief.bin')),7200,3600)
const map=new DataTexture(heights,7200,3600)
const land=(lat:number,lon:number)=>modelHeight(map,lat,lon)>0

test('a weather refresh, pause and backward seek reproduce the same active flashes',()=>{
  const full=new Storms(forecast,land),stream=new Storms(forecast,land)
  assert.ok(full.index())
  for(let i=0;i<ny/20-1;i++){
    assert.equal(stream.index(20),false)
    assert.equal(stream.at(bundledTime).length,0)
  }
  assert.ok(stream.index(20))
  assert.equal(stream.count,full.count)
  const snap=Array.from(full.at(bundledTime))
  assert.ok(snap.length>0&&snap.length<=flashLimit)
  assert.deepEqual(snap,stream.at(bundledTime))
  for(const ms of [0,1,23,60,180,540,1371,1922,8600,400,185,-80,70_000,0]){
    const at=bundledTime+ms
    full.at(at+900_000)
    assert.deepEqual(stream.at(at),full.at(at))
  }
  assert.deepEqual(snap,stream.at(bundledTime))
})

test('light originates inside deep forecast columns and fades before the same area can light again',()=>{
  const storms=new Storms(forecast,land)
  storms.index()
  let count=0
  for(let t=bundledTime;t<bundledTime+10_000;t+=151){
    const active=storms.at(t)
    assert.ok(active.length<=flashLimit)
    for(const [i,f] of active.entries()){
      const j=4*(Math.floor((90-f.lat)*4)*nx+Math.floor((f.lon+180)*4))
      assert.ok(forecast[j]>=93)
      assert.equal(f.top,20*forecast[j+1]/forecast[j])
      assert.ok(f.top>7.5&&f.top-8*forecast[j+2]/forecast[j]>6)
      for(const g of active.slice(0,i)){
        const d=Math.abs(f.lon-g.lon)
        assert.ok(Math.hypot((f.lat-g.lat),Math.min(d,360-d)*Math.cos(f.lat*Math.PI/180))>=.85)
      }
      assert.equal(pulse(f,f.start-1),0)
      assert.ok(Math.abs(pulse(f,f.start+.22*f.duration)-f.power)<1e-6)
      assert.equal(pulse(f,f.start+f.duration+1),0)
      count++
    }
  }
  assert.ok(count>100)
})

test('an unavailable product, shallow decks and a clear sky cannot create lightning',()=>{
  const data=new Uint8Array(nx*ny*4)
  data.set([255,75,0,180])
  data.set([255,128,192,180],4)
  data.set([0,230,0,255],8)
  for(const grid of [data,new Uint8Array(4)]){
    const storms=new Storms(grid,land)
    storms.index()
    assert.equal(storms.count,0)
    assert.deepEqual(storms.at(bundledTime),[])
  }
})
