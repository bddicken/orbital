import {
  BufferGeometry,Color,DoubleSide,HalfFloatType,LinearMipmapLinearFilter,MathUtils,Matrix4,
  PerspectiveCamera,Scene,ShaderMaterial,Vector3,Vector4,WebGLRenderTarget,
  type Mesh,type Texture,type WebGLRenderer,
} from 'three'
import {releaseBuffer} from '../buffers'
import {retiredGeometry,retireGeometry} from './cabin-buffers'
import {cabinLevels,type CabinLevels} from './cabin-levels'
import {CrewEmitters,projectors} from './crew-emitters'
import {bendSleeve} from './surfaces'
import type {Profile} from '../flight/profile'
import type {Occupant,OccupantLight} from './occupant-light'

// Switch between frames, leaving all colour, Sun and contact geometry
// intact. An eviction can finish while the optional index file is loading.
function reduce(casters:{source:Mesh;proxy:Mesh}[],levels:CabinLevels){
  let full=0,light=0
  const changes=[]
  for(const {source,proxy} of casters){
    const g=source.geometry
    if(retiredGeometry(g)||!g.index)return false
    const index=levels.attach(g,1)?.tiers[0]
    full+=g.index.count
    light+=index?.count??g.index.count
    if(index)changes.push({g,proxy,index})
  }
  // Only refresh twice as often if two passes are cheaper than one.
  if(2*light>=full)return false
  for(const {g,proxy,index} of changes){
    const reduced=new BufferGeometry()
    reduced.attributes=g.attributes
    reduced.morphAttributes=g.morphAttributes
    reduced.morphTargetsRelative=g.morphTargetsRelative
    reduced.boundingSphere=g.boundingSphere
    reduced.boundingBox=g.boundingBox
    reduced.index=index
    proxy.geometry=reduced
    g.addEventListener('dispose',()=>{
      // Device recovery drops GPU resources but keeps the live indices.
      if(retiredGeometry(g)){
        retireGeometry(reduced)
        releaseBuffer(index.array.buffer)
      }else reduced.dispose()
    })
  }
  return true
}

