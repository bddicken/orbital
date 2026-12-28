import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Vector3} from 'three'
import type {Voice} from '../src/audio-voice'
import {Pilot} from '../src/flight/pilot'
import {ArmRide} from '../src/flight/robotics'
import {SuitSounds} from '../src/flight/suit-sounds'
import {tetherMax} from '../src/flight/tether'
import {Canadarm} from '../src/station/canadarm'

function fixture(hz=60){
  const pilot=new Pilot()
  pilot.inside=false
  pilot.position.set(0,0,1)
  const ctx={currentTime:0},dt=1/hz
  const cues:string[]=[],stops:string[]=[],levels:number[]=[],rates:number[]=[]
  const param=(values:number[])=>({setTargetAtTime(value:number){values.push(value)}})
  const effects=new SuitSounds(pilot,(cue,level,pan,rate,cycle)=>{
    assert.ok(Math.abs(pan)<=1&&rate>0&&level>=0)
    cues.push(cue)
    if(cycle){
      rates.push(rate)
      return {mix:{gain:param(levels)},source:{context:ctx,playbackRate:param(rates),
        stop:()=>stops.push(cue)}} as unknown as Voice
    }
  })
  const sample=(left=0,right=0)=>{
    ctx.currentTime+=dt
    effects.update(dt,left,right)
  }
  const travel=(speed:number,frames:number)=>{
    for(let k=0;k<frames;k++){
      pilot.position.z+=speed*dt
      sample()
    }
  }
  return {pilot,effects,cues,stops,levels,rates,sample,travel,dt}
}

test('a reach with open fingers is quiet and each glove sounds once while closing and opening',()=>{
  const {sample,pilot,cues}=fixture()
  sample()
  sample(.12)
  sample()
  assert.deepEqual(cues,[])
  sample(.18)
  sample(.99,.21)
  sample(.12,1)
  sample(.1,.11)
  assert.deepEqual(cues,['leftGrip','rightGrip'])
  pilot.position.z+=.02
  sample(.03,.035)
  assert.equal(cues.length,2,'finger pressure still on the rail')
  pilot.position.z+=.02
  sample()
  assert.deepEqual(cues,['leftGrip','rightGrip','leftSlip','rightSlip','payout'])
})

for(const hz of [16,60,144])test('continuous cable travel, speed and reversal at '+hz+' Hz',()=>{
  const {sample,travel,cues,levels,rates,stops}=fixture(hz)
  sample()
  travel(.31,hz)
  const soft=levels.at(-1)!,slow=rates.at(-1)!
  travel(2.5,hz)
  assert.deepEqual(cues,['payout'])
  assert.ok(levels.at(-1)!>soft&&rates.at(-1)!>slow)
  travel(-1.3,hz)
  assert.deepEqual(cues,['payout','takeUp'])
  assert.deepEqual(stops,['payout'])
  travel(0,hz)
  assert.deepEqual(stops,['payout','takeUp'])
})

test('turning, reattaching, camera jumps and changed routing do not wind the line',()=>{
  const {pilot,effects,sample,cues,travel}=fixture()
  sample()
  pilot.attitude.setFromAxisAngle(new Vector3(0,1,0),Math.PI)
  sample()
  pilot.position.z=5
  sample()
  pilot.tether.attach(pilot.position,new Vector3(0,0,.05))
  effects.resetLine()
  sample()
  Object.defineProperty(pilot.tether,'bends',{get:()=>1})
  pilot.position.z+=.035
  sample()
  travel(.003,40)
  assert.deepEqual(cues,[])
})

test('the brake loads only after an actual pull and can reset after enough slack',()=>{
  const {pilot,sample,travel,cues}=fixture()
  pilot.position.z=tetherMax-.43
  sample()
  travel(.6,36)
  travel(0,38)
  travel(-.3,40)
  travel(.3,40)
  assert.equal(cues.filter(c=>c==='brake').length,1)
  travel(-.8,60)
  travel(.8,60)
  assert.equal(cues.filter(c=>c==='brake').length,2)
})

test('only real boots on a moving foot restraint conduct arm motion and bearing rotation',()=>{
  const {pilot,effects,sample,cues,stops,dt}=fixture()
  const ride=new ArmRide(new Canadarm())
  const step=(dx=0)=>{
    ride.tick(pilot,dt,dx,0,0,false)
    sample()
  }
  ride.board(pilot,true)
  step()
  assert.deepEqual(cues,[],'arrive wearing boots already secured')
  pilot.stop()
  sample()
  ride.board(pilot,true)
  step()
  assert.deepEqual(cues,['free','boots'])
  step(1.02)
  for(let i=0;i<75;i++)step()
  assert.deepEqual(cues,['free','boots','pivot'])
  assert.deepEqual(stops,['pivot'])
  ride.paused=false
  for(let i=0;i<126;i++)step()
  assert.deepEqual(cues,['free','boots','pivot','joint'])
  effects.clear()
  assert.deepEqual(stops,['pivot','joint'])
  ride.paused=true
  step()
  assert.equal(cues.length,4,'no delayed contact after mute')
})
