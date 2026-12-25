import test from 'node:test'
import assert from 'node:assert/strict'
import {Controls,type Mode} from '../src/flight/controls'

type Handler=(e:Record<string,unknown>)=>void
/** Just enough of a phone to route fingers through the real handlers. */
function phone(mode:Mode,width=390,height=664){
  const handlers=new Map<string,Handler>()
  const names=new Set<string>()
  const classList={add:()=>{},remove:()=>{},toggle:(name:string,on:boolean)=>{on?names.add(name):names.delete(name)}}
  const stick={classList,style:{setProperty:()=>{}},getBoundingClientRect:()=>mode==='orbit'?
    {left:0,top:0,width:0,height:0}:{left:14,top:430,width:112,height:112}}
  const listen=(type:string,run:Handler)=>handlers.set(type,run)
  const canvas={addEventListener:listen,focus(){},setPointerCapture(){},classList}
  Object.assign(globalThis,{innerWidth:width,innerHeight:height,window:{addEventListener(){}},document:{
    addEventListener(){},getElementById:(id:string)=>id==='joystick'?stick:null,
  }})
  const controls=new Controls(canvas as unknown as HTMLCanvasElement)
  controls.mode=mode
  const taps:number[][]=[]
  controls.onTap=(x,y)=>taps.push([x,y])
  const send=(type:string)=>(id:number,x:number,y:number)=>
    handlers.get(type)!({type,pointerId:id,pointerType:'touch',clientX:x,clientY:y,button:0,buttons:1})
  return {controls,taps,names,down:send('pointerdown'),move:send('pointermove'),up:send('pointerup')}
}

test('the resting stick moves without selecting what is behind it',()=>{
  const p=phone('inside')
  p.down(1,70,486)
  assert.equal(p.controls.stick.length(),0)
  p.move(1,70,438)
  assert.ok(Math.abs(p.controls.stick.y+1)<1e-9&&Math.abs(p.controls.stick.x)<1e-9)
  assert.equal(p.controls.look.length(),0)
  p.up(1,70,438)
  assert.equal(p.controls.stick.length(),0)
  p.down(1,70,486);p.up(1,70,486)
  assert.equal(p.taps.length,0)
})

test('pushing past the ring boosts with some give at the edge',()=>{
  const p=phone('eva')
  p.down(1,70,486)
  p.move(1,70,486-60)
  assert.equal(p.controls.boost,false)
  p.move(1,70,486-76)
  assert.equal(p.controls.boost,true)
  assert.ok(p.names.has('boost'))
  p.move(1,70,486-66)
  assert.equal(p.controls.boost,true)
  p.move(1,70,486-50)
  assert.equal(p.controls.boost,false)
  p.move(1,70,486-76);p.up(1,70,410)
  assert.equal(p.controls.boost,false)
})

test('a thumb can start moving while the other is already looking',()=>{
  const p=phone('inside')
  p.down(1,300,300);p.move(1,320,300)
  assert.ok(p.controls.look.x>20)
  p.down(2,70,486);p.move(2,110,486)
  assert.ok(p.controls.stick.x>.7)
  p.controls.afterFrame()
  p.move(1,340,300)
  assert.ok(p.controls.look.x>20)
  assert.equal(p.controls.zoom,0)
  // A third finger can still tap a hatch along the way.
  p.up(1,340,300);p.down(3,250,200);p.up(3,250,200)
  assert.deepEqual(p.taps,[[250,200]])
  assert.ok(p.controls.stick.x>.7)
})

test('a wobbling tap neither turns the view nor misses its target',()=>{
  for(const [x,y] of [[250,300],[140,560]]){
    const p=phone('inside')
    p.down(1,x,y);p.move(1,x+3,y+4);p.up(1,x+3,y+4)
    assert.equal(p.controls.look.length(),0)
    assert.equal(p.controls.stick.length(),0)
    assert.equal(p.taps.length,1)
  }
})

test('a drag beside the stick brings the stick to the thumb',()=>{
  const p=phone('inside')
  p.down(1,140,570);p.move(1,140,540)
  assert.ok(p.controls.stick.y<-.4)
  assert.equal(p.controls.look.length(),0)
})

test('a pinch zooms without rolling and a clear twist rolls without a jump',()=>{
  for(const mode of ['orbit','inside'] as const){
    const p=phone(mode)
    p.down(1,150,250);p.down(2,250,250)
    p.move(2,300,262)
    assert.ok(p.controls.zoom<-.3)
    assert.equal(p.controls.twist,0)
    p.controls.afterFrame()
    let total=0,largest=0
    for(let i=0;i<=30;i++){
      const angle=i*.02
      p.move(2,150+140*Math.cos(angle),250+140*Math.sin(angle))
      total+=p.controls.twist
      largest=Math.max(largest,Math.abs(p.controls.twist))
      p.controls.afterFrame()
    }
    // Clockwise on screen is positive, and turns the scene the same way.
    assert.ok(total>.28&&total<.62,String(total))
    assert.ok(largest<.05)
    p.up(1,150,250);p.up(2,250,330)
    assert.equal(p.taps.length,0)
  }
})

test('orbit keeps the whole screen for the camera',()=>{
  const p=phone('orbit')
  p.down(1,70,486);p.move(1,100,486)
  assert.equal(p.controls.stick.length(),0)
  assert.equal(p.controls.look.x,30)
})
