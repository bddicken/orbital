import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {Body,GeoVector,Libration} from 'astronomy-engine'
import {Matrix3,Vector3} from 'three'
import {lunarAxes,planetSample} from '../src/render/celestial'
import {DAY,Orbit} from '../src/orbit'

const DEG=Math.PI/180
const epoch=Date.parse('2026-12-24T09:00:00Z')

test('the bright star file is a sorted set of finite unit directions, without the Sun',()=>{
  const bytes=readFileSync('public/data/stars.bin')
  const stars=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4)
  assert.equal(stars.length,20126*5)
  for(let i=0;i<stars.length;i+=5){
    const l=Math.hypot(stars[i],stars[i+1],stars[i+2])
    assert.ok(Math.abs(l-1)<1e-7)
    assert.ok(Number.isFinite(stars[i+4]))
    assert.ok(stars[i+3]>=-1.45&&stars[i+3]<=7.25)
    if(i)assert.ok(stars[i+3]>=stars[i-2])
  }
  const ra=Math.atan2(stars[1],stars[0])/DEG,dec=Math.asin(stars[2])/DEG
  assert.ok(Math.abs(ra-101.283)<.006&&Math.abs(dec+16.725)<.006,'Sirius')
  assert.ok(Math.abs(stars[3]+1.44)<.001)
})

test('the lunar texture turns with the physical Moon through a full month',()=>{
  for(let i=-16;i<=16;i++){
    const date=new Date(epoch+i*DAY)
    const matrix=lunarAxes(+date)
    const moon=GeoVector(Body.Moon,date,true)
    const earth=new Vector3(-moon.x,-moon.y,-moon.z).normalize().applyMatrix3(matrix)
    const {elon,elat}=Libration(date)
    assert.ok(Math.abs(matrix.determinant()-1)<1e-9)
    assert.ok(Math.abs(Math.atan2(earth.y,earth.x)/DEG-elon)<.04)
    assert.ok(Math.abs(Math.asin(earth.z)/DEG-elat)<.04)
  }
})

test('the planetary interpolation is continuous and keeps apparent directions within one arcsecond',()=>{
  for(const date of [epoch,epoch+58*DAY,epoch+112*DAY]){
    const a=planetSample(date),b=planetSample(date+300_000),mid=planetSample(date+150_000)
    assert.equal(mid.length,7)
    assert.ok(mid.find(p=>p.body===Body.Venus)!.mag<0)
    assert.ok(mid.find(p=>p.body===Body.Mars))
    for(let i=0;i<mid.length;i++){
      const {p,mag,ci}=mid[i]
      assert.ok([p.x,p.y,p.z,mag,ci].every(Number.isFinite))
      assert.ok(p.length()>10_000_000)
      assert.ok(a[i].p.lerp(b[i].p,.5).angleTo(p)*3600/DEG<1)
    }
  }
})

test('a star fixed in J2000 and the lunar axis retain their orientation as the station rotates',()=>{
  const orbit=new Orbit()
  const star=new Vector3(1,2,.5).normalize()
  const axis=new Matrix3()
  for(let i=0;i<=20;i++){
    const frame=orbit.frame(epoch+orbit.period*i/20)
    const inverse=frame.worldToStars.clone().transpose()
    const local=star.clone().applyMatrix3(inverse)
    const lunar=lunarAxes(frame.when,axis)
    const lunarNorth=new Vector3(0,0,1).applyMatrix3(lunar.clone().transpose()).applyMatrix3(inverse)
    assert.ok(star.distanceTo(local.applyMatrix3(frame.worldToStars))<1e-9)
    assert.ok(lunarNorth.applyMatrix3(frame.worldToStars).applyMatrix3(lunar).z>.999999)
  }
})
