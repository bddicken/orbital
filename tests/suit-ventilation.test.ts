import assert from 'node:assert/strict'
import {test} from 'node:test'
import {SuitVentilation} from '../src/flight/suit-ventilation'

function hardware(){
  const loads:boolean[]=[],buffers=new Map<boolean,ReturnType<typeof request>>()
  const playing:Access[]=[]
  function request(){
    let resolve!:(buffer:AudioBuffer)=>void,reject!:()=>void
    const promise=new Promise<AudioBuffer>((ok,fail)=>{resolve=ok;reject=fail})
    return {promise,resolve,reject}
  }
  interface Access {
    buffer?:AudioBuffer
    loop:boolean
    loopStart:number
    loopEnd:number
    offset?:number
    end?:number
  }
  const output={} as GainNode
  const ctx={
    currentTime:5,
    createBufferSource(){
      return {
        loop:false,loopStart:0,loopEnd:0,
        connect(mix:GainNode){return mix},
        start(this:Access,at:number,offset:number){
          assert.equal(at,ctx.currentTime)
          this.offset=offset
          playing.push(this)
        },
        stop(this:Access,end:number){this.end=end},
      }
    },
    createGain(){
      return {gain:{value:1,setTargetAtTime(){}},connect(g:GainNode){assert.equal(g,output)}}
    },
  }
  const fan=new SuitVentilation(ctx as unknown as AudioContext,output,orlan=>{
    loads.push(orlan)
    const next=request()
    buffers.set(orlan,next)
    return next.promise
  })
  const deliver=async(orlan:boolean)=>{
    const b={} as AudioBuffer
    buffers.get(orlan)!.resolve(b)
    await Promise.resolve()
    return b
  }
  return {loads,playing,fan,deliver,buffers}
}

test('a late Orlan fan stays silent after returning inside, then plays once across skips',async()=>{
  const {fan,playing,loads,deliver}=hardware()
  fan.select(true)
  fan.select(true)
  fan.select()
  const b=await deliver(true)
  assert.equal(playing.length,0)
  fan.select(true)
  fan.select(true)
  assert.deepEqual(loads,[true])
  assert.equal(playing.length,1)
  assert.equal(playing[0].buffer,b)
  assert.ok(playing[0].loop)
  assert.equal(playing[0].offset,.35)
  assert.equal(playing[0].loopStart,.35)
  assert.equal(playing[0].loopEnd,13.65)
  fan.select()
  assert.ok(playing[0].end!>5&&playing[0].end!<6)
})

test('an old EMU request cannot take over the Orlan fan',async()=>{
  const {fan,playing,loads,deliver}=hardware()
  fan.select(false)
  fan.select(true)
  const orlan=await deliver(true),emu=await deliver(false)
  assert.equal(playing.length,1)
  assert.equal(playing[0].buffer,orlan)
  fan.select(false)
  fan.select(false)
  assert.ok(playing[0].end!>5)
  assert.equal(playing.length,2)
  assert.equal(playing[1].buffer,emu)
  assert.equal(playing[1].offset,0)
  assert.equal(playing[1].end,undefined)
  assert.deepEqual(loads,[false,true])
})

test('an unavailable Orlan track falls back to the EMU fan and can recover next visit',async()=>{
  const {fan,playing,loads,deliver,buffers}=hardware()
  fan.select(true)
  buffers.get(true)!.reject()
  await new Promise(resolve=>setImmediate(resolve))
  assert.deepEqual(loads,[true,false])
  assert.equal(await deliver(false),playing[0].buffer)
  fan.select(true)
  assert.equal(playing[0].end,undefined)
  assert.equal(await deliver(true),playing[1].buffer)
  assert.ok(playing[0].end)
  assert.deepEqual(loads,[true,false,true])
})
