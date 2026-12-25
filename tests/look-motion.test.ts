import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector2,Vector3} from 'three'
import type {Controls} from '../src/flight/controls'
import {LookMotion} from '../src/flight/look-motion'
import {Pilot} from '../src/flight/pilot'

const up=new Vector3(0,1,0)
const aim=(radians:number)=>new Quaternion().setFromAxisAngle(up,radians)

test('a steady drag stays steady when input and display rates differ',()=>{
  for(const [refresh,mouse,delivery=0] of [
    [60,125],[60,90],[60,30],[120,60],[144,125],[120,500],[30,60],
    // Chromium can deliver a whole batch of touch events one or two
    // frames behind the clock even while rendering at a steady 60 Hz.
    [60,90,17],[60,90,34],[120,90,18],[120,30,33],
  ]){
    const motion=new LookMotion(),view=new Quaternion(),target=new Quaternion()
    const origin=1000,period=1000/mouse
    let next=origin+2.7,last=0,now=origin
    const steps:number[]=[]
    for(let i=0;i<refresh*1.35;i++){
      const ms=1000/refresh
      now+=ms
      let at=0
      while(next<=now-delivery){
        at=next
        next+=period
      }
      const before=view.clone()
      if(at)target.copy(aim((at-origin)*.0015))
      motion.follow(view,target,ms/1000,now,{lookTime:at,priorLookTime:last})
      if(at)last=at
      assert.ok(target.angleTo(aim(last?(last-origin)*.0015:0))<1e-6)
      assert.ok(view.angleTo(new Quaternion())<=target.angleTo(new Quaternion())+1e-6)
      if(i>refresh*.4){
        steps.push(view.angleTo(before)/(.0015*ms))
        const lag=(now-origin)-view.angleTo(new Quaternion())/.0015
        assert.ok(lag<delivery+52,'camera drifted behind the input')
      }
    }
    const worst=Math.max(...steps.map(speed=>Math.abs(1-speed)))
    assert.ok(worst<.02,refresh+' Hz display and '+mouse+' Hz input with '+delivery+' ms delivery deviated by '+worst)
    // The final move, even when it landed exactly on a display boundary,
    // must reach its full angle once the mouse stops.
    for(let i=0;i<90;i++)motion.follow(view,target,1/60,now+=1000/60,{lookTime:0,priorLookTime:last})
    assert.ok(view.angleTo(target)<1e-6)
  }
})

test('integer mouse coordinates and uneven event delivery still give a steady turn',()=>{
  // Repeat a 90 Hz drag at 470 CSS pixels per second. Alternate long and
  // short frames and hold back some events for the next browser callback.
  const motion=new LookMotion(),view=new Quaternion(),target=new Quaternion()
  let now=1000,next=now+4,prior=0,error=0,samples=0
  for(let i=0;i<120;i++){
    const ms=[16,17,17,18,15,17][i%6]
    now+=ms
    const cutoff=now-[0,4,2,7,2][i%5]
    let at=0
    while(next<=cutoff){
      at=next
      next+=1000/90
    }
    if(at)target.copy(aim(.0031*Math.round((at-1000)*.47)))
    const previous=view.clone()
    motion.follow(view,target,ms*.001,now,{lookTime:at,priorLookTime:prior})
    if(at)prior=at
    if(i<25)continue
    error+=(view.angleTo(previous)/(.0031*.47*ms)-1)**2
    samples++
  }
  assert.ok(Math.sqrt(error/samples)<.03)
})

test('fine mouse movements stay smooth on a 120 Hz display and reverse promptly',()=>{
  const motion=new LookMotion(),view=new Quaternion(),origin=view.clone()
  // One second at 220 whole pixels per second, then reverse direction.
  // The 125 Hz mouse has a slightly different clock from the display.
  const step=1000/120,rate=.22*.0031
  let next=1002,prior=0,pixels=0,variance=0,count=0,reversed=Infinity
  for(let i=1;i<=180;i++){
    const now=1000+i*step,cutoff=now-[2,3,4,3,2,1][i%6]
    let at=0
    while(next<=cutoff){
      pixels=Math.round(.22*(1000-Math.abs(2000-next)))
      at=next
      next+=1000/125
    }
    const before=view.clone()
    motion.follow(view,aim(pixels*.0031),step*.001,now,{lookTime:at,priorLookTime:prior})
    if(at)prior=at
    if(i>30&&i<120){
      variance+=(before.angleTo(view)/(rate*step)-1)**2
      count++
    }
    if(i>120&&view.angleTo(origin)<before.angleTo(origin))reversed=Math.min(reversed,now-2000)
  }
  assert.ok(Math.sqrt(variance/count)<.025)
  assert.ok(reversed<=50)
})

test('new drags, keyboard motion and long input gaps take effect immediately',()=>{
  const motion=new LookMotion(),view=new Quaternion()
  const first=(at:number,prior:number)=>{
    const before=view.clone(),target=aim(.9)
    motion.follow(view,target,1/60,at,{lookTime:at,priorLookTime:prior})
    assert.ok(view.angleTo(before.slerp(target,1-Math.exp(-23/60)))<1e-6)
  }
  first(100,0)
  motion.follow(view,aim(-.1),1/60,117,{lookTime:116,priorLookTime:100})
  first(132,0)
  first(500,132)
  motion.follow(view,aim(.1),1/60,517,{lookTime:516,priorLookTime:500})
  const original=view.clone(),key=aim(-.4)
  motion.follow(view,key,1/60,534)
  assert.ok(view.angleTo(original.slerp(key,1-Math.exp(-23/60)))<1e-6)
})

test('motion survives duplicate timestamps, a missed refresh and a reversal',()=>{
  const motion=new LookMotion(),view=new Quaternion()
  let prior=0
  for(const [at,dt,angle] of [[40,16,.1],[57,17,.2],[73,16,.3],[73,17,.35],[123,33,.7],[140,17,.55],[156,16,.3],[174,18,-.1]]){
    motion.follow(view,aim(angle),dt*.001,at+2,{lookTime:at,priorLookTime:prior})
    assert.ok(Math.abs(1-view.length())<1e-6)
    assert.ok(view.angleTo(aim(0))<.7)
    prior=at
  }
  for(let i=0;i<60;i++)motion.follow(view,aim(-.1),1/60,190+i*1000/60,{lookTime:0,priorLookTime:prior})
  assert.ok(view.angleTo(aim(-.1))<1e-6)
})

test('changing rooms and returning to a parked view discard a turn in progress',()=>{
  const pilot=new Pilot()
  pilot.enter('destiny')
  const saved=pilot.park()
  const c={key:()=>0,look:new Vector2(),stick:new Vector2(),zoom:0,sensitivity:1,
    lookTime:0,priorLookTime:0} as unknown as Controls
  let now=1000
  function tick(dx:number){
    c.look.x=dx
    c.lookTime=dx?now-1:0
    pilot.tick(c,1/60,undefined,now)
    if(dx)c.priorLookTime=c.lookTime
    now+=1000/60
  }
  for(const switchView of [()=>pilot.enter('kibo'),()=>pilot.resume(saved)]){
    const start=pilot.attitude.clone()
    for(let i=0;i<8;i++)tick(24)
    assert.ok(Math.abs(start.angleTo(pilot.target)-.0031*24*8)<1e-6)
    assert.ok(pilot.attitude.angleTo(pilot.target)>.01)
    switchView()
    const facing=pilot.attitude.clone()
    tick(0)
    assert.ok(facing.angleTo(pilot.attitude)<1e-6)
  }
})
