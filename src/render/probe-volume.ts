import {Vector3} from 'three'
import {lightFile} from '../station/cabin-assets'
import {modules,type RoomId,type XYZ} from '../station/layout'
import type {CabinLighting} from '../station/lighting'

export const pitch=.2
export interface ProbeSource {
  room:RoomId
  kind:'display'|'lamp'|'pane'
  index:number
  channel:number
  at:XYZ
  u:XYZ
  v:XYZ
  rgb:XYZ
}
interface Header {
  version:number
  pitch:number
  start:XYZ
  dims:XYZ
  count:number
  channels:number
  sources:ProbeSource[]
}

const square=new Float32Array(256)
for(let i=0;i<256;i++)square[i]=(i/127.5)**2
const inv=new Float32Array(256)
for(let i=0;i<256;i++)inv[i]=(i>127?i-256:i)/63

/** One room of sparse, direction-dependent irradiance. Leave coefficients
 * packed until a moving surface needs them. The field is only resident
 * near an occupant, independent of the room draw distance. */
export class ProbeVolume {
  readonly header:Header
  private index:Int32Array
  readonly weights:Uint8Array
  private terms:Uint8Array
  readonly visibility:Uint8Array
  private gains:Float32Array
  revision=0
  readonly colors:Vector3[]
  constructor(bytes:Uint8Array){
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
    const end=4+view.getUint32(0,true)
    const h:Header=JSON.parse(new TextDecoder().decode(bytes.subarray(4,end)))
    const {dims:[x,y,z],sources,count,channels}=h
    if(h.version!==1||h.pitch!==pitch||count<=0||x*y*z>65536||count>x*y*z||channels<6||channels>48||
      end+count*(3+channels*9+sources.length)!==bytes.length)throw Error('Invalid cabin volume')
    this.header=h
    this.index=new Int32Array(x*y*z).fill(-1)
    for(let i=0;i<count;i++){
      const key=view.getUint16(end+i*2,true)
      if(key>=this.index.length||this.index[key]>=0)throw Error('Invalid cabin sample')
      this.index[key]=i
    }
    this.weights=bytes.subarray(end+count*2,end+count*3)
    this.terms=bytes.subarray(end+count*3,end+(3+channels*9)*count)
    this.visibility=bytes.subarray(end+(3+channels*9)*count)
    this.gains=new Float32Array(channels*3)
    this.colors=sources.map(()=>new Vector3())
  }

  /** Integrate the live state of the switching, camera and shutter systems.
   * Compare against the last upload so very slow fades still accumulate. */
  adjust(lighting:CabinLighting){
    const gains=this.gains
    const {r,g,b}=lighting.transport
    let changed=false
    function set(k:number,x:number,y:number,z:number){
      if(Math.max(Math.abs(x-gains[k]),Math.abs(y-gains[k+1]),Math.abs(z-gains[k+2]))<.0007)return
      gains[k]=x;gains[k+1]=y;gains[k+2]=z
      changed=true
    }
    set(0,2.23*r,0,0)
    set(3,0,2.23*g,0)
    set(6,0,0,2.23*b)
    set(9,2.23,0,0)
    set(12,0,2.23,0)
    set(15,0,0,2.23)
    for(let i=0;i<this.header.sources.length;i++){
      const {kind,room,index,channel,rgb}=this.header.sources[i],color=this.colors[i]
      if(kind==='lamp'){
        const k=channel*3
        color.set(rgb[0]*gains[k],rgb[1]*gains[k+4],rgb[2]*gains[k+8])
        continue
      }
      const light=kind==='display'?lighting.screens.get(room)?.sources[index]?.emitted:
        lighting.daylight.weights(room)?.[index]
      if(light)color.copy(light).multiplyScalar(kind==='pane'?2.23:1)
      else color.setScalar(0)
      set(3*channel,color.x,color.y,color.z)
    }
    if(changed)this.revision++
    return changed
  }

