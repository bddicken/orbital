import {
  DataTexture,LinearFilter,LinearMipmapLinearFilter,RedFormat,RepeatWrapping,Texture,TextureLoader,
} from 'three'
import {bundledTime,clearDepth,hazeByte,interval,nx,ny} from './source'
import {raster,restoreRows} from '../raster'

interface Observation {
  time:number
  ir:Texture
  layers:Texture
  convection:DataTexture
  wind:DataTexture
  aerosol:boolean
}
interface Result{
  time:number
  ir?:Uint8Array<ArrayBuffer>
  layers?:Uint8Array<ArrayBuffer>
  haze?:Uint8Array<ArrayBuffer>
  convection?:Uint8Array<ArrayBuffer>
}

// The bundled observation stays available for offline flight. On phones
// only the selected observation needs GPU storage. Three can upload the
// other one again from the retained pixels when the setting changes.
function releaseMaps(old?:Observation){
  old?.ir.dispose()
  old?.layers.dispose()
  old?.convection.dispose()
  old?.wind.dispose()
}

function prepare<T extends Texture>(map:T){
  map.wrapS=RepeatWrapping
  map.flipY=false
  map.generateMipmaps=true
  map.minFilter=LinearMipmapLinearFilter
  map.magFilter=LinearFilter
  map.needsUpdate=true
  return map
}

export function unpackForecast(data:Uint8Array,bands:4|8=8){
  restoreRows(data,nx,ny*bands)
  const pixels=new Uint8Array(nx*ny*bands)
  for(let c=0;c<bands;c++){
    const start=c*nx*ny
    let p=(c>=4?nx*ny*4:0)+(c%4)
    for(let i=0;i<nx*ny;i++,p+=4)pixels[p]=data[start+i]
  }
  return pixels
}

// Both renderers may have only sixteen fragment samplers. Share one
// between the surface fields and four 45° latitude bands of aerosol
// depth. Each band has a neighbouring row on both sides for filtering.
const strip=ny/4
export function surfaceData(wind:Uint8Array,haze?:Uint8Array){
  const pixels=new Uint8Array(4*nx*(ny+strip+2))
  pixels.set(wind)
  if(haze?.length!==nx*ny)return pixels.fill(hazeByte(clearDepth),4*nx*ny)
  for(let c=0;c<4;c++)for(let y=0;y<strip+2;y++){
    const row=Math.max(0,Math.min(ny-1,c*strip+y-1))*nx
    const start=(ny+y)*4*nx+c
    for(let i=0;i<nx;i++)pixels[start+4*i]=haze[row+i]
  }
  return pixels
}

// Match the sampler's bilinear interpolation in log space. Only the
// short sunrise and sunset intervals need this readback on the CPU.
export function opticalDepth(surface:ArrayLike<number>,lat:number,lon:number){
  const x=nx*(.5+lon/360)-.5,y=ny*(.5-lat/180)
  const band=Math.min(3,Math.max(0,Math.floor(y/strip)))
  const row=y-band*strip+.5
  const i=Math.floor(x),j=ny+Math.floor(row)
  const a=4*((i+nx)%nx)+band,b=4*((i+1+nx)%nx)+band
  const horizontal=(r:number)=>{
    const k=r*4*nx
    return surface[k+a]+(surface[k+b]-surface[k+a])*(x-i)
  }
  const value=horizontal(j)*(1-row%1)+horizontal(j+1)*(row%1)
  return (2**(value*(8/255))-1)/32
}
function observation(time:number,ir:Texture,levels:Uint8Array<ArrayBuffer>,haze?:Uint8Array,storm?:Uint8Array<ArrayBuffer>):Observation{
  const surface=surfaceData(levels.subarray(nx*ny*4),haze)
  const convection=storm?.length===nx*ny*4?new DataTexture(storm,nx,ny):new DataTexture(new Uint8Array(4),1,1)
  return {time,ir:prepare(ir),aerosol:haze?.length===nx*ny,
    convection:prepare(convection),
    layers:prepare(new DataTexture(levels.slice(0,nx*ny*4),nx,ny)),
    wind:prepare(new DataTexture(surface,nx,ny+strip+2))}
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
    if(this.recent)return this.current.aerosol?'EUMETSAT + GFS + GEFS':'EUMETSAT + GFS'
    return this.enabled&&this.online?'Saved weather':'Bundled weather'
  }
  async init(){
    const loader=new TextureLoader()
    const [ir,levels,haze,convection]=await Promise.all([
      loader.loadAsync('./earth/'+(this.limited?'small/':'')+'thermal.jpg'),
      raster('forecast').then(unpackForecast),
      raster('aerosol').then(bytes=>restoreRows(bytes,nx,ny)).catch(()=>undefined),
      raster('convection').then(bytes=>unpackForecast(bytes,4)).catch(()=>undefined),
    ])
    ir.format=RedFormat
    this.local=observation(bundledTime,ir,levels,haze,convection)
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
        const {time,ir,layers,haze,convection}=data
        if(time<this.time||!time)return
        if(time===this.time){
          this.verified=time
          this.nextCheck=Math.max(this.nextCheck,time+interval+25*60_000)
          return
        }
        if(!ir||!layers||ir.length!==side*side*2||layers.length!==nx*ny*8)return
        const old=this.limited?this.current:this.online
        this.online=observation(time,new DataTexture(ir,side*2,side,RedFormat),layers,haze,convection)
        this.verified=time
        this.nextCheck=Math.max(this.nextCheck,time+interval+25*60_000)
        releaseMaps(old)
      }
      worker.postMessage({after:this.time,side})
    }catch{
      // Workers may be unavailable on an embedded page.
      this.worker?.terminate()
      this.worker=undefined
    }
  }
  set active(value:boolean){
    const previous=this.current
    this.enabled=value
    if(this.limited&&this.current!==previous)releaseMaps(previous)
    if(!value){
      if(this.worker)this.nextCheck=0
      this.worker?.terminate()
      this.worker=undefined
    }
  }
}

