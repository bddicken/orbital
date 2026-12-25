import {InstancedMesh,Frustum,Matrix4,Sphere,type Camera} from 'three'

// Close-up geometry reserves enough space for an entire bank of parts.
// Only the currently visible prefix has new transforms. Replace pending
// ranges too, as the previous frame may have culled this bank completely.
export function updateInstances(parts:InstancedMesh){
  const matrices=parts.instanceMatrix
  matrices.clearUpdateRanges()
  parts.visible=parts.count>0
  if(!parts.visible)return
  matrices.addUpdateRange(0,parts.count*matrices.itemSize)
  matrices.needsUpdate=true
  parts.computeBoundingSphere()
}

// Partition visible transforms before WebGLObjects uploads them. Only the
// colour draw consumes the shorter prefix. Both shadow passes keep all
// the surrounding casters, including objects behind the camera.
const pose=new Matrix4(),space=new Matrix4(),clip=new Matrix4()
const sphere=new Sphere(),frustum=new Frustum()

export class InstanceView {
  private groups:{mesh:InstancedMesh;limit:number;full:number}[]=[]
  add(mesh:InstancedMesh){
    const group={mesh,limit:Infinity,full:0}
    mesh.onBeforeRender=()=>{
      group.full=mesh.count
      mesh.count=Math.min(mesh.count,group.limit)
    }
    mesh.onAfterRender=()=>{mesh.count=group.full}
    this.groups.push(group)
  }
  view(camera:Camera,depth:boolean,projection=camera.projectionMatrix){
    clip.multiplyMatrices(projection,camera.matrixWorldInverse)
    for(const group of this.groups){
      const {mesh}=group
      group.limit=Infinity
      if(depth||!mesh.visible||mesh.count<3)continue
      frustum.setFromProjectionMatrix(space.multiplyMatrices(clip,mesh.matrixWorld),
        camera.coordinateSystem,camera.reversedDepth)
      if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere()
      const local=mesh.geometry.boundingSphere!
      const matrix=mesh.instanceMatrix
      let visible=0,changed=false
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,pose)
        if(!frustum.intersectsSphere(sphere.copy(local).applyMatrix4(pose)))continue
        // Swap with the first rejected transform. With a stationary
        // camera the prefix is already correct and nothing is uploaded.
        if(i!==visible){
          matrix.array.copyWithin(i*16,visible*16,visible*16+16)
          mesh.setMatrixAt(visible,pose)
          changed=true
        }
        visible++
      }
      group.limit=visible
      if(changed){
        matrix.clearUpdateRanges()
        matrix.addUpdateRange(0,mesh.count*16)
        matrix.needsUpdate=true
      }
    }
  }
}
