import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,MeshBasicMaterial,type WebGLRenderer} from 'three'
import type {OrbitFrame} from '../src/orbit'
import type {Space} from '../src/render/space'
import type {Exterior} from '../src/station/exterior'
import {VideoBank,VideoRouter} from '../src/station/video-bank'

test('each monitor keeps its own camera and zoom when switching between monitors',()=>{
  const d=new VideoRouter()
  const monitor=(key:number)=>d.press({mode:'monitor',key})
  const camera=(key:number)=>d.press({mode:'camera',key})
  const zoom=()=>d.press({mode:'zoom',key:1})
  assert.equal(new Set(d.feeds).size,3)
  monitor(0)
  camera(3)
  assert.equal(zoom(),'Zoom 1.5×')
  monitor(2)
  for(let i=0;i<10;i++){
    const name=camera(i)
    assert.ok(name&&name.split(/\s+/).length<=2)
    assert.equal(d.feeds[2],i)
    assert.equal(d.zoom(2),1)
    assert.equal(d.isLit({mode:'camera',key:i}),true)
    zoom()
  }
  assert.equal(d.cycle(2),'Truss')
  assert.equal(d.zoom(2),1)
  assert.equal(d.feeds[0],3)
  assert.equal(d.zoom(0),1.5)
  monitor(0)
  for(const v of [2.5,4,1]){
    zoom()
    assert.equal(d.zoom(0),v)
  }
  assert.equal(d.isLit({mode:'zoom',key:1}),false)
  assert.equal(d.isLit({mode:'monitor',key:0}),true)
})

test('frames can run between the installation of Kibo channels 1 and 0',()=>{
  const bank=new VideoBank(true)
  const plane=new Mesh(undefined,new MeshBasicMaterial())
  plane.userData.monitor=1
  let selections=0
  const record={plane,visible:false,refresh:0,when:0,select:()=>selections++}
  Object.assign(bank,{records:[undefined,record]})
  bank.brightness(.7)
  assert.equal(plane.material.color.r,.7)
  bank.act(plane)
  assert.equal(selections,1)
  bank.show(1)
  assert.ok(record.visible)
  assert.equal(bank.update({} as WebGLRenderer,{} as Exterior,{} as Space,{when:1} as OrbitFrame,1,true),false)
  assert.ok(!record.visible)
})

test('slow cabin updates share the exterior camera with a visible viewfinder',()=>{
  const bank=new VideoBank(false),hits=[0,0,0,0]
  const records=hits.slice(0,3).map((_,i)=>({
    visible:false,when:-Infinity,refresh:-Infinity,
    timecode({when}:OrbitFrame){this.when=when;hits[i]++},
  }))
  Object.assign(bank,{records})
  const renderer={
    getRenderTarget:()=>null,setRenderTarget:()=>{},clear:()=>{},render:()=>{},
  } as unknown as WebGLRenderer
  const exterior={light:()=>{}} as unknown as Exterior
  const sky={render:()=>{}} as unknown as Space
  let finder=-Infinity
  for(let now=0;now<12000;now+=600){
    for(let i=0;i<3;i++)bank.show(i)
    if(!bank.update(renderer,exterior,sky,{when:now} as OrbitFrame,now,false,finder)){
      finder=now
      hits[3]++
    }
    assert.ok(records.every(r=>!r.visible))
  }
  assert.deepEqual(hits,[5,5,5,5])
})

test('quick turns reuse live video without hiding a new camera, a time jump or an old frame',()=>{
  const bank=new VideoBank(true)
  const screen={
    visible:false,when:-Infinity,refresh:-Infinity,
    timecode({when}:OrbitFrame){this.when=when},
  }
  Object.assign(bank,{records:[screen]})
  const renderer={
    getRenderTarget:()=>null,setRenderTarget:()=>{},clear:()=>{},render:()=>{},
  } as unknown as WebGLRenderer
  const exterior={light(){}} as unknown as Exterior,sky={render(){}} as unknown as Space
  const draw=(now:number,when:number,turning=true)=>{
    bank.show(0)
    const changed=bank.update(renderer,exterior,sky,{when} as OrbitFrame,now,true,Infinity,turning)
    assert.ok(!screen.visible)
    return changed
  }
  assert.ok(draw(0,0,false))
  assert.ok(!draw(3500,3500))
  assert.ok(draw(3600,3600,false))
  assert.ok(!draw(6850,6850))
  assert.ok(draw(6900,70000))
  assert.ok(draw(17500,80600))
  assert.ok(!draw(30000,80600)) // time paused
  screen.when=screen.refresh=-Infinity // new source or magnification
  assert.ok(draw(30001,80600))
})

test('a turn past one monitor does not expire the grace period of the next',()=>{
  const bank=new VideoBank(false)
  const records=[0,1].map(()=>({
    visible:false,when:0,refresh:0,
    timecode({when}:OrbitFrame){this.when=when},
  }))
  Object.assign(bank,{records})
  const renderer={
    getRenderTarget:()=>null,setRenderTarget:()=>{},clear:()=>{},render:()=>{},
  } as unknown as WebGLRenderer
  const exterior={light(){}} as unknown as Exterior,sky={render(){}} as unknown as Space
  const draw=(now:number,...visible:number[])=>{
    for(const index of visible)bank.show(index)
    return bank.update(renderer,exterior,sky,{when:now} as OrbitFrame,now,true,Infinity,true)
  }
  assert.ok(!draw(2500,0))
  assert.ok(!draw(3500,0,1))
  assert.ok(draw(3850,0,1))
  assert.equal(records[0].refresh,3850)
  assert.ok(!draw(3980,1))
  assert.ok(draw(4810,1))
  assert.equal(records[1].refresh,4810)
  assert.ok(!draw(6250,0))
  assert.ok(draw(7600,0))
})
