import assert from 'node:assert/strict'
import {test} from 'node:test'
import {PerspectiveCamera} from 'three'
import {CabinRefresh} from '../src/render/cabin-refresh'

function cabin(){
  const refresh=new CabinRefresh()
  const camera=new PerspectiveCamera()
  const draw=(now:number,moving=false,animated=false,clock=0,light=210)=>
    refresh.draw(now,camera,clock,light,moving,animated?'animated':'instruments')==='full'
  return {refresh,camera,draw}
}

test('still cabins settle to instrument cadence at different display refresh rates',()=>{
  for(const hz of [30,60,120,144]){
    for(const animated of [false,true]){
      const {refresh,draw}=cabin()
      let draws=0
      for(let i=0;i<hz*9;i++){
        const painted=draw(i*1000/hz,false,animated)
        if(i<hz*.6)assert.ok(painted)
        if(i>=hz*3&&painted)draws++
      }
      assert.ok(refresh.resting)
      assert.ok(animated?draws>=59&&draws<=73:draws>=9&&draws<=11)
    }
  }
})

test('the first change bypasses a scheduled quiet interval and starts a fresh settling period',()=>{
  for(const action of ['look','coast','zoom','clock','light','mechanism','graphics']){
    const {refresh,camera,draw}=cabin()
    draw(0)
    draw(3000)
    assert.ok(!draw(3017))
    assert.ok(refresh.resting)
    if(action==='look')camera.rotateY(.0001)
    if(action==='coast')camera.position.z+=.00004
    if(action==='zoom')camera.zoom+=.00003
    if(action==='graphics')refresh.wake()
    const clock=action==='clock'?1:0,light=action==='light'?90:210
    assert.ok(draw(3034,action==='mechanism',false,clock,light),action)
    assert.ok(!refresh.resting)
    assert.ok(draw(3051,false,false,clock,light))
    assert.ok(draw(3590,false,false,clock,light))
  }
})

test('small numerical camera noise settles, ongoing motion and long turns do not',()=>{
  const {refresh,camera,draw}=cabin()
  for(let i=0;i<360;i++){
    camera.rotateX(.0003)
    assert.ok(draw(i*16))
  }
  for(let i=360;i<540;i++)assert.ok(draw(i*16,true))
  assert.equal(refresh.resting,false)
  assert.ok(draw(10000))
  camera.quaternion.normalize()
  camera.position.x+=1e-9
  camera.zoom+=Number.EPSILON
  assert.ok(!draw(10016))
  assert.ok(refresh.resting)
})

test('window updates reuse a settled cabin and always rebuild on a change',()=>{
  const {refresh,camera}=cabin()
  const draw=(now:number)=>refresh.draw(now,camera,0,210,false,'window')
  assert.equal(draw(0),'full')
  assert.equal(draw(3000),'full')
  assert.equal(draw(3020),'skip')
  assert.equal(draw(3100),'window')
  assert.equal(draw(3200),'window')
  assert.equal(draw(3600),'full')
  camera.rotateX(.01)
  assert.equal(draw(3610),'full')
  assert.equal(draw(5000),'full')
  assert.equal(refresh.draw(5010,camera,0,210,false,'animated'),'full')
  refresh.wake()
  assert.equal(draw(5020),'full')
})

test('a fast turn past a window does not upload terrain for a fleeting view',()=>{
  const {refresh,camera}=cabin()
  const stream=(now:number)=>{
    camera.updateMatrixWorld()
    return refresh.stream(now,camera)
  }
  for(let t=0;t<500;t+=16){
    camera.rotateY(.019)
    assert.equal(stream(t),false)
  }
  assert.equal(stream(670),true)
  camera.rotateY(.002)
  assert.equal(stream(1270),true)
  assert.equal(stream(2500),false)
  assert.equal(stream(2710),true)
})

