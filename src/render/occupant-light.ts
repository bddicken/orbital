import {
  Data3DTexture,DataUtils,HalfFloatType,LinearFilter,Vector3,
  type MeshStandardMaterial,
} from 'three'
import {OccupiedRooms,pitch,type ProbeVolume} from './probe-volume'
import {fullDirect} from './cabin-direct'
import {eyeTone} from './eye-response'
import type {CrewRig} from '../crew/rig'
import type {HatchGlove} from '../flight/hatch-glove'
import type {Profile} from '../flight/profile'
import type {RoomId} from '../station/layout'
import type {CabinLighting} from '../station/lighting'

export type Occupant=CrewRig|HatchGlove

const side=12,plane=side*side*side
const aim=new Vector3()
const terms=new Float32Array(28)
const toHalf=DataUtils.toHalfFloat

// Hardware interpolation takes place independently within each of the
// seven regions of the 3D texture. Clamp to texel centres, never between
// unrelated harmonic bands.
const uniforms=`
uniform highp sampler3D uRoomVolume;
uniform vec3 uGridCorner;
uniform float uGridAmount,uEyeShadows;
varying vec3 vProbePoint;

vec4 cabinBand(vec3 p,float band){
  return texture(uRoomVolume,vec3(p.xy,(p.z+band)/7.));
}
vec3 diffuseLobes(vec3 n,vec4 a,vec4 b,vec4 c,vec4 d,vec4 e,vec4 f,vec4 g){
  vec3 low=a.rgb+vec3(a.w,b.xy)*n.x+vec3(b.zw,c.x)*n.y+c.yzw*n.z;
  vec3 high=d.rgb*(n.x*n.y)+vec3(d.w,e.xy)*(n.y*n.z)+vec3(e.zw,f.x)*(n.z*n.x)
      +f.yzw*(n.x*n.x-n.y*n.y)+g.xyz*(3.*n.z*n.z-1.);
  return max(.018*a.rgb,low+.976*high);
}
vec4 roomIrradiance(vec3 p,vec3 n,vec4 transmission,vec4 block){
  vec3 t=clamp(p*${1/pitch}.0-uGridCorner,vec3(.0),vec3(${side-1}.0));
  t=(t+.5)/${side}.0;
  vec4 a=cabinBand(t,0.),b=cabinBand(t,1.),c=cabinBand(t,2.);
  vec4 d=cabinBand(t,3.),e=cabinBand(t,4.),f=cabinBand(t,5.),g=cabinBand(t,6.);
  // A narrow source has only positive power. Limit ringing at grazing
  // incidence, while preserving a dark side where the room is unlit.
  vec3 light=diffuseLobes(n,a,b,c,d,e,f,g);
  #ifdef CREW_SKIN
    // The broader red component follows a second normal filtered
    // along connected tissue. A third lobe describes light transmitted
    // through a short path, especially on ears and the tips of fingers.
    vec3 smoothN=normalize(transmission.xyz)*mat3(viewMatrix);
    vec3 wide=diffuseLobes(smoothN,a,b,c,d,e,f,g);
    light=mix(light,wide,vec3(.68,.356,.219));
    vec3 back=diffuseLobes(-smoothN,a,b,c,d,e,f,g);
    // Undo the cosine convolution on the blocked portion only. Attenuate
    // the higher bands as the occluder covers more of the hemisphere.
    // The static contact term already contains its mean absorption.
    float density=length(block.xyz);
    vec3 axis=(block.xyz*mat3(viewMatrix))/max(.0001,density);
    float width=clamp(density/max(.0001,block.w),0.,1.);
    vec3 first=vec3(a.w,b.xy)*axis.x+vec3(b.zw,c.x)*axis.y+c.yzw*axis.z;
    vec3 second=d.rgb*(axis.x*axis.y)+vec3(d.w,e.xy)*(axis.y*axis.z)
      +vec3(e.zw,f.x)*(axis.z*axis.x)+f.yzw*(axis.x*axis.x-axis.y*axis.y)
      +g.xyz*(3.*axis.z*axis.z-1.);
    vec3 occluder=a.rgb+1.5*width*first+3.37*width*width*width*second;
    light-=clamp(block.w*(occluder-light),-.17*light,.74*light)*vec3(.62,.79,.855);
    light+=transmission.w*vec3(.156,.048,.019)*max(vec3(0.),back-.23*light);
  #endif
  return vec4(light/max(.0001,g.w),uGridAmount*smoothstep(.02,.51,g.w));
}
`

// Keep punctual and rectangular highlights. The moving solar beam already
// has its own geometric shadow pass, so preserve its diffuse component too.
export const fieldLights=fullDirect
  .replace('#if ( NUM_SPOT_LIGHTS > 0 )',`
    vec3 beforeSun=reflectedLight.directDiffuse;
    #if ( NUM_SPOT_LIGHTS > 0 )`)
  .replace('#if ( NUM_DIR_LIGHTS > 0 )',`
    vec3 solarDiffuse=reflectedLight.directDiffuse-beforeSun;
    #if ( NUM_DIR_LIGHTS > 0 )`)

