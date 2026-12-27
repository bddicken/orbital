import {Color,MathUtils,type Vector3} from 'three'
import {lightFile} from '../station/cabin-assets'
import type {RoomId,XYZ} from '../station/layout'
import type {CabinSun} from './cabin-sun'
import {pitch} from './probe-volume'

interface Layout {
  version:number
  pitch:number
  start:XYZ
  dims:XYZ
  probes:number
  side:number
  panes:number
  groups:number
  records:number
}

const power=new Float32Array(256)
for(let i=0;i<power.length;i++)power[i]=2**(-14+i*13/255)

/** Scattered light from sunlit walls, indexed by pane and Sun direction.
 * A record describes the incident field at one probe in that direction.
 * Interpolation is linear in radiance after expanding the shared lobes. */
export class SolarField {
  readonly header:Layout
  private offsets:Uint32Array
  private mapping:Uint16Array
  private margin:Uint8Array
  private sites:Uint16Array
  private labels:Uint16Array
  private levels:Uint8Array
  private lobes:Float32Array
  private terms:Float32Array
  private gain=new Color(0,0,0)
  private projected=-1

  constructor(bytes:Uint8Array){
    if(bytes.byteOffset%4)bytes=new Uint8Array(bytes)
    const n=4+new DataView(bytes.buffer,bytes.byteOffset,bytes.length).getUint32(0,true)
    if(n%4||n>bytes.length)throw Error('Invalid reflection header')
    const h:Layout=JSON.parse(new TextDecoder().decode(bytes.subarray(4,n)))
    const {probes,side,panes,groups,records,dims:[x,y,z]}=h
    const cells=x*y*z,rows=1+side*side*panes
    if(h.version!==1||h.pitch!==pitch||![x,y,z,probes,side,panes,groups,records].every(v=>Number.isInteger(v)&&v>0)||
      cells>65536||probes>cells||side<3||side>48||panes>7||groups>65535||
      n+rows*4+cells*3+records*5+groups*27!==bytes.length)throw Error('Invalid reflection layout')
    this.header=h
    const buf=bytes.buffer
    let index=bytes.byteOffset+n
    this.offsets=new Uint32Array(buf,index,rows);index+=4*rows
    this.mapping=new Uint16Array(buf,index,cells);index+=2*cells
    const deltas=new Uint16Array(buf,index,records);index+=2*records
    this.labels=new Uint16Array(buf,index,records);index+=2*records
    this.levels=new Uint8Array(buf,index,records);index+=records
    this.margin=new Uint8Array(buf,index,cells);index+=cells
    const codes=new Int8Array(buf,index,groups*27)
    if(this.offsets[0]||this.offsets[rows-1]!==records)throw Error('Invalid reflection count')
    for(let i=1;i<rows;i++)if(this.offsets[i]<this.offsets[i-1])throw Error('Invalid reflection offsets')
    for(let i=0;i<cells;i++)if(this.mapping[i]>probes)throw Error('Invalid reflection sample')
    this.sites=new Uint16Array(records)
    for(let i=0,p=0;i<records;i++){
      p=(p+deltas[i])&65535
      if(p>=probes||this.labels[i]>=groups)throw Error('Invalid reflection association')
      this.sites[i]=p
    }
    this.lobes=new Float32Array(codes.length)
    for(let i=0;i<codes.length;i+=27){
      const dc=codes[i]+codes[i+1]+codes[i+2]
      if(dc<=0)throw Error('Invalid reflection power')
      for(let k=0;k<27;k++)this.lobes[i+k]=codes[i+k]*3/dc
    }
    this.terms=new Float32Array(27*probes)
  }

  private accumulate(row:number,weight:number){
    const {terms,offsets,lobes,sites,labels,levels}=this
    if(weight<=0)return
    for(let j=offsets[row],end=offsets[row+1];j<end;j++){
      const f=power[levels[j]]*weight,site=27*sites[j],lobe=27*labels[j]
      for(let k=0;k<27;k++)terms[site+k]+=f*lobes[lobe+k]
    }
  }

