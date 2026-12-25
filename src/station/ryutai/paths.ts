import type {Vector2} from 'three'

const unit=1/32767
function cubic(a:number,b:number,c:number,d:number,t:number){
  return (b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(-a+3*b-3*c+d))))*unit
}

// Equal-time samples of steady, axisymmetric particle orbits. Each
// particle has its own azimuth and phase. No per-frame integration
// means no drift into the end discs, even after a very long absence.
export class FlowPaths{
  readonly period:Float32Array
  readonly temperature:Uint16Array
  private coordinates:Int16Array
  readonly steps:number
  constructor(bytes:ArrayBuffer){
    const head=new Uint16Array(bytes,0,6)
    const [a,b,count,n,samples]=head
    const start=12+4*count
    const end=start+4*count*n
    if(a!==0x5046||b!==0x3145||!count||n<4||(n&(n-1))||samples<2||bytes.byteLength!==end+samples*2)
      throw Error('Invalid Ryutai camera data')
    this.period=new Float32Array(bytes,12,count)
    this.steps=n
    this.coordinates=new Int16Array(bytes,start,2*count*n)
    this.temperature=new Uint16Array(bytes,end,samples)
  }
  point(id:number,phase:number,out:Vector2){
    const n=this.steps,mask=n-1,k=id*n
    const f=phase*n,i=Math.floor(f),t=f-i
    const a=2*(k+((i-1)&mask)),b=2*(k+(i&mask)),c=2*(k+((i+1)&mask)),d=2*(k+((i+2)&mask))
    const data=this.coordinates
    return out.set(cubic(data[a],data[b],data[c],data[d],t),
      cubic(data[a+1],data[b+1],data[c+1],data[d+1],t))
  }
}

