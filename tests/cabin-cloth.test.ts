import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Vector2} from 'three'
import {CabinCloth} from '../src/flight/cabin-cloth'
import type {Controls} from '../src/flight/controls'
import {Pilot} from '../src/flight/pilot'
import {modules,passages,type RoomId} from '../src/station/layout'
import {Quarters} from '../src/station/quarters'

const idle={key:()=>0,look:new Vector2(),stick:new Vector2(),sensitivity:1,zoom:0} as Controls
function fixture(room:RoomId,hz=60){
  const pilot=new Pilot()
  pilot.quarters=new Quarters()
  pilot.enter(room)
  const sounds:{id:number;gain:number;pan:number}[]=[]
  const fabric=new CabinCloth(pilot,(id,gain,pan)=>{
    sounds.push({id,gain,pan})
    return undefined
  })
  let now=0
  const listen=()=>fabric.update(now+=1/hz)
  const glide=()=>{
    listen()
    for(let i=0;i<hz*16&&pilot.traveling;i++){
      pilot.tick(idle,1/hz)
      listen()
    }
    assert.ok(!pilot.traveling)
  }
  return {pilot,sounds,fabric,listen,glide}
}

for(const hz of [16,60,144])test('sleeves draw in once at each seal in either direction at '+hz+' Hz',()=>{
  for(const {from,to} of passages){
    const {pilot,sounds,glide}=fixture(from.id,hz)
    pilot.glide(to.id)
    glide()
    assert.equal(sounds.length,1,from.id+' to '+to.id)
    assert.ok(sounds[0].id>=100&&sounds[0].id<=103)
    pilot.glide(from.id)
    glide()
    assert.equal(sounds.length,2,to.id+' to '+from.id)
    assert.notEqual(sounds[1].id,sounds[0].id)
  }
})

test('silent starts, held positions, jumps and small adjustments near a lip',()=>{
  const {pilot,listen,sounds,fabric}=fixture('unity')
  const gate=passages[0]
  const at=(z:number)=>{
    pilot.position.copy(gate.a).addScaledVector(gate.direction,z)
    listen()
  }
  at(.05)
  for(let i=0;i<80;i++)at(.05)
  at(-.031)
  at(-.029)
  at(-.031)
  at(.01)
  at(-.044)
  at(.01)
  assert.equal(sounds.length,1)
  fabric.clear()
  at(.04)
  at(-.87)
  at(.12)
  assert.equal(sounds.length,1)
})

test('the hanging restraint responds to entry and exit at all four orientations',()=>{
  const {pilot,sounds,listen,glide}=fixture('harmony')
  for(const door of pilot.quarters!.doors){
    pilot.position.copy(door.berth.world(modules.harmony,.025,.044,.665))
    pilot.useBerth(door,true)
    glide()
    assert.equal(pilot.berth,door)
    for(let i=0;i<90;i++)listen()
    pilot.useBerth(door,false)
    glide()
    assert.deepEqual(sounds.map(x=>x.id),[104,105],door.berth.name)
    assert.ok(sounds.every(s=>s.gain>0&&s.gain<.8&&Math.abs(s.pan)<=.72))
    sounds.length=0
  }
})
