import assert from 'node:assert/strict'
import {test} from 'node:test'
import {exercise} from '../src/station/rendezvous'

test('the two TORU training monitors agree on relative motion, range and range rate',()=>{
  const origin=Date.UTC(2026,11,24,18,32,51)
  let approach=false,retreat=false
  for(let k=0;k<580;k++){
    const time=origin+500*k
    const r=exercise(time),a=exercise(time-20),b=exercise(time+20)
    assert.ok(r.range>2.7&&r.range<20.5&&r.range>=r.depth)
    assert.ok(Math.abs(r.rangeRate-(b.range-a.range)/.04)<.00001)
    assert.ok(Math.abs(r.du-(b.u-a.u)/.04)<.00001)
    assert.ok(Math.abs(r.dv-(b.v-a.v)/.04)<.00001)
    assert.ok(Math.abs(Math.tan(r.yaw)*r.depth-r.u)<1e-8)
    assert.ok(Math.abs(Math.tan(r.pitch)*r.depth-r.v)<1e-8)
    approach||=r.rangeRate<-.05
    retreat||=r.rangeRate>.05
  }
  assert.ok(approach&&retreat)
})

test('training can be paused or rewound and does not interpolate through a reset',()=>{
  const a=exercise(-123000)
  exercise(4321000)
  assert.deepEqual(exercise(-123000),a)
  for(const time of [0,Date.UTC(2026,11,24)]){
    const l=exercise(time-1),r=exercise(time+1)
    assert.ok(Math.abs(l.range-r.range)<.0005)
    assert.ok(Math.abs(l.rangeRate-r.rangeRate)<.00002)
    assert.ok(Math.abs(l.roll-r.roll)<.00001)
  }
})
