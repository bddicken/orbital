import {Vector3,Vector4,type MeshStandardMaterial} from 'three'
import {pitch,type OccupiedRooms,type ProbeVolume} from './probe-volume'
import {fieldLights} from './occupant-light'
import {cabinTone} from './cabin-response'
import type {CabinLighting} from '../station/lighting'
import type {RoomId} from '../station/layout'

const lobes=`
uniform vec4 uKeepsake[7];
uniform float uKeepsakeAmount,uCabinShadows;
vec3 keepsakeLight(vec3 n){
  vec3 low=uKeepsake[0].rgb+vec3(uKeepsake[0].w,uKeepsake[1].xy)*n.x
    +vec3(uKeepsake[1].zw,uKeepsake[2].x)*n.y+uKeepsake[2].yzw*n.z;
  vec3 high=uKeepsake[3].rgb*(n.x*n.y)+vec3(uKeepsake[3].w,uKeepsake[4].xy)*(n.y*n.z)
    +vec3(uKeepsake[4].zw,uKeepsake[5].x)*(n.z*n.x)+uKeepsake[5].yzw*(n.x*n.x-n.y*n.y)
    +uKeepsake[6].xyz*(3.*n.z*n.z-1.);
  return max(.018*uKeepsake[0].rgb,low+.976*high)/max(.0001,uKeepsake[6].w);
}
`
const cell=new Float32Array(28),sum=new Float32Array(28)

/** Baked room light for one small object. A single directional sample at
 * its centre is enough below the 20 cm probe pitch, and close for the rest. */
export class KeepsakeLight {
  private terms=Array.from({length:7},()=>new Vector4())
  private amount={value:0}
  private fields:ProbeVolume[]=[]
  private at=new Vector3(NaN,0,0)
  private revision=-1
  private checked=-Infinity
  constructor(private rooms:OccupiedRooms,private lamps:CabinLighting){}

  apply(material:MeshStandardMaterial){
    const before=material.onBeforeCompile.bind(material)
    const key=material.customProgramCacheKey()
    material.customProgramCacheKey=()=>key+' keepsake'
    material.onBeforeCompile=(shader,renderer)=>{
      before(shader,renderer)
      shader.uniforms.uKeepsake={value:this.terms}
      shader.uniforms.uKeepsakeAmount=this.amount
      shader.uniforms.uCabinShadows=this.lamps.response.shadows
      shader.fragmentShader=lobes+shader.fragmentShader
        .replace('#include <lights_fragment_begin>',fieldLights)
        .replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          vec3 keepsakeField=keepsakeLight(normal*mat3(viewMatrix));
          reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,solarDiffuse,uKeepsakeAmount);
          reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,
            material.diffuseContribution*keepsakeField,uKeepsakeAmount);
        `)
        .replace('#include <tonemapping_fragment>',cabinTone)
    }
    return material
  }

  /** The room's lamps, screens and windows all change over time. */
  update(point:Vector3,room:RoomId,now:number){
    if(now-this.checked<90)return
    this.checked=now
    this.rooms.select(point,room,now,this.fields)
    const field=this.fields[0]
    if(!field)return
    field.adjust(this.lamps)
    if(field.revision===this.revision&&this.at.distanceToSquared(point)<.012**2)return
    this.revision=field.revision
    this.at.copy(point)
    const x=point.x/pitch,y=point.y/pitch,z=point.z/pitch
    const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z)
    const u=x-a,v=y-b,w=z-c
    sum.fill(0)
    for(let i=0;i<8;i++){
      const index=field.lookup(a+(i&1),b+((i>>1)&1),c+(i>>2))
      if(index<0)continue
      const share=(i&1?u:1-u)*(i&2?v:1-v)*(i&4?w:1-w)
      cell.fill(0)
      field.gather(index,cell)
      for(let k=0;k<28;k++)sum[k]+=cell[k]*share
    }
    // Inside a wall there are no usable samples. Keep the ordinary lights.
    if(sum[27]<.02){this.amount.value=0;return}
    this.terms.forEach((term,i)=>term.fromArray(sum,i*4))
    this.amount.value=1
  }
}
