import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DataUtils,PerspectiveCamera,Vector2,Vector3} from 'three'
import {Orbit} from '../src/orbit'
import {activity,bins,bundledForecast,charts,columns,oval,parseAurora,rows} from '../src/weather/aurora'
import {R,top,rayleigh,ozone,pathScale,sulfateDepth,size,directWidth as W,directHeight as H,horizontal,direction} from '../src/render/air'
import {clearDepth} from '../src/weather/source'
import {discAxes,exteriorLight,stationMoon,stationSun} from '../src/render/solar'
import {findAurora} from '../src/flight/skywatch'
import {Overview} from '../src/flight/overview'
import type {Controls} from '../src/flight/controls'

function bytes(path:string){
  return new Uint8Array(readFileSync('public/data/'+path)).buffer
}
const weather=bundledForecast(bytes('aurora.bin'))
const start=Date.parse('2026-12-24T11:30:00Z')

test('OVATION grid checks timestamps, intensity, seams and complete coverage',()=>{
  const input={
    'Observation Time':new Date(weather.observation).toISOString(),
    'Forecast Time':new Date(weather.forecast).toISOString(),
    coordinates:Array.from(weather.values,(v,i)=>[i%columns,90-Math.floor(i/columns),v]),
  }
  assert.equal(input.coordinates.length,columns*rows)
  assert.deepEqual(parseAurora(input,weather.observation),weather)
  assert.throws(()=>parseAurora(input,weather.observation+13_000_000))
  assert.throws(()=>parseAurora({...input,coordinates:[]}))
  input.coordinates[0]=[0,90,111]
  assert.throws(()=>parseAurora(input,weather.observation))
  input.coordinates[0]=input.coordinates[1]
  assert.throws(()=>parseAurora(input,weather.observation))
  const synthetic=new Uint8Array(weather.values.length)
  synthetic[0]=3
  synthetic[90*columns]=80
  synthetic[91*columns-1]=40
  assert.equal(activity(synthetic,new Vector3(0,0,1)),3)
  const theta=-.5*Math.PI/180
  assert.ok(Math.abs(activity(synthetic,new Vector3(Math.cos(theta),Math.sin(theta),0))-60)<1e-6)
})

test('both forecast ovals wrap without a discontinuity at the meridian',()=>{
  for(const chart of charts){
    const path=oval(weather.values,chart)
    assert.equal(path.length,4*bins)
    assert.ok(path.every(Number.isFinite))
    assert.ok(Math.abs(chart.determinant()-1)<1e-12)
    for(let i=0;i<bins;i++){
      const next=(i+1)%bins
      assert.ok(Math.abs(path[4*i]-path[4*next])<.02)
      assert.ok(path[4*i+1]>.02&&path[4*i+1]<.12)
      assert.ok(path[4*i+2]>=0&&path[4*i+2]<=100)
    }
  }
})

test('the skywatch shortcut selects a dark pass above a real arc and handles a quiet forecast',()=>{
  const orbit=new Orbit()
  const pass=findAurora(orbit,start,weather)!
  assert.ok(pass&&pass.when>=start&&pass.when<start+86_400_000)
  const f=orbit.frame(pass.when)
  assert.ok(f.sun.y<-.23&&Math.abs(f.lat)>20)
  assert.ok(Math.abs(pass.direction.length()-1)<1e-6)
  assert.ok(pass.direction.y<0)
  assert.equal(pass.northern,f.lat>0)
  assert.equal(findAurora(orbit,start,{...weather,values:new Uint8Array(rows*columns)}),undefined)
})

