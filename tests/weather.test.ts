import assert from 'node:assert/strict'
import {test} from 'node:test'
import {DataTexture} from 'three'
import {bundledTime,interval,nx,ny,observationTime,pack,runFor,thermalUrl} from '../src/weather/source'
import {ranges} from '../src/weather/forecast'
import {longitudeDelta,origin} from '../src/weather/projection'
import {Weather,unpackForecast} from '../src/weather/weather'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'

const nine=Date.parse('2026-12-24T09:00:00Z')
const xml=(t:number)=>`<Layer><Name>something_else</Name><Dimension name="time" default="2020-04-01T09:00:00Z"/></Layer>
<Layer><Name>worldcloudmap_ir108</Name>
<Dimension name="time" default="${new Date(t).toISOString()}" units="ISO8601" nearestValue="1">2021-06-06T15:00:00.000Z/2026-12-24T09:00:00.000Z/PT3H</Dimension>
</Layer>`
test('weather selects a recent 10.8 μm layer and pins both hemispheres to one instant',()=>{
  assert.equal(observationTime(xml(nine),nine+interval),nine)
  for(const t of [nine-18*interval,nine+interval,nine-60000]){
    assert.throws(()=>observationTime(xml(t),nine))
  }
  assert.throws(()=>observationTime(xml(nine).replace('ir108','ir120'),nine))
  for(const east of [false,true]){
    const params=new URL(thermalUrl(east,nine,4096)).searchParams
    assert.equal(Date.parse(params.get('time')!),nine)
    assert.equal(params.get('bbox'),east?'-90,0,90,180':'-90,-180,90,0')
    assert.equal(params.get('width'),params.get('height'))
    assert.equal(params.get('version'),'1.3.0')
    assert.equal(params.get('layers'),'worldcloudmap_ir108')
  }
})

test('forecast cycle and lead time match the observation, including new year',()=>{
  const start=Date.parse('2027-01-01T00:00:00Z')
  assert.ok(runFor(start).url.endsWith('gfs.20261231/18/atmos/gfs.t18z.pgrb2.0p25.f006'))
  assert.ok(runFor(start+interval).url.endsWith('gfs.20261231/18/atmos/gfs.t18z.pgrb2.0p25.f009'))
  for(let i=-73;i<=73;i++){
    const t=start+i*interval
    const {cycle,lead}=runFor(t)
    assert.ok(lead===6||lead===9)
    assert.equal(cycle% (6*3600_000),0)
    assert.equal(cycle+3600_000*lead,t)
  }
})

// Bounded pieces of the 00Z f009 GRIB2 inventory, 24 December 2026.
const index=`563:409217942:d=2026122400:TMP:surface:9 hour fcst:
564:409785534:d=2026122400:TSOIL:0-0.1 m below ground:9 hour fcst:
578:415649009:d=2026122400:SNOD:surface:9 hour fcst:
579:416242788:d=2026122400:PEVPR:surface:9 hour fcst:
588:421428844:d=2026122400:UGRD:10 m above ground:9 hour fcst:
589:422394091:d=2026122400:VGRD:10 m above ground:9 hour fcst:
590:423340478:d=2026122400:ICEG:10 m above mean sea level:9 hour fcst:
630:439537214:d=2026122400:LCDC:low cloud layer:9 hour fcst:
631:440317776:d=2026122400:LCDC:low cloud layer:6-9 hour ave fcst:
632:441125606:d=2026122400:MCDC:middle cloud layer:9 hour fcst:
633:441702185:d=2026122400:MCDC:middle cloud layer:6-9 hour ave fcst:
634:442333881:d=2026122400:HCDC:high cloud layer:9 hour fcst:
635:443022037:d=2026122400:HCDC:high cloud layer:6-9 hour ave fcst:
729:526872722:d=2026122400:ICEC:surface:9 hour fcst:
730:526988317:d=2026122400:ALBDO:surface:6-9 hour ave fcst:`

test('range selection excludes averaged fields, incomplete lengths and oversized requests',()=>{
  const rows=ranges(index,nine)
  assert.deepEqual(rows.map(r=>r.variable),['LCDC','MCDC','HCDC','TMP','UGRD','VGRD','SNOD','ICEC'])
  assert.deepEqual(rows.map(r=>r.length),[780562,576579,688156,567592,965247,946387,593779,115595])
  assert.throws(()=>ranges(index,nine+interval))
  assert.throws(()=>ranges(index.replace('UGRD','DUMMY'),nine))
  assert.throws(()=>ranges(index.slice(0,index.lastIndexOf('635:')),nine))
  assert.throws(()=>ranges(index.replace('409785534','413785534'),nine))
})

