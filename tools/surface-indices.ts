// Hardware is drawn double-sided. Quantizing a bevel or collapsing a box
// can leave both faces at the same depth, often with different UVs or AO.
// Work on the final positions, independently for each rigid material draw.
import {mask} from './hardware-mask'
import {coveredFaces} from './covered-faces'
import {compactPrimitive,dedup,prune} from '@gltf-transform/functions'
import {PropertyType,type Document,type Mesh} from '@gltf-transform/core'
import {MeshoptSimplifier as simplify} from 'meshoptimizer'
import {Vector3} from 'three'

// A long sheet can fold back on itself at a crease, with two corners
// identical and a millimetre or less between the two remaining tips.
// Close just those tips before matching faces. A narrow triangle alone
// is never evidence that any of its vertices can be merged.
export function closeFolds(pos:Float32Array,index:Uint32Array,pin?:Uint8Array){
  const weld=simplify.generatePositionRemap(pos,3),tips=new Map<number,number>()
  const replace=new Map<number,number>()
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),d=new Vector3()
  for(let i=0;i<index.length;i+=3){
    for(let j=i;j<i+3;j++){
      const x=weld[index[j]],y=weld[index[j===i+2?i:j+1]],z=weld[index[j===i?i+2:j-1]]
      if(x===y||x===z||y===z)continue
      const key=Math.min(x,y)*weld.length+Math.max(x,y),k=tips.get(key)
      if(k===undefined){tips.set(key,z);continue}
      if(k===z||pin?.[k]||pin?.[z]||replace.has(k)||replace.has(z))continue
      c.fromArray(pos,3*z)
      d.fromArray(pos,3*k)
      const distance=c.distanceToSquared(d)
      if(distance>.0015**2)continue
      a.fromArray(pos,3*x)
      b.fromArray(pos,3*y).sub(a)
      if(c.sub(a).cross(b).lengthSq()<Math.max(100*distance*b.lengthSq(),1e-8))continue
      replace.set(z,k)
      replace.set(k,k)
    }
  }
  for(let i=0;i<weld.length;i++){
    const to=replace.get(weld[i])
    if(to!==undefined)a.fromArray(pos,to*3).toArray(pos,3*i)
  }
}

export function surfaces(pos:Float32Array,visibility?:(vertex:number)=>number,cut?:{solid:(a:number,b:number,c:number)=>boolean,match:(a:number,b:number)=>boolean},step?:number){
  const weld=simplify.generatePositionRemap(pos,3)
  const a=new Vector3(),b=new Vector3(),c=new Vector3()
  const normal=new Vector3()
  return (index:Uint32Array,depth:number)=>{
    const solid=(i:number)=>!cut||cut.solid(index[i],index[i+1],index[i+2])
    const light=(i:number)=>(solid(i)?4:0)+(visibility?visibility(index[i])+visibility(index[i+1])+visibility(index[i+2]):0)
    const cross=(i:number)=>{
      a.fromArray(pos,3*index[i])
      b.fromArray(pos,3*index[i+1])
      c.fromArray(pos,3*index[i+2])
      return b.sub(a).cross(c.sub(a))
    }
    // Match unordered position triples, even across a split in normals
    // or texture coordinates. Prefer the side exposed to the sky. Ties
    // keep the last face, as in the original less-or-equal depth test.
    const faces=new Map<string,number>()
    const drop=new Uint8Array(index.length/3)
    for(let i=0;i<index.length;i+=3){
      const x=weld[index[i]],y=weld[index[i+1]],z=weld[index[i+2]]
      if(x===y||y===z||z===x||!cross(i).lengthSq()){
        drop[i/3]=1
        continue
      }
      const lo=Math.min(x,y,z),hi=Math.max(x,y,z)
      const key=lo+','+(x+y+z-lo-hi)+','+hi
      const other=faces.get(key)
      if(other!==undefined){
        if(cut&&!solid(i)&&!solid(other)){
          let matching=true
          for(let j=i;j<i+3;j++){
            let k=other
            while(weld[index[j]]!==weld[index[k]])k++
            if(!cut.match(index[j],index[k]))matching=false
          }
          if(!matching)continue
        }
        if(light(other)>light(i)){drop[i/3]=1;continue}
        drop[other/3]=1
      }
      faces.set(key,i)
    }
    // A flattened support can have a different diagonal on each side.
    // Find entire connected pieces so a coplanar patch on a live shell
    // can never be mistaken for a pair of sheets.
    const parent=weld.slice()
    function root(i:number){
      while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}
      return i
    }
    for(let i=0;i<index.length;i+=3)if(!drop[i/3]){
      const r=root(index[i])
      parent[root(index[i+1])]=parent[root(index[i+2])]=r
    }
    const pieces=new Map<number,number[]>()
    for(let i=0;i<index.length;i+=3)if(!drop[i/3]){
      const key=root(index[i])
      const part=pieces.get(key)
      if(part)part.push(i)
      else pieces.set(key,[i])
    }
    pieces:for(const part of pieces.values()){
      if(part.length<4)continue
      let largest=0,offset=0
      for(const i of part){
        const n=cross(i),area=n.lengthSq()
        if(area>largest){
          normal.copy(n).normalize()
          offset=normal.dot(a)
          largest=area
        }
      }
      for(const i of part)for(let j=i;j<i+3;j++)
        if(Math.abs(normal.dot(a.fromArray(pos,3*index[j]))-offset)>depth)continue pieces
      // Require a closed, consistently wound surface. Every directed
      // edge must have its return, including diagonal and internal edges.
      // The two sets of projected faces then cover the same footprint.
      const edges=new Set<number>()
      let balance=0
      for(const i of part){
        const n=cross(i),area=n.dot(normal)
        if(Math.abs(area)<.99*n.length())continue pieces
        balance+=area*light(i)
        for(let j=i;j<i+3;j++){
          const x=weld[index[j]],y=weld[index[j===i+2?i:j+1]]
          const key=x*weld.length+y
          if(edges.has(key))continue pieces
          if(!edges.delete(y*weld.length+x))edges.add(key)
        }
      }
      if(edges.size)continue
      const discard=(i:number)=>(cross(i).dot(normal)<0)===(balance>=0)
      if(cut&&part.some(i=>!discard(i)&&!solid(i)))continue
      for(const i of part)if(discard(i))drop[i/3]=1
    }
    if(visibility)coveredFaces(pos,index,drop,light,.000003,solid,step)
    return drop.includes(1)?index.filter((_,j)=>!drop[Math.floor(j/3)]):index
  }
}