  adjust(sun:CabinSun,blend:number){
    const {side,panes}=this.header
    const {gain,apertureSamples:s,projectionRevision}=sun
    const r=gain.r*blend,g=gain.g*blend,b=gain.b*blend
    const moved=projectionRevision!==this.projected
    if(!moved&&Math.max(Math.abs(this.gain.r-r),Math.abs(this.gain.g-g),Math.abs(this.gain.b-b))<.0001)return false
    this.gain.setRGB(r,g,b)
    if(!moved)return true
    if(s.length!==3*panes)throw Error('Window configuration changed')
    this.projected=projectionRevision
    this.terms.fill(0)
    for(let i=0;i<panes;i++){
      const w=s[3*i+2]
      if(w<=0)continue
      const x=MathUtils.clamp(.5*(s[3*i]+1),0,1)*(side-1)
      const y=MathUtils.clamp(.5*(s[3*i+1]+1),0,1)*(side-1)
      const a=Math.min(side-2,Math.floor(x)),b=Math.min(side-2,Math.floor(y))
      const u=x-a,v=y-b,row=(i*side+b)*side+a
      this.accumulate(row,w*(1-u)*(1-v))
      this.accumulate(row+1,w*u*(1-v))
      this.accumulate(row+side,w*(1-u)*v)
      this.accumulate(row+side+1,w*u*v)
    }
    return true
  }

  private key(x:number,y:number,z:number){
    const {dims,start}=this.header
    x-=start[0];y-=start[1];z-=start[2]
    if(x<0||y<0||z<0||x>=dims[0]||y>=dims[1]||z>=dims[2])return -1
    return x+dims[0]*(y+z*dims[1])
  }

  add(x:number,y:number,z:number,out:Float32Array){
    if(!out[27])return
    const cell=this.key(x,y,z)
    if(cell<0||!this.mapping[cell])return
    const off=27*(this.mapping[cell]-1),terms=this.terms
    // Share the normalising weight of every overlapping cabin field.
    const f=this.margin[cell]*out[27]/255,r=f*this.gain.r,g=f*this.gain.g,b=f*this.gain.b
    for(let i=0;i<27;i+=3){
      out[i]+=terms[off+i]*r
      out[i+1]+=terms[off+i+1]*g
      out[i+2]+=terms[off+i+2]*b
    }
  }

  incident(p:Vector3){
    const x=p.x/pitch,y=p.y/pitch,z=p.z/pitch
    const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z)
    const u=x-a,v=y-b,w=z-c,{terms,gain}=this
    let energy=0
    for(let i=0;i<8;i++){
      const cell=this.key(a+(i&1),b+((i>>1)&1),c+(i>>2))
      if(cell<0||!this.mapping[cell])continue
      const f=(i&1?u:1-u)*(i&2?v:1-v)*(i&4?w:1-w)*this.margin[cell]/255
      const k=27*(this.mapping[cell]-1)
      energy+=f*(.213*gain.r*terms[k]+.715*gain.g*terms[k+1]+.072*gain.b*terms[k+2])
    }
    return energy
  }
}

async function read(id:RoomId,signal:AbortSignal){
  const response=await fetch(lightFile(id,'.fill'),{signal})
  if(!response.ok||!response.body)throw Error('Missing solar reflection for '+id)
  const stream=response.body.pipeThrough(new DecompressionStream('deflate'))
  return new SolarField(new Uint8Array(await new Response(stream).arrayBuffer()))
}

/** One optional room at a time. Only start the transfer when an occupant
 * actually enters a cabin with the Sun above an open window. */
export class OccupiedSun {
  private pending?:AbortController
  private field?:SolarField
  private retry=-Infinity
  private start=-Infinity
  revision=0
  current?:SolarField
  constructor(private load=read){}
  release(){
    this.pending?.abort()
    this.pending=undefined
    this.field=undefined
    this.retry=-Infinity
    if(this.current)this.revision++
    this.current=undefined
  }
  private async fetch(sun:CabinSun,now:number){
    const request=this.pending=new AbortController()
    try{
      const field=await this.load(sun.id,request.signal)
      if(request.signal.aborted)return
      if(field.header.panes!==sun.axes.length)throw Error('Invalid cabin windows')
      this.field=field
      this.start=Infinity
    }catch{
      if(!request.signal.aborted)this.retry=now+30000
    }finally{
      if(this.pending===request)this.pending=undefined
    }
  }
  update(sun:CabinSun|undefined,now:number){
    if(!sun)return this.revision
    let active=false
    for(let i=2;i<sun.apertureSamples.length;i+=3)if(sun.apertureSamples[i]>0){active=true;break}
    if(!active||sun.gain.r+sun.gain.g+sun.gain.b<=0){
      if(this.current)this.revision++
      this.current=undefined
    }else if(!this.field){
      if(!this.pending&&now>this.retry)void this.fetch(sun,now)
    }else{
      this.start=Math.min(this.start,now)
      const changed=this.field.adjust(sun,MathUtils.smoothstep(now-this.start,0,160))
      if(changed||!this.current)this.revision++
      this.current=this.field
    }
    return this.revision
  }
}
