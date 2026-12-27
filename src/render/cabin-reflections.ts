import {
  DataTexture, DataUtils, EquirectangularReflectionMapping, HalfFloatType, LinearFilter, Matrix4,
  MeshStandardMaterial, PMREMGenerator, RGBAFormat, ShaderChunk, Vector3, type Color, type Scene, type Texture,
  type WebGLRenderer, type WebGLCubeRenderTarget,
} from 'three'
import {lightFile} from '../station/cabin-assets'
import type {Room,RoomId} from '../station/layout'
import {readPixels,type Pixels} from './pixels'

const linear=Float32Array.from({length:256},(_,i)=>2**(i/51)-1)
const decode=Uint16Array.from(linear,x=>DataUtils.toHalfFloat(x))

// Meter the room once, before convolution. The panorama is in linear
// radiance after decoding. Weight each row by its solid angle and limit
// the contribution of bare lamps so a small hotspot cannot set exposure.
export function roomLuminance({width,height,pixels}:Pixels){
  let sum=0,weight=0
  for(let y=0;y<height;y++){
    const area=Math.sin(Math.PI*(y+.5)/height)
    let row=0
    for(let i=y*width*4,end=i+width*4;i<end;i+=4){
      const value=.213*linear[pixels[i]]+.715*linear[pixels[i+1]]+.072*linear[pixels[i+2]]
      row+=Math.min(1,value)
    }
    sum+=row*area
    weight+=width*area
  }
  return sum/weight
}

async function loadLight(id:RoomId){
  const image=await readPixels(lightFile(id,'.webp'))
  const {width:w,height:h,pixels}=image
  const data=new Uint16Array(pixels.length)
  for(let i=0;i<data.length;i+=4){
    data[i]=decode[pixels[i]]
    data[i+1]=decode[pixels[i+1]]
    data[i+2]=decode[pixels[i+2]]
    data[i+3]=15360 // half-float 1
  }
  const texture=new DataTexture(data,w,h,RGBAFormat,HalfFloatType)
  texture.mapping=EquirectangularReflectionMapping
  texture.minFilter=texture.magFilter=LinearFilter
  texture.needsUpdate=true
  return {texture,luminance:roomLuminance(image)}
}

// Intersect the reflected ray with the cabin's interior faces, in the
// local frame of the probe. This keeps the light bars and end hatches
// on the correct side as the observer moves past a curved instrument.
export const helmetProbe=(room:Room)=>room.id==='quest'?new Vector3(0,.286,-.62):new Vector3(0,.25,.486)
function extent(room:Room,out=new Vector3()){
  return out.set(room.radius*.921,room.radius*.925,room.length*.488)
}
const boxProjection=`
  uniform mat4 cabinFromWorld;
  uniform vec3 cabinExtent;
  varying vec3 vRackPosition;
  #ifdef AIRLOCK_PROBE
    uniform vec3 cabinProbe;
  #endif
  vec3 localReflection(vec3 direction){
    // The baked panoramas are centred on the room and use its axes.
    // A live PMREM is in world axes, offset between the two helmets.
    #ifdef AIRLOCK_PROBE
      direction=mat3(cabinFromWorld)*direction;
    #endif
    vec3 origin=clamp((cabinFromWorld*vec4(vRackPosition,1.)).xyz,-.96*cabinExtent,.96*cabinExtent);
    vec3 distance=(cabinExtent-sign(direction)*origin)/max(abs(direction),vec3(.0001));
    float t=min(distance.x,min(distance.y,distance.z));
    vec3 hit=origin+t*direction;
    #ifdef AIRLOCK_PROBE
      hit=transpose(mat3(cabinFromWorld))*(hit-cabinProbe);
    #endif
    return normalize(hit);
  }
`
// The panoramas are traced under neutral lights. Tint only this source
// of reflected radiance. A live window, LCD or on-screen reflection
// already contains the colour of its own illumination.
const balanced=ShaderChunk.envmap_physical_pars_fragment.replaceAll(
  'envMapColor.rgb * envMapIntensity','envMapColor.rgb * uProbeWhite * envMapIntensity')
const indirect=balanced.replace(
  'envMapRotation * reflectVec, roughnessToMip',
  'localReflection(envMapRotation * reflectVec), roughnessToMip')

