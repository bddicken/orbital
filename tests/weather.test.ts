import assert from 'node:assert/strict'
import {test} from 'node:test'
import {DataTexture} from 'three'
import {bundledTime,clearDepth,hazeByte,interval,nx,ny,observationTime,pack,packConvection,packField,packHaze,
  pressureAltitude,runFor,thermalUrl} from '../src/weather/source'
import {hazeData,hazeRange,ranges} from '../src/weather/forecast'
import {longitudeDelta,origin} from '../src/weather/projection'
import {Weather,opticalDepth,surfaceData,unpackForecast} from '../src/weather/weather'
import {modelHeight} from '../src/render/relief'
import {restoreRows} from '../src/raster'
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
  assert.ok(runFor(start).chemistry.endsWith('gefs.20261231/18/chem/pgrb2ap25/gefs.chem.t18z.a2d_0p25.f006.grib2'))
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

test('only matching total visible optical depth reaches the atmosphere',()=>{
  const row=':d=2026122400:AOTK:entire atmosphere:9 hour fcst:aerosol=Total aerosol:aerosol_size <2e-05:aerosol_wavelength '
  const visible='>=5.45e-07,<=5.65e-07'
  const idx=['4:3418047'+row+'>=4.3e-07,<=4.5e-07','5:4346102'+row+visible,
    '6:5385430'+row.replace('AOTK','SCTAOTK')+visible].join('\n')
  assert.equal(hazeRange(idx,nine).length,1039328)
  assert.throws(()=>hazeRange(idx,nine-interval))
  assert.throws(()=>hazeRange(idx.replaceAll('Total aerosol','Dust dry'),nine))
  assert.throws(()=>hazeRange(idx.replace('5385430','9538430'),nine))

  // Real 00Z grid and template 4.48 header, with a constant 0.125 in
  // simple packing instead of the 1 MB spatially varying payload.
  const message=Buffer.from('475249420000000200000000000000cb00000015010007000002010107ea0c180000000001'+
    '000000480300000fd7a00000000006000000000000000000000000000000000005a0000002d100000000ffffffff055d4a80'+
    '0000000030855d4a80157159700003d0900003d09000'+
    '0000003a04000000301466f2300006000000140000000000070900000221090000023502006000000001000000090a0000000000ff0000000000'+
    '0000001505000fd7a000003e0000000000000000000000000606ff000000050737373737','hex')
  const packed=hazeData(message,nine)
  assert.equal(packed.length,nx*ny)
  assert.ok(packed.every(v=>v===hazeByte(.125)))
  assert.throws(()=>hazeData(message,nine-interval))
  assert.throws(()=>hazeData(message,nine+2*interval))
  for(const byte of [11,29,34,41,46]){
    const wrong=Buffer.from(message)
    wrong[109+byte]^=1
    assert.throws(()=>hazeData(wrong,nine))
  }
})

test('the aerosol grid wraps across Greenwich and its strips filter across all latitude boundaries',()=>{
  const grid=new Float64Array(nx*(ny+1))
  for(let y=0;y<=ny;y++){
    grid[y*nx]=.12
    grid[y*nx+nx-1]=.08
    grid[y*nx+nx/2]=y*.001
  }
  const haze=packHaze(grid)
  assert.equal(haze[nx/2-1],hazeByte(.1))
  assert.equal(haze[nx/2],hazeByte(.06))
  assert.equal(haze[nx*ny-1],hazeByte(.35975))
  grid[0]=NaN
  assert.throws(()=>packHaze(grid))
  const wind=new Uint8Array(4*nx*ny).fill(121)
  const surface=surfaceData(wind,haze)
  assert.deepEqual(surface.subarray(0,wind.length),wind)
  for(let c=0;c<4;c++)for(let y=-1;y<=ny/4;y++){
    const source=nx*Math.min(ny-1,Math.max(0,c*ny/4+y))
    for(const x of [0,nx/2-1,nx/2,nx-1])
      assert.equal(surface[4*(nx*(ny+y+1)+x)+c],haze[source+x])
  }
  for(const absent of [undefined,new Uint8Array(29)])
    assert.ok(surfaceData(wind,absent).subarray(wind.length).every(v=>v===hazeByte(clearDepth)))
})