test('the air table resolves the curved horizon, vertical attenuation and total occultation',()=>{
  const table=Float32Array.from(new Uint16Array(bytes('atmosphere.bin')),v=>DataUtils.fromHalfFloat(v))
  assert.equal(table.length,size)
  assert.ok(table.every(v=>Number.isFinite(v)&&v>=0&&v<1.5))
  const direct=(h:number,mu:number)=>{
    const j=mu===1?W-1:Math.round(horizontal(h,mu)*(W-1)),i=Math.round(Math.sqrt(h/top)*(H-1))
    const k=4*(i*W+j)
    const trans=Math.exp(-table[k+3]*pathScale*(clearDepth-sulfateDepth))
    return table.slice(k,k+3).map(v=>v*trans)
  }
  for(let i=0;i<3;i++){
    assert.ok(Math.abs(direct(0,1)[i]-Math.exp(-8*rayleigh[i]-clearDepth-15*ozone[i]))<.00055)
    assert.equal(direct(0,-1)[i],0)
    assert.equal(direct(top,1)[i],1)
  }
  const [red,green,blue]=direct(0,0)
  assert.ok(red>green&&green>blue&&red<.15)
  for(const h of [0,1,18,75,111])for(const mu of [-.175,-.1,0,.15,.4,.99]){
    assert.ok(Math.abs(direction(h,horizontal(h,mu))-mu)<1e-10)
  }
})

test('the slant column and the local extinction profile integrate to the same aerosol depth',()=>{
  const table=Float32Array.from(new Uint16Array(bytes('atmosphere.bin')),DataUtils.fromHalfFloat)
  for(let i=0;i<H;i++){
    const h=top*(i/(H-1))**2
    const column=pathScale*table[4*(i*W+W-1)+3]
    assert.ok(Math.abs(column-(.8*Math.exp(-h/1.2)+.2*Math.exp(-h/3.8)))<.0008)
  }
  let total=0
  for(let i=1;i<H/2;i++){
    const hi=4*((H+i)*W)+3,lo=hi-4*W
    const dz=top*(2*i-1)/(H/2-1)**2
    assert.equal(table[hi],table[hi+4*(W/2-1)])
    total+=dz*(table[hi]+table[lo])*.5
  }
  assert.ok(Math.abs(total-1)<.005)
})

test('grazing sunlight passes from amber to blue through the ozone layer',()=>{
  // Independent spectral integration at 1 nm, averaged over 301 chords
  // of the solar disc. Sample the packed table at the actual tangent
  // height. Comparing only vertical paths misses a large red bias here.
  const table=Float32Array.from(new Uint16Array(bytes('atmosphere.bin')),DataUtils.fromHalfFloat)
  for(const [h,r,g,b] of [
    [8,.0704,.0283,.0049],
    [12,.1001,.0655,.0332],
    [19,.1147,.1514,.1991],
    [24,.1734,.2618,.4176],
    [33,.5831,.6552,.7632],
    [42,.9743,.9580,.9131],
  ]){
    const mu=-Math.sqrt((top-h)*(2*R+top+h))/(R+top)
    const x=horizontal(top,mu)*(W-1)
    const first=4*((H-1)*W+Math.floor(x))
    const value=(channel:number)=>{
      const i=first+channel
      return table[i]+(table[i+4]-table[i])*(x%1)
    }
    const trans=Math.exp(-value(3)*pathScale*(clearDepth-sulfateDepth))
    for(const [channel,target] of [r,g,b].entries()){
      const sample=value(channel)*trans
      assert.ok(Math.abs(sample-target)<.023,`Tangent ${h} km, channel ${channel} gave ${sample}`)
    }
  }
  const frame=new Orbit().frame(start)
  frame.position.set(R+420,0,0)
  frame.solarElevation=.5
  frame.sunRadius=.00465
  const {color}=stationSun(frame)
  assert.ok(color.r<color.g&&color.g<color.b)
})

