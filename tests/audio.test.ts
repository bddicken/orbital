import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Group,Mesh,BoxGeometry,Vector3} from 'three'
import {modules,passages} from '../src/station/layout'
import {Quarters} from '../src/station/quarters'
import {CabinMechanisms,type Motion} from '../src/station/mechanisms'
import {Shutters} from '../src/station/cupola'
import {cabinSound} from '../src/station/acoustics'
import type {Voice} from '../src/audio-voice'
import {CabinFoley} from '../src/station/cabin-foley'
import {Pilot} from '../src/flight/pilot'

test('acoustic response follows the tunnel axis and the two faces of every seal',()=>{
  const profile=(eye:Vector3)=>{
    const result=new Float32Array(6)
    cabinSound(result,eye)
    assert.ok(result.every(v=>Number.isFinite(v)&&Math.abs(v)<=7))
    return result
  }
  for(const {a,b,direction,from,to} of passages){
    const one=profile(a),two=profile(b)
    const inside=profile(a.clone().addScaledVector(direction,-.036))
    const outside=profile(b.clone().addScaledVector(direction,.12))
    const half=profile(a.clone().lerp(b,.5))
    for(let k=0;k<6;k++){
      assert.ok(Math.abs(half[k]-(one[k]+two[k])*.5)<.0001,from.name+' to '+to.name)
      assert.ok(Math.abs(inside[k]-one[k])<.001,from.name)
      assert.ok(Math.abs(outside[k]-two[k])<.001,to.name)
    }
  }
  const gain=(id:keyof typeof modules)=>profile(modules[id].center)[0]
  assert.ok(gain('crewlock')<gain('quest'))
  assert.ok(gain('cupola')<gain('destiny'))
  assert.ok(gain('prichal')<gain('nauka'))
})

test('Harmony doors attenuate higher frequencies for the occupant while local ventilation continues',()=>{
  const berths=new Quarters(),door=berths.doors[0]
  const eye=door.berth.world(modules.harmony,0,0,-.65)
  const at=(fraction:number)=>{
    const result=new Float32Array(6)
    door.fraction=fraction
    cabinSound(result,eye,berths)
    return result
  }
  const open=at(1),shut=at(0),half=at(.5)
  assert.ok(open[0]>half[0]&&half[0]>shut[0])
  assert.ok(open[5]>shut[5]&&open[1]<shut[1])
})

function fixture(){
  const pilot=new Pilot(),started:string[]=[],stopped:string[]=[]
  const sounds:{name:string;gain:number;pan:number;rate:number}[]=[]
  const foley=new CabinFoley(pilot,(name,gain,pan,rate,cycle)=>{
    sounds.push({name,gain,pan,rate})
    assert.ok(Math.abs(pan)<=1&&rate>0)
    started.push(name)
    const param={setTargetAtTime(){}}
    if(cycle||name==='lift'||name==='lower')return {mix:{gain:param},balance:{pan:param},
      source:{playbackRate:param,context:{currentTime:0},stop:()=>stopped.push(name)}} as unknown as Voice
  })
  return {pilot,foley,started,stopped,sounds}
}

test('window presets are quiet and a bank of turning spindles makes a single local gear sound',()=>{
  const {pilot,foley,started,stopped}=fixture()
  const shutters=new Shutters()
  shutters.onTravel=(i,a,b)=>foley.shutter(i,a,b)
  pilot.enter('cupola')
  shutters.all(0,true)
  foley.update()
  assert.deepEqual(started,[])
  shutters.all(.53)
  for(let i=0;i<180;i++){
    shutters.tick(1/60)
    foley.update()
  }
  assert.deepEqual(started,['pawl','wheel'])
  assert.deepEqual(stopped,['wheel'])
  shutters.toggle(1)
  for(let i=0;i<180;i++){
    shutters.tick(1/60)
    foley.update()
  }
  assert.deepEqual(started,['pawl','wheel','wheel','detent'])
  pilot.enter('tranquility')
  shutters.all(1)
  for(let i=0;i<180;i++){
    shutters.tick(1/60)
    foley.update()
  }
  assert.equal(started.length,4)
})

test('each Kibo drive has its own wheel and seats just once after a reversal',()=>{
  const {pilot,foley,started,stopped}=fixture()
  pilot.enter('kibo')
  const drives=new CabinMechanisms(),root=new Group(),room=modules.kibo
  root.applyMatrix4(room.transform)
  const wheels=[0,1].map(shade=>{
    const knob=new Mesh(new BoxGeometry(.09,.09,.035))
    knob.position.x=shade?-.62:.62
    return drives.mount('kibo',root,knob,{
      name:'Handwheel',pivot:[knob.position.x,0,0],axis:[0,0,1],angle:-3.5*Math.PI,seconds:2.8,
      labels:['Close','Open'],shift:[0,0,0],shade,
    })
  })
  root.updateMatrixWorld(true)
  drives.onTravel=(part,from)=>foley.rack(part,from)
  const eye=pilot.position.copy(room.world(0,0,-.65))
  const tick=(n:number)=>{
    for(let j=0;j<n;j++){
      drives.update(room.id,1/60,eye,pilot.hull)
      foley.update()
    }
  }
  for(const wheel of wheels)assert.ok(wheel.toggle(eye))
  tick(40)
  assert.ok(wheels[1].toggle(eye))
  tick(51)
  assert.deepEqual(started,['pawl','wheel','pawl','wheel','detent'])
  assert.deepEqual(stopped,['wheel'])
  tick(90)
  assert.ok(wheels[0].parkShade())
  foley.update()
  assert.deepEqual(started,['pawl','wheel','pawl','wheel','detent','detent'])
  assert.deepEqual(stopped,['wheel','wheel'])
})

