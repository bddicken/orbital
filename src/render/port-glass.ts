import {
  DataTexture,MathUtils,Matrix4,Vector2,Vector3,Vector4,type Camera,type MeshBasicMaterial,type Texture,
} from 'three'
import {modules,type RoomId} from '../station/layout'
import {portFocus,portSampling,stationWindows,windowsOf} from '../station/window-layout'
import type {LabWindow} from '../station/lab-window'
import type {CabinLighting} from '../station/lighting'
import {cabinTexture,discard} from './cabin-texture'
import {stageTexture} from './staged-upload'

const blank=new DataTexture(new Uint8Array([0,0,0,255]),1,1)
blank.needsUpdate=true
const path=(name:string)=>'./interior/optics/'+name+'.webp?rev='+(name==='kibo'?3:name==='nauka'||name==='zvezda'?2:1)
const coating={value:blank as Texture}
let loading:Promise<void>|undefined
function polish(){
  if(!loading)loading=cabinTexture(path('surface')).then(async texture=>{
    await stageTexture(texture)
    coating.value=texture
  }).catch(()=>{loading=undefined}) // Retry the fine surface on the next visit.
  return loading
}

const projection=`
  uniform mat4 uPaneA,uPaneB;
  uniform vec4 uLens;
  varying vec4 vPane;
  varying vec3 vBounce;
`
const vertex=`
  vec4 windowPoint=modelMatrix*vec4(transformed,1.);
  vec3 a=(uPaneA*windowPoint).xyz;
  vec3 b=(uPaneB*windowPoint).xyz;
  bool second=dot(b,b)<dot(a,a);
  mat3 basis=second?mat3(uPaneB):mat3(uPaneA);
  vec3 p=second?b:a;
  vec3 ray=basis*(windowPoint.xyz-cameraPosition);
  vBounce=vec3(ray.xy,-ray.z);
  float nz=abs((basis*normalize(mat3(modelMatrix)*normal)).z);
  // Destiny's microscope slide shares this draw with the actual window.
  bool pane=abs(p.z)<.012&&length(p.xy)<uLens.x+.003;
  vPane=vec4(p.xy,float(second),pane?(nz>.995?1.:-1.):0.);
`
// Shared by the inside reflection and the transmitted view from outside.
export const portLightShader=`
  uniform vec4 uLens;
  uniform sampler2D uPanelImages;
  vec3 radianceAt(vec2 uv,vec2 dx,vec2 dy){
    vec3 c=textureGrad(uPanelImages,uv,dx,dy).rgb*2.5;
    return c*c*c;
  }
  vec3 portLight(vec2 point,vec3 dir,float layer){
    // Two-plane light field. Project onto the opposite racks, then
    // interpolate between the four surrounding sample positions.
    vec3 farPoint=normalize(dir+vec3(point*dir.z/uLens.y,0.));
    vec2 disk=farPoint.xy/(1.+farPoint.z);
    disk*=uLens.w/(1.+(uLens.w-1.)*length(disk));
    vec2 st=clamp(.5+.5*disk,vec2(.008),vec2(.992));
    vec2 key=clamp(1.+point/(${portSampling.spacing}*uLens.x),vec2(0.),vec2(2.));
    vec2 cell=min(floor(key),vec2(1.));
    vec2 blend=key-cell;
    vec2 pitch=vec2(1.,uLens.z)/3.;
    vec2 uv=(st+cell)*pitch+vec2(0.,layer*uLens.z);
    // Differentiate the continuous projection, never the jumps from
    // one tile to another at the axes of the sampling grid.
    vec2 dx=dFdx(st)*pitch,dy=dFdy(st)*pitch;
    vec3 v00=radianceAt(uv,dx,dy);
    vec3 v10=radianceAt(uv+vec2(pitch.x,0.),dx,dy);
    vec3 v01=radianceAt(uv+vec2(0.,pitch.y),dx,dy);
    vec3 v11=radianceAt(uv+pitch,dx,dy);
    return mix(mix(v00,v10,blend.x),mix(v01,v11,blend.x),blend.y);
  }
`
const field=portLightShader+`
  uniform vec3 uCabinLamps,uSkyA,uSkyB;
  #ifdef PORT_FINISH
    uniform sampler2D uCoating;
  #endif
  uniform vec2 uMounted;
  varying vec4 vPane;
  varying vec3 vBounce;
`
const finish=`
  // The collider is a thin solid disc. Draw just the near face, including
  // when a released Poisk door turns its outer surface toward the pilot.
  if(vPane.w<-.5)discard;
  if(vPane.w>.5){
    if(!gl_FrontFacing)discard;
    vec3 direction=normalize(vBounce);
    float mu=min(1.,abs(direction.z));
    vec2 point=vPane.xy;
    float edge=smoothstep(.69,1.,length(point)/uLens.x);
    float seated=mix(uMounted.x,uMounted.y,vPane.z);
    float dust=0.;
    float film=0.;
    #ifdef PORT_FINISH
      vec2 materialUV=.5+point*1.69+vec2(.021,-.032)*vPane.z;
      vec3 surface=texture2D(uCoating,materialUV).rgb;
      film=surface.r*(.21+.54*edge);
      dust=surface.g;
      vec2 polish=vec2(surface.b,texture2D(uCoating,materialUV.yx).b)-.5;
      direction.xy+=.005*polish*step(2.,float(textureSize(uCoating,0).x));
      direction=normalize(direction);
    #endif
    vec3 reflected=vec3(0.);
    if(direction.z>0.&&seated>.001&&textureSize(uPanelImages,0).x>1){
      reflected=portLight(point,direction,vPane.z);
      #ifdef PORT_FINISH
        // A second, weaker return through the stack separates at
        // oblique angles. Use the refracted angle inside the glass.
        vec2 offset=.052*direction.xy*inversesqrt(1.23+mu*mu);
        vec3 secondary=portLight(point+offset,direction,vPane.z);
        reflected=mix(reflected,secondary,vec3(.233,.212,.243));
      #endif
    }
    vec3 lamps=uCabinLamps/8.2;
    vec3 sky=min(mix(uSkyA,uSkyB,vPane.z),vec3(1.5))*seated;
    vec3 haze=lamps*(.022+.014*edge)+(.126*lamps+.275*sky)*(film+3.4*dust);
    outgoingLight=lamps*reflected*seated*.86+haze*vec3(.71,.84,1.);
    diffuseColor.a=min(.82,.057+.64*pow(1.-mu,4.8)+.011*film+.275*dust);
  }
`

