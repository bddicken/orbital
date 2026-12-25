import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {test} from 'node:test'
import {Vector2,Vector3} from 'three'
import {Orbit,DAY} from '../src/orbit'
import {sitePosition,sightPoint,surfaceNormal} from '../src/earth'
import {Observation,PassFinder} from '../src/flight/observation'
import {Pilot} from '../src/flight/pilot'
import type {Controls} from '../src/flight/controls'
import {windows} from '../src/station/viewpoints'
import {Gazetteer,landmarks,parseCoordinates} from '../src/ui/sites'
import {accessible} from '../src/station/layout'
import {Weather} from '../src/weather/weather'
import {nx,ny} from '../src/weather/source'

const time=Date.parse('2026-12-24T12:43:00Z')
const orbit=new Orbit()
orbit.addTable(readFileSync('public/data/iss-oem.txt','utf8'))

test('Earth-fixed states, ellipsoid ray intersections, and latitude agree',()=>{
  for(const hour of [-20,0,1,2,45,76]){
    const t=time+hour*3600000
    const frame=orbit.frame(t)
    assert.ok(orbit.earthPosition(t).distanceTo(frame.position)<1e-8)
    assert.ok(sitePosition({...frame,height:frame.km}).distanceTo(frame.position)<.0001)
    const normal=surfaceNormal(frame).applyMatrix3(frame.worldToEarth.clone().transpose())
    assert.equal(sightPoint(frame,normal),undefined)
    const point=sightPoint(frame,normal.negate())!
    assert.ok(Math.abs(point.lat-frame.lat)<1e-8&&Math.abs(point.lon-frame.lon)<1e-8)
  }
  assert.deepEqual(sitePosition({lat:0,lon:0}),new Vector3(6378.137,0,0))
  assert.ok(Math.abs(sitePosition({lat:90,lon:180}).z-6356.7523142)<1e-6)
})

test('pass search recovers an overhead approach and rejects the pole',()=>{
  const finder=new PassFinder(orbit)
  const at=time+239000
  const {lat,lon}=orbit.frame(at)
  const place={lat,lon,name:'Test',region:''}
  const [pass]=finder.find(place,time)
  assert.ok(Math.abs(pass.when-at)<250)
  assert.ok(pass.angle<.3)
  const point=sitePosition(place)
  for(const offset of [-1200,1200]){
    assert.ok(orbit.earthPosition(pass.when+offset).distanceTo(point)>orbit.earthPosition(pass.when).distanceTo(point))
  }
  assert.deepEqual(finder.find({...place,lat:90},time),[])
  assert.deepEqual(finder.find({...place,lat:-68},time),[])
  const east=finder.find({...place,lon:180},time)
  const west=finder.find({...place,lon:-180},time)
  assert.ok(east.length>0)
  assert.deepEqual(east.map(p=>p.when),west.map(p=>p.when))
})

test('all landmark visits use the orbital frame, point at the target and fit the Cupola',()=>{
  const p=new Pilot()
  const finder=new PassFinder(orbit)
  const ids=new Set<string>()
  for(const target of landmarks){
    assert.ok(!ids.has(target.id))
    ids.add(target.id)
    for(const folder of ['earth/scenes','views/earth'])assert.ok(existsSync('public/'+folder+'/'+target.id+'.webp'))
    const passes=finder.find(target,time)
    assert.ok(passes.length>0,target.id)
    let last=time-1
    for(const pass of passes){
      assert.ok(pass.when>last&&pass.when<=time+2*DAY)
      assert.ok(pass.from<pass.when&&pass.until>pass.when)
      assert.ok(pass.range>340&&pass.range<1100)
      assert.ok(pass.sunlight>=-90&&pass.sunlight<=90)
      const tracking=new Observation(pass)
      p.observe(windows.nadir)
      for(const when of [pass.from,pass.when,pass.until]){
        const frame=orbit.frame(when)
        assert.ok(tracking.aim(p,frame))
        assert.equal(p.room.id,'cupola')
        assert.ok(accessible(p.position))
        const actual=p.forward.applyMatrix3(frame.worldToEarth)
        const eye=tracking.lens.clone().multiplyScalar(.001).applyMatrix3(frame.worldToEarth).add(frame.position)
        assert.ok(sitePosition(target).distanceTo(eye.addScaledVector(actual,tracking.range))<1e-7)
        if(when===pass.when){
          const sine=surfaceNormal(target).dot(frame.sun.applyMatrix3(frame.worldToEarth))
          assert.ok(Math.abs(Math.sin(pass.sunlight*Math.PI/180)-sine)<1e-8)
        }
      }
      assert.ok(!tracking.aim(p,orbit.frame(pass.until+1000)))
      last=pass.when
    }
  }
})

