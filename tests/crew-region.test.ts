import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3,Vector4} from 'three'
import {Profile} from '../src/flight/profile'
import {CrewRegion} from '../src/render/crew-region'

const camera=new PerspectiveCamera(60,2,.02,800)
function pose(body:Profile,x:number,z=-3){
  const hand=new Vector3(x,.1,z)
  body.begin(hand,hand)
  body.add(new Vector3(x,-.2,z),hand,.09)
  return body
}

test('a moving crew member redraws both poses, including newly exposed surfaces',()=>{
  const region=new CrewRegion(),body=new Profile()
  assert.equal(region.update(pose(body,-1),camera,0,1600,800,false),undefined)
  const rect=region.update(pose(body,1),camera,84,1600,800,true)
  assert.ok(rect instanceof Vector4)
  for(const x of [-1,1])for(const y of [-.2,.1]){
    const p=new Vector3(x,y,-3).project(camera)
    const u=(1+p.x)*800,v=(1+p.y)*400
    assert.ok(rect.x<u&&u<rect.x+rect.z)
    assert.ok(rect.y<v&&v<rect.y+rect.w)
  }
  assert.ok(rect.z<1600&&rect.w<800)
  assert.equal(region.update(pose(body,1,-.15),camera,168,1600,800,true),undefined)
  assert.equal(region.update(pose(body,1),camera,252,1600,800,true),undefined)
  assert.equal(region.update(pose(new Profile(),1),camera,336,1600,800,true),undefined)
})

test('small movements accumulate against the presented pose and the eyes still refresh',()=>{
  const region=new CrewRegion(),body=new Profile()
  const update=(now:number,x:number)=>region.update(pose(body,x),camera,now,1600,800,true)
  assert.equal(update(0,0),undefined)
  assert.equal(update(84,.006),'unchanged')
  assert.ok(update(168,.012) instanceof Vector4)
  assert.equal(update(252,.012),'unchanged')
  assert.ok(update(420,.012) instanceof Vector4)
  region.reset()
  assert.equal(update(504,.012),undefined)
})
