import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ArrayCamera,Box3,BoxGeometry,Frustum,FrustumArray,Group,InstancedMesh,Matrix4,Mesh,PerspectiveCamera,Vector3} from 'three'
import {cabinSections} from '../src/render/cabin-sections'
import {cabinAssets} from './cabin-assets'

const source=cabinAssets(new URL('../public/interior/',import.meta.url))

test('moving parts use the current hatch opening and keep their own visibility test in other views',()=>{
  const room=new Group(),drawer=new Mesh(new BoxGeometry(.4,.4,.4))
  const latch=drawer.clone()
  drawer.position.set(2,0,-4)
  latch.position.z=-4
  room.add(drawer,latch)
  room.updateMatrixWorld()
  const lens=(fov:number)=>new Frustum().setFromProjectionMatrix(new PerspectiveCamera(fov,1,.01,8).projectionMatrix)
  const pilot=lens(85),hatch=lens(18),instrument=lens(85)
  cabinSections(room,f=>f===pilot?hatch:f)
  assert.equal(drawer.intersectsFrustum(pilot),false)
  assert.equal(latch.intersectsFrustum(pilot),true)
  assert.equal(drawer.intersectsFrustum(instrument),true)
  drawer.position.x=0
  room.updateMatrixWorld()
  assert.equal(drawer.intersectsFrustum(pilot),true)
})

test('a long rail clears the edge of the hatch until its mounting plate turns into view',()=>{
  const bracket=new Group(),rail=new Mesh(new BoxGeometry(.023,1.2,.023))
  bracket.add(rail)
  bracket.position.set(.88,0,-3)
  bracket.updateMatrixWorld()
  const lens=(fov:number)=>new Frustum().setFromProjectionMatrix(new PerspectiveCamera(fov,1,.01,8).projectionMatrix)
  const camera=lens(76),hatch=lens(15),shadow=lens(65)
  assert.ok(hatch.intersectsObject(rail),'sphere reaches into opening')
  cabinSections(bracket,f=>f===camera?hatch:f)
  assert.equal(rail.intersectsFrustum(camera),false)
  assert.equal(rail.intersectsFrustum(shadow),true)
  const pair=new ArrayCamera([new PerspectiveCamera(15,1,.01,8),new PerspectiveCamera(65,1,.01,8)])
  assert.equal(rail.intersectsFrustum(new FrustumArray().setFromArrayCamera(pair)),true)
  bracket.rotation.z=Math.PI/2
  bracket.updateMatrixWorld()
  assert.equal(rail.intersectsFrustum(camera),true)
  bracket.position.x=1.2
  bracket.updateMatrixWorld()
  assert.equal(rail.intersectsFrustum(camera),false)
})

test('a repeated link uses the bounds of all instances behind a hatch',()=>{
  const chain=new InstancedMesh(new BoxGeometry(.05,.01,.01),undefined,2)
  chain.position.set(3,0,-2)
  chain.setMatrixAt(0,new Matrix4())
  chain.setMatrixAt(1,new Matrix4().makeTranslation(-3,0,0))
  chain.updateMatrixWorld()
  const lens=new Frustum().setFromProjectionMatrix(new PerspectiveCamera(20,1,.01,8).projectionMatrix)
  cabinSections(chain,f=>f)
  assert.equal(chain.intersectsFrustum(lens),true)
})

test('room and fitting section boxes contain every corner of their indexed triangles',async()=>{
  const layout=await source.distant()
  const point=new Vector3(),box=new Box3()
  let total=0
  for(const cabin of layout.children){
    const id=cabin.userData.id
    const scene=await source.room(id)
    if(scene.children.some(o=>o.userData.hasDetail))scene.add(await source.detail(id))
    scene.traverse(o=>{
      if(!(o instanceof Mesh))return
      const g=o.geometry,sections=g.userData.sections
      if(!sections)return
      const positions=g.getAttribute('position')
      let start=0
      for(let k=0;k<sections.length;k+=7){
        const count=sections[k]
        assert.equal(count%3,0)
        box.min.fromArray(sections,k+1).multiplyScalar(1/32767)
        box.max.fromArray(sections,k+4).multiplyScalar(1/32767)
        box.expandByScalar(.000001)
        for(let i=0;i<count;i++){
          point.fromBufferAttribute(positions,g.index.getX(start+i))
          if(!box.containsPoint(point))assert.fail(id+' section '+k/7+' skips vertex '+(i+start))
        }
        total+=count/3
        start+=count
      }
      assert.equal(start,g.index.count)
    })
  }
  assert.ok(total>8_000_000)
})

test('drawing a shadow or a reflection cannot change the colour pass ranges or the collision geometry',async()=>{
  const scene=await source.room('kibo')
  const model=scene.children.find(o=>o.userData.id)!
  const host=model.children.find(o=>o instanceof Mesh&&o.material.name==='metal') as Mesh
  cabinSections(model)
  scene.updateMatrixWorld(true)
  const image=host.children[0] as Mesh
  const camera=new PerspectiveCamera(53,1.38,.02,99)
  const clip=(x:number,y:number,z:number)=>{
    camera.position.set(0,0,-2.75)
    camera.lookAt(x,y,z)
    camera.updateMatrixWorld()
    const f=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    assert.ok(image.intersectsFrustum(f))
    return [...image.geometry.groups]
  }
  assert.equal(host.geometry.index===image.geometry.index,true)
  assert.equal(host.geometry.attributes===image.geometry.attributes,true)
  const active=clip(1.3,.064,-2.75)
  assert.ok(active.reduce((total,g)=>total+g.count,0)<host.geometry.index!.count*.443)
  const snapshot=JSON.stringify(active)
  const shadow=clip(-1.3,.049,-2.75)
  assert.notEqual(snapshot,JSON.stringify(shadow))
  assert.equal(JSON.stringify(active),snapshot)
  assert.equal(host.geometry.groups.length,0)
  assert.equal(host.geometry.drawRange.count,Infinity)
})
