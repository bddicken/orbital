import type {Primitive} from '@gltf-transform/core'
import {MeshoptSimplifier} from 'meshoptimizer'
import {Build} from './mesh'

// A view through one or more pressure hatches can reach well beyond
// the resident rooms. Reduce the actual flight geometry there, keeping
// three-dimensional wall silhouettes, deck openings and light strips.
// This mesh never enters a collision tree or handles a click.
export function distantModel(primitives:Primitive[]){
  const model=new Build()
  for(const p of primitives){
    const name=p.getMaterial()!.getName()
    if(['window','screen','instrumentGlass','optical','film','oil'].includes(name))continue
    const idx=p.getIndices()!.getArray()! as Uint32Array
    const points=p.getAttribute('POSITION')!.getArray()! as Float32Array
    const normals=p.getAttribute('NORMAL')!.getArray()!
    const colors=p.getAttribute('COLOR_0')!.getArray()!
    const sample=p.getAttribute('_IRRADIANCE')
    const light=sample?.getArray()
    const stride=sample?.getElementSize()??3
    const printed=name==='print'
    const tex=printed||name==='lamp'?p.getAttribute('TEXCOORD_0')!.getArray():undefined
    // Large warning placards, module names and ID tags help the pilot
    // read a corridor through a hatch. Keep their original planar faces.
    const [faces]=printed?[idx]:MeshoptSimplifier.simplify(idx,points,3,0,
      name==='lamp'?.018:name==='metal'||name==='braid'?.026:.033,['Prune','Permissive','ErrorAbsolute'])
    if(!faces.length)continue
    const remap=new Int32Array(points.length/3).fill(-1)
    const target=printed?'print':name==='lamp'?'lamp':name==='metal'||name==='machined'||name==='braid'?'metal':'paint'
    let b=model.batches.get(target)
    for(let j=0;j<faces.length;j++){
      const src=faces[j]
      if(printed&&j%3===0){
        const a=src*3,c=3*faces[j+1],d=3*faces[j+2]
        const x=points[a]-points[c],y=points[a+1]-points[c+1],z=points[a+2]-points[c+2]
        const u=points[a]-points[d],v=points[a+1]-points[d+1],w=points[a+2]-points[d+2]
        if(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)<.0051){j+=2;continue}
      }
      b??=model.batch(target)
      if(remap[src]===-1){
        remap[src]=b.positions.length/3
        const i=3*src
        b.positions.push(points[i],points[i+1],points[i+2])
        b.normals.push(normals[i],normals[i+1],normals[i+2])
        for(let c=i;c<i+3;c++){
          const incoming=light?Math.min(1,.107+1.54*(light[src*stride+c-i]/127.5)**2):1
          b.colors.push(colors[c]*incoming)
        }
        if(tex)b.uv.push(tex[src*2],tex[src*2+1])
      }
      b.indices.push(remap[src])
    }
  }
  return model
}