test('straight approaches and slow pans keep resident detail until the window settles',()=>{
  const {refresh,camera,draw}=cabin()
  const stream=(now:number,moving=false)=>{
    draw(now,moving)
    camera.updateMatrixWorld()
    return refresh.stream(now,camera,moving)
  }
  assert.equal(stream(0),false)
  assert.equal(stream(150),true)
  for(let t=160;t<800;t+=16){
    camera.position.z-=.005
    assert.equal(stream(t,true),false)
  }
  assert.equal(stream(830),false)
  assert.equal(stream(960),true)
  // Three milliradians per frame stays within the two-degree cone
  // for more than 140 ms, even though the view is still turning.
  for(let t=976;t<1600;t+=16){
    camera.rotateX(.003)
    assert.equal(stream(t),false)
  }
  assert.equal(stream(1690),false)
  assert.equal(stream(1770),false)
  assert.equal(stream(1850),true)
})

test('a newly visible room replaces the entire cached image without waking a still camera',()=>{
  for(const activity of ['crew','window','instruments'] as const){
    const {refresh,camera}=cabin()
    const draw=(now:number)=>refresh.draw(now,camera,0,210,false,activity)
    draw(0)
    draw(3000)
    assert.equal(draw(3016),'skip')
    refresh.invalidate()
    assert.equal(draw(3032),'full')
    assert.ok(refresh.resting)
    assert.equal(draw(3048),'skip')
  }
})

test('background uploads can resume shortly after turning, before the cabin goes idle',()=>{
  const {refresh,camera,draw}=cabin()
  camera.rotateX(1)
  draw(0)
  assert.ok(!refresh.turning(0))
  for(let t=16;t<1000;t+=16){
    camera.rotateY(.01)
    assert.ok(draw(t))
    assert.ok(refresh.turning(t))
  }
  camera.rotateY(.00001)
  assert.ok(draw(1050))
  assert.ok(refresh.turning(1050))
  assert.ok(!refresh.turning(1120))
  assert.ok(!refresh.resting)
  camera.rotateY(.01)
  draw(1200)
  refresh.wake()
  assert.ok(!refresh.turning(1210))
})

test('stationary crew refreshes never replace a full update after the camera moves',()=>{
  const {refresh,camera}=cabin()
  const draw=(now:number)=>refresh.draw(now,camera,0,210,false,'crew')
  assert.equal(draw(0),'full')
  assert.equal(draw(3000),'full')
  assert.equal(draw(3016),'skip')
  assert.equal(draw(3090),'crew')
  assert.equal(draw(3600),'full')
  camera.position.z+=.001
  assert.equal(draw(3616),'full')
  assert.equal(refresh.resting,false)
})

test('a quiet view settles below one full draw per second, with a separate cadence for telemetry and video',()=>{
  for(const hz of [30,60,120]){
    for(const activity of ['quiet','telemetry','instruments'] as const){
      const {refresh,camera}=cabin()
      let frames=0
      const draw=(at:number)=>refresh.draw(at,camera,0,210,false,activity)
      for(let i=0;i<hz*15;i++)if(draw(i*1000/hz)==='full'&&i>=hz*5)frames++
      const target=activity==='quiet'?10000/1800:activity==='telemetry'?10:10000/600
      assert.ok(Math.abs(frames-target)<=1,activity+' at '+hz+' Hz')
      camera.rotateY(.0001)
      assert.equal(draw(15000),'full')
      assert.equal(refresh.resting,false)
    }
  }
})

test('changing exposure or revealing a live screen bypasses a long idle interval',()=>{
  const {refresh,camera}=cabin()
  const draw=(now:number,exposure=1)=>refresh.draw(now,camera,0,210,false,'quiet',exposure)
  assert.equal(draw(0),'full')
  assert.equal(draw(5000),'full')
  assert.equal(draw(5100),'skip')
  assert.equal(refresh.draw(5116,camera,0,210,false,'instruments'),'full')
  assert.equal(draw(5132),'full')
  assert.equal(draw(5148),'skip')
  assert.equal(draw(5164,1.2),'full')
  assert.equal(refresh.resting,false)
})