interface ShadowModel {
  scene:Scene
  reduction?:Promise<void>
  update():boolean
}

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
 * emitters. The skeleton and vertices are shared with the colour pass.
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
  private proxy=new WeakMap<Occupant,ShadowModel>()
  private old=new Color()
  private y=new Vector3()
  private z=new Vector3()
  private offset=new Vector3()

  constructor(){
    this.uniforms.uCaster.value=this.target.texture
  }

  model(rig:Occupant){
    const existing=this.proxy.get(rig)
    if(existing)return existing
    const scene=new Scene()
    const casters=rig.meshes.filter(m=>m.castShadow).map(source=>{
      const proxy=source.clone(false)
      proxy.material=this.depth
      if('sleeve' in rig&&rig.sleeve?.mesh===source){
        const drape=this.depth.clone()
        drape.uniforms.uMiddle=this.mid
        bendSleeve(drape,rig.sleeve)
        proxy.material=drape
      }
      proxy.matrixAutoUpdate=false
      proxy.morphTargetInfluences=source.morphTargetInfluences
      scene.add(proxy)
      return {source,proxy}
    })
    let compact=false
    const model:ShadowModel={
      scene,
      update(){
        // Compilation alone can prepare a neighbour we never see. Start
        // this request only when a lamp actually needs the person's pose.
        if(!model.reduction&&'file' in rig&&rig.file){
          model.reduction=cabinLevels(rig.file).then(levels=>{
            if(levels)compact=reduce(casters,levels)
          })
        }
        rig.model.updateMatrixWorld(true)
        for(const {source,proxy} of casters)proxy.matrix.copy(source.matrixWorld)
        return compact
      },
    }
    this.proxy.set(rig,model)
    return model
  }

  // Each atlas cell keeps the lens it was last drawn through. The body
  // moves slowly next to its own lamps, so a cell that is a few frames
  // old still casts a believable shadow once it is projected through
  // that lens rather than today's.
  private cells=Array.from({length:projectors},()=>({
    source:undefined as CrewEmitters['sources'][number]|undefined,
    lens:new Matrix4(),x:new Vector3(),y:new Vector3(),z:new Vector3(),middle:new Vector3(),distance:0,half:0,
  }))
  private turn=0
  private subject?:Occupant

  private aim(i:number){
    const {eye,emitters,y,z}=this,cell=this.cells[i]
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
    const close=this.subject&&'sleeve' in this.subject
    const tangent=MathUtils.clamp((close?.53:1.13)/Math.sqrt(Math.max(.024,distance*distance-(close?.182:.712))),.18,2.23)
    eye.fov=MathUtils.radToDeg(2*Math.atan(tangent))
    eye.updateProjectionMatrix()
    this.mid.value=distance
    cell.source=source
    cell.lens.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
    cell.x.setFromMatrixColumn(eye.matrixWorld,0)
    cell.y.setFromMatrixColumn(eye.matrixWorld,1)
    cell.z.copy(z)
    cell.middle.copy(emitters.center)
    cell.distance=distance
    cell.half=.5/tangent
  }
  // Express a cell for the receiver shader, in today's view space.
  private place(i:number,view:PerspectiveCamera){
    const {offset,uniforms:u}=this,{source,lens,x,y,z,distance,half}=this.cells[i]
    if(!source)return
    u.uProject.value[i].multiplyMatrices(lens,view.matrixWorld)
    if(source.u.lengthSq()>0){
      u.uEmitter.value[i].set(half*x.dot(source.u),half*y.dot(source.u),
        half*x.dot(source.v),half*y.dot(source.v))
    }else u.uEmitter.value[i].set(half*source.halfX,0,0,half*source.halfY)
    offset.copy(source.at).applyMatrix4(view.matrixWorldInverse)
    u.uPlace.value[i].set(offset.x,offset.y,offset.z,distance)
    // L in the receiver shader points from the surface to the lamp.
    offset.copy(source.normal).negate().transformDirection(view.matrixWorldInverse)
    u.uCone.value[i].set(offset.x,offset.y,offset.z,Math.max(.15,-z.dot(source.normal)))
    u.uPower.value[i].set(source.power,source.strength,.5*(i%2),.5*(i>>1))
  }
  capture(renderer:WebGLRenderer,view:PerspectiveCamera,rig:Occupant,profile:Profile,light:OccupantLight){
    const {target,uniforms:u,emitters,cells}=this
    const count=emitters.update(light.active,profile,rig)
    u.uSources.value=count
    u.uFill.value=emitters.fill
    if(!count)return
    const {scene,update}=this.model(rig)
    const compact=update()
    // With the reduced silhouette two lamps per frame keep a typing
    // hand within one frame of its shadow. At full detail refresh one
    // at a time unless the figure is travelling. A new source or a
    // large movement always refreshes its own cell immediately.
    const due:number[]=[]
    // During a crank stroke the fingers move several centimetres per
    // frame. Refresh both crew-lock fixtures together to keep contact.
    const fresh=this.subject!==rig||'sleeve' in rig
    this.subject=rig
    let drift=0
    for(let i=0;i<count;i++){
      const cell=cells[i]
      const moved=cell.middle.distanceToSquared(emitters.center)
      drift=Math.max(drift,moved)
      if(fresh||cell.source!==emitters.sources[i]||moved>.12**2)due.push(i)
    }
    for(let n=compact||drift>.012**2?2:1;n>0&&due.length<count;n--){
      for(let tries=0;tries<count;tries++){
        const i=this.turn++%count
        if(!due.includes(i)){due.push(i);break}
      }
    }
    const previous=renderer.getRenderTarget()
    renderer.getClearColor(this.old)
    const alpha=renderer.getClearAlpha()
    renderer.setClearColor(0,0)
    try{
      const edge=target.width/2
      target.scissorTest=true
      due.forEach((i,n)=>{
        this.aim(i)
        target.viewport.set(i%2*edge,(i>>1)*edge,edge,edge)
        target.scissor.copy(target.viewport)
        target.texture.mipmapsAutoUpdate=n===due.length-1
        renderer.setRenderTarget(target)
        renderer.clear()
        renderer.render(scene,this.eye)
      })
    }finally{
      target.texture.mipmapsAutoUpdate=true
      renderer.setClearColor(this.old,alpha)
      renderer.setRenderTarget(previous)
    }
    for(let i=0;i<count;i++)this.place(i,view)
  }
}