test('station hardware sees the same aerosol swath as the rising Sun',()=>{
  const orbit=new Orbit()
  const t=orbit.crossing(start,true)!
  const frame=orbit.frame(t)
  const samples:number[][]=[]
  const beam=stationSun(frame,(lat,lon)=>{
    samples.push([lat,lon])
    return clearDepth-sulfateDepth
  })
  assert.equal(stationSun(frame),beam)
  assert.ok(Math.abs(beam.mean-stationSun(orbit.frame(t)).mean)<1e-12)
  // The middle sample is on the grazing ray. It is well beyond the
  // station's subpoint. Compare with the ellipsoidal projection.
  const ro=frame.position.clone(),sun=frame.sun.clone().applyMatrix3(frame.worldToEarth)
  ro.z*=1.00336409
  sun.z*=1.00336409
  sun.normalize()
  ro.addScaledVector(sun,-ro.dot(sun))
  const [lat,lon]=samples[(samples.length-1)/2]
  assert.ok(Math.abs(lon-Math.atan2(ro.y,ro.x)*180/Math.PI)<1e-8)
  assert.ok(Math.abs(lat-Math.atan2(ro.z*1.00336409,Math.hypot(ro.x,ro.y))*180/Math.PI)<1e-8)
  assert.ok(stationSun(orbit.frame(t),()=>.35).mean<beam.mean*.85)
  const high=orbit.frame(t+120_000)
  assert.equal(stationSun(high,()=>assert.fail('daylight should skip the weather swath')).mean,1)
})

test('light near the geometric limb reddens and falls smoothly in an eclipse',()=>{
  const orbit=new Orbit()
  const crossing=orbit.crossing(start,false)!
  const middle=orbit.frame(crossing)
  const light=stationSun(middle)
  assert.ok(Math.abs(middle.illumination-.5)<.01)
  assert.ok(light.color.r>light.color.g&&light.color.g>light.color.b)
  assert.ok(light.direction.y>middle.sun.y)
  assert.ok(light.direction.angleTo(middle.sun)<.012)
  const ro=middle.position.clone(),ray=middle.sun.clone().applyMatrix3(middle.worldToEarth)
  ro.z*=1.00336409
  ray.z*=1.00336409
  ray.normalize()
  assert.ok(Math.abs(ro.addScaledVector(ray,-ro.dot(ray)).length()-R)<.15)
  let prior=1
  for(let s=-.5;s<.51;s+=.005){
    const f=orbit.frame(crossing+s*60000),beam=stationSun(f)
    assert.ok(beam.mean<=prior+1e-4&&prior-beam.mean<.05)
    assert.ok(Math.abs(beam.direction.length()-1)<1e-7)
    prior=beam.mean
  }
  assert.equal(prior,0)
})

test('the atmosphere compresses the beam along the local vertical at sunrise',()=>{
  const orbit=new Orbit(),rise=orbit.crossing(start,true)!
  const middle=orbit.frame(rise),source=stationSun(middle)
  assert.ok(source.radiusX>.95*middle.sunRadius)
  assert.ok(source.radiusY<.5*middle.sunRadius&&source.radiusY>.3*middle.sunRadius)
  const high=orbit.frame(rise+90000),clear=stationSun(high)
  assert.equal(clear.radiusX,high.sunRadius)
  assert.equal(clear.radiusY,high.sunRadius)
  const moon=stationMoon({...middle,moon:middle.sun,moonRadius:middle.sunRadius})
  assert.ok(moon.color.equals(source.color))
  assert.equal(moon.radiusY,source.radiusY)
  const x=new Vector3(),y=new Vector3()
  for(const ray of [source.direction,new Vector3(0,1,0),new Vector3(0,0,1)]){
    discAxes(ray,x,y)
    assert.ok(Math.abs(x.length()-1)<1.e-7&&Math.abs(y.length()-1)<1.e-7)
    assert.ok(Math.abs(x.dot(ray))+Math.abs(y.dot(ray))+Math.abs(x.dot(y))<1.e-7)
  }
})

