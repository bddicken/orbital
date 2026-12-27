import assert from 'node:assert/strict'
import {test} from 'node:test'
import {AmbientLight,PointLight,Scene,SpotLight} from 'three'
import {cabinPrograms,keyPitch,keys} from '../src/station/ssla'
import {CabinLighting,programs} from '../src/station/lighting'
import {modules} from '../src/station/layout'
import {Shutters} from '../src/station/cupola'
import {roomLuminance} from '../src/render/cabin-reflections'
import {Orbit} from '../src/orbit'

const orbit=new Orbit()
const frame=orbit.frame(Date.parse('2026-12-24T06:00:00Z'))

test('a neutral visor capture preserves the live dimmer, white point and powered lights',()=>{
  const scene=new Scene(),lights=new CabinLighting(scene),eye=modules.quest.center
  lights.add(eye,1,[1,1,1])
  lights.add(eye,.1,[1,.03,.2],false,true)
  const pointLights=scene.children.filter((o):o is PointLight=>o instanceof PointLight)
  const state=()=>[lights.output,lights.cd,scene.environmentIntensity,...lights.transport.toArray(),
    ...lights.balance.toArray(),...lights.lamps.toArray(),...pointLights.flatMap(l=>[l.intensity,...l.color.toArray()])]
  for(const program of ['dark','sleep','alert'] as const){
    lights.program=program
    lights.invalidate()
    lights.update(eye,frame,100)
    if(program==='sleep')assert.ok(lights.balance.r>lights.balance.b)
    else assert.ok(lights.balance.r<lights.balance.b)
    const before=state()
    assert.throws(()=>lights.reference(eye,()=>{
      assert.deepEqual(lights.balance.toArray(),[1,1,1])
      assert.ok(lights.transport.g>=1&&lights.lamps.g>8)
      assert.ok(pointLights.some(l=>l.intensity>0&&l.color.g===1))
      assert.ok(pointLights.some(l=>l.intensity>0&&l.color.g===.03))
      throw Error('interrupted capture')
    }),/interrupted capture/)
    assert.deepEqual(state(),before)
  }
})

test('the panorama meter weights solid angle, decodes radiance and bounds bare emitters',()=>{
  const pixels=new Uint8ClampedArray(4*8*4)
  const meter=()=>roomLuminance({width:8,height:4,pixels})
  assert.equal(meter(),0)
  // 51 represents unit radiance in the logarithmic room probe.
  pixels.fill(51,0,4)
  const pole=meter()
  pixels.fill(255,0,4)
  assert.ok(Math.abs(meter()-pole)<1.e-8)
  pixels.fill(0)
  pixels.fill(51,32,36)
  assert.ok(Math.abs(meter()/pole-(1+Math.SQRT2))<1.e-6)
  pixels.fill(17)
  assert.ok(Math.abs(meter()-(2**(1/3)-1))<1.e-6)
})

test('the eye adapts between rooms without flattening the dimmer or changing independent lights',()=>{
  const scene=new Scene(),lights=new CabinLighting(scene),here=modules.unity.center
  lights.add(here,.12,[1,.1,.664])
  const update=(now:number,meter:number)=>lights.update(here,frame,now,meter)
  update(100,.31)
  const bright=lights.output
  const plant=scene.children.find((o):o is PointLight=>o instanceof PointLight&&o.color.g<.15)!
  const steady=plant.intensity
  update(300,.09)
  const changing=lights.output
  update(1400,.09)
  assert.ok(bright<changing&&changing<lights.output)
  assert.ok(lights.output/bright<1.55)
  let now=1400
  for(const program of ['sleep','general','alert'] as const){
    lights.program=program
    for(let i=0;i<9;i++)lights.press('dimmer')
    assert.equal(lights.cd,cabinPrograms[program].minimum)
    let previous=0
    for(let i=0;i<10;i++){
      update(now+=1000,.25)
      assert.ok(lights.output>previous)
      assert.equal(plant.intensity,steady)
      previous=lights.output
      const cd=lights.cd
      lights.press('brighter')
      if(lights.cd===cd)break
    }
    assert.equal(lights.cd,cabinPrograms[program].maximum)
  }
  // Eye adaptation takes up part of Alertness's extra stop.
  const high=lights.output
  lights.program='general'
  update(now+=1000,.25)
  assert.ok(high>lights.output&&high<1.5*lights.output)
  lights.program='dark'
  update(now+=1000,.25)
  const floor=lights.transport.clone()
  update(now+=1000,.09)
  assert.equal(lights.output,0)
  assert.ok(floor.equals(lights.transport))
  assert.equal(plant.intensity,steady)
})

