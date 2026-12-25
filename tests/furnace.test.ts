import {test} from 'node:test'
import assert from 'node:assert/strict'
import {damping,drop,frequency} from '../src/station/furnace'

test('the 2 mm alumina droplet oscillates in a constant-volume, damped mode',()=>{
  assert.ok(frequency>208&&frequency<210)
  assert.ok(Math.abs(damping-.0195333)<1e-6)
  const peak=drop(4.5)
  assert.ok(peak.envelope>.89)
  assert.ok(Math.abs(drop(4.5+100*damping).envelope*Math.E-peak.envelope)<1e-8)
  let max=0,min=1
  for(let i=0;i<1500;i++){
    const {vertical,lateral}=drop(i*.01)
    max=Math.max(max,vertical)
    min=Math.min(min,vertical)
    assert.ok(Math.abs(lateral**2*vertical-1)<1e-9)
  }
  assert.ok(max>1.09&&min<.91)
  assert.ok(drop(14.99).envelope<.006)
  assert.ok(Math.abs(drop(15.247).vertical-drop(.247).vertical)<1e-8)
})