export function instrumentGlass(film=false){
  const mat=new MeshStandardMaterial({
    transparent:true,opacity:.071,depthWrite:false,vertexColors:true,roughness:film?.165:.078,metalness:film?.68:.961,
  })
  mat.name=film?'film':'instrumentGlass'
  mat.customProgramCacheKey=()=>film?'clear packaging':'experiment window'
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float angle=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      // A small reflected fixture can be thousands of times brighter
      // than the glass. Bound the peak before alpha compositing.
      float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
      outgoingLight/=1.+.22*peak;
      diffuseColor.a=${film?'.166+.685*pow(1.-angle,1.7)':'.071+.69*pow(1.-angle,4.)'};
      #include <opaque_fragment>
    `)
  }
  return mat
}

export class CabinReflections {
  private available=new Set<RoomId>()
  private active?:Room
  private waiting?:RoomId
  private cache=new Map<RoomId,{target:WebGLCubeRenderTarget;luminance:number}>()
  luminance?:number
  private pending=new Map<RoomId,Promise<void>>()
  private generation=0
  private filter?:PMREMGenerator
  private original:Texture|null
  private inverse={value:new Matrix4()}
  private box={value:new Vector3(1,1,1)}
  private offset=0
  private gain=0
  constructor(private scene:Scene,private limited:boolean,private white:Color){
    this.original=scene.environment
  }
  register(id:RoomId){this.available.add(id)}
  apply(material:MeshStandardMaterial,airlock?:Room){
    const setup=material.onBeforeCompile.bind(material)
    const key=material.customProgramCacheKey()
    // Keep the capture frame with its own material, also when a helmet
    // is seen through a hatch from the neighbouring room.
    const inverse=airlock?{value:airlock.inverse}:this.inverse
    const box=airlock?{value:extent(airlock)}:this.box
    material.customProgramCacheKey=()=>key+(airlock?' visor reflections':' local reflections')
    material.onBeforeCompile=(shader,renderer)=>{
      setup(shader,renderer)
      shader.uniforms.uProbeWhite={value:this.white}
      shader.uniforms.cabinFromWorld=inverse
      shader.uniforms.cabinExtent=box
      if(airlock)shader.uniforms.cabinProbe={value:helmetProbe(airlock)}
      shader.fragmentShader=(airlock?'#define AIRLOCK_PROBE\n':'')+boxProjection+
        'uniform vec3 uProbeWhite;\n'+shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>',indirect)
      shader.vertexShader='varying vec3 vRackPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vRackPosition=(modelMatrix*vec4(transformed,1.)).xyz;
      `)
    }
  }
  // Capture directly into the shared HDR convolution pass. A separate
  // LDR cube would be copied and filtered on the visor's first draw.
  airlock(renderer:WebGLRenderer,position:Vector3){
    const filter=this.filter??=new PMREMGenerator(renderer)
    return filter.fromScene(this.scene,0,.025,18,{position})
  }
  // Convolve the incoming room's panorama without changing the one the
  // pilot is still looking at. select() installs it on the first draw.
  prepare(id:RoomId,renderer:WebGLRenderer){
    if(!this.available.has(id)||this.cache.has(id))return
    let task=this.pending.get(id)
    if(!task){
      task=this.load(id,renderer)
      this.pending.set(id,task)
    }
    return task
  }
  private async load(id:RoomId,renderer:WebGLRenderer){
    const stamp=this.generation
    try{
      const {texture:map,luminance}=await loadLight(id)
      if(stamp!==this.generation){map.dispose();return}
      // Finish specular convolution between frames. Triggering a nested
      // PMREM pass in the middle of a draw can exhaust sampler units.
      // The probes share a resolution. Reuse the convolution programs
      // and scratch cubemap across rooms instead of linking on every visit.
      const pmrem=this.filter??=new PMREMGenerator(renderer)
      try{
        this.cache.set(id,{target:pmrem.fromEquirectangular(map),luminance})
      }finally{
        map.dispose()
      }
      const max=this.limited?2:4
      for(const [key,{target}] of this.cache){
        if(this.cache.size<=max)break
        if(key===this.active?.id||key===id)continue
        this.cache.delete(key)
        target.dispose()
      }
    }catch{
      if(stamp===this.generation)this.available.delete(id)
    }finally{
      if(stamp===this.generation)this.pending.delete(id)
    }
  }
  select(renderer:WebGLRenderer,room:Room,now:number){
    const {id}=room
    const probe=this.cache.get(id)
    // The old reflection may stay on screen during a download. A missing
    // probe should still leave this room at the neutral exposure.
    this.luminance=probe?.luminance
    if(this.active===room)return
    if(!this.available.has(id))return
    if(!probe){
      this.waiting=id
      void this.prepare(id,renderer)
      return
    }
    // Fade in a probe that finishes while the room is visible. A probe
    // prepared before entry should light the very first frame fully.
    if(this.waiting!==id)this.gain=1
    this.waiting=undefined
    this.cache.delete(id)
    this.cache.set(id,probe)
    this.active=room
    this.scene.environment=probe.target.texture
    this.scene.environmentRotation.setFromQuaternion(room.rotation)
    this.inverse.value.copy(room.inverse)
    extent(room,this.box.value)
    this.offset=now
  }
  adjust(now:number,brightness:number){
    if(!this.active)return
    this.gain=Math.max(this.gain,Math.min(1,(now-this.offset)/270))
    this.scene.environmentIntensity=.008+(brightness*.523+.015)*this.gain
  }
  reset(){
    this.generation++
    this.pending.clear()
    this.filter?.dispose()
    this.filter=undefined
    this.active=undefined
    this.waiting=undefined
    this.luminance=undefined
    this.gain=0
    this.scene.environment=this.original
    this.scene.environmentRotation.set(0,0,0)
    for(const {target} of this.cache.values())target.dispose()
    this.cache.clear()
  }
}

// The liquid bridge reflects the two narrow strobe strips mounted in
// its frame. Their image follows the rotating surface normal, including
// the small longitudinal tilt of the constant-curvature meniscus.
export function siliconeOil(){
  const mat=new MeshStandardMaterial({
    transparent:true,opacity:.64,depthWrite:false,vertexColors:true,roughness:.047,metalness:.76,
  })
  mat.customProgramCacheKey=()=>'FPEF oil'
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 cellUp;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      cellUp=normalize(normalMatrix*vec3(0.,1.,0.));`)
    shader.fragmentShader='varying vec3 cellUp;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      float c=clamp(dot(normal,eye),0.,1.);
      float grazing=pow(1.-c,2.);
      float band=dot(reflect(-eye,normal),cellUp);
      float strobe=exp(-28.*abs(band-.814))+.54*exp(-46.*abs(band+.56));
      float fill=exp(-8.*abs(band+.937));
      outgoingLight=outgoingLight*.34/(1.+.21*outgoingLight)+
                    vec3(.82,1.14,1.36)*strobe+vec3(.96,.42,.157)*fill*.78;
      outgoingLight+=vec3(.144,.234,.302)*grazing;
      diffuseColor.a=min(.95,.48+.44*grazing+.41*strobe+.25*fill);
      #include <opaque_fragment>`)
  }
  return mat
}