test('the Zvezda cover latches on closing and reverses without another release',()=>{
  const {pilot,foley,started,stopped}=fixture()
  pilot.enter('zvezda')
  const drives=new CabinMechanisms(),root=new Group(),room=modules.zvezda
  root.applyMatrix4(room.transform)
  const part=drives.mount(room.id,root,new Mesh(new BoxGeometry(.3,.09,.3)),{
    name:'Window cover',pivot:[0,0,.19],axis:[1,0,0],angle:2.13,seconds:1.32,
    labels:['Close','Open'],shift:[0,0,0],shade:0,
  })
  drives.onTravel=(part,from)=>foley.rack(part,from)
  const eye=pilot.position.copy(room.world(0,1,.41))
  const move=(frames:number)=>{
    assert.ok(part.toggle(eye))
    for(let i=0;i<frames;i++){
      drives.update(room.id,1/60,eye,pilot.hull)
      foley.update()
    }
  }
  move(27)
  move(90)
  assert.deepEqual(started,['catch','hinge','stop'])
  move(90)
  assert.deepEqual(started.slice(3),['catch','hinge','latch'])
  assert.deepEqual(stopped,['hinge','hinge'])
  assert.ok(part.parkShade())
  foley.update()
  assert.equal(started.length,6)
})

test('the rack slide stops on obstruction and only seats after the drawer returns',()=>{
  const {pilot,foley,started,stopped}=fixture()
  pilot.enter('unity')
  const drives=new CabinMechanisms(),root=new Group()
  root.applyMatrix4(modules.unity.transform)
  const carriage=drives.mount('unity',root,new Mesh(new BoxGeometry(.18,.12,.22)),{
    name:'Slide',pivot:[0,0,0],axis:[1,0,0],angle:0,shift:[.43,0,0],seconds:.82,labels:['Pull','Push'],
  })
  drives.onTravel=(part,prev)=>foley.rack(part,prev)
  const eye=pilot.position
  const step=(frames:number)=>{
    for(let i=0;i<frames;i++){
      drives.update('unity',1/60,eye,pilot.hull)
      foley.update()
    }
  }
  eye.copy(modules.unity.world(.53,0,0))
  assert.ok(!carriage.toggle(eye))
  step(8)
  assert.deepEqual(started,[])
  eye.copy(modules.unity.world(.91,0,0))
  assert.ok(carriage.toggle(eye))
  step(10)
  eye.copy(modules.unity.world(.53,0,0))
  step(50)
  assert.ok(!carriage.moving&&carriage.fraction>0&&carriage.fraction<1)
  assert.deepEqual(started,['catch','rollers'])
  assert.deepEqual(stopped,['rollers'])
  assert.ok(carriage.toggle(eye))
  step(60)
  assert.deepEqual(started,['catch','rollers','rollers','seat'])
  assert.deepEqual(stopped,['rollers','rollers'])
})

test('the T2 drive runs a single local roller sound and releases it on stop or departure',()=>{
  const {pilot,foley,started,stopped}=fixture()
  pilot.enter('tranquility')
  const run=(speed:number)=>{foley.treadmill(speed);foley.update()}
  run(0)
  assert.deepEqual(started,[])
  for(const speed of [.1,.6,1,.6,.1])run(speed)
  assert.deepEqual(started,['belt'])
  run(0)
  assert.deepEqual(stopped,['belt'])
  run(.2)
  pilot.enter('cupola')
  run(.5)
  run(.7)
  assert.deepEqual(started,['belt','belt'])
  assert.deepEqual(stopped,['belt','belt'])
})

test('console keys stay with the hardware, and a coasting belt gets no extra relay click',()=>{
  const {pilot,foley,started,sounds}=fixture()
  const panel=new Mesh()
  pilot.enter('tranquility')
  const place=(x:number)=>panel.position.set(x,0,-.56).applyQuaternion(pilot.attitude).add(pilot.position)
  place(.46)
  foley.control(panel,'keyboard')
  foley.control(panel,'keyboard')
  place(-1.68)
  foley.control(panel,'membrane')
  foley.control(panel,'selector')
  foley.control(panel,'rocker')
  foley.control(panel,'relay')
  foley.control(panel,undefined)
  assert.deepEqual(started,['key','return','membrane','selector','rocker','relay'])
  assert.ok(sounds[0].pan>0&&sounds[2].pan<0&&sounds[2].gain<sounds[0].gain)
})

