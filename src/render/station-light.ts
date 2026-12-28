import {Data3DTexture,LinearFilter,Matrix3,Vector3,Vector4} from 'three'
import {inflatedResponse} from '../raster'

// Enclose the fixed outboard truss, docked ships and both airlocks.
// Tile 2 × 3 × 3 fields to stay within 256 texels per axis. In order,
// the tiles carry the Earth mask, directional returns from the hull,
// Earthlight via the hull and the two local floodlit areas.
export const grid=[72,38,48] as const
// Keep the full angular basis on small devices, with fewer positions.
export const compactGrid=[48,38,32] as const
export const layers=18
// Increase the density along each axis through the pressurized stack.
// The bake and the lookup use the same continuous piecewise-linear map.
export const probeBox={
  min:[-48,-35,-33],max:[22,15,33],
  core:[-6,-10,-6],span:[11,13,12],extra:[.7,2,1.5],
} as const
const origin=new Vector3(...probeBox.min),span=new Vector3(...probeBox.span),extra=new Vector3(...probeBox.extra)
const stretch=new Vector3(...probeBox.max).sub(origin).add(span.clone().multiply(extra))

function ring(n:number,y:number,phase:number){
  return Array.from({length:n},(_,i)=>{
    const angle=2*Math.PI*(i+phase)/n,r=Math.sqrt(1-y*y)
    return new Vector3(r*Math.cos(angle),y,r*Math.sin(angle))
  })
}

// Zenith, six directions high in the sky and eight near the limb.
// Earth hides the rest of the sphere from the Sun and Moon.
export const incident=[new Vector3(0,1,0),...ring(6,.555,.5),...ring(8,-.214,0)]
const directions=[new Vector3(0,-1,0),...incident]

function triangle(a:number,b:number,c:number){
  const u=directions[a],v=directions[b],w=directions[c]
  return {layers:[a,b,c],basis:new Matrix3().set(u.x,v.x,w.x,u.y,v.y,w.y,u.z,v.z,w.z).invert()}
}

// Join each edge to the closest vertex of the next ring. A virtual
// nadir closes the last strip so a grazing source can use its two
// nearest horizon samples without extrapolating.
const sectors:ReturnType<typeof triangle>[]=[]
for(let i=0;i<6;i++){
  const a=2+i,b=2+(i+1)%6
  sectors.push(triangle(1,a,b),triangle(a,b,8+Math.round((i+1)*8/6)%8))
}
for(let i=0;i<8;i++){
  const a=8+i,b=8+(i+1)%8
  sectors.push(triangle(a,b,2+Math.floor((i+.5)*6/8)),triangle(0,a,b))
}

function volume(bytes:Uint8Array<ArrayBuffer>,width:number,height:number,depth:number){
  const field=new Data3DTexture(bytes,width,height,depth)
  field.name='Station reflected light'
  field.minFilter=field.magFilter=LinearFilter
  field.needsUpdate=true
  return field
}

export class StationLight {
  readonly map={value:volume(new Uint8Array([128,128,128,0]),1,1,1)}
  readonly sun={value:Array.from({length:3},()=>new Vector4(0,0,0,0))}
  readonly uniforms={
    uStationLight:this.map,uSunTransfer:this.sun,
    uProbeOrigin:{value:origin},uProbeScale:{value:new Vector3(1,1,1).divide(stretch)},
    uProbeCore:{value:new Vector3(...probeBox.core)},uProbeSpan:{value:span},uProbeExtra:{value:extra},
  }
  private barycentric=new Vector3()

  // All receivers share the same solar direction. Select the enclosing
  // triangle once, then do just three trilinear fetches per fragment.
  point(direction:Vector3){
    const samples=this.sun.value
    for(const {layers,basis} of sectors){
      const v=this.barycentric.copy(direction).applyMatrix3(basis)
      if(Math.min(v.x,v.y,v.z)<-1.e-7)continue
      let total=0
      for(let i=0;i<3;i++){
        const j=layers[i]
        // A slightly narrower kernel preserves changes of brightness
        // through the gaps between modules. All weights stay positive.
        const weight=j?Math.max(0,v.getComponent(i))**1.75:0
        samples[i].set(Math.floor(j/9),j%3,Math.floor(j/3)%3,weight)
        total+=weight
      }
      for(const s of samples)s.w/=total||1
      return
    }
  }

  async load(limited=false){
    try{
      const [w,h,d]=limited?compactGrid:grid
      const response=await fetch(limited?'./models/station-light-small.bin?rev=11':'./models/station-light.bin?rev=26')
      if(!response.ok)return
      const field=await inflatedResponse(response)
      if(field.length!==w*h*d*4*layers)return
      this.map.value=volume(field,w*2,h*3,d*3)
    }catch{/* Use unoccluded Earthlight if the optional probes are unavailable. */}
  }
}
