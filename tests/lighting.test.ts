import assert from 'node:assert/strict'
import {test} from 'node:test'
import {AmbientLight,PointLight,Scene,SpotLight} from 'three'
import {keyPitch,keys} from '../src/station/ssla'
import {CabinLighting,programs} from '../src/station/lighting'
import {modules} from '../src/station/layout'
import {Shutters} from '../src/station/cupola'
import {Orbit} from '../src/orbit'

const orbit=new Orbit()
const frame=orbit.frame(Date.parse('2026-12-24T06:00:00Z'))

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