test('the service blanket, instrument stage and two sizes of slides have distinct hardware',()=>{
  const {pilot,foley,started,stopped}=fixture()
  pilot.enter('destiny')
  const root=new Group()
  root.applyMatrix4(modules.destiny.transform)
  pilot.position.copy(modules.destiny.world(0,0,1))
  function cycle(name:string,angle=0,length=0,contained=false){
    const part=new CabinMechanisms().mount('destiny',root,new Mesh(new BoxGeometry(.15,.2,.12)),{
      name,angle,contained,seconds:1,pivot:[0,0,0],axis:[1,0,0],shift:[length,0,0],labels:['open','shut'],
    })
    started.length=stopped.length=0
    for(let pass=0;pass<2;pass++){
      assert.ok(part.toggle(pilot.position))
      for(let i=0;i<30;i++){
        const from=part.fraction
        if(part.tick(.05,pilot.position))foley.rack(part,from)
        foley.update()
      }
    }
    return started
  }
  assert.deepEqual(cycle('Pump access',-1.896),['strip','fold','fold','press'])
  assert.deepEqual(stopped,['fold','fold'])
  assert.deepEqual(cycle('SCOF stage',Math.PI,0,true),['relay','stage','index','relay','stage','index'])
  assert.deepEqual(cycle('Sample tray',0,.25),['snap','glide','snap','snap','glide','basket'])
  assert.deepEqual(cycle('Freezer slides',0,.52),['catch','wheels','index','catch','wheels','seat'])
})

test('the furnace only sounds its moving axes and the stops that the carriage actually reaches',()=>{
  const {pilot,foley,started,stopped}=fixture()
  pilot.enter('kibo')
  const drives=new CabinMechanisms(),root=new Group()
  root.applyMatrix4(modules.kibo.transform)
  const base:Omit<Motion,'name'>={pivot:[0,0,0],axis:[1,0,0],angle:0,shift:[0,0,0],seconds:2,labels:['load','unload']}
  const mesh=()=>new Mesh(new BoxGeometry(.08,.02,.02))
  const part=drives.mount('kibo',root,mesh(),{...base,name:'Kobairo exchange',travel:[]})
  for(const side of [1,-1]){
    drives.mount('kibo',root,mesh(),{...base,name:'Kobairo grip '+side,drive:part.motion.name,travel:[
      {start:.1,end:.3,delta:[.1,0,0]},{start:.303,end:.5,delta:[0,0,.012]},
      {start:.56,end:.8,delta:[0,-.59,0]},
    ]})
    drives.mount('kibo',root,mesh(),{...base,name:'Kobairo lock '+side,drive:part.motion.name,travel:[
      {start:.88,end:1,delta:[-.016,0,0]},
    ]})
  }
  pilot.position.copy(modules.kibo.world(0,0,1.1))
  const advance=(count:number)=>{
    assert.ok(part.toggle(pilot.position))
    for(let i=0;i<count;i++){
      const from=part.fraction
      if(part.tick(1/30,pilot.position))foley.rack(part,from)
      foley.update()
    }
  }
  advance(13)
  advance(18)
  assert.deepEqual(started,['screw','index'])
  assert.deepEqual(stopped,['screw'])
  started.length=stopped.length=0
  advance(64)
  assert.deepEqual(started,['screw','index','stage','jaw','screw','index','stage','clamp'])
  assert.deepEqual(stopped,['screw','stage','screw','stage'])
  started.length=0
  advance(64)
  assert.deepEqual(started,['stage','clamp','screw','index','stage','jaw','screw','index'])
})

test('a reversed helmet cover changes rustle without releasing the elastic again',()=>{
  const {pilot,foley,started,stopped}=fixture()
  pilot.enter('quest')
  const drives=new CabinMechanisms(),root=new Group(),room=modules.quest
  root.applyMatrix4(room.transform)
  const cover=drives.mount(room.id,root,new Mesh(new BoxGeometry(.3,.34,.12)),{
    name:'EMU 3006 cover',pivot:[0,0,0],axis:[1,0,0],angle:-.14,seconds:1.12,
    shift:[0,.42,.064],labels:['Uncover visor','Cover visor'],
  })
  drives.onTravel=(part,from)=>foley.rack(part,from)
  const eye=pilot.position.copy(room.world(0,0,-.69))
  const move=(frames:number)=>{
    assert.ok(cover.toggle(eye))
    for(let n=0;n<frames;n++){
      drives.update(room.id,.05,eye,pilot.hull)
      foley.update()
    }
  }
  move(12)
  assert.deepEqual(started,['hem','lift'])
  move(6)
  assert.deepEqual(stopped,['lift'])
  move(24)
  assert.equal(cover.fraction,1)
  assert.deepEqual(started,['hem','lift','lower','lift'])
  move(24)
  assert.deepEqual(started,['hem','lift','lower','lift','lower','fit'])
  assert.deepEqual(stopped,['lift','lower','lift','lower'])
})
