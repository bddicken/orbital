import {
  BufferAttribute,DynamicDrawUsage,Mesh,type BufferGeometry,type InterleavedBufferAttribute,type Object3D,
} from 'three'
import type {Mechanism} from './mechanisms'

type Attribute=BufferAttribute|InterleavedBufferAttribute
interface Pair {
  rest:Attribute
  up:Attribute
  field:string
}
function fields(g:BufferGeometry){
  const pairs:Pair[]=[]
  const diffuse=g.hasAttribute('_irradiance')?'_irradiance':'color'
  for(const [field,other] of [[diffuse,'color_1'],['_powered','_powered_1']]){
    const rest=g.getAttribute(field),up=g.getAttribute(other)
    if(rest&&up&&rest.count===up.count)pairs.push({rest,up,field})
  }
  return pairs
}
function copy(data:Uint8Array,k:number,source:Attribute,vertex:number){
  data[k]=Math.round(255*source.getX(vertex))
  data[k+1]=Math.round(255*source.getY(vertex))
  data[k+2]=Math.round(255*source.getZ(vertex))
}
function dynamic(g:BufferGeometry,{field,rest}:Pair){
  const stride=field==='_irradiance'&&rest.itemSize===4?4:3
  const pixels=new Uint8Array(stride*rest.count)
  for(let i=0;i<rest.count;i++){
    copy(pixels,i*stride,rest,i)
    if(stride===4)pixels[i*stride+3]=255
  }
  const color=new BufferAttribute(pixels,stride,true).setUsage(DynamicDrawUsage)
  g.setAttribute(field,color)
  g.deleteAttribute(field==='_powered'?'_powered_1':'color_1')
  return {pixels,color,stride}
}

// The moving object carries both solved poses. An optional second
// channel records the fraction powered by independent equipment.
export function openingLight(mesh:Mesh){
  const g=mesh.geometry
  const channels=fields(g).map(pair=>{
    const {color,pixels}=dynamic(g,pair)
    const a=pixels.slice(),b=new Uint8Array(a.length)
    for(let i=0;i<pair.up.count;i++)copy(b,color.itemSize*i,pair.up,i)
    return {a,b,color,pixels}
  })
  if(!channels.length)return
  return (t:number)=>{
    for(const {a,b,pixels,color} of channels){
      for(let i=0;i<pixels.length;i++)pixels[i]=Math.round(a[i]+t*(b[i]-a[i]))
      color.needsUpdate=true
    }
  }
}

// Fixed equipment can share a draw while reacting to different doors.
// Alpha identifies the cover shielding each affected vertex.
export function lightCompartment(root:Object3D,covers:Pick<Mechanism,'onLight'>[]){
  if(!covers.length)return
  root.traverse(o=>{
    if(!(o instanceof Mesh))return
    const g=o.geometry
    const pairs=fields(g)
    const up=pairs[0]?.up
    if(!up||up.itemSize!==4)return
    const lists=new Map<number,number[]>()
    for(let i=0;i<up.count;i++){
      const slot=Math.round(255*up.getW(i))-1
      if(!covers[slot])continue
      if(!lists.has(slot))lists.set(slot,[])
      lists.get(slot)!.push(i)
    }
    if(!lists.size)return
    const fieldsByPose=pairs.map(pair=>({...dynamic(g,pair),up:pair.up}))
    const release:(()=>void)[]=[]
    for(const [owner,vertices] of lists){
      const index=Uint32Array.from(vertices)
      let start=index[0]
      const runs:number[]=[]
      // Combine nearby ranges to limit uploads while the door moves.
      for(let i=1;i<index.length;i++){
        if(index[i]-index[i-1]>6144){
          runs.push(start,index[i-1]+1-start)
          start=index[i]
        }
      }
      runs.push(start,index[index.length-1]+1-start)
      const channels=fieldsByPose.map(({pixels,color,up,stride})=>{
        const shut=new Uint8Array(stride*index.length),open=new Uint8Array(shut.length)
        for(let i=0;i<index.length;i++){
          const k=i*stride,at=index[i]*stride
          for(let c=0;c<stride;c++)shut[k+c]=pixels[at+c]
          copy(open,k,up,vertices[i])
        }
        return {pixels,color,shut,open,stride}
      })
      let previous=0
      release.push(covers[owner].onLight(t=>{
        if(previous===t)return
        previous=t
        for(const {pixels,color,shut,open,stride} of channels){
          for(let i=0;i<index.length;i++){
            const offset=stride*i,to=index[i]*stride
            for(let c=0;c<stride;c++){
              const k=offset+c
              pixels[to+c]=Math.round(shut[k]+(open[k]-shut[k])*t)
            }
          }
          for(let i=0;i<runs.length;i+=2)color.addUpdateRange(runs[i]*stride,runs[i+1]*stride)
          color.needsUpdate=true
        }
      }))
    }
    // A streamed bay can disappear while its door remains mounted.
    g.addEventListener('dispose',()=>{for(const unsubscribe of release)unsubscribe()})
  })
}
