import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Pilot} from '../src/flight/pilot'
import {CabinSystems} from '../src/station/cabin-systems'
import {CabinMechanisms,type Mechanism} from '../src/station/mechanisms'
import {modules,passages} from '../src/station/layout'
import {Quarters} from '../src/station/quarters'

function fixture(){
  const pilot=new Pilot(),mechanisms=new CabinMechanisms()
  const quarters=pilot.quarters=new Quarters()
  const started:number[]=[],stopped:number[]=[],pans:number[]=[],gains:number[]=[],cutoffs:number[]=[]
  const param=(out:number[])=>({set value(v:number){out.push(v)},setTargetAtTime(v:number){out.push(v)}})
  const connect=(node:AudioNode)=>node
  const ctx={
    currentTime:0,
    createBufferSource:()=>({
      context:ctx,loop:false,loopStart:0,loopEnd:0,playbackRate:{value:1},connect,
      start(this:{loopStart:number;loopEnd:number;loop:boolean},at:number,offset:number){
        assert.ok(this.loop&&this.loopStart<=offset&&offset<this.loopEnd)
        assert.equal(at,ctx.currentTime)
        started.push(Math.floor(this.loopStart))
      },
      stop(this:{loopStart:number}){stopped.push(Math.floor(this.loopStart))},
    }),
    createStereoPanner:()=>({connect,pan:param(pans)}),
    createGain:()=>({connect,gain:param(gains)}),
    createBiquadFilter:()=>({connect,frequency:param(cutoffs),Q:{value:0}}),
  }
  const systems=new CabinSystems(ctx as unknown as AudioContext,{} as AudioBuffer,{} as AudioNode)
  const update=()=>{
    ctx.currentTime+=.05
    systems.update(pilot,mechanisms)
  }
  return {pilot,systems,quarters,mechanisms,update,started,stopped,pans,gains,cutoffs}
}

test('the aft lab pump stays on the rack while its cover muffles the upper frequencies',()=>{
  const {pilot,mechanisms,update,started,stopped,pans,gains,cutoffs}=fixture()
  const cover={motion:{name:'Pump access'},fraction:0} as Mechanism
  mechanisms.rooms.set('destiny',[cover])
  const lab=modules.destiny
  pilot.position.copy(lab.world(-.42,.24,-2.72))
  pilot.attitude.copy(lab.rotation)
  update()
  const closed=gains.at(-1)!
  assert.ok(pans.at(-1)!<-.6)
  cover.fraction=.5
  update()
  cover.fraction=1
  pilot.attitude.multiply(pilot.target.setFromAxisAngle(new Vector3(0,1,0),Math.PI))
  update()
  assert.ok(pans.at(-1)!>.6)
  assert.ok(cutoffs[0]<1000&&cutoffs[0]<cutoffs[1]&&cutoffs[1]<cutoffs[2])
  assert.ok(gains.at(-1)!>closed)
  const count=gains.length
  for(let i=0;i<120;i++)update()
  assert.equal(gains.length,count,'a stationary source schedules no extra gain ramps')
  assert.deepEqual(started,[0])
  pilot.position.copy(lab.world(-.32,0,2.76))
  update()
  assert.deepEqual(stopped,[0])
  assert.deepEqual(started,[0,8])
})

test('local sources fade continuously through the lab hatch without restarting at the midpoint',()=>{
  const {pilot,update,gains,started,stopped}=fixture()
  const tube=passages.find(p=>p.from.id==='unity'&&p.to.id==='destiny')!
  for(let i=-1;i<=20;i++){
    pilot.position.copy(tube.a).lerp(tube.b,i/20)
    update()
  }
  assert.deepEqual(started,[0])
  assert.ok(gains.length>10)
  for(let i=1;i<gains.length;i++)assert.ok(gains[i]>=gains[i-1]&&gains[i]-gains[i-1]<.05)
  pilot.enter('cupola')
  update()
  assert.deepEqual(stopped,[0])
})

test('each shut berth keeps two local fans, isolated from the aisle and the other three berths',()=>{
  const levels:number[]=[]
  for(let i=0;i<4;i++){
    const {pilot,quarters,update,systems,started,stopped,gains}=fixture()
    for(const d of quarters.doors)d.fraction=0
    const berth=quarters.doors[i].berth
    pilot.position.copy(berth.world(modules.harmony,0,0,.49))
    update()
    assert.deepEqual(started,[])
    pilot.position.copy(berth.world(modules.harmony,0,.437,-.64))
    update()
    assert.deepEqual(started,[16,20])
    levels.push(Math.max(...gains))
    for(const d of quarters.doors)if(d.berth!==berth)d.fraction=1
    update()
    assert.equal(started.length,2)
    systems.clear()
    systems.clear()
    assert.deepEqual(stopped,[16,20])
  }
  const [port,starboard,deck,overhead]=levels
  assert.ok(deck<port&&port<starboard&&starboard<overhead)
})
