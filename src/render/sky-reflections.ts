import {
  DataTexture,HalfFloatType,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping,RGBAFormat,
  Vector3,type Texture,
} from 'three'
import type {RoomId} from '../station/layout'

const dark=new DataTexture(new Uint8Array([0,0,0,255]),1,1)
dark.needsUpdate=true

const levels=Array.from({length:8},(_,i)=>({
  width:128>>i,height:Math.max(1,64>>i),
}))
const count=levels.reduce((n,{width,height})=>n+width*height,0)
const stride=128*86

// Convert only positive, finite light values. The exponent lookup also
// handles subnormals so very low night-time light does not disappear.
function storeLight(source:Float32Array,dest:Uint16Array){
  const bits=new Uint32Array(source.buffer)
  for(let i=0,p=0;i<bits.length;i+=3,p+=4)for(let j=0;j<3;j++){
    const x=bits[i+j]
    dest[p+j]=x<0x38800000?Math.round(source[i+j]*16777216):
      Math.min(0x7bff,((x+4096)>>>13)-0x1c000)
  }
}

// Store the response per pane, but hand the renderer just one sampler.
// A blend and a small mip upload are needed only when the port weights
// change. No render passes or per-window taps are added to the frame.
export class SkyReflectionMap {
  private layers:Float32Array[]=[]
  private last:Vector3[]=[]
  private linear=new Float32Array(3*count)
  private buffer=new Uint16Array(4*count)
  readonly texture:DataTexture
  constructor(bytes:Uint8ClampedArray,panes:number){
    if(bytes.length!==4*stride*panes)throw Error('Invalid window reflection map')
    for(let pane=0;pane<panes;pane++){
      this.last.push(new Vector3(-1,-1,-1))
      const values=new Float32Array(this.linear.length)
      for(let i=0,j=4*stride*pane;i<values.length;i+=3,j+=4){
        for(let k=0;k<3;k++)values[i+k]=2*(bytes[j+k]/255)**2
      }
      this.layers.push(values)
    }
    for(let i=3;i<this.buffer.length;i+=4)this.buffer[i]=0x3c00
    let start=0
    const mips=levels.map(({width,height})=>{
      const data=this.buffer.subarray(start,start+4*width*height)
      start+=data.length
      return {data,width,height}
    })
    const map=this.texture=new DataTexture(mips[0].data,128,64,RGBAFormat,HalfFloatType)
    map.wrapS=RepeatWrapping
    map.mipmaps=mips
    map.generateMipmaps=false
    map.minFilter=LinearMipmapLinearFilter
    map.magFilter=LinearFilter
  }
  update(weights:Vector3[]){
    if(!this.last.some((v,i)=>v.distanceToSquared(weights[i])>1.e-6||
      v.y!==0&&weights[i].y===0))return false
    const out=this.linear
    out.fill(0)
    for(let i=0;i<this.layers.length;i++){
      const v=this.last[i].copy(weights[i])
      if(v.y<=0)continue
      const layer=this.layers[i]
      for(let p=0;p<out.length;p+=3){
        out[p]+=v.x*layer[p]
        out[p+1]+=v.y*layer[p+1]
        out[p+2]+=v.z*layer[p+2]
      }
    }
    storeLight(out,this.buffer)
    this.texture.needsUpdate=true
    return true
  }
}

async function load(id:RoomId,n:number){
  const image=new Image()
  image.src='./interior/light/'+id+'-return.webp'
  await image.decode()
  const width=128,height=n*86
  if(image.naturalWidth!==width||image.naturalHeight!==height)throw Error('Incorrect panorama dimensions')
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  const ctx=canvas.getContext('2d')!
  ctx.drawImage(image,0,0)
  return new SkyReflectionMap(ctx.getImageData(0,0,width,height).data,n)
}

export class SkyReflections {
  readonly sampler:{value:Texture}={value:dark}
  private probe?:SkyReflectionMap
  private generation=0
  private pending=false
  private retry=0
  constructor(private id:RoomId,private weights:Vector3[],private fetchMap=load){}
  private async request(){
    this.pending=true
    const stamp=this.generation
    try{
      const map=await this.fetchMap(this.id,this.weights.length)
      if(stamp!==this.generation){
        map.texture.dispose()
        return
      }
      this.probe=map
    }catch{
      if(stamp===this.generation)this.retry=performance.now()+30000
    }finally{
      if(stamp===this.generation)this.pending=false
    }
  }
  update(){
    if(!this.probe){
      if(!this.pending&&performance.now()>this.retry)void this.request()
      return
    }
    this.probe.update(this.weights)
    this.sampler.value=this.probe.texture
  }
  release(){
    this.generation++
    this.pending=false
    this.retry=0
    this.probe?.texture.dispose()
    this.probe=undefined
    this.sampler.value=dark
  }
}

