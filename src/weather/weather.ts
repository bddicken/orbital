import {
  DataTexture,LinearFilter,LinearMipmapLinearFilter,RedFormat,RepeatWrapping,Texture,TextureLoader,
} from 'three'
import {bundledTime,interval,nx,ny} from './source'
import {raster,restoreRows} from '../raster'

interface Observation {
  time:number
  ir:Texture
  layers:Texture
  wind:Texture
}
interface Result{
  time:number
  ir?:Uint8Array<ArrayBuffer>
  layers?:Uint8Array<ArrayBuffer>
}

function prepare(map:Texture){
  map.wrapS=RepeatWrapping
  map.flipY=false
  map.generateMipmaps=true
  map.minFilter=LinearMipmapLinearFilter
  map.magFilter=LinearFilter
  map.needsUpdate=true
  return map
}

export function unpackForecast(data:Uint8Array){
  restoreRows(data,nx,ny*8)
  const pixels=new Uint8Array(nx*ny*8)
  for(let c=0;c<8;c++){
    const start=c*nx*ny
    let p=(c>=4?nx*ny*4:0)+(c%4)
    for(let i=0;i<nx*ny;i++,p+=4)pixels[p]=data[start+i]
  }
  return pixels
}

function observation(time:number,ir:Texture,levels:Uint8Array<ArrayBuffer>):Observation{
  return {time,ir:prepare(ir),
    layers:prepare(new DataTexture(levels.subarray(0,nx*ny*4),nx,ny)),
    wind:prepare(new DataTexture(levels.subarray(nx*ny*4),nx,ny))}
}

// Swap the matched forecast and satellite image atomically. Keep the dated
// local pair for offline exploration, and when online updates are disabled.
export class Weather {
  enabled=true
  private local!:Observation
  private online?:Observation
  private nextCheck=0
  private verified=0
  private worker?:Worker
  constructor(private limited:boolean){}
  get current(){return this.enabled&&this.online?this.online:this.local}
  get time(){return this.current?.time??bundledTime}
  // A coarse local indication from the GFS low, middle and high layers.
  // Actual opacity also depends on the infrared image and viewing angle.
  coverage(lat:number,lon:number){
    const data=(this.current.layers as DataTexture).image.data!
    const x=(.5+lon/360)*nx-.5,y=(.5-lat/180)*ny-.5
    let sum=0
    for(let j=Math.floor(y)-1;j<=Math.floor(y)+2;j++)for(let i=Math.floor(x)-1;i<=Math.floor(x)+2;i++){
      const k=4*(Math.min(ny-1,Math.max(0,j))*nx+(i+nx)%nx)
      const weight=(2-Math.abs(i-x))*(2-Math.abs(j-y))/16
      sum+=weight*(1-(1-data[k]/255)*(1-data[k+1]/255)*(1-data[k+2]/255))
    }
    return sum
  }
  get recent(){return this.enabled&&this.time===this.verified&&this.time>=Date.now()-2*interval}
  get source(){
    if(this.recent)return 'EUMETSAT + GFS'
    return this.enabled&&this.online?'Saved weather':'Bundled weather'
  }
  async init(){
    const loader=new TextureLoader()
    const [ir,levels]=await Promise.all([
      loader.loadAsync('./earth/'+(this.limited?'small/':'')+'thermal.jpg'),
      raster('forecast').then(unpackForecast),
    ])
    ir.format=RedFormat
    this.local=observation(bundledTime,ir,levels)
  }
  refresh(){
    const now=Date.now()
    if(!this.enabled||this.worker||now<this.nextCheck)return
    this.nextCheck=now+20*60_000
    try{
      const worker=this.worker=new Worker(new URL('./worker.ts',import.meta.url),{type:'module'})
      const stop=()=>{
        worker.terminate()
        if(worker===this.worker)this.worker=undefined
      }
      worker.onerror=event=>{event.preventDefault();stop()}
      worker.onmessageerror=stop
      const side=this.limited?2048:4096
      worker.onmessage=({data}:{data:Result})=>{
        if(worker!==this.worker)return
        stop()
        const {time,ir,layers}=data
        if(time<this.time||!time)return
        if(time===this.time){
          this.verified=time
          this.nextCheck=Math.max(this.nextCheck,time+interval+25*60_000)
          return
        }
        if(!ir||!layers||ir.length!==side*side*2||layers.length!==nx*ny*8)return
        const old=this.online
        this.online=observation(time,new DataTexture(ir,side*2,side,RedFormat),layers)
        this.verified=time
        this.nextCheck=Math.max(this.nextCheck,time+interval+25*60_000)
        old?.ir.dispose()
        old?.layers.dispose()
        old?.wind.dispose()
      }
      worker.postMessage({after:this.time,side})
    }catch{
      // Workers may be unavailable on an embedded page.
      this.worker?.terminate()
      this.worker=undefined
    }
  }
  set active(value:boolean){
    this.enabled=value
    if(!value){
      if(this.worker)this.nextCheck=0
      this.worker?.terminate()
      this.worker=undefined
    }
  }
}

