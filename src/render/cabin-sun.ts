import {Color,DataTexture,FloatType,MathUtils,RedFormat,Vector3,type Texture} from 'three'
import type {OrbitFrame} from '../orbit'
import {openingArc,type Shutters} from '../station/cupola'
import {modules,type RoomId} from '../station/layout'
import {incidentSun,windowsOf} from '../station/window-layout'
import {stationSun} from './solar'

const empty=new DataTexture(new Float32Array(1),1,1,RedFormat,FloatType)
empty.needsUpdate=true

// Precomputed first diffuse bounce from the actual interior. Each row
// describes a group of receivers that see the Sun move in a similar way.
// Their individual throughput is carried with the geometry.
export class ResponseTable {
  readonly values:Uint8Array
  constructor(readonly panes:number,readonly size:number,readonly count:number){
    this.values=new Uint8Array(count*panes*size*size)
  }
  static decode(panes:number,width:number,height:number,pixels:(y:number,rows:number)=>Uint8ClampedArray){
    const stride=width/(16*panes)
    const count=height/stride*16
    if(!Number.isInteger(stride)||stride<8||stride>48||count<32||count%32||count>2048)throw Error('Invalid sun transfer map')
    const size=stride-3
    const result=new ResponseTable(panes,size,count)
    for(let y=0;y<height;y+=stride){
      // Decode in strips to avoid a second RGBA copy of the full map.
      const strip=pixels(y+1,size)
      for(let k=0;k<16;k++){
        const group=16*y/stride+k
        for(let pane=0;pane<panes;pane++){
          const x0=(k*panes+pane)*stride+1
          for(let v=0;v<size;v++){
            const from=4*(width*v+x0)
            let to=(pane*size+v)*size*count+group
            for(let u=0;u<size;u++,to+=count)result.values[to]=strip[from+4*u]
          }
        }
      }
    }
    return result
  }
  accumulate(out:Float32Array,pane:number,u:number,v:number,power:number){
    // Bilinear interpolation in energy, not in the square-root encoding.
    const {size,count,values}=this
    const x=MathUtils.clamp(.5*(u+1),0,1)*(size-1)
    const y=MathUtils.clamp(.5*(v+1),0,1)*(size-1)
    const a=Math.min(size-2,Math.floor(x)),b=Math.min(size-2,Math.floor(y))
    const s=x-a,t=y-b
    const offset=((pane*size+b)*size+a)*count
    const scale=power/(255*255)
    const w0=(1-t)*(1-s)*scale,w1=(1-t)*s*scale,w2=t*(1-s)*scale,w3=t*s*scale
    for(let i=0;i<count;i++){
      const j=offset+i,k=j+size*count
      const r=values[j],g=values[j+count],l=values[k],m=values[k+count]
      out[i]+=r*r*w0+g*g*w1+l*l*w2+m*m*w3
    }
  }
}

async function curves(id:RoomId,panes:number){
  const image=new Image()
  image.src='./interior/light/'+id+'-bounce.webp'
  await image.decode()
  const {naturalWidth:w,naturalHeight:h}=image
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=48
  const ctx=canvas.getContext('2d',{willReadFrequently:true})!
  return ResponseTable.decode(panes,w,h,(y,rows)=>{
    ctx.drawImage(image,0,y,w,rows,0,0,w,rows)
    return ctx.getImageData(0,0,w,rows).data
  })
}

export class CabinSun {
  readonly sampler:{value:Texture}={value:empty}
  readonly gain=new Color(0,0,0)
  readonly rows={value:1}
  readonly axes
  // Equal-area coordinates and open fraction shared with the volume
  // used by moving surfaces. Keep both on the same angular stencil.
  readonly apertureSamples:Float32Array
  projectionRevision=0
  private table?:ResponseTable
  private energy?:Float32Array<ArrayBuffer>
  private stamp=0
  private loading=false
  private started=0
  private retry=0
  private lastSun=new Vector3(9,0,0)
  private revision=-1
  constructor(readonly id:RoomId,private fetchTable=curves){
    const panes=windowsOf(id)
    this.apertureSamples=new Float32Array(panes.length*3)
    this.axes=panes.map(({outward,up})=>{
      const rotation=modules[id].rotation
      outward.applyQuaternion(rotation)
      up.applyQuaternion(rotation)
      return {outward,up,right:outward.clone().cross(up)}
    })
  }
  private async load(){
    this.loading=true
    const generation=this.stamp
    try{
      const table=await this.fetchTable(this.id,this.axes.length)
      if(generation!==this.stamp)return
      this.table=table
      this.rows.value=table.count/32
      this.energy=new Float32Array(table.count)
      this.sampler.value=new DataTexture(this.energy,32,this.rows.value,RedFormat,FloatType)
      this.started=performance.now()
      this.lastSun.set(9,0,0)
    }catch{
      if(generation===this.stamp)this.retry=performance.now()+30000
    }finally{
      if(generation===this.stamp)this.loading=false
    }
  }
  release(){
    this.stamp++
    this.loading=false
    this.rows.value=1
    this.retry=0
    if(this.sampler.value!==empty)this.sampler.value.dispose()
    this.sampler.value=empty
    this.energy=undefined
    this.table=undefined
    this.gain.setScalar(0)
    this.apertureSamples.fill(0)
    this.projectionRevision++
  }
  update(frame:OrbitFrame,shutters?:Shutters){
    const now=performance.now()
    if(!this.table||!this.energy){
      if(!this.loading&&now>this.retry)void this.load()
      return
    }
    const {color,direction,mean}=stationSun(frame)
    if(mean<=.0001){
      this.gain.setScalar(0)
      return
    }
    // Lambertian reflection divides the incident beam by pi. Include
    // a correction for the weaker higher-order bounces.
    this.gain.copy(color).multiplyScalar(incidentSun/Math.PI*1.29*MathUtils.smoothstep(now-this.started,0,252))
    const revision=shutters?.revision??0
    if(this.lastSun.distanceToSquared(direction)<1.e-7&&this.revision===revision)return
    this.lastSun.copy(direction)
    this.revision=revision
    this.energy.fill(0)
    this.apertureSamples.fill(0)
    this.projectionRevision++
    for(let i=0;i<this.axes.length;i++){
      const {outward,right,up}=this.axes[i]
      const z=direction.dot(outward)
      if(z<=0)continue
      const weight=shutters?1-Math.max(0,Math.cos(shutters.open[i]*openingArc)):1
      if(weight<.00001)continue
      const scale=1/Math.sqrt(1+z)
      const u=direction.dot(right)*scale,v=direction.dot(up)*scale
      this.apertureSamples[3*i]=u
      this.apertureSamples[3*i+1]=v
      this.apertureSamples[3*i+2]=weight
      this.table.accumulate(this.energy,i,u,v,weight)
    }
    this.sampler.value.needsUpdate=true
  }
}
