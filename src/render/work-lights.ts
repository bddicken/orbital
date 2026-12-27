import {
  DataArrayTexture,DepthFormat,LessEqualCompare,LinearFilter,Matrix3,Matrix4,UnsignedShortType,Vector2,Vector3,Vector4,
} from 'three'
import type {Profile} from '../flight/profile'
import {inflatedResponse} from '../raster'

export const workMapSize=320,workSamples=12

// Quantized forward distances over [0,16] m. The stored differences
// between rows wrap at 16 bits, including between consecutive layers.
export function restoreDepths(bytes:Uint8Array<ArrayBuffer>){
  if(bytes.byteLength!==4*workMapSize**2*workSamples)throw Error('Incomplete floodlight map')
  const depths=new Uint16Array(bytes.buffer,bytes.byteOffset,bytes.length/2)
  for(let k=workMapSize;k<depths.length;k++)depths[k]+=depths[k-workMapSize]
  return depths
}

function lamp(center:Vector3,forward:Vector3,axis:Vector3,radius:number,reach:number){
  forward.normalize()
  const x=new Vector3(0,1,0).cross(forward).normalize()
  const y=new Vector3().crossVectors(forward,x)
  const basis=new Matrix3().set(x.x,x.y,x.z,y.x,y.y,y.z,forward.x,forward.y,forward.z)
  // Stratify rays over the two reflectors. A bracket next to the
  // housing can shadow just one of them for a considerable distance.
  const separation=axis.clone().applyMatrix3(basis)
  const samples=Array.from({length:workSamples},(_,k)=>{
    const phi=k*2.39996323,r=radius*.86*Math.sqrt((2*Math.floor(k/2)+1)/workSamples)
    const side=k%2?.5:-.5
    return new Vector2(side*separation.x+r*Math.cos(phi),side*separation.y+r*Math.sin(phi))
  })
  const origin=center.clone().addScaledVector(forward,.015)
  // The Unity light shines across a gap. Most of Destiny's reflected
  // light comes from hardware right around its stanchion. Only the
  // centre of the bounce volume moves. The beam starts at the lenses.
  const focus=origin.clone().addScaledVector(forward,reach)
  const bounds=new Vector4(focus.x,focus.y,focus.z,13.6)
  return {center,forward,basis,axis,radius,samples,origin,bounds}
}

// Planes of the circular lens on Unity (IGOAL 298) and the twin
// reflector behind the grille on Destiny's camera stanchion (536).
export const workLamps=[
  lamp(new Vector3(-7.11153,-2.83958,-2.78246),new Vector3(-.81154,-.37061,.45172),
    new Vector3(-.00183,.10097,.07956),.05,3.2),
  lamp(new Vector3(5.81568,-3.32985,3.69915),new Vector3(.00059,-.32622,-.94529),
    new Vector3(-.03761,.13277,-.04569),.068,0),
]

const delta=new Vector3(),world=new Matrix4()
export class WorkLights {
  readonly power={value:0}
  readonly center={value:new Vector3()}
  readonly parts={value:new Float32Array(24*8)}
  readonly count={value:0}
  readonly origins={value:workLamps.map(light=>light.origin)}
  readonly bounds={value:workLamps.map(light=>light.bounds)}
  readonly bases={value:workLamps.map(light=>light.basis)}
  readonly discs={value:workLamps[0].samples.map(({x,y},k)=>{
    const b=workLamps[1].samples[k]
    return new Vector4(x,y,b.x,b.y)
  })}
  readonly depth={value:new DataArrayTexture(new Uint16Array(1),1,1,1)}
  private ready=false

  constructor(){
    const map=this.depth.value
    map.format=DepthFormat
    map.internalFormat='DEPTH_COMPONENT16'
    map.type=UnsignedShortType
    map.minFilter=map.magFilter=LinearFilter
    Object.assign(map,{compareFunction:LessEqualCompare})
    map.needsUpdate=true
  }
  async load(){
    try{
      const response=await fetch('./models/work-lights.bin?rev=15')
      if(!response.ok)return
      const data=restoreDepths(await inflatedResponse(response))
      const map=this.depth.value
      map.image={data,width:workMapSize,height:workMapSize,depth:2*workSamples}
      map.needsUpdate=true
      this.ready=true
    }catch{/* Do not shine through the hull if the depth maps are missing. */}
  }
  set(power:number){this.power.value=this.ready?power:0}
  // A sphere around the suit first has to touch the 13 m beam. Pack
  // the same capsule profile used for the chase camera in station space
  // so that the shadow also works in the visor and on a camera switch.
  shadow(profile?:Profile){
    this.count.value=0
    if(!profile||!this.power.value)return
    for(const {origin,forward} of workLamps){
      delta.subVectors(profile.center,origin)
      const d2=delta.lengthSq(),z=delta.dot(forward)
      if(d2>14.6**2||z< -1.6)continue
      const r=Math.sqrt(Math.max(0,d2-z*z))
      if(.571*r-.821*z>1.6)continue
      this.center.value.copy(profile.center)
      this.count.value=profile.pack(world,this.parts.value)
      break
    }
  }
}
