import {BufferAttribute,type BufferGeometry} from 'three'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {meshKey} from './levels'
import {inflatedResponse} from '../raster'

// Deviation allowed at each reduction, in metres. A pixel at the far end
// of a lab is about eight millimetres, and one across a node about three.
export const levelTolerances=[.0012,.003,.0075] as const
// Sections smaller than this are not worth a second triangle list.
export const minLevelIndices=360

/** For every mesh, by its key, one row for each draw section in order.
 * A row holds four numbers for each reduction: the tier, the number of
 * indices, their packed size in bytes and the deviation in micrometres.
 * A section that gains little from a reduction carries a copy of the
 * finer list there, with that list's deviation, or none for the whole
 * section. The packed indices follow the header in the same order. */
export interface CabinLevelManifest {
  version:1
  tolerances:number[]
  meshes:Record<string,number[][]>
}
export interface SectionLevel {start:number;count:number;error:number}
/** Alternate triangle lists of one mesh. Each tier is one index buffer
 * with its sections laid end to end, so that neighbours at the same
 * reduction still merge into a single draw. */
export interface MeshLevels {
  tiers:BufferAttribute[]
  /** By section, then by tier. Absent where a section keeps a finer one. */
  sections:(SectionLevel|undefined)[][]
  bytes:number
}

/** The reductions baked beside a cabin GLB. Nothing where the file is
 * missing or unreadable: the room is complete without it. */
export async function cabinLevels(model:string){
  try{
    const url=model.replace(/\.glb(?=\?|$)/,'.levels.bin')
    const response=await fetch(url+(url.includes('?')?'&':'?')+'levels=2')
    if(!response.ok)return
    const [data]=await Promise.all([inflatedResponse(response),MeshoptDecoder.ready])
    const levels=new CabinLevels()
    if(levels.read(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)))return levels
  }catch{/* Optional. */}
}

export class CabinLevels {
  private manifest?:CabinLevelManifest
  private offsets=new Map<string,number>()
  private data?:Uint8Array
  /** False for a missing or damaged file. The room then draws in full. */
  read(buffer:ArrayBufferLike){
    try{
      if(buffer.byteLength<4)return false
      const length=new DataView(buffer).getUint32(0,true)
      if(length>buffer.byteLength-4)return false
      const manifest:CabinLevelManifest=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length)))
      if(manifest.version!==1||!manifest.meshes)return false
      const payload=new Uint8Array(buffer,4+length)
      let cursor=0
      for(const [key,rows] of Object.entries(manifest.meshes)){
        this.offsets.set(key,cursor)
        for(const row of rows){
          if(row.length%4)return false
          for(let i=0;i<row.length;i+=4){
            const [tier,count,bytes,error]=row.slice(i,i+4)
            if(!(tier>=0&&tier<8)||count<=0||count%3||bytes<=0||error<0)return false
            cursor+=bytes
          }
        }
      }
      if(cursor!==payload.length)return false
      this.manifest=manifest
      this.data=payload
      return true
    }catch{return false}
  }
  /** The reductions baked for this geometry, or nothing when the file
   * was made for another build of the room. `sections` is the number of
   * draw ranges the mesh has, one when it is drawn whole. */
  attach(geometry:BufferGeometry,sections:number):MeshLevels|undefined{
    const {manifest,data}=this
    if(!manifest||!data||!geometry.index)return
    const key=meshKey(geometry)
    const rows=manifest.meshes[key]
    if(!rows||rows.length!==sections)return
    // Every section has a list in every tier, in order.
    const depth=rows[0].length/4
    for(const row of rows){
      if(row.length!==4*depth)return
      for(let t=0;t<depth;t++)if(row[4*t]!==t)return
    }
    const vertices=geometry.attributes.position.count
    const array=vertices>65535?Uint32Array:Uint16Array
    const totals:number[]=[]
    for(const row of rows)for(let i=0;i<row.length;i+=4)totals[row[i]]=(totals[row[i]]??0)+row[i+1]
    const tiers=Array.from(totals,count=>new array(count??0))
    const fill=tiers.map(()=>0)
    const out:(SectionLevel|undefined)[][]=[]
    let cursor=this.offsets.get(key)!
    try{
      for(const row of rows){
        const levels:(SectionLevel|undefined)[]=[]
        for(let i=0;i<row.length;i+=4){
          const [tier,count,bytes,error]=row.slice(i,i+4)
          const target=tiers[tier].subarray(fill[tier],fill[tier]+count)
          MeshoptDecoder.decodeIndexBuffer(new Uint8Array(target.buffer,target.byteOffset,target.byteLength),count,target.BYTES_PER_ELEMENT,
            data.subarray(cursor,cursor+bytes))
          for(let k=0;k<count;k++)if(target[k]>=vertices)return
          levels[tier]={start:fill[tier],count,error:error*1e-6}
          fill[tier]+=count
          cursor+=bytes
        }
        out.push(levels)
      }
    }catch{return}
    return {tiers:tiers.map(a=>new BufferAttribute(a,1)),sections:out,bytes:tiers.reduce((n,a)=>n+a.byteLength,0)}
  }
}