test('the first red sliver gives way to a cool band in the ozone layer before clear sunlight',()=>{
  const orbit=new Orbit(),limb=orbit.frame(orbit.crossing(start,true)!)
  const beam=(solarElevation:number)=>stationSun({...limb,solarElevation}).color
  const low=beam(0),middle=beam(.46),high=beam(1.2)
  assert.ok(low.r>3*low.b&&low.r<.055)
  assert.ok(middle.b>middle.g&&middle.g>middle.r)
  assert.ok(middle.b>1.7*middle.r&&middle.b<.3)
  assert.ok(high.r>.95&&high.b>.91&&high.b<high.r)
  for(const alt of [-1.5,-.55,0,.35,.58,.88,1.2,2,3.5,4]){
    const c=beam(alt)
    assert.ok(c.toArray().every(x=>x>=0&&x<=1.000001))
  }
})

test('eclipse changes the shadow caster only at vanishing power',()=>{
  const orbit=new Orbit(),rise=orbit.crossing(start,true)!
  let prior=exteriorLight(orbit.frame(rise-30000)),changes=0
  assert.ok(prior.intensity>0&&prior.work===1)
  for(let ms=-29960;ms<=50000;ms+=40){
    const key=exteriorLight(orbit.frame(rise+ms))
    assert.ok(key.intensity>=0&&key.work<=prior.work+1.e-6)
    assert.ok(key.shadows<=prior.shadows+1.e-6&&prior.shadows-key.shadows<.005)
    assert.ok([key.intensity,...key.color.toArray(),key.source.radiusY].every(Number.isFinite))
    if(prior.source.direction.dot(key.source.direction)<.5){
      changes++
      assert.ok(prior.intensity<.002&&key.intensity<.002)
    }
    prior=key
  }
  assert.equal(changes,1)
  assert.ok(prior.intensity>4&&prior.work===0)
})

test('sunrise and sunset framing clears a moving wing across screen shapes',()=>{
  const orbit=new Orbit()
  const controls={key:()=>0,sensitivity:1,pan:new Vector2(),look:new Vector2(),zoom:0} as unknown as Controls
  const overview=new Overview()
  const camera=new PerspectiveCamera(40,1,.021,800)
  overview.drift=false
  const f=orbit.frame(orbit.crossing(start,true)!)
  for(let i=0;i<56;i++){
    const a=2*Math.PI*i/56
    const h=Math.sqrt(1-f.sun.y**2)
    f.sun.set(h*Math.sin(a),f.sun.y,h*Math.cos(a))
    overview.watchSun(f)
    for(const aspect of [.37,.46,.58,.68,.76,.87,1,1.18,1.56,2.2,3.4]){
      camera.aspect=aspect
      camera.updateProjectionMatrix()
      overview.tick(camera,controls,f,0,true)
      camera.updateMatrixWorld()
      const s=f.sun.clone().multiplyScalar(1e6).add(camera.position).project(camera)
      assert.ok(Math.abs(s.x)<.81&&Math.abs(s.x)>.2&&s.y>.25&&s.y<.48)
      assert.ok(camera.position.length()>65&&camera.position.length()<565)
      const rot=Math.atan2(-f.sun.x,f.sun.y)
      const form:Vector2[]=[]
      for(const z of [-48.5,48.5])for(const w of [-6.5,6.5])for(const v of [-36.9,36.9]){
        const p=new Vector3(v,w*f.sun.z,z+w*Math.sqrt(1-f.sun.z**2))
        p.applyAxisAngle(new Vector3(0,0,1),rot).project(camera)
        assert.ok(Math.abs(p.x)<.9&&Math.abs(p.y)<.77)
        form.push(new Vector2(p.x*aspect,p.y))
      }
      const sun=new Vector2(s.x*aspect,s.y)
      assert.ok([new Vector2(Math.sign(s.x),0),new Vector2(0,1),sun.clone().normalize()]
        .some(axis=>form.every(p=>sun.dot(axis)-p.dot(axis)>.08)))
    }
  }
  overview.home(f)
  assert.equal(overview.watchingSun,false)
})