test('packed grids are north up, centred on Greenwich and continuous across both meridians',()=>{
  const a=new Float64Array(nx*(ny+1)),b=new Float64Array(a.length)
  const c=new Float64Array(a.length).fill(100)
  const t=new Float64Array(a.length).fill(300)
  const east=new Float64Array(a.length).fill(-6)
  const north=new Float64Array(a.length).fill(4)
  const snow=new Float64Array(a.length).fill(.375)
  const ice=new Float64Array(a.length).fill(.7)
  const fields=[a,b,c,t,east,north,snow,ice]
  a[0]=a[nx]=80
  a[nx-1]=a[2*nx-1]=20
  b[nx/2]=b[nx+nx/2]=60
  b[ny*nx+nx/2+1]=100
  const p=pack(fields)
  assert.equal(p.length,nx*ny*8)
  const pixel=(i:number)=>[...p.slice(4*i,4*i+4)]
  assert.deepEqual(pixel(0),[0,77,255,190])
  assert.deepEqual(pixel(nx-1),[0,77,255,190])
  assert.equal(pixel(nx/2-1)[0],128)
  assert.equal(pixel(nx/2)[0],102)
  assert.equal(pixel((ny-1)*nx)[1],64)
  assert.deepEqual([...p.slice(4*nx*ny,4*nx*ny+4)],[110,140,128,179])
  snow[0]=9999
  assert.throws(()=>pack(fields))
  snow[0]=0
  a[0]=NaN
  assert.throws(()=>pack(fields))
  assert.throws(()=>pack(fields.slice(0,4)))
})

test('weather window shifts align at every mip near the date line',()=>{
  for(const scale of [40,12,4]){
    const lattice=scale*2048
    const p=1.0006
    for(const x of [.987,.99,.999,1.001,1.015]){
      const ref=origin(x%1,scale,8)
      const uv=longitudeDelta(x%1,ref)+longitudeDelta(p,x%1)
      assert.ok(Math.abs(uv)<.5/scale+.017)
      const shift=(uv-p)*lattice/256
      assert.ok(Math.abs(shift-Math.round(shift))<1e-10)
    }
  }
})

test('a stale, incomplete or cancelled weather pair never replaces the last complete pair',()=>{
  const prior=globalThis.Worker
  class Feed {
    static list:Feed[]=[]
    onmessage:(e:{data:unknown})=>void=()=>{}
    terminated=false
    constructor(){Feed.list.push(this)}
    terminate(){this.terminated=true}
    postMessage(){}
  }
  try{
    globalThis.Worker=Feed as unknown as typeof Worker
    const weather=new Weather(true)
    assert.equal(weather.source,'Bundled weather')
    for(const data of [{time:0},{time:bundledTime-interval},{time:bundledTime+interval,ir:new Uint8Array(1)}]){
      const w=new Weather(true)
      w.refresh()
      const worker=Feed.list.at(-1)!
      worker.onmessage({data})
      assert.equal(w.time,bundledTime)
      assert.equal(worker.terminated,true)
    }
    weather.refresh()
    const cancelled=Feed.list.at(-1)!
    weather.active=false
    assert.ok(cancelled.terminated)
    weather.active=true
    weather.refresh()
    const data={time:bundledTime+interval,ir:new Uint8Array(2048*4096),layers:new Uint8Array(nx*ny*8)}
    cancelled.onmessage({data})
    assert.equal(weather.time,bundledTime)
    Feed.list.at(-1)!.onmessage({data})
    assert.equal(weather.time,bundledTime+interval)
    weather.active=false
    assert.equal(weather.time,bundledTime)
    weather.active=true
    assert.ok(weather.current.wind instanceof DataTexture)
    assert.ok(weather.current.layers instanceof DataTexture)
    assert.ok(weather.current.ir instanceof DataTexture)
    assert.equal(weather.current.wind.image.width,nx)
    assert.equal(weather.current.layers.image.height,ny)
    assert.equal(weather.current.ir.image.width,4096)
  }finally{globalThis.Worker=prior}
})

test('saved forecast restores all eight fields including wind over open water',()=>{
  const data=inflateSync(readFileSync('public/earth/forecast.bin'))
  const pixels=unpackForecast(data)
  assert.equal(pixels.length,nx*ny*8)
  const point=(lat:number,lon:number)=>{
    const offset=4*(nx*ny+(90-lat)*4*nx+(180+lon)*4)
    return pixels.subarray(offset,offset+4)
  }
  const sea=point(-30,10)
  assert.equal(sea[2],0)
  assert.equal(sea[3],0)
  assert.ok(sea[0]>0&&sea[1]>0)
  assert.ok(point(89,11)[3]>220)
  assert.ok(point(60,81)[2]>48)
  assert.ok(point(28,87)[2]>45)
  assert.throws(()=>unpackForecast(new Uint8Array(800)))
})
