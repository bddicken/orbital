import {
  BufferAttribute,DynamicDrawUsage,Mesh,type BufferGeometry,type InterleavedBufferAttribute,type Object3D,
} from 'three'
import {geometryBuffers,releaseBuffers} from '../render/cabin-buffers'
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
// Cabin GLBs already store normalized bytes. Avoid converting millions
// of channels to floats and back on the frame a streamed room arrives.
function packed(source:Attribute){
  if(!source.normalized||!(source.array instanceof Uint8Array))return
  const {array}=source
  return 'data' in source?{array,stride:source.data.stride,offset:source.offset}:
    {array,stride:source.itemSize,offset:0}
}
function colors(data:Uint8Array,stride:number,source:Attribute,index?:Uint32Array,alpha=0){
  const bytes=packed(source)
  if(bytes&&!index&&stride===bytes.stride&&bytes.offset===0){
    data.set(bytes.array.subarray(0,data.length))
  }else if(bytes){
    const {array,offset,stride:step}=bytes
    for(let i=0,k=0;k<data.length;i++,k+=stride){
      const j=offset+(index?index[i]:i)*step
      data[k]=array[j]
      data[k+1]=array[j+1]
      data[k+2]=array[j+2]
    }
  }else{
    for(let i=0,k=0;k<data.length;i++,k+=stride){
      const vertex=index?index[i]:i
      data[k]=Math.round(255*source.getX(vertex))
      data[k+1]=Math.round(255*source.getY(vertex))
      data[k+2]=Math.round(255*source.getZ(vertex))
    }
  }
  if(stride===4)for(let k=3;k<data.length;k+=4)data[k]=alpha
}
function dynamic(g:BufferGeometry,{field,rest}:Pair){
  const stride=field==='_irradiance'&&rest.itemSize===4?4:3
  const pixels=new Uint8Array(stride*rest.count)
  colors(pixels,stride,rest,undefined,255)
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
    colors(b,color.itemSize,pair.up)
    return {a,b,color,pixels}
  })
  if(!channels.length)return
  let previous=0
  return (t:number)=>{
    if(previous===t)return
    previous=t
    for(const {a,b,pixels,color} of channels){
      for(let i=0;i<pixels.length;i++)pixels[i]=Math.round(a[i]+t*(b[i]-a[i]))
      color.needsUpdate=true
    }
  }
}

// Fixed equipment can share a draw while reacting to different doors.
// Alpha identifies the cover shielding each affected vertex.
type Covers=Pick<Mechanism,'onLight'|'backingLight'>[]
export function* lightSurfaces(root:Object3D,covers:Covers,retained=root){
  if(!covers.length)return
  const meshes:Mesh[]=[]
  root.traverse(o=>{
    if(o instanceof Mesh&&o.geometry.hasAttribute('color_1'))meshes.push(o)
  })
  // Each pair of baked poses is replaced by one live color field.
  // Free the old attributes once no door or rack still uses them.
  const original=geometryBuffers(root)
  for(const mesh of meshes){
    lightCompartment(mesh,covers)
    yield
  }
  releaseBuffers(original,retained)
}
export function lightCompartment(mesh:Mesh,covers:Covers){
  const g:BufferGeometry=mesh.geometry
  const pairs=fields(g)
  const up=pairs[0]?.up
  if(!up||up.itemSize!==4)return
  const lists=new Map<number,number[]>(),bytes=packed(up)
  for(let i=0;i<up.count;i++){
    const slot=(bytes?bytes.array[bytes.offset+i*bytes.stride+3]:Math.round(255*up.getW(i)))-1
    // Zero is the common case. Avoid a named lookup for "-1" on
    // every vertex outside a compartment.
    if(slot<0||!covers[slot])continue
    let list=lists.get(slot)
    if(!list)lists.set(slot,list=[])
    list.push(i)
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
      }
      colors(open,stride,up,index)
      return {pixels,color,shut,open,stride}
    })
    let previous=0
    const cover=covers[owner]
    release.push(cover.onLight(t=>{
      if(previous===t)return
      previous=t
      // RGB is the vertex estimate. Alpha always tracks physical travel
      // so the surface maps can select the actual angle of the hinge.
      const exposure=cover.backingLight?.(t)??t
      for(const {pixels,color,shut,open,stride} of channels){
        for(let i=0;i<index.length;i++){
          const offset=stride*i,to=index[i]*stride
          for(let c=0;c<stride;c++){
            const k=offset+c
            pixels[to+c]=Math.round(shut[k]+(open[k]-shut[k])*(c===3?t:exposure))
          }
        }
        for(let i=0;i<runs.length;i+=2)color.addUpdateRange(runs[i]*stride,runs[i+1]*stride)
        color.needsUpdate=true
      }
    }))
  }
  // A streamed bay can disappear while its door remains mounted.
  g.addEventListener('dispose',event=>{
    if('contextLost' in event)return
    for(const unsubscribe of release)unsubscribe()
  })
}
