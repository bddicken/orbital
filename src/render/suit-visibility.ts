import {Box3,Frustum,Matrix4,SkinnedMesh,Vector3,type Mesh} from 'three'
import {MirrorLens} from './mirror-lens'

// The pressure suit is one skin per material. Most of the fabric lies
// below the helmet's field of view, but a tucked knee, a bent elbow or
// the chest unit can enter it. Trim only the two ends of the index list
// so the same GPU buffers, triangle order and single draw still work.
const block=128*3,group=16
// Moving the first index by even a single block can slightly change
// interpolation on WebGPU at the edges of folds. Keep the first index
// stable through small head movements. The tail can move freely.
const prefix=8*group*block
interface Bound {bone:number;box:Box3}
interface Part {start:number;end:number;bounds:Bound[]}
const tmp=new Box3(),box=new Box3(),view=new Frustum(),fromSkin=new Matrix4()

function ranges(mesh:Mesh){
  const {index,attributes:{position,skinIndex,skinWeight}}=mesh.geometry
  const skin=mesh instanceof SkinnedMesh
  const morph=mesh.geometry.morphAttributes.position
  if(!index)return
  if(skin){
    if(!skinWeight||!skinIndex||mesh.morphTargetInfluences)return
  }else if(!mesh.geometry.morphTargetsRelative||!morph||morph.length!==4)return
  const parts:Part[]=[]
  const used=new Uint32Array(position.count),v=new Vector3()
  const pad=new Vector3(),pose=new Vector3()
  const make=(start:number,end:number):Part=>({start,end,bounds:[]})
  const forBone=(part:Part,bone:number)=>{
    let item=part.bounds.find(b=>b.bone===bone)
    if(!item)part.bounds.push(item={bone,box:new Box3()})
    return item.box
  }
  for(let start=0;start<index.count;start+=block){
    const part=make(start,Math.min(start+block,index.count))
    for(let i=start;i<part.end;i++){
      const vertex=index.getX(i)
      if(used[vertex]===start+1)continue
      used[vertex]=start+1
      v.fromBufferAttribute(position,vertex)
      if(!skin){
        // The open hand and the first three shapes form a convex blend.
        // Rail pressure is an independent signed displacement on top.
        const bounds=forBone(part,0)
        pad.fromBufferAttribute(morph![3],vertex)
        for(let i=-1;i<3;i++){
          if(i<0)pose.copy(v)
          else pose.fromBufferAttribute(morph![i],vertex).add(v)
          bounds.expandByPoint(pose.add(pad))
          bounds.expandByPoint(pose.addScaledVector(pad,-2))
        }
        continue
      }
      let total=0
      for(let k=0;k<4;k++){
        const weight=skinWeight.getComponent(vertex,k)
        if(!weight)continue
        if(weight<0)return
        total+=weight
        forBone(part,skinIndex.getComponent(vertex,k)).expandByPoint(v)
      }
      if(Math.abs(1-total)>1e-6)return
    }
    parts.push(part)
  }
  // Most poses can reject everything up to the sleeves in large steps.
  const groups:Part[]=[]
  for(let i=0;i<parts.length;i+=group){
    const part=make(i,Math.min(parts.length,i+group))
    for(let j=i;j<part.end;j++)for(const {bone,box} of parts[j].bounds)forBone(part,bone).union(box)
    groups.push(part)
  }
  return {parts,groups}
}

export function trimSuit(mesh:Mesh){
  const runs=ranges(mesh)
  if(!runs)return
  const {parts,groups}=runs,{geometry:g}=mesh
  const skin=mesh instanceof SkinnedMesh?mesh:undefined
  const poses=skin?.skeleton.bones.map(()=>new Matrix4())??[]
  const before=mesh.onBeforeRender,after=mesh.onAfterRender
  const full=g.index,normal=g.drawRange,range={start:0,count:0}
  function visible(part:Part){
    if(!skin)return view.intersectsBox(part.bounds[0].box)
    // A skinned vertex is a convex combination of the positions given
    // by its influencing bones. The union in camera space bounds it even
    // when neither bone's individual box intersects the frustum.
    box.makeEmpty()
    for(const {bone,box:local} of part.bounds)box.union(tmp.copy(local).applyMatrix4(poses[bone]))
    return view.intersectsBox(box.expandByScalar(.001))
  }
  function edge(reverse:boolean){
    const n=groups.length
    for(let i=0;i<n;i++){
      const batch=groups[reverse?n-1-i:i]
      if(!visible(batch))continue
      for(let j=0;j<batch.end-batch.start;j++){
        const part=parts[reverse?batch.end-1-j:batch.start+j]
        if(visible(part))return reverse?part.end:part.start
      }
    }
    return -1
  }
  mesh.onBeforeRender=function(renderer,scene,camera,geometry,material,draw){
    before.call(this,renderer,scene,camera,geometry,material,draw)
    // Local and solar shadows still see the body outside the camera.
    // A reduced index has its own order, so leave that draw intact too.
    if(material.type==='MeshDepthMaterial'||camera.projectionMatrix.elements[15]!==0||
      g.index!==full||g.drawRange!==normal||normal.start||normal.count<full!.count)return
    fromSkin.multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld)
    if(skin){
      view.setFromProjectionMatrix(camera.projectionMatrix,camera.coordinateSystem,camera.reversedDepth)
      fromSkin.multiply(skin.bindMatrixInverse)
      const {skeleton}=skin
      for(let i=0;i<poses.length;i++)poses[i].multiplyMatrices(fromSkin,skeleton.bones[i].matrixWorld)
        .multiply(skeleton.boneInverses[i]).multiply(skin.bindMatrix)
    }else view.setFromProjectionMatrix(fromSkin.premultiply(camera.projectionMatrix),camera.coordinateSystem,camera.reversedDepth)
    const start=edge(false)
    range.start=camera instanceof MirrorLens?Math.max(0,start):Math.floor(Math.max(0,start)/prefix)*prefix
    range.count=start<0?0:edge(true)-range.start
    g.drawRange=range
  }
  mesh.onAfterRender=function(renderer,scene,camera,geometry,material,draw){
    if(g.drawRange===range)g.drawRange=normal
    after.call(this,renderer,scene,camera,geometry,material,draw)
  }
}