export class PortGlass {
  private readonly images:PortField
  private polished=false
  private pending?:Promise<void>
  private mounted=new Vector2(1,1)
  private frames:{view:Matrix4;local:Matrix4}[]
  constructor(private id:RoomId,material:MeshBasicMaterial,lighting:CabinLighting,private limited:boolean){
    const panes=windowsOf(id)
    this.frames=panes.map(({center,outward,up})=>{
      const axis=outward.clone().negate()
      const local=new Matrix4().makeBasis(new Vector3().crossVectors(up,axis),up,axis).setPosition(center)
      return {view:new Matrix4().multiplyMatrices(modules[id].transform,local).invert(),local}
    })
    const [a,b=a]=this.frames
    const [first,second=first]=lighting.daylight.register(id).weights
    this.images=windowField(lighting,id)
    material.name='Pressure window'
    material.customProgramCacheKey=()=>limited?'port glass':'port glass coating'
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{
        uPaneA:{value:a.view},uPaneB:{value:b.view},uLens:{value:this.images.lens},uPanelImages:this.images.image,
        uSkyA:{value:first},uSkyB:{value:second},uCabinLamps:{value:lighting.lamps},uMounted:{value:this.mounted},
      })
      if(!limited)shader.uniforms.uCoating=coating
      shader.vertexShader=projection+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+vertex)
      shader.fragmentShader=(limited?'':'#define PORT_FINISH\n')+field+
        shader.fragmentShader.replace('#include <opaque_fragment>',finish+'\n#include <opaque_fragment>')
    }
  }
  // The Poisk plugs first move inboard, then swing across the end of
  // the room. Keep the coating attached and fade the seated reflection.
  move(index:number,panel:Matrix4,travel:number){
    const {view,local}=this.frames[index]
    view.multiplyMatrices(modules[this.id].transform,panel).multiply(local).invert()
    this.mounted.setComponent(index,1-MathUtils.smoothstep(travel,0,.34))
  }
  prepare(load=cabinTexture){
    if(this.pending)return this.pending
    const images=this.images.prepare(this,load)
    if(this.limited||this.polished||coating.value!==blank)return images
    this.polished=true
    const pending=Promise.all([images,polish()]).then(()=>{
      if(this.pending===pending)this.pending=undefined
    })
    return this.pending=pending
  }
  release(){
    this.pending=undefined
    this.polished=false
    this.images.release(this)
  }
}