  /** Average power and the amount coming directly from each emitter at
   * a point between probes. Output 0 is the interpolation weight, 1 is
   * mean illuminance, then one entry for each visible source. */
  incident(p:Vector3,out:Float32Array,scale=1){
    const {count,channels,sources}=this.header
    const x=p.x/pitch,y=p.y/pitch,z=p.z/pitch
    const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z)
    const u=x-a,v=y-b,w=z-c
    for(let i=0;i<8;i++){
      const k=this.lookup(a+(i&1),b+((i>>1)&1),c+(i>>2))
      if(k<0)continue
      const f=(i&1?u:1-u)*(i&2?v:1-v)*(i&4?w:1-w)*this.weights[k]/255*scale
      out[0]+=f
      let energy=0
      for(let j=0;j<channels;j++){
        const power=square[this.terms[k+j*count*9]]
        energy+=power*(.213*this.gains[j*3]+.715*this.gains[j*3+1]+.072*this.gains[j*3+2])
      }
      out[1]+=f*energy
      for(let j=0;j<sources.length;j++){
        const intensity=this.visibility[k+count*j]/90
        out[2+j]+=intensity*intensity*f
      }
    }
  }

  /** Integer coordinates in the common, world-aligned lattice. */
  lookup(x:number,y:number,z:number){
    const {start,dims}=this.header
    x-=start[0];y-=start[1];z-=start[2]
    return x<0||y<0||z<0||x>=dims[0]||y>=dims[1]||z>=dims[2]?-1:this.index[x+dims[0]*(y+dims[1]*z)]
  }

  /** Accumulate nine RGB moments and a normalising weight. */
  gather(i:number,out:Float32Array){
    const w=this.weights[i]/255
    const {terms,gains}=this
    const {count,channels}=this.header
    out[27]+=w
    for(let k=0;k<channels;k++){
      const start=i+k*9*count
      const mean=square[terms[start]]*w
      if(!mean)continue
      const r=mean*gains[k*3],g=mean*gains[k*3+1],b=mean*gains[k*3+2]
      out[0]+=r;out[1]+=g;out[2]+=b
      for(let j=1;j<9;j++){
        const m=inv[terms[start+j*count]]
        out[3*j]+=r*m;out[3*j+1]+=g*m;out[3*j+2]+=b*m
      }
    }
  }
}

interface Entry {
  data?:ProbeVolume
  loading?:Promise<void>
  used:number
  failed:number
}
async function readVolume(id:RoomId){
  const response=await fetch(lightFile(id,'.volume'))
  if(!response.ok||!response.body)throw Error('Missing lighting for '+id)
  const data=response.body.pipeThrough(new DecompressionStream('deflate'))
  return new ProbeVolume(new Uint8Array(await new Response(data).arrayBuffer()))
}

export class OccupiedRooms {
  private rooms=new Map<RoomId,Entry>()
  prepare(id:RoomId,now:number){
    this.load(id,now)
    return this.rooms.get(id)?.loading
  }
  private load(id:RoomId,now:number){
    let entry=this.rooms.get(id)
    if(!entry){
      entry={used:0,failed:-Infinity}
      this.rooms.set(id,entry)
    }
    entry.used=now
    if(!entry.data&&!entry.loading&&now-entry.failed>30000){
      entry.loading=readVolume(id).then(data=>{entry!.data=data})
        .catch(()=>{entry!.failed=now})
        .finally(()=>{entry!.loading=undefined})
    }
    return entry.data
  }
  select(position:Vector3,id:RoomId,now:number,fields:ProbeVolume[]){
    fields.length=0
    const primary=this.load(id,now)
    if(primary)fields.push(primary)
    for(const h of modules[id].openings){
      const r2=position.distanceToSquared(h.center)
      if(r2>4.15**2)continue
      const other=this.load(h.destination.id,now)
      if(other&&r2<(h.connection.length+1.76)**2)fields.push(other)
    }
    for(const [key,room] of this.rooms)if(now-room.used>20000&&!room.loading)this.rooms.delete(key)
  }
}