test('manual movement releases observation, zoom and time pause preserve it',()=>{
  const pilot=new Pilot()
  const pass=new PassFinder(orbit).find(landmarks[0],time)[0]
  const frame=orbit.frame(pass.when)
  const controls={key:()=>0,look:new Vector2(),stick:new Vector2(),zoom:-.8,sensitivity:1} as unknown as Controls
  pilot.observe(windows.nadir)
  pilot.tracking=new Observation(pass)
  pilot.tick(controls,1/60,frame)
  const gaze=pilot.forward
  controls.zoom=0
  pilot.tick(controls,1/60,frame)
  assert.ok(pilot.tracking)
  assert.ok(pilot.forward.distanceTo(gaze)<1e-12)
  assert.ok(pilot.zoomTarget>windows.nadir.zoom)
  controls.look.set(8,0)
  pilot.tick(controls,1/60,frame)
  assert.equal(pilot.tracking,undefined)
  assert.ok(pilot.forward.distanceTo(gaze)>.001)
})

test('the local place index finds landmarks, accented names, abbreviations and regions',()=>{
  const places=new Gazetteer()
  places.parse(JSON.parse(readFileSync('public/data/cities.json','utf8')))
  assert.equal(places.search('mt everest')[0].id,'everest')
  assert.equal(places.search('sao paulo')[0].name,'São Paulo')
  assert.equal(places.search('New York City')[0].name,'New York')
  assert.match(places.search('Portland Oregon')[0].region,/Oregon/)
  assert.equal(places.search('London')[0].region.includes('United Kingdom'),true)
  assert.equal(places.search('Phoenix').filter(t=>t.name==='Phoenix').length,1)
  assert.equal(places.search('  ').length,0)
  assert.equal(places.search('<script>').length,0)
})
test('coordinate parsing honors hemisphere, Unicode minus, bounds and sign conflicts',()=>{
  assert.deepEqual(parseCoordinates('36.15, −112.12'),{lat:36.15,lon:-112.12})
  assert.deepEqual(parseCoordinates('21.0° S  101.5° E'),{lat:-21,lon:101.5})
  assert.deepEqual(parseCoordinates('45N 90w'),{lat:45,lon:-90})
  assert.deepEqual(parseCoordinates('-90 180'),{lat:-90,lon:180})
  assert.deepEqual(parseCoordinates('0,0'),{lat:0,lon:0})
  for(const invalid of ['-33 S, 4 W','12, 181','90.01 -2','47 108 E x','0 West 2','3.4','2330','45 E 12 S'])
    assert.equal(parseCoordinates(invalid),undefined,invalid)
})

test('a cloud indication samples all three GFS layers and wraps at the dateline',()=>{
  const w=new Weather(false)
  const data=new Uint8Array(nx*ny*4)
  Object.defineProperty(w,'current',{value:{layers:{image:{data}}}})
  assert.equal(w.coverage(0,180),0)
  for(let i=0;i<ny*nx*4;i+=4)data[i+1]=128
  assert.ok(Math.abs(w.coverage(42.15,-111.22)-128/255)<.00001)
  for(let y=0;y<ny;y++)data[y*nx*4+2]=255
  assert.equal(w.coverage(0,-180),w.coverage(0,180))
  assert.ok(w.coverage(90,180)>.62)
})
