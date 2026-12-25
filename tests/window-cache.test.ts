import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix3,Matrix4,Vector2} from 'three'
import {Orbit} from '../src/orbit'
import {SkyView} from '../src/render/sky-view'

test('cached Earth covers a moving port only while every corner is inside the shaded area',()=>{
  const orbit=new Orbit(),view=new SkyView(),pose=new Matrix3()
  const frame=orbit.frame(Date.parse('2026-12-24T06:13:00Z'))
  const later=orbit.frame(frame.when+100)
  const full=new Vector2(.9,.55),half=new Vector2(.22,.12)
  const padded=half.clone().addScalar(.05)
  for(const side of [-1,1])for(const up of [-1,1]){
    const center=new Vector2(side*.39,up*.22)
    const shift=center.clone().add(new Vector2(.023,-.016))
    view.save(frame,pose,padded,shift)
    assert.ok(view.reuse(later,pose,half,center))
    assert.ok(view.reuse(later,pose,half,shift))
    assert.ok(!view.reuse(later,pose,half,center.clone().add(new Vector2(-.04,0))))
    assert.ok(!view.reuse(later,pose,half,center.clone().add(new Vector2(0,.05))))
    assert.ok(!view.reuse(later,pose,half,center.clone().negate()))
    assert.ok(!view.reuse(later,pose,full))
    const roll=new Matrix3().setFromMatrix4(new Matrix4().makeRotationZ(.37))
    assert.ok(!view.reuse(later,roll,half,center))
    // A full-screen refresh is safe to reuse when leaving the dome
    // through a hatch that shrinks the visible region.
    view.save(frame,pose,full)
    assert.ok(view.reuse(later,pose,half,center))
  }
})
