import {Ray,Triangle,Vector3} from 'three'
import {components} from '../islands.mjs'

// Matching reference components, before the material batches are merged.
// A decal can straddle a facet break, so move individual vertices rather
// than pushing the whole label out from a single plane.
const placards=new Map([
  // element, material, island count, supporting shell and decal islands
  [19,['Columbus',20,19,[8,9,10,11,12]]],
  [240,['JEM_PM',11,1,[2,3]]],
  [316,['Node 2_3',15,14,[0,1,2,3,4]]],
  [319,['Node 2_3',14,13,[0,1,2,3]]],
  [348,['PMM',11,2,[0,1]]],
  [571,['Zarya',109,38,[0,1,3,4,5,9,10,11,12]]],
])

export function fitPlacards(prim,id){
  const layout=placards.get(id)
  if(!layout||prim.getMaterial()?.getName()!==layout[0])return
  const [,count,base,labels]=layout
  const pos=prim.getAttribute('POSITION').getArray()
  const parts=Array.from(components(prim))
  if(parts.length!==count)throw Error('Unexpected placard assembly '+id)
  const shell=parts[base].vertices
  const vertex=i=>new Vector3().fromArray(pos,3*i)
  const hull=[]
  for(let i=0;i<shell.length;i+=3){
    hull.push(new Triangle(vertex(shell[i]),vertex(shell[i+1]),vertex(shell[i+2])))
  }
  const ray=new Ray(),hit=new Vector3(),normal=new Vector3()
  for(const index of labels){
    const {vertices}=parts[index]
    // Use a common projection direction across UV seams. Follow the
    // actual triangular panels, including the breaks in the taper.
    normal.setScalar(0)
    for(let i=0;i<vertices.length;i+=3){
      const a=vertex(vertices[i])
      normal.add(vertex(vertices[i+1]).sub(a).cross(vertex(vertices[i+2]).sub(a)))
    }
    ray.direction.copy(normal.normalize()).negate()
    for(const i of new Set(vertices)){
      ray.origin.fromArray(pos,3*i).addScaledVector(normal,.05)
      let nearest=Infinity
      for(const {a,b,c} of hull){
        if(ray.intersectTriangle(a,b,c,true,hit))nearest=Math.min(nearest,hit.distanceTo(ray.origin))
      }
      if(Math.abs(nearest-.05)>.022)throw Error('Unseated placard on '+id)
      // Allow for both quantized surfaces and for the chord of a decal
      // spanning the join between two adjacent plates.
      ray.at(nearest-.0023,hit).toArray(pos,3*i)
    }
  }
}