export class OccupantLight {
  private data=new Uint16Array(plane*28)
  private texture=new Data3DTexture(this.data,side,side,side*7)
  private corner=new Vector3(999,999,999)
  private amount={value:0}
  private previous:ProbeVolume[]=[]
  readonly active:ProbeVolume[]=[]
  private revisions:number[]=[]
  private sunlight=-1
  private last=-Infinity
  private uploaded=-Infinity
  private ready=false
  private focus=new Vector3()
  constructor(private rig:Occupant,private rooms:OccupiedRooms,private lamps:CabinLighting){
    this.texture.type=HalfFloatType
    this.texture.minFilter=this.texture.magFilter=LinearFilter
    this.texture.needsUpdate=true
    const materials=new Set(rig.meshes.map(m=>m.material as MeshStandardMaterial))
    for(const m of materials)this.apply(m,m.name==='face'&&rig.meshes.some(o=>o.material===m&&o.geometry.hasAttribute('_scatter')))
  }
  private apply(material:MeshStandardMaterial,skin:boolean){
    const prior=material.customProgramCacheKey()
    const before=material.onBeforeCompile.bind(material)
    const optic=material.name==='iris'&&'cornea' in this.rig&&!!this.rig.cornea
    material.customProgramCacheKey=()=>prior+' room irradiance'
    material.onBeforeCompile=(shader,renderer)=>{
      before(shader,renderer)
      shader.uniforms.uEyeShadows=this.lamps.response.shadows
      shader.uniforms.uRoomVolume={value:this.texture}
      shader.uniforms.uGridCorner={value:this.corner}
      shader.uniforms.uGridAmount=this.amount
      shader.vertexShader='varying vec3 vProbePoint;\n'+shader.vertexShader
        .replace('#include <project_vertex>',`
          #include <project_vertex>
          vProbePoint=(modelMatrix*vec4(transformed,1.)).xyz;
        `)
      shader.fragmentShader=(skin?'#define CREW_SKIN\n':'')+uniforms+shader.fragmentShader
        .replace('#include <lights_fragment_begin>',fieldLights)
        .replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          vec3 roomNormal=${optic?'ocularNormal':'normal'}*mat3(viewMatrix);
          vec4 field=roomIrradiance(vProbePoint,roomNormal,${skin?'vScatter,vLocalBlock':'vec4(0.),vec4(0.)'});
          reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,solarDiffuse,field.w);
          reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,
            material.diffuseContribution*field.rgb,field.w);
        `)
        .replace('#include <tonemapping_fragment>',eyeTone)
    }
    material.needsUpdate=true
  }

  dispose(){this.texture.dispose()}
  private fill(){
    const {active,data,corner}=this
    const sun=this.lamps.daylight.occupied.current
    let n=0
    for(let z=0;z<side;z++)for(let y=0;y<side;y++)for(let x=0;x<side;x++,n++){
      terms.fill(0)
      for(let i=0;i<active.length;i++){
        const volume=active[i]
        const index=volume.lookup(x+corner.x,y+corner.y,z+corner.z)
        if(index>=0)volume.gather(index,terms)
      }
      sun?.add(x+corner.x,y+corner.y,z+corner.z,terms)
      for(let i=0;i<7;i++){
        const k=4*(n+plane*i)
        data[k]=toHalf(terms[4*i])
        data[k+1]=toHalf(terms[4*i+1])
        data[k+2]=toHalf(terms[4*i+2])
        data[k+3]=toHalf(terms[4*i+3])
      }
    }
    this.texture.needsUpdate=true
  }
  update(profile:Profile,id:RoomId,now:number){
    const dt=now-this.last
    this.last=now
    if(dt<0||dt>900)this.amount.value=0
    this.rooms.select(profile.center,id,now,this.active)
    profile.midpoint(aim).multiplyScalar(1/pitch).addScalar(-side*.5).ceil()
    const changed=this.previous.length!==this.active.length||
      this.active.some((field,i)=>field!==this.previous[i])||!aim.equals(this.corner)
    if(changed||now-this.uploaded>43){
      const sky=this.lamps.daylight
      const revision=sky.occupied.update(sky.solar,now)
      let dirty=changed||revision!==this.sunlight
      this.sunlight=revision
      for(let i=0;i<this.active.length;i++){
        const field=this.active[i]
        field.adjust(this.lamps)
        if(this.revisions[i]!==field.revision)dirty=true
        this.revisions[i]=field.revision
      }
      if(dirty){
        this.ready=this.active.length>0
        this.previous=this.active.slice()
        this.corner.copy(aim)
        if(this.ready)this.fill()
      }
      this.uploaded=now
    }
    const rig=this.rig
    if('cornea' in rig&&rig.cornea){
      rig.world(rig.bones.eyeL,this.focus).lerp(rig.world(rig.bones.eyeR,aim),.5)
      const value=rig.cornea.reflections.update(this.focus,this.active)
      const bounce=this.lamps.daylight.occupied.current?.incident(this.focus)??0
      rig.cornea.exposure((value??this.lamps.transport.g)+bounce,dt)
    }
    this.amount.value=this.ready?Math.min(1,this.amount.value+Math.max(0,Math.min(60,dt))/165):0
  }
}
