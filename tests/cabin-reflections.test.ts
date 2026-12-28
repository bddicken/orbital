import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Pilot} from '../src/flight/pilot'
import {Quarters} from '../src/station/quarters'
import {cabins,modules} from '../src/station/layout'
import {CabinReflections,reflection} from '../src/station/cabin-reflections'

const power=(x:Float32Array)=>x.reduce((n,v)=>n+v*v,0)
test('stereo rack returns leave space for the direct sound, with no sample-rate dependent gain',()=>{
  for(const room of cabins)for(const rate of [44100,48000,96000]){
    const left=reflection(room,false,rate,0)
    const right=reflection(room,false,rate,1)
    const first=left.findIndex(v=>v!==0)/rate
    const energy=power(left)
    assert.ok(first>.002&&first<.006)
    assert.ok(Math.abs(energy-(room.kind==='store'?.68:1)**2*.235**2)<1e-6)
    assert.ok(Math.abs(energy-power(right))<1e-6)
    const overlap=left.reduce((n,v,i)=>n+v*right[i],0)
    assert.ok(Math.abs(overlap)<.18*energy)
    assert.ok(power(left.subarray(Math.floor(.8*left.length)))<energy*.001)
    assert.equal(Math.abs(left.at(-1)!),0)
  }
})

test('racks in the lab return a longer tail than a locker or padded crew quarters',()=>{
  const lab=reflection(modules.kibo,false,48000,0)
  const locker=reflection(modules.cupola,false,48000,0)
  const cabin=reflection(modules.harmony,true,48000,0)
  assert.ok(cabin.length<locker.length&&locker.length<lab.length)
  assert.ok(power(cabin)<.25*power(lab))
  assert.deepEqual(lab,reflection(modules.kibo,false,48000,0))
})

test('each side of a closing door attenuates distant touches and leaves the occupant’s own actions alone',()=>{
  const pilot=new Pilot()
  const q=pilot.quarters=new Quarters()
  const [port,other]=q.doors
  const here=port.berth.world(modules.harmony,0,0,-.64)
  const there=other.berth.world(modules.harmony,0,0,-.64)
  pilot.position.copy(here)
  port.fraction=other.fraction=1
  const cutoffs:number[]=[],ramps:number[]=[]
  const param=(changes:number[])=>({value:0,setTargetAtTime(v:number){changes.push(v)}})
  let cuts=0
  const ctx={
    currentTime:0,sampleRate:48000,
    createGain:()=>({...node(),gain:param(ramps)}),
    createBiquadFilter:()=>({...node(),frequency:param(cutoffs),Q:{value:0}}),
    createConvolver:()=>({...node(),disconnect:()=>cuts++}),
    createBuffer:(_:number,n:number)=>({getChannelData:()=>new Float32Array(n)}),
  }
  function node(){return {context:ctx,connect:(out:unknown)=>out}}
  const room=new CabinReflections(pilot,ctx as unknown as AudioContext,{} as AudioNode)
  const own=room.input(here)
  const remote=room.input(there)
  assert.notEqual(own,remote)
  assert.equal(room.input(),own)
  const move=(open:number)=>{
    port.fraction=open
    ctx.currentTime+=.05
    room.update(true)
  }
  for(const f of [.5,0,0])move(f)
  assert.equal(ramps.length,2)
  assert.ok(ramps[1]<ramps[0]&&ramps[0]<1)
  assert.ok(cutoffs[1]<1300&&cutoffs[1]<cutoffs[0])
  other.fraction=0
  move(0)
  assert.ok(cutoffs[2]<cutoffs[1])
  other.fraction=1
  move(1)
  assert.equal(ramps.at(-1),1)
  assert.equal(room.input(there),remote)
  ctx.currentTime+=.21
  room.update(false)
  assert.equal(cuts,0)
  ctx.currentTime+=.25
  room.update(false)
  assert.equal(cuts,2)
  assert.notEqual(room.input(),own)
  room.clear()
  room.clear()
  assert.equal(cuts,3)
})
