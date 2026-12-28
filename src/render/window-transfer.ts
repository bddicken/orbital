import {Vector3} from 'three'
import type {RoomId} from '../station/layout'
import {stationWindows} from '../station/window-layout'

// The asset follows the order of the physical bores within each module.
export const windowRooms=['cupola','kibo','poisk','nauka','destiny','zvezda'] as const
export const skySamples=320,transferSide=32
export const paneBytes=skySamples+3*transferSide**2
export const lidSteps=30
const lidStride=(lidSteps+1)*skySamples
// Cupola side and crown, two neighbouring bores, Destiny and Zvezda
// nadir, then Kibo's independently driven forward and aft shutters.
export const lidBytes=8*lidStride

const a=new Vector3(),b=new Vector3()

// The first plane measures which parts of the sky the hardware hides.
// The octahedron stores light returned by that same hardware, indexed by
// the direction of the source in station coordinates. Decode in linear
// units before filtering so a moving shadow conserves its mean energy.
export class WindowTransfer {
  private light:Float32Array
  get moving(){return !!this.lid}
  constructor(private bytes:Uint8Array,private lid?:Uint8Array,private overhead?:Uint8Array){
    this.light=Float32Array.from(bytes.subarray(skySamples),x=>(x/255)**2)
  }
  reflected(source:Vector3,out:Vector3){
    const norm=1/source.manhattanLength()
    let x=source.x*norm,y=source.z*norm
    if(source.y>0){
      const u=(1-Math.abs(y))*(x<0?-1:1)
      y=(1-Math.abs(x))*(y<0?-1:1)
      x=u
    }
    const n=transferSide
    x=(x+1)*.5*(n-1)
    y=(y+1)*.5*(n-1)
    const i=Math.max(0,Math.min(n-2,Math.floor(x))),j=Math.max(0,Math.min(n-2,Math.floor(y)))
    const k=3*(j*n+i),l=k+3*n
    out.fromArray(this.light,k).lerp(a.fromArray(this.light,k+3),x-i)
    b.fromArray(this.light,l).lerp(a.fromArray(this.light,l+3),x-i)
    return out.lerp(b,y-j)
  }
  sky(rays:Float32Array){
    // Append a quadrature for Earth -> station -> window. A patch can
    // reflect light from directions well outside the view down the bore.
    const count=128
    const samples=new Float32Array(rays.length+4*count)
    samples.set(rays)
    for(let i=0;i<skySamples;i++)samples[4*i+3]*=this.bytes[i]/255
    const ray=new Vector3(),color=new Vector3()
    for(let i=0;i<count;i++){
      const y=-1+.85*(i+.5)/count,r=Math.sqrt(1-y*y),angle=2.39996322973*i
      const j=rays.length+4*i
      ray.set(r*Math.cos(angle),y,r*Math.sin(angle)).toArray(samples,j)
      this.reflected(ray,color)
      samples[j+3]=(.213*color.x+.715*color.y+.072*color.z)*(2*.85/count)
    }
    return samples
  }
  // Interpolate the angular silhouette of the moving cover. The large
  // nadir lid can also cross the view through two of the side windows.
  // Keep separate sums for rays headed to Earth and those ending on
  // hardware. The latter scale both kinds of reflected light.
  shade(source:Float32Array,samples:Float32Array,opening:number,top:number){
    if(!this.lid)return 1
    const a=lidSteps*opening,b=lidSteps*top
    const i=Math.min(lidSteps-1,Math.floor(a)),j=Math.min(lidSteps-1,Math.floor(b))
    let visible=0,total=0
    for(let k=0;k<skySamples;k++){
      const x=i*skySamples+k,y=j*skySamples+k
      let gap=((1-a+i)*this.lid[x]+(a-i)*this.lid[x+skySamples])/255
      if(this.overhead)gap*=((1-b+j)*this.overhead[y]+(b-j)*this.overhead[y+skySamples])/255
      const p=k*4+3
      const blocked=source[p]*(1-this.bytes[k]/255)
      samples[p]=(source[p]-blocked)*gap
      visible+=blocked*gap
      total+=blocked
    }
    const fraction=total>0?visible/total:0
    for(let p=skySamples*4+3;p<samples.length;p+=4)samples[p]=source[p]*fraction
    return fraction
  }
}

export function windowTransfers(bytes:Uint8Array){
  const table=new Map<RoomId,WindowTransfer[]>()
  const masks=bytes.subarray(-lidBytes)
  const lid=(i:number)=>masks.subarray(i*lidStride,(i+1)*lidStride)
  let offset=0
  for(const id of windowRooms)table.set(id,stationWindows(id).map((_,i)=>{
    const start=offset
    offset+=paneBytes
    const pane=bytes.subarray(start,offset)
    if(id==='cupola')return new WindowTransfer(pane,lid(i===6?1:0),i===2||i===3?lid(i):undefined)
    if(id==='kibo')return new WindowTransfer(pane,lid(6+i))
    return new WindowTransfer(pane,id==='destiny'?lid(4):id==='zvezda'?lid(5):undefined)
  }))
  if(bytes.length!==offset+lidBytes)throw Error('Invalid exterior window lighting')
  return table
}
