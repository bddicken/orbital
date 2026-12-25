import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {Vector3} from 'three'
import {Ephemeris,FlightTime,Orbit,validateElements,DAY} from '../src/orbit'
import {Geography} from '../src/ui/geography'
import elements from '../src/elements.json'

const trajectory=readFileSync('public/data/iss-oem.txt','utf8')
const EPOCH=Date.parse('2026-12-23T16:53:35.390976Z')
const near=(actual:number,want:number,limit:number)=>assert.ok(Math.abs(actual-want)<limit,actual+' outside tolerance of '+want)

test('rejects incomplete data, other spacecraft, non-physical elements and stale regressions',()=>{
  const o=new Orbit()
  assert.ok(validateElements(elements))
  assert.ok(!validateElements([{NORAD_CAT_ID:25544}]))
  for(const data of [{NORAD_CAT_ID:25545},{INCLINATION:97},{MEAN_MOTION:1},{BSTAR:NaN},{EPOCH:'—'}]){
    assert.equal(o.setElements({...elements[0],...data}),false)
  }
  assert.equal(o.setElements({...elements[0],EPOCH:'2018-01-01T00:00:00'}),false)
  assert.equal(o.revision,0)
  assert.throws(()=>new Ephemeris(trajectory.replace('1998-067-A','1999-035-A')))
  assert.throws(()=>new Ephemeris(trajectory.replace('EME2000','ITRF')))
})
test('OEM interpolation reproduces the published state vectors and never extrapolates',()=>{
  const eph=new Ephemeris(trajectory)
  assert.ok(eph.points.length>5000)
  assert.equal(eph.sample(eph.points[0].t-1),undefined)
  assert.equal(eph.sample(eph.points.at(-1)!.t+1),undefined)
  for(const ref of [eph.points[0],eph.points[31],eph.points.at(-1)!]){
    const s=eph.sample(ref.t)!
    assert.ok(s.r.distanceTo(ref.r)<1e-7)
    assert.ok(s.v.distanceTo(ref.v)<1e-8)
  }
  const t=eph.points[2].t+58500
  const derivative=eph.sample(t+500)!.r.sub(eph.sample(t-500)!.r)
  assert.ok(derivative.distanceTo(eph.sample(t)!.v)<.00001)
})
test('J2000 to Earth-fixed conversion agrees with the first NASA ascending node',()=>{
  const o=new Orbit()
  o.addTable(trajectory)
  const [,_stamp,_lon]=/first asc\. node: EPOCH = (\S+).*LAN\(DEG\) = ([^\s]+)/.exec(trajectory)!
  const at=Date.parse(_stamp+'Z')
  o.epoch=at-7*DAY
  const f=o.frame(at)
  assert.equal(f.source,'NASA')
  near(f.lat,0,.0005)
  near(f.lon,Number(_lon),.0005)
  assert.ok(o.frame(at+1000).lat>f.lat)
})
test('SGP4 matches an independent Where the ISS at observation within 4 km',()=>{
  // GET https://api.wheretheiss.at/v1/satellites/25544 at Unix 1798093770
  const o=new Orbit()
  assert.equal(o.epoch,EPOCH)
  const f=o.frame(1798093770000)
  const d=111.32*Math.hypot(f.lat+49.728225994808,(f.lon+179.22119397648)*Math.cos(f.lat*Math.PI/180))
  assert.ok(d<4)
  near(f.km,436.17432,.3)
  assert.equal(f.source,'CelesTrak')
  o.addTable(trajectory)
  assert.equal(o.frame(f.when).source,'CelesTrak')
})
test('one full live orbit stays in the ISS envelope with orthonormal scene axes',()=>{
  const o=new Orbit()
  for(let i=0;i<90;i++){
    const f=o.frame(o.epoch+i*o.period/90)
    assert.ok(f.km>370&&f.km<460)
    assert.ok(Math.abs(f.lat)<52)
    assert.ok(f.lon>=-180&&f.lon<=180)
    assert.ok(f.speed>7.4&&f.speed<7.9)
    near(f.sun.length(),1,1e-9)
    near(f.moon.length(),1,1e-9)
    near(f.worldToEarth.determinant(),1,1e-9)
    near(f.worldToStars.determinant(),1,1e-9)
    const nadir=new Vector3(0,-1,0).applyMatrix3(f.worldToEarth)
    assert.ok(nadir.add(f.position.normalize()).length()<1e-8)
  }
  assert.equal(o.frame(o.epoch+DAY*1000).source,'Estimate')
})
test('the geometric eclipse boundary is bracketed to a second at each limb',()=>{
  const o=new Orbit()
  for(const rising of [true,false]){
    const t=o.crossing(o.epoch,rising)!
    assert.ok(t>o.epoch&&t<o.epoch+o.period)
    assert.ok(Math.abs(o.frame(t).solarElevation)<.002)
    assert.equal(o.frame(t+1000).illumination>.5,rising)
    assert.equal(o.frame(t-1000).illumination>.5,!rising)
  }
})
test('pausing, changing rate and seeking preserve time continuity',()=>{
  const t=new FlightTime()
  assert.equal(t.read(1400),1400)
  t.setRate(30,1800)
  assert.equal(t.read(2800),31800)
  t.setRate(0,2900)
  assert.equal(t.read(3700),34800)
  t.seek(0,600,3700)
  assert.equal(t.read(4700),600000)
  t.reset()
  assert.ok(t.live)
  assert.equal(t.read(6000),6000)
})
test('coastlines, inland polygons, the date line and named seas resolve offline',()=>{
  const g=new Geography()
  g.parse(new Uint8Array(readFileSync('public/data/geography.bin')).buffer)
  for(const [lat,lon,place] of [[32.22,-110.97,'United States of America'],[35.69,139.7,'Japan'],[22,-179.99,'North Pacific Ocean'],[22,179.99,'North Pacific Ocean'],[-9,71,'Indian Ocean'],[34,18,'Mediterranean Sea'],[-12,-52,'Brazil']] as const)
    assert.equal(g.place(lat,lon),place)
})
