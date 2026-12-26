import {BufferGeometry,Float32BufferAttribute,Matrix4} from 'three'
import {MeshBVH} from 'three-mesh-bvh'

// Work on the shipped meshes. A close bounding box alone cannot
// establish contact between a bracket and the part it supports.
export function connections(positions:number[],indices:number[]){
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(positions,3))
  g.setIndex(indices)
  const tree=new MeshBVH(g,{indirect:true})
  const parent=Uint32Array.from({length:positions.length/3},(_,i)=>i)
  function root(i:number){
    while(i!==parent[i]){parent[i]=parent[parent[i]];i=parent[i]}
    return i
  }
  // A continuous surface shares indices. At a change of material or
  // a mechanical joint, a shared edge or a real intersection suffices.
  for(let i=0;i<indices.length;i+=3){
    const r=root(indices[i])
    parent[root(indices[i+1])]=r
    parent[root(indices[i+2])]=r
  }
  tree.bvhcast(tree,new Matrix4(),{
    intersectsTriangles(a,b,i,j){
      const x=root(indices[i*3]),y=root(indices[j*3])
      if(x!==y&&a.intersectsTriangle(b,undefined,true))parent[y]=x
      return false
    },
  })
  g.dispose()
  return root
}
