import {
  Color,DoubleSide,HalfFloatType,LinearMipmapLinearFilter,MathUtils,Matrix4,
  PerspectiveCamera,Scene,ShaderMaterial,Vector3,Vector4,WebGLRenderTarget,
  type Texture,type WebGLRenderer,
} from 'three'
import {CrewEmitters,projectors} from './crew-emitters'
import type {CrewRig} from '../crew/rig'
import type {Profile} from '../flight/profile'
import type {OccupantLight} from './occupant-light'

function pool<T>(create:()=>T){
  return {value:Array.from({length:projectors},create)}
}

const vertexShader=`
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
uniform float uMiddle;
varying float vDistance;
void main(){
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vDistance=-mvPosition.z-uMiddle;
}
`
const fragmentShader=`
varying float vDistance;
void main(){
  float x=dFdx(vDistance),y=dFdy(vDistance);
  gl_FragColor=vec4(vDistance,1.,vDistance*vDistance+.24*(x*x+y*y),1.);
}
`

/** Depth moments of the current pose, viewed from the strongest real
 * emitters. Geometry and the skeleton are shared with the colour pass.
 * Each atlas region has its own projection and emitter aperture. */
export class CrewShadow {
  readonly uniforms={
    uCaster:{value:null as Texture|null},uSources:{value:0},uFill:{value:1},
    uProject:pool(()=>new Matrix4()),uPlace:pool(()=>new Vector4()),
    uEmitter:pool(()=>new Vector4()),uCone:pool(()=>new Vector4()),uPower:pool(()=>new Vector4()),
  }
  private emitters=new CrewEmitters()
  private target=new WebGLRenderTarget(1024,1024,{
    type:HalfFloatType,minFilter:LinearMipmapLinearFilter,generateMipmaps:true,
  })
  private eye=new PerspectiveCamera(76,1,.022,8)
  private mid={value:0}
  private depth=new ShaderMaterial({vertexShader,fragmentShader,side:DoubleSide,uniforms:{uMiddle:this.mid}})
  private proxy=new WeakMap<CrewRig,{scene:Scene;update:()=>void}>()
  private old=new Color()
  private x=new Vector3()
  private y=new Vector3()
  private z=new Vector3()
  private offset=new Vector3()

  constructor(){
    this.uniforms.uCaster.value=this.target.texture
  }

  model(rig:CrewRig){
    const existing=this.proxy.get(rig)
    if(existing)return existing
    const scene=new Scene()
    const casters=rig.meshes.filter(m=>m.castShadow).map(source=>{
      const proxy=source.clone(false)
      proxy.material=this.depth
      proxy.matrixAutoUpdate=false
      proxy.morphTargetInfluences=source.morphTargetInfluences
      scene.add(proxy)
      return {source,proxy}
    })
    const update=()=>{
      rig.model.updateMatrixWorld(true)
      for(const {source,proxy} of casters)proxy.matrix.copy(source.matrixWorld)
    }
    const model={scene,update}
    this.proxy.set(rig,model)
    return model
  }

  private align(i:number,view:PerspectiveCamera){
    const {eye,emitters,x,y,z,offset,uniforms:u}=this
    const source=emitters.sources[i]
    const at=source.at
    const distance=at.distanceTo(emitters.center)
    eye.position.copy(at)
    z.subVectors(at,emitters.center).normalize()
    y.crossVectors(z,source.u)
    if(y.lengthSq()<1.e-6)y.set(0,Math.abs(z.y)<.97?1:0,Math.abs(z.y)<.97?0:1)
    eye.up.copy(y).normalize()
    eye.lookAt(emitters.center)
    eye.updateMatrixWorld()
    const tangent=MathUtils.clamp(1.13/Math.sqrt(Math.max(.024,distance*distance-.712)),.18,2.23)
    eye.fov=MathUtils.radToDeg(2*Math.atan(tangent))
    eye.updateProjectionMatrix()
    this.mid.value=distance
    u.uProject.value[i].multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse).multiply(view.matrixWorld)
    x.setFromMatrixColumn(eye.matrixWorld,0)
    y.setFromMatrixColumn(eye.matrixWorld,1)
    const half=.5/tangent
    if(source.u.lengthSq()>0){
      u.uEmitter.value[i].set(half*x.dot(source.u),half*y.dot(source.u),
        half*x.dot(source.v),half*y.dot(source.v))
    }else u.uEmitter.value[i].set(half*source.halfX,0,0,half*source.halfY)
    offset.copy(at).applyMatrix4(view.matrixWorldInverse)
    u.uPlace.value[i].set(offset.x,offset.y,offset.z,distance)
    // L in the receiver shader points from the surface to the lamp.
    offset.copy(source.normal).negate().transformDirection(view.matrixWorldInverse)
    u.uCone.value[i].set(offset.x,offset.y,offset.z,Math.max(.15,-z.dot(source.normal)))
    u.uPower.value[i].set(source.power,source.strength,.5*(i%2),.5*(i>>1))
  }
  capture(renderer:WebGLRenderer,view:PerspectiveCamera,rig:CrewRig,profile:Profile,light:OccupantLight){
    const {target,uniforms:u}=this
    const count=this.emitters.update(light.active,profile,rig)
    u.uSources.value=count
    u.uFill.value=this.emitters.fill
    if(!count)return
    const {scene,update}=this.model(rig)
    update()
    const previous=renderer.getRenderTarget()
    renderer.getClearColor(this.old)
    const alpha=renderer.getClearAlpha()
    renderer.setClearColor(0,0)
    try{
      target.viewport.set(0,0,target.width,target.height)
      renderer.setRenderTarget(target)
      renderer.clear()
      const edge=target.width/2
      for(let i=0;i<count;i++){
        this.align(i,view)
        target.viewport.set(i%2*edge,(i>>1)*edge,edge,edge)
        target.texture.mipmapsAutoUpdate=i===count-1
        renderer.setRenderTarget(target)
        renderer.render(scene,this.eye)
      }
    }finally{
      renderer.setClearColor(this.old,alpha)
      renderer.setRenderTarget(previous)
    }
  }
}
