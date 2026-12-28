import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Group,Vector3} from 'three'
import {eggs} from '../src/discovery/eggs'
import {Keepsake} from '../src/discovery/keepsakes'
import {KeepsakeSounds} from '../src/discovery/sounds'
import {Pilot} from '../src/flight/pilot'
import type {Voice} from '../src/station/cabin-foley'

function fixture(id:string){
  const item=new Keepsake(eggs.find(e=>e.id===id)!)
  const pilot=new Pilot()
  pilot.enter(item.room??'unity')
  pilot.attitude.identity()
  item.root.position.copy(pilot.position)
  item.root.position.x+=1
  const calls:number[]=[],stopped:number[]=[],gains:number[]=[],pans:number[]=[],rates:number[]=[]
  const ctx={currentTime:0}
  const param=(values:number[])=>({setTargetAtTime(value:number){values.push(value)}})
  const sounds=new KeepsakeSounds(pilot,ctx,(clip,gain,pan,rate,loop)=>{
    const index=calls.length
    calls.push(clip)
    gains.push(gain)
    rates.push(rate)
    pans.push(pan)
    return {
      source:{context:ctx,loop,playbackRate:param(rates),stop:()=>stopped.push(index),addEventListener(){}},
      mix:{gain:param(gains)},balance:{pan:param(pans)},
    } as unknown as Voice
  })
  const update=()=>{ctx.currentTime+=.05;sounds.update()}
  const touch=()=>sounds.touch(item)
  return {item,pilot,update,touch,sounds,calls,stopped,gains,pans,rates}
}

test('a second strike follows the returning clapper even if the swing pauses',()=>{
  const {item,update,touch,calls,stopped}=fixture('bell')
  item.parts.set('swing',new Group())
  touch()
  item.state.arc=.28
  for(let i=0;i<24;i++)update()
  assert.deepEqual(calls,[58])
  item.state.arc=-.01
  update()
  update()
  assert.deepEqual(calls,[58,58])
  assert.deepEqual(stopped,[])
  touch()
  assert.deepEqual(stopped,[0],'a third strike damps the oldest tail')
})

test('a chess reset has one placement, after the last piece settles',()=>{
  const {item,update,touch,calls}=fixture('chess')
  for(const square of ['e4','e5'])
    item.pieces.push({square,t:0,model:new Group(),from:new Vector3(),to:new Vector3()})
  touch()
  item.pieces[0].t=1
  update()
  assert.deepEqual(calls,[55])
  item.pieces[1].t=1
  update()
  update()
  assert.deepEqual(calls,[55,56])
})

test('leaving or muting in mid-swing cancels the pending contact',()=>{
  for(const leave of [false,true]){
    const {item,update,touch,pilot,sounds,calls}=fixture('bell')
    item.parts.set('swing',new Group())
    touch()
    item.state.arc=.33
    update()
    if(leave)pilot.enter('harmony')
    else sounds.clear()
    update()
    pilot.enter('unity')
    item.state.arc=-.05
    update()
    assert.deepEqual(calls,[58])
  }
})

test('sound follows the listener and a new strum damps the previous strings',()=>{
  const {update,touch,pilot,calls,stopped,pans,gains}=fixture('guitar')
  touch()
  assert.ok(pans[0]>0)
  pilot.attitude.setFromAxisAngle(new Vector3(0,1,0),Math.PI)
  pilot.position.x-=1.5
  update()
  assert.ok(pans[1]<0&&gains[1]<gains[0])
  for(let i=0;i<4;i++)touch()
  assert.deepEqual(calls,[62,65,68,71,62])
  assert.deepEqual(stopped,[0,1,2,3])
})

test('one fan loop powers, coasts and brakes through an Int-Ball turn',()=>{
  const {item,touch,update,calls,stopped,rates}=fixture('int-ball')
  item.state.trick=1.5
  touch()
  update()
  touch()
  for(const t of [.75,.07,0]){
    item.state.trick=t
    update()
  }
  assert.deepEqual(calls,[57])
  assert.ok(rates[1]>rates[2]&&rates[3]>rates[2])
  assert.deepEqual(stopped,[0])
})

test('soft and hard props have separate contact sounds and the loose spatula is silent outside',()=>{
  const id=['tomatoes','little-earth','brick-station','water-ball','spatula','gorilla','stockings']
  assert.deepEqual(id.map(name=>{
    const {calls,touch}=fixture(name)
    touch()
    return calls
  }),[[51],[52],[53],[54],[],[60],[61]])
})
