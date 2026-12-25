import {Ray,Triangle,Vector3} from 'three'
import {components} from '../islands.mjs'

// Keep the original artwork, UVs and tessellation. Some of the labels
// touch the skin after position quantization. The two on Tranquility's
// end cone are nearly 17 mm inside it even in the uncompressed assembly.
export function fitPlacards(prim,id){
  if((id!==316&&id!==319)||prim.getMaterial()?.getName()!=='Node 2_3')return
  const pos=prim.getAttribute('POSITION').getArray()
  const parts=Array.from(components(prim))
  const count=id===316?5:4
  const shell=parts.at(-1).vertices
  if(parts.length!==count+10||shell.length!==2007*3)throw Error('Unexpected node shell '+id)
  const vertex=i=>new Vector3().fromArray(pos,3*i)
  const hull=[]
  for(let i=0;i<shell.length;i+=3){
    hull.push(new Triangle(vertex(shell[i]),vertex(shell[i+1]),vertex(shell[i+2])))
  }
  const ray=new Ray(),hit=new Vector3(),normal=new Vector3()
  for(const {vertices} of parts.slice(0,count)){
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