test('the bundled aerosol map retains clean ocean, continental haze and dense plumes',()=>{
  const bytes=restoreRows(inflateSync(readFileSync('public/earth/aerosol.bin')),nx,ny)
  const surface=surfaceData(new Uint8Array(4*nx*ny),bytes)
  for(const [lat,lon,depth] of [[0,-120,.03928],[-32,-68,.02566],[21,65,.13254],[31,121,.75305],[27,78,.29586]]){
    const x=(180+lon)*4,y=(90-lat)*4
    const value=(2**(8*bytes[nx*y+x]/255)-1)/32
    assert.ok(Math.abs(opticalDepth(surface,lat-.125,lon+.125)-value)<1e-12)
    assert.ok(Math.abs(value-depth)<.011*(depth+1/32))
  }
  for(const lat of [-90,-45,0,45,90]){
    const value=opticalDepth(surface,lat,180)
    assert.equal(opticalDepth(surface,lat,-180),value)
    const north=Math.min(ny-1,Math.max(0,(90-lat)*4-1)),south=Math.min(ny-1,(90-lat)*4)
    const b=bytes[north*nx]+bytes[north*nx+nx-1]+bytes[south*nx]+bytes[south*nx+nx-1]
    assert.ok(Math.abs(value-(2**(2*b/255)-1)/32)<1e-7)
  }
  const field=new DataTexture(new Uint8Array(8*4).fill(255),8,4)
  assert.ok(Math.abs(modelHeight(field,-90,180)-8.96)<1e-6)
  field.image.data!.fill(0)
  assert.equal(modelHeight(field,90,-180),0)
})

test('storm profiles preserve pressure altitude where clear cells border a tower',()=>{
  for(const [pa,km] of [[101325,0],[89875,1],[54020,5],[22632,11],[12045,15],[7504,18]])
    assert.ok(Math.abs(pressureAltitude(pa)-km)<.002)
  const size=nx*(ny+1)
  const cover=new Float64Array(size).fill(40)
  const top=new Float64Array(size).fill(9999),base=new Float64Array(size).fill(9999)
  const tropopause=new Float64Array(size).fill(15000)
  top[0]=12045
  base[0]=89875
  const fields=[cover,top,base,tropopause]
  const data=packConvection(fields)
  assert.deepEqual([...data.subarray(0,4)],[0,0,0,191])
  for(const x of [nx/2-1,nx/2]){
    const [r,g,b,a]=data.subarray(4*x,4*x+4)
    assert.ok(Math.abs((r/255)**2-.1)<.002)
    assert.ok(Math.abs(20*g/r-15)<.13)
    assert.ok(Math.abs(8*b/r-1)<.06)
    assert.equal(a,191)
  }
  top[0]=100000
  assert.throws(()=>packConvection(fields))
  top[0]=NaN
  assert.throws(()=>packConvection(fields))
  assert.throws(()=>packConvection(fields.slice(0,3)))
})

test('the saved convection field distinguishes a deep tropical cell and a lower southern storm',()=>{
  const data=unpackForecast(inflateSync(readFileSync('public/earth/convection.bin')),4)
  for(const [lat,lon,cloudTop,limit] of [[10.125,-126.375,14,17.7],[-52.125,-75.375,7.5,8.9]]){
    const i=4*((4*(90-lat)-.5)*nx+4*(180+lon)-.5)
    const [r,g,b,a]=data.subarray(i,i+4)
    assert.ok((r/255)**2>.52)
    assert.ok(Math.abs(20*g/r-cloudTop)<.12)
    assert.ok(Math.abs(8*b/r-.5)<.06)
    assert.ok(Math.abs(20*a/255-limit)<.1)
  }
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
  const outOfOrder=new Uint8Array(p.length)
  for(const c of [6,3,1,7,5,2,4,0])packField(outOfOrder,fields[c],c)
  assert.ok(Buffer.from(outOfOrder).equals(p))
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
    const live=weather.current
    let released=0
    for(const map of [live.ir,live.convection,live.layers,live.wind])map.addEventListener('dispose',()=>released++)
    weather.active=false
    assert.equal(released,4)
    assert.equal(weather.time,bundledTime)
    weather.active=true
    assert.equal(weather.current,live)
    assert.ok(weather.current.wind instanceof DataTexture)
    assert.equal(weather.current.aerosol,false)
    assert.equal(weather.current.convection.image.width,1)
    assert.deepEqual([...weather.current.convection.image.data!],[0,0,0,0])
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
