import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FramePacing} from '../src/render/frame-pacing'

function display(initial=1.48,limit=1.56){
  const pacing=new FramePacing(),resizes:number[]=[]
  let scale=initial
  function play(frames:number,interval:(i:number)=>number){
    for(let i=0;i<frames;i++){
      const next=pacing.sample(interval(i),scale,limit)
      if(next===undefined)continue
      assert.ok(next<=limit&&next>=Math.min(.64,limit))
      assert.notEqual(next,scale)
      resizes.push(scale=next)
    }
    return scale
  }
  return {play,pacing,resizes}
}

test('Auto reacts to sustained missed frames and waits for sustained recovery',()=>{
  const {play,resizes}=display()
  const reduced=play(43,i=>i%2?1/30:1/60)
  assert.ok(reduced<1.48&&reduced>1.2)
  assert.equal(resizes.length,1)
  assert.equal(play(360,()=>1/60),reduced)
  assert.ok(play(300,()=>1/60)>reduced)
  assert.equal(play(1500,()=>1/60),1.56)
})

test('one-off uploads, a hidden tab and a fresh camera do not trigger a drop',()=>{
  const {play,resizes,pacing}=display(1,1)
  play(450,i=>i%100===0?.225:1/60)
  play(18,()=>1/30)
  play(1,()=>2)
  play(19,()=>1/30)
  pacing.reset()
  play(100,()=>1/60)
  assert.deepEqual(resizes,[])
})

test('a periodic missed refresh near 55 fps does not ratchet resolution down',()=>{
  const {play,resizes}=display()
  // Replay a recurring cost that persists at every resolution.
  assert.equal(play(790,i=>i%11===0?1/30:1/60),1.48)
  assert.deepEqual(resizes,[])
})

test('successive cabin uploads do not soften a steady view or mask sustained slow frames',()=>{
  const pacing=new FramePacing()
  let bytes=0
  const sample=(seconds:number)=>pacing.sample(seconds,1,1,bytes)
  for(const upload of [.083,.167,.15]){
    for(let i=0;i<6;i++)assert.equal(sample(1/60),undefined)
    bytes+=1024
    assert.equal(sample(upload),undefined)
  }
  for(let i=0;i<90;i++)assert.equal(sample(1/60),undefined)
  let next
  for(let i=0;i<60&&next===undefined;i++)next=sample(i%2?1/30:1/60)
  assert.ok(next!==undefined&&next<1)
})

test('a fixed refresh cap gets its original resolution back after one trial',()=>{
  for(const rate of [30,40,50]){
    const {play,resizes}=display()
    assert.equal(play(rate*20,i=>1/rate+(i%2?.0001:-.0001)),1.48)
    assert.equal(resizes.length,2)
    assert.ok(play(45,i=>i%2?1/30:1/60)<1.48)
  }
})

test('Auto respects both the device pixel ceiling and the minimum scale',()=>{
  for(const limit of [.54,.98,1.13,1.56]){
    const {play}=display(limit,limit)
    assert.equal(play(700,()=>1/120),limit)
    assert.equal(play(300,i=>i%2?.11:.051),Math.min(limit,.64))
    assert.equal(play(4200,()=>1/90),limit)
  }
})
