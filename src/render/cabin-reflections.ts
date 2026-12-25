import {
  DataTexture, DataUtils, EquirectangularReflectionMapping, HalfFloatType, LinearFilter, Matrix4,
  MeshStandardMaterial, PMREMGenerator, RGBAFormat, ShaderChunk, Vector3, type Scene, type Texture,
  type WebGLRenderer, type WebGLCubeRenderTarget,
} from 'three'
import type {Room,RoomId} from '../station/layout'

const decode=Uint16Array.from({length:256},(_,i)=>DataUtils.toHalfFloat(2**(i/51)-1))
async function loadLight(id:RoomId){
  const image=new Image()
  image.src='./interior/light/'+id+'.webp'
  await image.decode()
  const canvas=document.createElement('canvas')
  const w=canvas.width=image.naturalWidth,h=canvas.height=image.naturalHeight
  const ctx=canvas.getContext('2d')!
  ctx.drawImage(image,0,0)
  const pixels=ctx.getImageData(0,0,w,h).data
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
  return texture
}

// Intersect the reflected ray with the cabin's interior faces, in the
// local frame of the probe. This keeps the light bars and end hatches
// on the correct side as the observer moves past a curved instrument.
const boxProjection=`
  uniform mat4 cabinFromWorld;
  uniform vec3 cabinExtent;
  varying vec3 vRackPosition;
  vec3 localReflection(vec3 direction){
    vec3 origin=clamp((cabinFromWorld*vec4(vRackPosition,1.)).xyz,-.96*cabinExtent,.96*cabinExtent);
    vec3 distance=(cabinExtent-sign(direction)*origin)/max(abs(direction),vec3(.0001));
    float t=min(distance.x,min(distance.y,distance.z));
    return normalize(origin+t*direction);
  }
`
const indirect=ShaderChunk.envmap_physical_pars_fragment.replace(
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
  private cache=new Map<RoomId,WebGLCubeRenderTarget>()
  private pending=new Set<RoomId>()
  private generation=0
  private filter?:PMREMGenerator
  private original:Texture|null
  private inverse={value:new Matrix4()}
  private box={value:new Vector3(1,1,1)}
  private offset=0
  private gain=0
  constructor(private scene:Scene,private limited:boolean){
    this.original=scene.environment
  }
  register(id:RoomId){this.available.add(id)}
  apply(material:MeshStandardMaterial){
    const setup=material.onBeforeCompile.bind(material)
    const key=material.customProgramCacheKey()
    material.customProgramCacheKey=()=>key+' local reflections'
    material.onBeforeCompile=(shader,renderer)=>{
      setup(shader,renderer)
      shader.uniforms.cabinFromWorld=this.inverse
      shader.uniforms.cabinExtent=this.box
      shader.vertexShader='varying vec3 vRackPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vRackPosition=(modelMatrix*vec4(transformed,1.)).xyz;
      `)
      shader.fragmentShader=boxProjection+shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>',indirect)
    }
  }
  // Capture directly into the shared HDR convolution pass. A separate
  // LDR cube would be copied and filtered on the visor's first draw.
  airlock(renderer:WebGLRenderer,position:Vector3){
    const filter=this.filter??=new PMREMGenerator(renderer)
    return filter.fromScene(this.scene,0,.025,18,{position})
  }
  private async load(id:RoomId,renderer:WebGLRenderer){
    const stamp=this.generation
    this.pending.add(id)
    try{
      const map=await loadLight(id)
      if(stamp!==this.generation){map.dispose();return}
      // Finish specular convolution between frames. Triggering a nested
      // PMREM pass in the middle of a draw can exhaust sampler units.
      // The probes share a resolution. Reuse the convolution programs
      // and scratch cubemap across rooms instead of linking on every visit.
      const pmrem=this.filter??=new PMREMGenerator(renderer)
      try{
        this.cache.set(id,pmrem.fromEquirectangular(map))
      }finally{
        map.dispose()
      }
      const max=this.limited?2:4
      for(const [key,tex] of this.cache){
        if(this.cache.size<=max)break
        if(key===this.active?.id||key===id)continue
        this.cache.delete(key)
        tex.dispose()
      }
    }catch{
      this.available.delete(id)
    }finally{
      this.pending.delete(id)
    }
  }
  select(renderer:WebGLRenderer,room:Room,now:number){
    if(this.active===room)return
    const {id}=room
    if(!this.available.has(id))return
    const tex=this.cache.get(id)
    if(!tex){
      if(!this.pending.has(id))void this.load(id,renderer)
      return
    }
    this.cache.delete(id)
    this.cache.set(id,tex)
    this.active=room
    this.scene.environment=tex.texture
    this.scene.environmentRotation.setFromQuaternion(room.rotation)
    this.inverse.value.copy(room.inverse)
    this.box.value.set(room.radius*.921,room.radius*.925,room.length*.488)
    this.offset=now
  }
  adjust(now:number,brightness:number){
    if(!this.active)return
    this.gain=Math.max(this.gain,Math.min(1,(now-this.offset)/270))
    this.scene.environmentIntensity=.008+(brightness*.523+.015)*this.gain
  }
  reset(){
    this.generation++
    this.filter?.dispose()
    this.filter=undefined
    this.active=undefined
    this.gain=0
    this.scene.environment=this.original
    this.scene.environmentRotation.set(0,0,0)
    for(const map of this.cache.values())map.dispose()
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
