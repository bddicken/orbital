import assert from 'node:assert/strict'
import {test} from 'node:test'
import {PanelClock} from '../src/station/panel-clock'

const read=(face:PanelClock)=>{
  const digits=[0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f]
  return [...face.masks].map(x=>digits.indexOf(x)).join('')
}

test('service-module LEDs use the simulated UTC date even when the orbit is paused or rewound',()=>{
  const clock=new PanelClock()
  const masks=clock.masks
  const midnight=Date.UTC(2024,2,1)
  clock.update(midnight-1)
  assert.equal(read(clock),'235959294')
  clock.update(midnight)
  assert.equal(read(clock),'000000015')
  clock.update(midnight+999)
  clock.update(midnight+999)
  assert.equal(clock.masks,masks)
  assert.equal(read(clock),'000000015')
  clock.update(midnight+1234567)
  assert.equal(read(clock),'002034015')
  clock.update(Date.UTC(2023,11,31,18,35,1))
  assert.equal(read(clock),'183501317')
  clock.update(NaN)
  assert.equal(read(clock),'183501317')
})
