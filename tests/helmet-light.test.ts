import assert from 'node:assert/strict'
import {test} from 'node:test'
import {PerspectiveCamera,SpotLight,Vector3} from 'three'
import {HelmetShadow} from '../src/render/helmet-shadow'

function setup(limited=false){
  const lamp=new SpotLight(0xffffff,2,38,Math.PI*.305,.48)
  lamp.position.set(0,0,0)
  lamp.target.position.set(0,0,-1)
  const shadow=new HelmetShadow(lamp,limited)
  const left=new Vector3(-.23,0,.118),right=new Vector3(.23,0,.118)
  shadow.floods=[left,right]
  return {shadow,lamp,left,right}
}

test('each helmet lens sees its own side of the work area in both camera views',()=>{
  const {shadow,left,right}=setup()
  assert.equal(shadow.select(true,true),2)
  const origins=[left,right]
  let n=0
  shadow.capture((eye,target)=>{
    assert.ok(eye.position.equals(origins[n]))
    assert.ok(eye.layers.isEnabled(1))
    assert.equal(target.width,2*target.height)
    assert.deepEqual(target.viewport.toArray(),[n*target.height,0,target.height,target.height])
    assert.ok(target.scissorTest&&target.scissor.equals(target.viewport))
    n++
  })
  assert.equal(n,2)
  const camera=new PerspectiveCamera()
  for(const chase of [false,true]){
    if(chase){
      camera.position.set(.3,1.1,2.2)
      camera.rotateY(.4)
      camera.rotateZ(-.7)
    }
    camera.updateMatrixWorld()
    shadow.view(camera)
    const {uLampOrigin,uLampFromEye}=shadow.uniforms
    for(const [i,origin] of origins.entries()){
      const eye=origin.clone().applyMatrix4(camera.matrixWorldInverse)
      assert.ok(eye.distanceTo(uLampOrigin.value[i])<1.e-7)
      const hand=origin.clone().add(new Vector3(0,0,-.35)).applyMatrix4(camera.matrixWorldInverse)
      const uv=hand.clone().applyMatrix4(uLampFromEye.value[i])
      const other=hand.applyMatrix4(uLampFromEye.value[1-i])
      assert.ok(Math.abs(uv.x-.5)<1.e-7&&Math.abs(uv.y-.5)<1.e-7)
      assert.ok(Math.abs(other.x-.5)>.4)
    }
  }
})

test('one projection covers Full and the suit fallback, with no capture on Basic or when off',()=>{
  const {shadow,lamp}=setup()
  assert.equal(shadow.select(true,true),2)
  shadow.capture(()=>{})
  assert.equal(shadow.select(true,false),1)
  shadow.capture((eye,target)=>{
    assert.ok(eye.position.equals(lamp.position))
    assert.equal(target.width,target.height)
    assert.equal(target.scissorTest,false)
  })
  shadow.floods=undefined
  assert.equal(shadow.select(true,true),1)
  assert.equal(setup(true).shadow.select(true,true),1)
  assert.equal(shadow.select(false,false),0)
  shadow.capture(()=>assert.fail('unexpected basic shadow'))
  lamp.intensity=0
  assert.equal(shadow.select(true,true),0)
  shadow.capture(()=>assert.fail('unexpected shadow while off'))
})

test('helmet lighting widens for a nearby target and stays wide during a reach',()=>{
  const {shadow,lamp}=setup()
  const f=shadow.uniforms.uLampFocus
  let range=4,calls=0
  const hull={raycast(p:Vector3,v:Vector3,max=Infinity){
    calls++
    return range<max?p.clone().addScaledVector(v,range):undefined
  }}
  shadow.range(hull,false,0,1/60)
  assert.equal(f.value,1)
  range=.61
  shadow.range(hull,false,10,1/60)
  assert.equal(calls,3)
  shadow.range(hull,false,80,1/60)
  const first=f.value
  assert.ok(first>0&&first<1)
  shadow.range(hull,false,130,.05)
  assert.ok(f.value<first)
  range=4
  shadow.range(hull,true,300,.17)
  assert.ok(f.value<.04)
  shadow.range(hull,true,980,.68)
  shadow.range(hull,false,1060,1/60)
  assert.ok(f.value>0&&f.value<.1,'releasing the rail must not instantly narrow the beam')
  lamp.intensity=0
  const before=calls
  shadow.range(hull,false,1200,.14)
  assert.equal(calls,before)
  lamp.intensity=2
  shadow.range(hull,false,1260,1/60)
  assert.equal(f.value,1)
})