// A lab can be seen from either side. Its two panes and both cameras
// share one decoded field, including an upload already in flight.
class PortField {
  readonly image={value:blank as Texture}
  readonly lens:Vector4
  private count:number
  private pending?:Promise<void>
  private generation=0
  private retry=0
  private users=new Set<object>()
  constructor(private id:RoomId){
    const panes=windowsOf(id)
    this.count=panes.length
    this.lens=new Vector4(panes[0].bottom/2,portFocus[id],1/this.count,portSampling.concentration)
  }
  prepare(user:object,load=cabinTexture){
    this.users.add(user)
    if(this.pending)return this.pending
    if(this.image.value!==blank||performance.now()<this.retry)return
    const generation=this.generation
    this.pending=load(path(this.id)).then(async map=>{
      const width=3*portSampling.resolution
      if(this.generation!==generation||map.image?.width!==width||map.image.height!==width*this.count){
        discard(map)
        if(this.generation===generation)this.retry=performance.now()+30000
        return
      }
      await stageTexture(map)
      if(this.generation!==generation){discard(map);return}
      this.image.value=map
    }).catch(()=>{if(this.generation===generation)this.retry=performance.now()+30000})
      .finally(()=>{if(this.generation===generation)this.pending=undefined})
    return this.pending
  }
  release(user:object){
    if(!this.users.delete(user)||this.users.size)return
    this.generation++
    this.pending=undefined
    this.retry=0
    if(this.image.value!==blank)discard(this.image.value)
    this.image.value=blank
  }
}

const fields=new WeakMap<CabinLighting,Map<RoomId,PortField>>()
function windowField(lighting:CabinLighting,id:RoomId){
  let rooms=fields.get(lighting)
  if(!rooms)fields.set(lighting,rooms=new Map())
  let field=rooms.get(id)
  if(!field)rooms.set(id,field=new PortField(id))
  return field
}

const local=new Vector3()

// The same inward light field is visible through the glass from an EVA.
// The WORF debris pane lies farther out than its image plane. At Kibo
// the two planes coincide, and the field includes the complete bore.
export class PortOptics {
  readonly power=new Vector4()
  readonly transmission=new Vector4()
  readonly bore:Vector4
  readonly up:Vector4
  readonly field:PortField
  private readonly center:Vector3
  private active=false
  constructor(lighting:CabinLighting,readonly spec:LabWindow,id:'kibo'|'destiny',index:number){
    const pane=stationWindows(id)[index]
    this.center=spec.center.clone().addScaledVector(spec.outward,spec.glass)
    this.bore=new Vector4(...this.center.toArray(),spec.radius)
    this.up=new Vector4(...pane.up.toArray(),index)
    this.transmission.w=local.subVectors(this.center,pane.center).dot(spec.outward)
    this.field=windowField(lighting,id)
  }
  release(){
    if(!this.active)return
    this.active=false
    this.field.release(this)
    this.transmission.set(0,0,0,this.transmission.w)
  }
  update(camera:Camera,height:number,source:Vector4,closed:number){
    const {radius,outward}=this.spec
    const distance=local.subVectors(camera.position,this.center).dot(outward)
    const p=camera.projectionMatrix.elements
    local.copy(this.center).applyMatrix4(camera.matrixWorldInverse)
    const pixels=height*Math.abs(p[5])*radius/Math.max(.025,-local.z)
    // Hysteresis at the threshold keeps the map resident through a pan.
    const margin=this.active?radius*2:radius
    const visible=closed<1&&distance>.002&&local.z<radius&&pixels>(this.active?14:24)&&
      (Math.abs(local.x)-margin)*Math.abs(p[0])< -local.z&&
      (Math.abs(local.y)-margin)*Math.abs(p[5])< -local.z
    if(!visible)return this.release()
    this.active=true
    if(this.field.image.value===blank)void this.field.prepare(this)
    const gain=MathUtils.smoothstep(pixels,24,46)
    this.transmission.set(source.x*gain,source.y*gain,source.z*gain,this.transmission.w)
  }
}
