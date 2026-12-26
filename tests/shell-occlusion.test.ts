import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {test} from 'node:test'
import {Box3,BoxGeometry,Group,Mesh,PerspectiveCamera,Ray,Vector2,Vector3,type WebGLRenderer} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {castSections,ExteriorLevels,minIndices} from '../src/render/levels'
import {belts,inner,outer,ShellOcclusion} from '../src/render/shell-occlusion'

// Separate detached fittings sharing the hull material. An open bracket
// in front of a closed cylinder neither certifies nor invalidates it.
interface Face {edges:string[];hit:boolean}
function wraps(adjacency:Map<string,Face[]>,seed:Face){
  const connected=new Set([seed])
  let crossings=0
  for(const face of connected){
    if(face.hit)crossings++
    for(const key of face.edges){
      const users=adjacency.get(key)!
      if(users.length%2)return false
      for(const neighbor of users)connected.add(neighbor)
    }
  }
  return crossings%2===1
}

test('the pressure shells have no openings across the occluding bands',async()=>{
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  loader.register(parser=>{
    parser.json.materials=parser.json.materials.map((m:{name:string})=>({name:m.name}))
    return {name:'geometryOnly'}
  })
  const bytes=await readFile('public/models/station.glb')
  const {scene}=await loader.parseAsync(new Uint8Array(bytes).buffer,'')
  scene.updateMatrixWorld(true)
  // In the open axial interval all triangle edges must cancel in pairs.
  // If one radius intersects an odd number of faces, so must every path
  // from inside to outside that stays within that interval.
  for(const {name,axis,center,low,high} of belts){
    const direction=new Vector3(.371,1,.833).setComponent(axis,0).normalize()
    const point=new Vector3(),radial=new Vector3(),origin=new Vector3().fromArray(center)
    const ray=new Ray(origin.clone().setComponent(axis,low+.327381*(high-low)),direction)
    let sealed=false
    scene.traverse(mesh=>{
      if(!(mesh instanceof Mesh)||mesh.material.name!==name)return
      const {index,attributes}=mesh.geometry
      if(!index||index.count>=minIndices)return // never substitute reduced faces
      const positions=Array.from({length:attributes.position.count},(_,i)=>
        new Vector3().fromBufferAttribute(attributes.position,i).applyMatrix4(mesh.matrixWorld))
      const edges=new Map<string,Face[]>(),hits:Face[]=[]
      for(let i=0;i<index.count;i+=3){
        const v=[positions[index.getX(i)],positions[index.getX(i+1)],positions[index.getX(i+2)]]
        if(v.every(p=>p.getComponent(axis)<=low)||v.every(p=>p.getComponent(axis)>=high))continue
        // One supporting plane outside the inner cylinder and all
        // vertices inside the outer cylinder enclose the entire triangle.
        radial.copy(v[0]).add(v[1]).add(v[2]).addScaledVector(origin,-3).setComponent(axis,0).normalize()
        if(!v.every(p=>{
          point.copy(p).sub(origin).setComponent(axis,0)
          return point.dot(radial)>inner&&point.lengthSq()<outer*outer
        }))continue
        const face:Face={edges:[],hit:!!ray.intersectTriangle(v[0],v[1],v[2],false,point)}
        if(face.hit)hits.push(face)
        for(let j=0;j<3;j++){
          const a=v[j],b=v[(j+1)%3]
          if(Math.max(a.getComponent(axis),b.getComponent(axis))<=low||
            Math.min(a.getComponent(axis),b.getComponent(axis))>=high||a.equals(b))continue
          const key=[a.toArray().join(),b.toArray().join()].sort().join('/')
          face.edges.push(key)
          const users=edges.get(key)
          if(users)users.push(face)
          else edges.set(key,[face])
        }
      }
      if(hits.some(hit=>wraps(edges,hit)))sealed=true
    })
    assert.ok(sealed,name+' pressure shell changed or is no longer continuous')
  }
})

test('a wall can hide an object from the eye while both Sun and local depth passes keep it',()=>{
  const station=new Group(),levels=new ExteriorLevels(station)
  const part=new Mesh(new BoxGeometry(.2,.2,.2))
  part.position.set(2,-4.85,-4)
  part.castShadow=true
  station.add(part)
  station.updateMatrixWorld()
  levels.install(station) // also available if no reduced indices were loaded
  const renderer={getRenderTarget:()=>null,getDrawingBufferSize:(size:Vector2)=>size.set(1080,720)} as WebGLRenderer
  const camera=new PerspectiveCamera(65,1.5,.046,500)
  camera.position.set(2,-4.85,3)
  camera.updateMatrixWorld()
  levels.view(renderer,camera,false)
  assert.ok(!part.layers.test(camera.layers))
  assert.ok(part.castShadow&&part.layers.isEnabled(castSections))
  levels.view(renderer,camera,true)
  assert.ok(part.layers.test(camera.layers))
  levels.view(renderer,camera,false)
  assert.ok(!part.layers.test(camera.layers))
  camera.position.set(6.5,-4.85,-3)
  camera.lookAt(part.position)
  camera.updateMatrixWorld()
  levels.view(renderer,camera,false)
  assert.ok(part.layers.test(camera.layers))
})

test('look past an end or clip the wall and the hidden parts are eligible again',()=>{
  const cover=new ShellOcclusion(),camera=new PerspectiveCamera(65,1,.046,500)
  const box=(x:number,z:number)=>new Box3().setFromCenterAndSize(new Vector3(x,-4.85,z),new Vector3(.25,.25,.25))
  const view=(x:number,z:number,aim:number,near=.046)=>{
    camera.position.set(x,-4.85,z)
    camera.near=near
    camera.lookAt(aim,-4.85,-4)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    return cover.view(camera,camera.projectionMatrix,camera.position)
  }
  const through=view(2,3,2)
  assert.ok(through&&through.hidden(box(2,-4)))
  assert.ok(!through.hidden(box(2,2.4)))
  assert.ok(!view(2,3,2,2)?.hidden(box(2,-4)))
  assert.ok(!view(2,1.9,2)?.hidden(box(2,-4)))
  assert.ok(!view(6.5,3,6.5)?.hidden(box(6.5,-4)))
  assert.ok(view(-3,6,3)?.hidden(box(3,-4)))
})