test('cabin modes crossfade and preserve independently powered light',()=>{
  const scene=new Scene(),lights=new CabinLighting(scene),here=modules.destiny.center
  lights.add(here,.75,[1,1,1])
  lights.add(here,.12,[1,.1,.664])
  lights.update(here,frame,100)
  assert.equal(lights.brightness,1)
  lights.next()
  assert.equal(lights.program,'sleep')
  lights.update(here,frame,121)
  const mid=lights.brightness
  assert.ok(mid<1&&mid>.9)
  lights.update(here,frame,1200)
  assert.ok(lights.brightness<mid&&lights.lamps.r>lights.lamps.b*3)
  lights.next()
  assert.equal(lights.program,'dark')
  lights.update(here,frame,1310)
  const ambient=scene.children.find(o=>o instanceof AmbientLight)!
  const early=ambient.color.b
  lights.update(here,frame,1675)
  const dark=ambient.color.b
  lights.update(here,frame,2970)
  assert.ok(lights.brightness<.001)
  assert.ok(early>dark&&ambient.color.b>dark)
  assert.ok(lights.screen>.25&&lights.screen<.5)
  assert.ok(scene.children.some(o=>o instanceof PointLight&&o.color.g<.15&&o.intensity>0))
  lights.next()
  lights.update(here,frame,4200)
  assert.ok(lights.brightness>1&&lights.lamps.b>lights.lamps.r)
  lights.next()
  assert.equal(lights.program,programs[0])
})

test('the sunbeam follows the Sun at a window and disappears in eclipse',()=>{
  const scene=new Scene(),lights=new CabinLighting(scene),here=modules.cupola.center
  const sun=scene.children.find(o=>o instanceof SpotLight)!
  const day=orbit.frame(Date.parse('2026-12-24T05:42:00Z'))
  lights.update(here,day,100)
  assert.ok(sun.intensity>2)
  assert.ok(sun.position.clone().sub(sun.target.position).angleTo(day.sun)<1e-6)
  lights.update(modules.unity.center,day,200)
  assert.equal(sun.intensity,0)
  lights.update(here,orbit.frame(Date.parse('2026-12-24T05:35:00Z')),300)
  assert.equal(sun.intensity,0)
  lights.reduce()
  lights.update(here,day,400)
  assert.equal(sun.intensity,0)
})


test('Cupola bounce follows open windows and closed lids exclude direct sun',()=>{
  const scene=new Scene(),lights=new CabinLighting(scene)
  const shutters=new Shutters(),room=modules.cupola
  const beam=scene.children.find(o=>o instanceof SpotLight)!
  const bounce=scene.children.find((o):o is PointLight=>o instanceof PointLight&&o.distance===3.75)!
  const sunrise=orbit.frame(Date.parse('2026-12-24T05:42:00Z'))
  const set=(time:number)=>{
    lights.shutters(shutters)
    lights.update(room.center,sunrise,time)
  }
  set(40)
  const intensity=bounce.intensity
  const axis=room.local(bounce.position)
  assert.ok(intensity>0&&Math.hypot(axis.x,axis.y)<1e-6)
  assert.ok(beam.intensity>1)
  shutters.all(0,true)
  set(100)
  assert.equal(bounce.intensity,0)
  assert.equal(beam.intensity,0)
  shutters.set(0,1,true)
  set(160)
  assert.ok(bounce.intensity>0&&bounce.intensity<intensity*.2)
  assert.ok(room.local(bounce.position).x>.59)
  assert.ok(beam.intensity>1)
  shutters.set(3,1,true)
  set(235)
  assert.ok(Math.abs(room.local(bounce.position).x)<.0001)
})

test('SSLA controls keep the primary modes, dimmer ranges and status lights in sync',()=>{
  const l=new CabinLighting(new Scene())
  const settings=[['general',119,210,340,4],['sleep',46,90,130,5],['alert',147,420,420,6]] as const
  for(const [program,lo,preset,hi,signal] of settings){
    assert.equal(l.program,program)
    assert.equal(l.cd,preset)
    assert.equal(l.indicators.x,signal)
    assert.equal(l.indicators.y,preset===hi?2:0)
    for(let i=0;i<12;i++)l.press('dimmer')
    assert.equal(l.cd,lo)
    assert.equal(l.indicators.y,3)
    for(let i=0;i<12;i++)l.press('brighter')
    assert.equal(l.cd,hi)
    assert.equal(l.indicators.y,2)
    l.press('power')
    assert.equal(l.program,'dark')
    assert.equal(l.indicators.length(),0)
    l.press('brighter')
    assert.equal(l.cd,0)
    l.press('power')
    assert.equal(l.program,program)
    assert.equal(l.cd,preset)
    l.press('mode')
  }
  assert.equal(l.program,'general')
})

test('control heads use the rotated face, ignore points behind the fixture and respect reach',()=>{
  const l=new CabinLighting(new Scene()),room=modules.columbus
  l.mount(room,{at:[.75,.72,.042],normal:[0,-1,0],up:[0,0,1]})
  const [head]=l.inRoom(room.id)
  const eye=head.at.clone().addScaledVector(head.normal,.68)
  for(let i=0;i<4;i++){
    const point=head.at.clone().addScaledVector(head.up,(1.5-i)*keyPitch)
    const ray=point.clone().sub(eye).normalize()
    assert.equal(l.resolve(room.id,eye,ray),keys[i])
    assert.equal(l.resolve('harmony',eye,ray),undefined)
    assert.equal(l.resolve(room.id,eye.clone().addScaledVector(ray,-.59),ray),undefined)
    assert.equal(l.resolve(room.id,point.addScaledVector(ray,.1),ray.negate()),undefined)
  }
})