// Run after meshopt's quantization. Keep the order of all surviving
// triangles. Compact their attributes together in first-use order so a
// discarded face does not break meshopt's sequential index prediction.
export async function cleanSurfaces(doc:Document){
  await simplify.ready
  const scales=new Map<Mesh,number>()
  for(const node of doc.getRoot().listNodes()){
    const mesh=node.getMesh()
    if(mesh)scales.set(mesh,Math.max(scales.get(mesh)??0,...node.getWorldScale().map(Math.abs)))
  }
  for(const [mesh,scale] of scales)for(const p of mesh.listPrimitives()){
    const material=p.getMaterial()?.getName()??''
    if(material==='exterior-glazing')continue
    const index=p.getIndices()!
    const position=p.getAttribute('POSITION')!
    const pos=new Float32Array(3*position.getCount()),xyz:number[]=[]
    for(let i=0;i<position.getCount();i++){
      position.getElement(i,xyz)
      for(let k=0;k<3;k++)pos[3*i+k]=xyz[k]*scale
    }
    const ao=p.getAttribute('_VISIBILITY')
    const color=p.getMaterial()?.getName()==='EVA fittings'?p.getAttribute('COLOR_0'):null
    const rgba:number[]=[]
    const light=ao?(i:number)=>ao.getScalar(i):color?(i:number)=>color.getElement(i,rgba)[3]:undefined
    const raw=index.getArray()!
    const shift=['MLI.Generic','Truss','ELC_Base'].includes(material)&&position.getArray() instanceof Int16Array
    const source=new Uint32Array(raw)
    if(shift&&material==='MLI.Generic')closeFolds(pos,source)
    const reduced=surfaces(pos,light,await mask(p),shift?scale/32767:undefined)(source,.00045)
    if(shift)for(let i=0;i<position.getCount();i++){
      for(let k=0;k<3;k++)xyz[k]=pos[3*i+k]/scale
      position.setElement(i,xyz)
    }
    if(reduced.length!==raw.length){
      const copy=raw.slice(0,reduced.length)
      copy.set(reduced)
      p.setIndices(index.clone().setArray(copy))
      compactPrimitive(p)
    }
  }
  // Material names select distinct shaders even when factors coincide.
  await doc.transform(prune({keepAttributes:true}),dedup({propertyTypes:[PropertyType.ACCESSOR]}))
}
