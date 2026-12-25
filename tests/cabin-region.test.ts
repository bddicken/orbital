import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Box3,Group,PerspectiveCamera,Vector3,Vector4} from 'three'
import {CabinRegion} from '../src/render/cabin-region'
import {Profile} from '../src/flight/profile'
import {CabinRefresh} from '../src/render/cabin-refresh'

const camera=new PerspectiveCamera(76,1.6,.021,200)
function item(x:number,z=-4){
  const frame=new Group(),box=new Box3(new Vector3(-.18,-.09,-.08),new Vector3(.18,.09,.08))
  frame.position.set(x,0,z)
  frame.updateMatrixWorld()
  return {frame,box}
}

function pose(body:Profile,x:number,z=-3){
  const hand=new Vector3(x,.1,z)
  body.begin(hand,hand)
  body.add(new Vector3(x,-.2,z),hand,.09)
  return body
}

test('movement on either side of the cabin keeps both a person and a slow prop in the redraw',()=>{
  const region=new CabinRegion(),person=new Profile(),prop=item(-1)
  const draw=(now:number,x:number,dx:number,partial=true)=>{
    prop.frame.position.x=dx
    prop.frame.updateMatrixWorld()
    return region.update(pose(person,x),[prop],camera,now,1600,1000,partial)
  }
  assert.equal(draw(0,1,-1,false),undefined)
  assert.equal(draw(84,1,-1.001),'unchanged')
  for(const area of [draw(168,1.2,-1.002),draw(252,1.2,-.9)]){
    assert.ok(area instanceof Vector4)
    assert.ok(area.x<650&&area.x+area.z>1060)
    assert.ok(area.y<500&&area.y+area.w>500)
  }
  assert.equal(draw(336,1.2,-.9),'unchanged')
  assert.equal(draw(420,1.2,-.9,false),undefined)
  region.reset()
  assert.equal(draw(504,1.2,-.9),undefined)
})

test('removing a prop beside a working crew member clears the old image once',()=>{
  const region=new CabinRegion(),person=pose(new Profile(),.8)
  assert.equal(region.update(person,[item(-1)],camera,0,1600,1000,false),undefined)
  assert.equal(region.update(person,[],camera,84,1600,1000,true),undefined)
  assert.equal(region.update(person,[],camera,168,1600,1000,true),'unchanged')
  assert.equal(region.update(person,[],camera,252,1600,1000,false),undefined)
  assert.equal(region.update(undefined,[],camera,336,1600,1000,true),undefined)
})

test('subpixel drift accumulates against the last drawn pose and stays responsive at any zoom',()=>{
  const prop=item(0),region=new CabinRegion()
  const render=(dx:number,partial=true)=>{
    prop.frame.position.x=dx
    prop.frame.updateMatrixWorld()
    return region.update(undefined,[prop],camera,0,1600,1000,partial)
  }
  assert.equal(render(0,false),undefined)
  assert.equal(render(.002),'unchanged')
  assert.equal(render(.004),'unchanged')
  assert.ok(render(.006) instanceof Vector4)
  assert.equal(render(.007),'unchanged')
  assert.equal(render(.008,false),undefined)
  const zoom=camera.clone()
  zoom.zoom=6
  zoom.updateProjectionMatrix()
  assert.equal(region.update(undefined,[prop],zoom,0,1600,1000,false),undefined)
  prop.frame.position.x+=.002
  prop.frame.updateMatrixWorld()
  assert.ok(region.update(undefined,[prop],zoom,0,1600,1000,true) instanceof Vector4)
})

test('a partial draw covers the old and new silhouettes, including other moving parts',()=>{
  const a=item(-1),b=item(1.2),region=new CabinRegion()
  const draw=(partial:boolean)=>region.update(undefined,[a,b],camera,0,1600,1000,partial)
  assert.equal(draw(false),undefined)
  const old=a.frame.matrixWorld.clone()
  a.frame.position.x=-.4
  a.frame.rotation.z=1.2
  a.frame.updateMatrixWorld()
  const rect=draw(true)
  assert.ok(rect instanceof Vector4)
  for(const matrix of [old,a.frame.matrixWorld,b.frame.matrixWorld])for(const x of [-.18,.18])for(const y of [-.09,.09]){
    const p=new Vector3(x,y,.08).applyMatrix4(matrix).project(camera)
    assert.ok((1+p.x)*800>=rect.x&&(1+p.x)*800<rect.x+rect.z)
    assert.ok((1+p.y)*500>=rect.y&&(1+p.y)*500<rect.y+rect.w)
  }
  assert.ok(rect.z<1350&&rect.w<200)
  b.frame.visible=false
  assert.notEqual(draw(true),'unchanged')
})

test('a prop crossing the near plane or returning from it requires a full image',()=>{
  const region=new CabinRegion()
  const draw=(z:number,partial=true)=>region.update(undefined,[item(0,z)],camera,0,1600,1000,partial)
  assert.equal(draw(-2,false),undefined)
  assert.equal(draw(-.05),undefined)
  assert.equal(draw(-2),undefined)
  assert.equal(draw(-2),'unchanged')
})

test('drifting objects reuse a resting cabin only until a turn, interaction or full refresh is due',()=>{
  const c=camera.clone(),refresh=new CabinRefresh()
  const draw=(now:number,moving=false)=>refresh.draw(now,c,0,210,moving,'drift')
  assert.equal(draw(0),'full')
  assert.equal(draw(4000),'full')
  assert.equal(draw(4015),'skip')
  assert.equal(draw(4090),'drift')
  assert.equal(draw(4600),'full')
  c.rotateY(.01)
  assert.equal(draw(4616),'full')
  assert.equal(draw(6100),'full')
  assert.equal(draw(6190),'drift')
  assert.equal(draw(6200,true),'full')
})
