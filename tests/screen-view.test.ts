import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,MeshBasicMaterial,PerspectiveCamera,PlaneGeometry,Vector3} from 'three'
import {Hull} from '../src/flight/collision'
import {modules} from '../src/station/layout'
import {ScreenView} from '../src/station/screen-view'

function setup(){
  const camera=new PerspectiveCamera(90,1,.05,12)
  camera.updateMatrixWorld()
  const panel=new Mesh(new PlaneGeometry())
  panel.scale.set(.4,.24,1)
  panel.position.z=-2
  panel.updateMatrixWorld()
  const view=new ScreenView()
  view.update(camera)
  return {view,camera,panel}
}

test('monitor updates follow the full tilted rectangle at the edge of the camera',()=>{
  const {camera,panel,view}=setup()
  const showing=(x:number,z=-2)=>{
    panel.position.set(x,0,z)
    panel.updateMatrixWorld()
    return view.visible(panel,camera.position,undefined,0)
  }
  assert.ok(showing(2.19))
  assert.ok(!showing(2.21))
  panel.rotation.z=Math.PI/2
  assert.ok(showing(-2.11))
  assert.ok(!showing(-2.13))
  assert.ok(!showing(0,2))
  assert.ok(!showing(0,-13))
  assert.ok(showing(.18,-.1))
})

test('a solid rack can stop a distant camera feed while a visible corner or glass keeps it live',async()=>{
  const {camera,panel,view}=setup()
  const rack=new Mesh(new PlaneGeometry(.3,.2),new MeshBasicMaterial())
  rack.position.z=-1
  rack.updateMatrixWorld()
  const hull=new Hull()
  await hull.prepare([rack])
  const showing=(time:number)=>view.visible(panel,camera.position,hull,time)
  function slideRack(x:number){
    rack.position.x=x
    rack.updateMatrixWorld()
    hull.update()
  }
  assert.ok(!showing(0))
  slideRack(.08)
  assert.ok(!showing(15))
  assert.ok(showing(380))
  slideRack(0)
  assert.ok(!showing(810))
  camera.position.x=.16
  assert.ok(showing(820))
  camera.position.x=0
  rack.material.transparent=true
  assert.ok(showing(1250))
  rack.material.transparent=false
  camera.position.z=-.6
  assert.ok(showing(1700))
})

test('a screen must clear both rims of an open hatch, including a tilted corner',()=>{
  const {camera,panel,view}=setup()
  const hatch={...modules.unity.openings[0].connection,
    a:new Vector3(0,0,-.8),b:new Vector3(0,0,-1.6),direction:new Vector3(0,0,-1),radius:.45}
  const showing=(x:number)=>{
    panel.position.x=x
    panel.updateMatrixWorld()
    return view.visible(panel,camera.position,undefined,0,hatch)
  }
  assert.ok(showing(.79)) // the centre misses but a corner is visible
  assert.ok(!showing(1)) // behind the far rim
  hatch.a.x=-.8
  assert.ok(!showing(0)) // behind the near rim
  hatch.a.x=0
  panel.rotation.z=Math.PI/2
  assert.ok(!showing(.79))
  assert.ok(showing(.72))
  camera.position.z=-1.1
  camera.updateMatrixWorld()
  view.update(camera)
  assert.ok(showing(.88)) // already past the first rim
})
