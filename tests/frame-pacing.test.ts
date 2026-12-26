import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FramePacing} from '../src/render/frame-pacing'
import {GpuClock} from '../src/render/gpu-clock'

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

test('a display with a slower fixed refresh never gives up resolution for it',()=>{
  for(const rate of [30,40,50]){
    const {play,resizes}=display()
    assert.equal(play(rate*20,i=>1/rate+(i%2?.0001:-.0001)),1.56)
    assert.ok(resizes.every((scale,i)=>scale>(resizes[i-1]??1.48)))
    assert.ok(play(rate,i=>i%2?2/rate:1/rate)<1.56)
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

// A display that presents at fixed refreshes, and a view whose GPU time
// grows with the number of pixels. A frame that overruns waits for the
// next refresh, exactly as a compositor would hold it.
function session(options:{hz:number;gpu:(scale:number)=>number;cpu?:number;timed?:boolean;scale?:number;limit?:number;adaptive?:boolean;
    reading?:(ms:number)=>number;wobble?:number;completion?:boolean}){
  const {hz,timed=true,limit=1.56}=options
  const pacing=new FramePacing()
  pacing.adaptive=options.adaptive??true
  const refresh=1000/hz
  let scale=options.scale??1.48,gpu=options.gpu,cpu=options.cpu??2
  let now=0,last=0,measured:number|undefined,place='',finished=false
  const resizes:number[]=[]
  function run(seconds:number){
    const intervals:number[]=[]
    for(const end=now+seconds*1000;now<end;){
      const draw=pacing.gate(now,finished)
      finished=false
      if(!draw){now+=refresh;continue}
      if(last){
        const dt=now-last
        intervals.push(dt)
        const next=pacing.sample(dt*.001,scale,pacing.adaptive?limit:scale,0,timed?measured:undefined,cpu,place)
        if(next!==undefined){
          assert.ok(pacing.adaptive&&next<=limit&&next>=.64&&next!==scale)
          resizes.push(scale=next)
        }
      }
      last=now
      const work=gpu(scale)
      measured=options.reading?.(work)??work
      // Small deterministic variation, as a turning camera would produce.
      const cost=Math.max(cpu,work*(1+(options.wobble??.06)*Math.sin(now*.013)))
      finished=!!options.completion&&pacing.checkCompletion
      now=Math.max(now+refresh,Math.ceil((now+cost)/refresh-1e-6)*refresh)
    }
    const counts=new Map<number,number>()
    for(const dt of intervals){
      const steps=Math.round(dt/refresh)
      counts.set(steps,(counts.get(steps)??0)+1)
    }
    const [steps,count]=[...counts].sort((a,b)=>b[1]-a[1])[0]
    return {scale,steps,even:count/intervals.length,fps:1000*intervals.length/intervals.reduce((a,b)=>a+b,0)}
  }
  return {run,pacing,resizes,set(next:{gpu?:(scale:number)=>number;cpu?:number;place?:string}){gpu=next.gpu??gpu;cpu=next.cpu??cpu;place=next.place??place}}
}
const pixels=(ms:number,fixed=1)=>(scale:number)=>fixed+ms*scale*scale/(1.48*1.48)

test('GPU time settles the resolution inside the frame, with room for an ordinary variation',()=>{
  // 21 ms at the initial scale cannot hold 60 Hz.
  const view=session({hz:60,gpu:pixels(20)})
  view.run(8)
  const settled=view.run(6)
  assert.ok(settled.scale<1.3&&settled.scale>.9,String(settled.scale))
  assert.equal(settled.steps,1)
  assert.ok(settled.even>.995,String(settled.even))
  const changes=view.resizes.length
  view.run(20)
  assert.equal(view.resizes.length,changes,'a settled view must not hunt')
})

test('GPU time restores resolution within seconds once a lighter view leaves room',()=>{
  const view=session({hz:60,gpu:pixels(20)})
  const heavy=view.run(10).scale
  view.set({gpu:pixels(6)})
  const light=view.run(8)
  assert.ok(heavy<1.3)
  assert.equal(light.scale,1.56)
  assert.ok(light.even>.99)
})

test('late frames from this thread do not cost resolution when the GPU is idle',()=>{
  const view=session({hz:60,gpu:pixels(5),cpu:19})
  assert.equal(view.run(12).scale,1.56)
})

test('a fast display falls to an even half rate before it gives up resolution',()=>{
  // Eleven milliseconds misses every other 120 Hz refresh.
  const view=session({hz:120,gpu:pixels(10)})
  view.run(5)
  const paced=view.run(10)
  assert.equal(view.pacing.cadence,2)
  assert.equal(paced.steps,2)
  assert.ok(paced.even>.995,String(paced.even))
  assert.ok(paced.scale>=1.48)
  assert.ok(Math.abs(paced.fps-60)<.5)
})

test('a fast display returns to every refresh when the view fits, and stays there',()=>{
  const view=session({hz:120,gpu:pixels(10)})
  view.run(6)
  assert.equal(view.pacing.cadence,2)
  view.set({gpu:pixels(1.8)})
  view.run(5)
  const light=view.run(8)
  assert.equal(view.pacing.cadence,1)
  assert.ok(light.even>.995&&Math.abs(light.fps-120)<1)
  assert.equal(light.scale,1.56)
})

test('a heavy view on a fast display lowers resolution only after reaching half rate',()=>{
  const view=session({hz:120,gpu:pixels(24)})
  view.run(12)
  const paced=view.run(8)
  assert.equal(view.pacing.cadence,2)
  assert.ok(paced.scale<1.4&&paced.scale>.9,String(paced.scale))
  assert.ok(paced.even>.99,String(paced.even))
})

test('a fixed resolution still chooses an even cadence',()=>{
  const low=session({hz:120,gpu:()=>9.5,adaptive:false,scale:.81})
  low.run(5)
  const paced=low.run(8)
  assert.equal(low.pacing.cadence,2)
  assert.ok(paced.even>.995)
  assert.deepEqual(low.resizes,[])
  // Ultra on a modest GPU: thirty even frames instead of 60 and 30 mixed.
  const ultra=session({hz:60,gpu:()=>24,adaptive:false,scale:2.4})
  ultra.run(5)
  assert.equal(ultra.pacing.cadence,2)
  assert.ok(ultra.run(8).even>.995)
  // An occasional miss is not worth halving the rate of a 60 Hz display.
  const near=session({hz:60,gpu:()=>15.9,adaptive:false,scale:1.5})
  near.run(14)
  assert.equal(near.pacing.cadence,1)
})

test('without GPU timing a fast display probes for the full rate and backs off',()=>{
  const view=session({hz:120,gpu:pixels(10),timed:false})
  view.run(6)
  assert.equal(view.pacing.cadence,2)
  let probes=0,prior=2,uneven=0
  for(let i=0;i<2400;i++){
    view.run(.1)
    const cadence:number=view.pacing.cadence
    if(cadence<prior)probes++
    if(cadence===1)uneven+=.1
    prior=cadence
  }
  // Each failed attempt doubles the wait: 24 s, 48 s, 96 s.
  assert.ok(probes>=1&&probes<=3,'probes '+probes)
  assert.ok(uneven<2.5,'seconds at an uneven rate '+uneven)
  view.set({gpu:pixels(2.4)})
  view.run(320)
  assert.equal(view.pacing.cadence,1)
})

test('one burst of uploads changes neither the cadence nor the resolution',()=>{
  const view=session({hz:120,gpu:pixels(2.4)})
  view.run(4)
  view.set({gpu:()=>70})
  view.run(.6)
  view.set({gpu:pixels(2.4)})
  view.run(4)
  assert.equal(view.pacing.cadence,1)
  assert.deepEqual(view.resizes.filter(scale=>scale<1.48),[])
})

// An integrated GPU lowers its clock when the work is light, so the
// measured time stops falling well before the frame is at risk.
const throttled=(ms:number)=>Math.max(ms,9.5)

test('a GPU that slows down for a light load is not mistaken for a busy one',()=>{
  // 11 ms at the limit: it fits, although every reading is 9.5 ms or more.
  const view=session({hz:60,gpu:pixels(9),reading:throttled,scale:1.1})
  const settled=view.run(60)
  assert.equal(settled.scale,1.56)
  assert.ok(view.resizes.every((scale,i)=>scale>(view.resizes[i-1]??1.1)),'never stepped down')
  assert.ok(settled.even>.99)
})

test('a step up that cannot be held is remembered instead of repeated',()=>{
  // The view fits up to about 1.38. Every probe above that drops frames.
  const view=session({hz:60,gpu:pixels(18),reading:throttled,scale:1,wobble:.02})
  view.run(30)
  const before=view.resizes.length
  const settled=view.run(120)
  const failed=view.resizes.slice(before).filter((scale,i,all)=>scale<(all[i-1]??view.resizes[before-1])).length
  assert.ok(settled.scale>1.15&&settled.scale<1.4,String(settled.scale))
  assert.ok(failed<=3,'failed probes in two minutes: '+failed)
  assert.ok(settled.even>.97,String(settled.even))
})

test('a few late frames a second with a busy GPU ease the resolution, but only twice',()=>{
  // One frame in sixteen overruns whatever the resolution.
  let frame=0
  const view=session({hz:60,gpu:()=>frame++%16?11.2:18,scale:1.4,wobble:0})
  const settled=view.run(40)
  assert.deepEqual(view.resizes,[1.32,1.24])
  assert.equal(settled.scale,1.24)
})

test('the same lateness with an idle GPU leaves the resolution alone',()=>{
  let frame=0
  const view=session({hz:60,gpu:()=>4,cpu:2,scale:1.56})
  view.set({cpu:2})
  const late=session({hz:60,gpu:()=>frame++%16?4:18,scale:1.56,wobble:0})
  assert.equal(late.run(40).scale,1.56)
  assert.deepEqual(late.resizes,[])
  assert.equal(view.run(5).scale,1.56)
})

test('a place that could not hold a size is entered at the size it did hold',()=>{
  const pacing=new FramePacing()
  let scale=1.2
  const play=(frames:number,interval:(i:number)=>number,place:string)=>{
    const changes:number[]=[]
    for(let i=0;i<frames;i++){
      const next=pacing.sample(interval(i),scale,1.56,0,undefined,undefined,place)
      if(next!==undefined)changes.push(scale=next)
    }
    return changes
  }
  // A light room lets the resolution climb.
  play(1200,()=>1/60,'zarya')
  const light=scale
  assert.ok(light>1.4)
  // A heavy one drops frames until it has come down.
  const learned=play(240,i=>i%2?1/30:1/60,'harmony')
  assert.ok(learned.length>0&&scale<light)
  const held=scale
  play(120,()=>1/60,'harmony')
  // Back in the light room it may climb again.
  play(1200,()=>1/60,'zarya')
  assert.ok(scale>held)
  // The second visit starts at the size that held, before any late frame.
  assert.deepEqual(play(1,()=>1/60,'harmony'),[held])
  assert.deepEqual(play(240,()=>1/60,'harmony'),[])
})

test('starting to move on a fast display falls to the even half rate within half a second',()=>{
  // Still, the view holds 120 Hz. Dragged, it needs 11 ms a frame.
  const view=session({hz:120,gpu:pixels(4)})
  view.run(5)
  assert.equal(view.pacing.cadence,1)
  view.set({gpu:pixels(10)})
  view.run(.5)
  assert.equal(view.pacing.cadence,2)
  // Missing two refreshes in five is as uneven, if less obvious.
  const partial=session({hz:120,gpu:pixels(4)})
  partial.run(5)
  let frame=0
  partial.set({gpu:()=>frame++%5<2?10:5})
  partial.run(.7)
  assert.equal(partial.pacing.cadence,2)
  assert.ok(view.run(5).even>.995)
  // Resting again does not bring the full rate straight back, to drop
  // frames once more at the next movement.
  view.set({gpu:pixels(4)})
  view.run(20)
  assert.equal(view.pacing.cadence,2)
})

test('a fast display begins at the even half rate and earns the full rate',()=>{
  // Eleven milliseconds a frame never fits 120 Hz. Beginning at half rate,
  // no frame of the first seconds is uneven.
  const heavy=session({hz:120,gpu:pixels(10)})
  const first=heavy.run(3)
  assert.equal(heavy.pacing.cadence,2)
  assert.equal(first.steps,2)
  assert.ok(first.even>.98,String(first.even))
  // A view with room is at every refresh within four seconds.
  const light=session({hz:120,gpu:pixels(2.4)})
  light.run(4)
  assert.equal(light.pacing.cadence,1)
  // A resolution the viewer fixed keeps the full rate from the start.
  const fixed=session({hz:120,gpu:()=>3,adaptive:false,scale:.81})
  fixed.run(1)
  assert.equal(fixed.pacing.cadence,1)
})

test('what an earlier visit learned about a place is used on arrival and can be outgrown',()=>{
  const first=new FramePacing()
  let scale=1.2
  const play=(pacing:FramePacing,frames:number,interval:(i:number)=>number,place:string)=>{
    const changes:number[]=[]
    for(let i=0;i<frames;i++){
      const next=pacing.sample(interval(i),scale,1.56,0,undefined,undefined,place)
      if(next!==undefined)changes.push(scale=next)
    }
    return changes
  }
  play(first,600,()=>1/60,'zarya')
  play(first,240,i=>i%2?1/30:1/60,'harmony')
  const held=scale
  const learned=first.remembered()
  assert.deepEqual(learned,{harmony:held})
  // The next visit begins in the light room, then enters the heavy one.
  const second=new FramePacing()
  second.recall(learned)
  scale=1.2
  play(second,600,()=>1/60,'zarya')
  assert.ok(scale>held)
  assert.deepEqual(play(second,1,()=>1/60,'harmony'),[held])
  assert.deepEqual(second.remembered(),{harmony:held})
  // With room to spare this time, it climbs and the old limit is dropped.
  play(second,6000,()=>1/60,'harmony')
  assert.ok(scale>held)
  assert.deepEqual(second.remembered(),{})
  // Recalling again never replaces what this visit has shown.
  second.recall({harmony:.7,zarya:.7})
  assert.deepEqual(second.remembered(),{})
})

test('a fixed resolution returns to the faster rate although a slowed GPU reads long',()=>{
  // Low on a fast display. One heavy view costs it the full rate.
  // Drawing half as often, the GPU's clock drops and 4 ms reads as 7.
  const slowed=(ms:number)=>Math.max(ms,7)
  const stay=session({hz:120,gpu:()=>10,adaptive:false,scale:.81,reading:slowed})
  stay.run(4)
  assert.equal(stay.pacing.cadence,2)
  stay.set({gpu:()=>4})
  // In the same place it waits out the first retry, then holds.
  stay.run(10)
  assert.equal(stay.pacing.cadence,2)
  stay.run(20)
  assert.equal(stay.pacing.cadence,1)
  assert.ok(stay.run(5).even>.995)
  // Another place is tried within a few seconds of arriving.
  const move=session({hz:120,gpu:()=>10,adaptive:false,scale:.81,reading:slowed})
  move.set({place:'destiny with crew'})
  move.run(4)
  assert.equal(move.pacing.cadence,2)
  move.set({gpu:()=>4,place:'cupola'})
  move.run(6)
  assert.equal(move.pacing.cadence,1)
  // A view that is as heavy as it reads is left at the even half rate.
  const heavy=session({hz:120,gpu:()=>13,adaptive:false,scale:.81})
  heavy.run(60)
  assert.equal(heavy.pacing.cadence,2)
  assert.ok(heavy.run(10).even>.995)
  // Sixty hertz, fallen to thirty: the same view reads 17 ms there.
  const sixty=session({hz:60,gpu:()=>19,adaptive:false,scale:.81,reading:ms=>Math.max(ms,17)})
  sixty.set({place:'orbit'})
  sixty.run(8)
  assert.equal(sixty.pacing.cadence,2)
  sixty.set({gpu:()=>7,place:'eva'})
  sixty.run(6)
  assert.equal(sixty.pacing.cadence,1)
})

test('a burst of work from elsewhere does not leave a view at thirty frames a second',()=>{
  // Sixty hertz, Auto. Drawing half as often, the GPU's clock drops and
  // every reading is seventeen milliseconds or more.
  const view=session({hz:60,gpu:pixels(7),reading:ms=>view.pacing.cadence>1?Math.max(17,ms*2.4):ms})
  view.run(10)
  assert.equal(view.pacing.cadence,1)
  // Another program takes the GPU: forty milliseconds at any size.
  view.set({gpu:()=>40})
  view.run(12)
  assert.equal(view.pacing.cadence,2)
  assert.ok(view.run(1).scale<.7)
  view.set({gpu:pixels(7)})
  const after=view.run(40)
  assert.equal(view.pacing.cadence,1)
  assert.ok(after.scale>1.2,String(after.scale))
  assert.ok(view.run(10).even>.995)
})

test('sixty frames a second are tried at a size that interval can pay for',()=>{
  // Eighteen milliseconds at full size: thirty frames a second there,
  // sixty at a little under three quarters of it.
  // Drawing half as often, no reading is small enough to prove the faster
  // rate, though all of them leave room for more pixels.
  const view=session({hz:60,gpu:pixels(15),reading:ms=>view.pacing.cadence>1?Math.max(9,ms*.8):ms})
  view.run(20)
  assert.equal(view.pacing.cadence,1)
  const held=view.run(1).scale
  assert.ok(held>1&&held<1.45,String(held))
  view.set({gpu:()=>40})
  view.run(12)
  assert.equal(view.pacing.cadence,2)
  view.set({gpu:pixels(15)})
  // The size grows to fill the longer interval while nothing else fits.
  assert.ok(view.run(15).scale>1.5)
  const after=view.run(40)
  assert.equal(view.pacing.cadence,1)
  assert.ok(after.scale>1&&after.scale<1.45,String(after.scale))
  assert.ok(view.run(10).even>.99)
})

test('a machine that needs thirty frames a second is rarely asked for sixty',()=>{
  // Twenty-five milliseconds whatever the size: geometry, not pixels.
  const view=session({hz:60,gpu:()=>25,reading:ms=>ms*1.3})
  view.run(20)
  assert.equal(view.pacing.cadence,2)
  let uneven=0,trials=0,prior=2
  const rooms=['destiny','unity','harmony','kibo','columbus','zarya','zvezda','quest']
  for(let i=0;i<300;i++){
    // A new room every twenty seconds, each of them untried.
    if(i%20===0)view.set({place:rooms[i/20%rooms.length|0]+(i/160|0)})
    view.run(1)
    const cadence:number=view.pacing.cadence
    if(cadence===1)uneven++
    if(cadence<prior)trials++
    prior=cadence
  }
  assert.ok(trials>=1&&trials<=9,'trials '+trials)
  assert.ok(uneven<=14,'seconds at an uneven rate '+uneven)
})

test('work finished by the skipped refresh can return a new room to full rate without reducing resolution',()=>{
  for(const timed of [true,false]){
    const view=session({hz:60,gpu:()=>27,timed,completion:true,adaptive:false,reading:()=>19})
    view.set({place:'eva'})
    view.run(7)
    assert.equal(view.pacing.cadence,2)
    assert.ok(view.pacing.checkCompletion)
    view.set({place:'harmony',gpu:()=>9})
    view.run(1.45)
    assert.equal(view.pacing.cadence,1)
    assert.ok(!view.pacing.checkCompletion)
    assert.ok(view.run(5).even>.995)
    assert.deepEqual(view.resizes,[])
  }
})

test('a fence signalled by an already late callback cannot prompt a premature return to full rate',()=>{
  const view=session({hz:60,gpu:()=>23,timed:false,completion:true,adaptive:false})
  view.run(6)
  assert.equal(view.pacing.cadence,2)
  view.set({place:'destiny'})
  view.run(2.7)
  assert.equal(view.pacing.cadence,2)
})

test('completion checks neither wait for the GPU nor keep sync handles across a context loss',()=>{
  const canvas=new EventTarget()
  let ready=false,created=0,deleted=0
  const gl={canvas,getExtension:()=>null,SYNC_GPU_COMMANDS_COMPLETE:1,ALREADY_SIGNALED:2,CONDITION_SATISFIED:3,
    fenceSync(condition:number,flags:number){assert.equal(condition,1);assert.equal(flags,0);return {id:++created}},
    clientWaitSync(sync:{id:number},flags:number,timeout:number){
      assert.equal(sync.id,created)
      assert.equal(flags,0)
      assert.equal(timeout,0)
      return ready?2:0
    },
    deleteSync(){deleted++},
  }
  const clock=new GpuClock(gl as unknown as WebGL2RenderingContext)
  assert.ok(!clock.available&&!clock.finished())
  clock.mark()
  clock.mark()
  assert.ok(!clock.finished())
  assert.equal(created,1)
  assert.equal(deleted,1)
  clock.mark()
  canvas.dispatchEvent(new Event('webglcontextlost'))
  clock.mark()
  assert.equal(created,2)
  assert.ok(!clock.finished())
  canvas.dispatchEvent(new Event('webglcontextrestored'))
  ready=true
  clock.mark()
  assert.ok(clock.finished()&&!clock.finished())
  assert.equal(deleted,2)
})
