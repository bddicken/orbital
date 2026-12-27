import {MeshoptSimplifier as simplify} from 'meshoptimizer'

type Reduce=(indices:Uint32Array,locks:Uint8Array|null,target:number)=>[Uint32Array,number]

// Follow the same triangles with two different welds. A hard normal
// can split an index without splitting the painted surface. A UV cut
// belongs to one physical part but separates two regions of the atlas.
function components(remap:Uint32Array,indices:Uint32Array){
  const parent=remap.slice()
  function root(i:number){
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}
    return i
  }
  for(let i=0;i<indices.length;i+=3){
    const a=root(indices[i])
    parent[root(indices[i+1])]=a
    parent[root(indices[i+2])]=a
  }
  for(let i=0;i<parent.length;i++)parent[i]=root(i)
  return parent
}

// Attribute slots 0..2 hold normals, 3 and 4 hold unwrapped UVs.
export function textureSeams(pos:Float32Array,attrs:Float32Array,stride:number,triangles:Uint32Array){
  const weld=simplify.generatePositionRemap(pos,3)
  const coords=new Float32Array(pos.length)
  for(let i=0;i<weld.length;i++){
    coords[3*i]=weld[i]
    coords[3*i+1]=attrs[i*stride+3]
    coords[3*i+2]=attrs[i*stride+4]
  }
  const joint=simplify.generatePositionRemap(coords,3)
  const chart=components(joint,triangles)
  const piece=components(weld,triangles)
  // A cylindrical wrap can lead back to the same chart. Guard wide
  // jumps around that join even when every corner has the same ID.
  const seam=new Uint8Array(weld.length),wrap=new Uint8Array(weld.length)
  const next=new Int32Array(weld.length).fill(-1)
  for(let i=0;i<weld.length;i++){
    const first=weld[i]
    if(first===i)continue
    for(let j=first;j>=0;j=next[j]){
      if(chart[i]!==chart[j]){seam[first]=2;continue}
      if(joint[i]===joint[j])continue
      const du=attrs[i*stride+3]-attrs[j*stride+3],dv=attrs[i*stride+4]-attrs[j*stride+4]
      if(Math.max(Math.abs(du),Math.abs(dv))>1/16)wrap[first]=2
    }
    next[i]=next[first]
    next[first]=i
  }

  // A permissive collapse can carry one corner of a face across an
  // island boundary. Repair whole affected pieces, so a revised edge
  // cannot open a crack against its neighbour. Keep the first result
  // everywhere else. Protecting every UV on a rack of tiny fittings
  // up front would freeze most of the original triangles.
  return (source:Uint32Array,locks:Uint8Array|null,reduce:Reduce):[Uint32Array,number]=>{
    const kept:number[]=[]
    let maxError=0,target=source.length
    locks=locks?.slice()??new Uint8Array(weld.length)
    for(const i of source)locks[i]|=wrap[weld[i]]
    for(let pass=0;;pass++){
      const [index,error]=reduce(source,locks,target)
      maxError=Math.max(maxError,error)
      const affected=new Uint8Array(weld.length),near=new Uint8Array(weld.length)
      let clean=true
      for(let j=0;j<index.length;j+=3){
        const a=index[j],b=index[j+1],c=index[j+2]
        if(chart[a]===chart[b]&&chart[a]===chart[c])continue
        clean=false
        affected[piece[a]]=1
        near[weld[a]]=near[weld[b]]=near[weld[c]]=1
      }
      if(clean){
        if(!pass)return [index,error]
        const result=new Uint32Array(kept.length+index.length)
        result.set(kept)
        result.set(index,kept.length)
        return [result,maxError]
      }
      if(pass===2)throw Error('Reduction crossed a protected texture seam')
      target=0
      for(const i of index){
        if(affected[piece[i]])target++
        else kept.push(i)
      }
      source=source.filter(i=>affected[piece[i]])
      // First guard just the neighbouring cuts. On the remaining
      // pieces protect every boundary between charts. Keep bevels
      // within the same chart free. Bit 2 allows motion along the
      // seam and preserves hard locks on supports and cable runs.
      if(!pass)for(let j=0;j<source.length;j+=3){
        const a=weld[source[j]],b=weld[source[j+1]],c=weld[source[j+2]]
        if((near[a]|near[b]|near[c])&1){near[a]|=2;near[b]|=2;near[c]|=2}
      }
      for(const i of source)if(pass||near[weld[i]]&2)locks[i]|=seam[weld[i]]
    }
  }
}
