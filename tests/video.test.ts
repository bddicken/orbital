import {test} from 'node:test'
import assert from 'node:assert/strict'
import {VideoRouter} from '../src/station/video-bank'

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
