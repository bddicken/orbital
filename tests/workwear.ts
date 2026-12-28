import assert from 'node:assert/strict'
import {BufferGeometry,Float32BufferAttribute,Matrix4,Vector3,type Material} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import type {CrewRig} from '../src/crew/rig'
import {connections} from './attachments'

// Read the exported vertices, including quantized weights and any corrective
// folds. A rig can clear the station and still put a thigh through a shirt.
function garment(rig:CrewRig,name:string){
  const mesh=rig.meshes.find(m=>(m.material as Material).name===name)!
  const {position,uv}=mesh.geometry.attributes
  const vertices=new Float32BufferAttribute(new Float32Array(3*position.count),3)
  const indices=Array.from(mesh.geometry.index!.array)
  const geometry=new BufferGeometry().setAttribute('position',vertices).setIndex(indices)
  const point=new Vector3()
  let tree:MeshBVH
  return {position,uv,indices,vertices,update(){
    mesh.skeleton.update()
    for(let i=0;i<position.count;i++){
      mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld)
      vertices.setXYZ(i,point.x,point.y,point.z)
    }
    if(tree)tree.refit()
    else tree=new MeshBVH(geometry,{indirect:true})
    return tree
  }}
}

export function checkWorkwear(rig:CrewRig,tucked=false){
  const top=garment(rig,'polo'),pants=garment(rig,'trousers'),socks=garment(rig,'socks')
  const {indices,position,uv}=pants
  const identity=new Matrix4()
  // In the source pattern the last strip of both legs sampled a single
  // row of texels. Even the returned edge should have real texture area.
  let cuff=0
  for(let j=0;j<indices.length;j+=3){
    const a=indices[j],b=indices[j+1],c=indices[j+2]
    if(uv.getY(a)<.918)continue
    const area=(uv.getX(b)-uv.getX(a))*(uv.getY(c)-uv.getY(a))
      -(uv.getX(c)-uv.getX(a))*(uv.getY(b)-uv.getY(a))
    assert.ok(Math.abs(area)>1e-10,'collapsed trouser cuff')
    cuff++
  }
  assert.ok(cuff>0)
  let first=true
  return (label:string)=>{
    rig.model.updateMatrixWorld(true)
    const lap=pants.update(),shirt=top.update(),feet=socks.update()
    let sides=0
    const hit=lap.bvhcast(shirt,identity,{intersectsTriangles(a,b,i){
      if(!a.intersectsTriangle(b,undefined,true))return false
      // The tucked polo meets the return inside the belt. Contacts on
      // the exposed legs, or anywhere on an untucked polo, are visible.
      const v=indices[3*i]
      if(!tucked||uv.getY(v)>.14)return true
      sides|=1<<((position.getX(v)>0?1:0)+(position.getZ(v)>-.03?2:0))
      return false
    }})
    assert.ok(!hit,label+' trousers through polo')
    if(tucked)assert.equal(sides,15,label+' open waistband')
    assert.ok(!lap.bvhcast(feet,identity,{
      intersectsTriangles:(a,b)=>a.intersectsTriangle(b,undefined,true),
    }),label+' sock through cuff')
    if(first){
      const root=connections(Array.from(pants.vertices.array),indices)
      assert.equal(new Set(indices.map(root)).size,1,label+' detached cargo fitting')
      // The loop tape uses the separate, small island left of the legs.
      assert.ok(indices.some(i=>uv.getX(i)<.14),label+' missing loop tape')
      first=false
    }
  }
}
