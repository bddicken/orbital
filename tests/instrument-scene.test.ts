import assert from 'node:assert/strict'
import {test} from 'node:test'
import {
  Box3,BoxGeometry,BufferGeometry,Float32BufferAttribute,Group,Matrix4,Mesh,MeshStandardMaterial,Vector3,
} from 'three'
import {cabinSections} from '../src/render/cabin-sections'
import {chamberView} from '../src/station/chamber-view'
import {instrumentCopy} from '../src/station/instrument-scene'

test('a chamber lens sees the physical rails, omits distant geometry and releases its index on eviction',()=>{
  const room=new Group()
  room.position.set(2.62,1,-9.45)
  room.rotation.y=.79
  const panel=new Mesh(new BoxGeometry(.54,.017,.511),new MeshStandardMaterial())
  const other=new Mesh(new BoxGeometry(.42,.56,.53),new MeshStandardMaterial())
  const shell=new Mesh(new BoxGeometry(.47,.481,.01),new MeshStandardMaterial({transparent:true}))
  panel.position.set(.34,.02,-1.36)
  shell.position.copy(panel.position).add(new Vector3(0,0,.18))
  other.position.copy(panel.position).add(new Vector3(0,.9,0))
  room.add(panel,shell,other)
  room.updateMatrixWorld(true)
  const center=panel.matrixWorld.clone()
  const view=chamberView(room,center,new Box3(new Vector3(-.29,-.017,-.266),new Vector3(.29,.462,.257)))
  const scene=new Group()
  scene.add(view)
  assert.equal(view.children.length,1)
  const visible=view.children[0] as Mesh
  assert.equal(visible.geometry.attributes,panel.geometry.attributes)
  assert.equal(visible.geometry.index!.count,panel.geometry.index!.count)
  assert.notEqual(visible.geometry.index,panel.geometry.index)
  assert.ok(visible.geometry.boundingSphere)
  assert.ok(visible.geometry.boundingSphere.containsPoint(panel.geometry.boundingBox!.min))
  const reset={type:'dispose' as const,contextLost:true}
  panel.geometry.dispatchEvent(reset)
  assert.equal(view.parent,scene)
  assert.equal(view.children[0],visible)
  assert.equal(visible.geometry.attributes,panel.geometry.attributes)
  assert.ok(visible.geometry.index)
  assert.ok(new Matrix4().copy(visible.matrix).equals(panel.matrixWorld))
  let releases=0
  visible.geometry.addEventListener('dispose',()=>releases++)
  other.geometry.dispose()
  assert.equal(view.parent,scene)
  panel.geometry.dispose()
  assert.equal(releases,1)
  // An old instrument render list may still point to this mesh.
  assert.deepEqual(visible.geometry.attributes,{})
  assert.equal(visible.geometry.index,null)
  assert.ok(panel.geometry.attributes.position)
  assert.equal(view.parent,null)
  assert.equal(view.children.length,0)
})

test('a chamber keeps faces that cross or touch its bounds, even without an interior vertex',()=>{
  const room=new Group(),geometry=new BufferGeometry()
  const positions:number[]=[],indices:number[]=[],kept:number[]=[]
  for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
    const first=positions.length/3
    for(const [x,y] of [[2,0],[2,.5],[2,-.5],[-2,0],[1,0],[0,0]]){
      const p=new Vector3()
      p.setComponent(axis,sign*x)
      p.setComponent((axis+1)%3,y)
      positions.push(...p.toArray())
    }
    // Outside, straddling the box, touching the plane, one point inside.
    indices.push(first,first+1,first+2)
    for(const j of [3,4,5]){
      indices.push(first+1,first+2,first+j)
      kept.push(first+1,first+2,first+j)
    }
  }
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3))
  geometry.setIndex(indices)
  room.add(new Mesh(geometry,new MeshStandardMaterial()))
  const bounds=new Box3(new Vector3(-1,-1,-1),new Vector3(1,1,1))
  const view=chamberView(room,new Matrix4(),bounds)
  assert.equal(view.children.length,1)
  assert.deepEqual(Array.from((view.children[0] as Mesh).geometry.index!.array),kept)
})

test('a feed copies one full mesh per part independently of the pilot’s draw ranges',()=>{
  const source=new Group(),box=new BoxGeometry(1,1,1)
  const mesh=new Mesh(box,new MeshStandardMaterial())
  box.userData.sections=[18,-16384,-16384,-16384,16384,16384,16384,
    18,-16384,-16384,-16384,16384,16384,16384]
  source.add(mesh)
  mesh.name='Test panel'
  mesh.position.set(.11,.42,-.67)
  cabinSections(source)
  assert.equal(mesh.children.length,1)
  const feed=instrumentCopy(source),panel=feed.getObjectByName(mesh.name) as Mesh
  assert.equal(panel.children.length,0)
  assert.equal(panel.geometry,box)
  assert.notEqual(panel,mesh)
  assert.ok(panel.position.equals(mesh.position))
  assert.notEqual(panel.intersectsFrustum,mesh.intersectsFrustum)
})
