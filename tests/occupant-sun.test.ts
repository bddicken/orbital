import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {Vector3} from 'three'
import {Orbit} from '../src/orbit'
import {CabinSun,ResponseTable} from '../src/render/cabin-sun'
import {OccupiedSun,SolarField} from '../src/render/occupied-sun'
import {Shutters} from '../src/station/cupola'
import {PoiskShades} from '../src/station/poisk'
import {WindowFields} from '../src/station/daylight'
import {modules,type RoomId} from '../src/station/layout'
import {windowsOf} from '../src/station/window-layout'

const orbit=new Orbit()
const sunrise=orbit.frame(Date.parse('2026-12-24T05:42:00Z'))
const dark=orbit.frame(Date.parse('2026-12-24T05:30:00Z'))

function load(id:RoomId){
  return new SolarField(inflateSync(readFileSync(new URL('../public/interior/light/'+id+'.fill',import.meta.url))))
}
async function sunFor(id:RoomId){
  const light=new CabinSun(id,async()=>new ResponseTable(windowsOf(id).length,5,32))
  light.update(sunrise)
  await Promise.resolve()
  light['started']=-Infinity
  light.update(sunrise)
  return light
}

test('each bore spreads coloured light to moving receivers with continuous angular interpolation',async()=>{
  for(const id of ['cupola','nauka','kibo','poisk'] as const){
    const day=await sunFor(id),field=load(id)
    const h=field.header
    assert.equal(h.panes,day.axes.length)
    assert.ok(h.groups>=512&&h.records>1000)
    const direction=day.axes[0].outward.clone().addScaledVector(day.axes[0].up,.06).normalize()
    const frame={...sunrise,sun:direction,solarElevation:18}
    day.update(frame)
    field.adjust(day,1)
    const {start,dims}=h
    const a=new Float32Array(28)
    let high=0,colored=0
    const position=new Vector3()
    for(let i=0;i<dims[0];i++)for(let j=0;j<dims[1];j++)for(let k=0;k<dims[2];k++){
      a.fill(0)
      a[27]=1
      const x=i+start[0],y=j+start[1],z=k+start[2]
      field.add(x,y,z,a)
      const value=.213*a[0]+.715*a[1]+.072*a[2]
      if(value>high){high=value;position.set(x,y,z).multiplyScalar(h.pitch)}
      colored=Math.max(colored,Math.abs(a[0]-a[2]))
    }
    assert.ok(high>.001&&high<6,id+' strongest indirect irradiance '+high)
    assert.ok(colored>.0001,id+' chromatic response')
    assert.ok(Math.abs(field.incident(position)-high)<1.e-5)
    const prev=day.projectionRevision
    const delta=direction.clone().addScaledVector(day.axes[0].right,.00037).normalize()
    day.update({...frame,sun:delta})
    assert.ok(day.projectionRevision>prev)
    field.adjust(day,1)
    assert.ok(Math.abs(field.incident(position)-high)<.02*high,id+' interpolation')
    day.update(dark)
    field.adjust(day,1)
    assert.equal(field.incident(position),0)
  }
})

test('each shade controls the solar bounce field even with the Sun stationary',async()=>{
  const covers=new PoiskShades(),day=await sunFor('poisk'),field=load('poisk')
  for(const [i,axes] of day.axes.entries()){
    // Tilt enough to land on the wall beyond the opposite bore.
    const frame={...sunrise,sun:axes.outward.clone().addScaledVector(axes.up,.23).normalize(),solarElevation:18}
    const energy=(progress:number)=>{
      covers.move(i,progress)
      day.update(frame,covers)
      field.adjust(day,1)
      return field.incident(modules.poisk.center)
    }
    const open=energy(0)
    assert.ok(open>0)
    const partial=energy(.5)
    assert.ok(partial<open&&partial>0)
    assert.ok(Math.abs(partial/open-covers.transmission(i))<.0001)
    assert.equal(energy(1),0)
    assert.equal(energy(0),open)
  }
})

test('shutters control direct and reflected light together on both sides of the hatch',async()=>{
  const shutters=new Shutters(),light=await sunFor('cupola'),bounce=load('cupola')
  const fields=new WindowFields()
  const dome=fields.register('cupola')
  fields.select('cupola',true)
  assert.equal(fields.solar,dome.solar)
  fields.select('tranquility',true)
  assert.equal(fields.solar,dome.solar)
  const view=modules.cupola
  const center=view.center
  const ring=view.world(0,0,-1.01)
  function sample(i:number){
    shutters.all(0,true)
    if(i<0)shutters.all(1,true)
    else if(i<7)shutters.set(i,1,true)
    light.update(sunrise,shutters)
    bounce.adjust(light,1)
    return [bounce.incident(center),bounce.incident(ring)]
  }
  const all=sample(-1)
  const sum=[0,0]
  assert.ok(all[0]>.001&&all[1]>.00001)
  for(let i=0;i<7;i++)sample(i).forEach((v,k)=>{sum[k]+=v})
  for(let k=0;k<2;k++)assert.ok(Math.abs(sum[k]-all[k])<1.e-6)
  assert.deepEqual(sample(7),[0,0])
  fields.select('tranquility',false)
  assert.equal(fields.solar,undefined)
})

test('an occupant discards stale downloads, reuses a stationary field and goes dark in eclipse',async()=>{
  const sun=await sunFor('cupola')
  const waiting:((f:SolarField)=>void)[]=[]
  const signals:AbortSignal[]=[]
  const state=new OccupiedSun((_,s)=>new Promise(done=>{waiting.push(done);signals.push(s)}))
  sun.update(dark)
  state.update(sun,0)
  assert.equal(waiting.length,0)
  sun.update(sunrise)
  state.update(sun,100)
  state.release()
  assert.ok(signals[0].aborted)
  state.update(sun,200)
  const field=load('cupola')
  waiting[0](field)
  await Promise.resolve()
  state.update(sun,201)
  assert.equal(state.current,undefined)
  waiting[1](field)
  await Promise.resolve()
  state.update(sun,275)
  const rev=state.update(sun,500)
  assert.equal(state.current,field)
  assert.equal(state.update(sun,800),rev)
  assert.ok(field.incident(modules.cupola.center)>0)
  sun.update(dark)
  assert.ok(state.update(sun,950)>rev)
  assert.equal(state.current,undefined)
  sun.update(sunrise)
  state.update(sun,1000)
  assert.equal(state.current,field)
  assert.equal(waiting.length,2)
})
