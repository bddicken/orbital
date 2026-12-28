import {
  Color,DepthTexture,HalfFloatType,Mesh,MeshStandardMaterial,UnsignedIntType,Vector3,WebGLRenderTarget,
  type Camera,type Texture,type WebGLRenderer,
} from 'three'
import {MirrorLens} from './mirror-lens'
import {FeedTarget} from './feed-target'
import {screenHeight} from './display-size'
import type {Spacewalker} from '../crew/emu'
import type {Exterior} from '../station/exterior'
import type {MainView} from './visor'
import earth from './earth-reflection.glsl?raw'
import wrist from './wrist.glsl?raw'

const clear=new Color(),ray=new Vector3()
const size=88

class Mirror {
  readonly lens:MirrorLens
  readonly image:{value:Texture}
  readonly amount={value:0}
  inView=false
  last=-Infinity
  target?:WebGLRenderTarget
  private at=new Vector3()
  private aim=new Vector3()
  private up=new Vector3()
  private beam=0
  private lamp=0
  private light=new Vector3()
  constructor(glass:Mesh,exterior:Exterior,gain:{value:number},orlan:boolean){
    const lens=this.lens=new MirrorLens(glass)
    const material=glass.material as MeshStandardMaterial
    this.image={value:exterior.earthshine}
    const setup=material.onBeforeCompile,key=material.customProgramCacheKey
    material.customProgramCacheKey=()=>key.call(material)+' wrist mirror'
    material.onBeforeCompile=(shader,renderer)=>{
      // Tell the local receiver this surface resolves the planet itself.
      shader.uniforms.uEarthshine={value:exterior.earthshine}
      setup.call(material,shader,renderer)
      Object.assign(shader.uniforms,{
        uWristCenter:{value:lens.center},uWristX:{value:lens.across},uWristY:{value:lens.vertical},
        uWristAmount:this.amount,uWristView:this.image,uWristGain:gain,uWristCoat:{value:orlan?.874:.5},
      })
      shader.fragmentShader=shader.fragmentShader
        .replace('void main() {',earth+wrist+'\nvoid main() {')
        .replace('#include <opaque_fragment>',`
          outgoingLight=wristReflection(normal,reflectedLight.directSpecular,reflectedLight.indirectSpecular);
          #include <opaque_fragment>
        `)
    }
  }
  due(exterior:Exterior,now:number,pixels:number){
    const {lens}=this
    const elapsed=now-this.last
    // Turning the head at a rail need not move the reflected view.
    // Refresh a planted cuff occasionally for moving hardware, and
    // immediately on an eclipse, a large jump or a lamp switch.
    if(this.lamp!==exterior.lamp.intensity||Math.abs(this.beam-exterior.sun.intensity)>.25||
        this.light.distanceToSquared(exterior.sun.position)>.0016*exterior.sun.position.lengthSq())return true
    if(elapsed<(pixels<45?74:32))return false
    if(elapsed>194||lens.center.distanceToSquared(this.at)>.002**2||
        lens.vertical.distanceToSquared(this.up)>.02**2*this.up.lengthSq())return true
    ray.subVectors(lens.center,lens.position).normalize()
    return ray.distanceToSquared(this.aim)>.002**2
  }
  render(renderer:WebGLRenderer,exterior:Exterior,view:MainView,now:number){
    const {lens}=this
    const {display,samples}=view
    const target=this.target??=display!==undefined?new FeedTarget(size,size,samples,display):
      new WebGLRenderTarget(size,size,{type:HalfFloatType,depthTexture:new DepthTexture(size,size,UnsignedIntType),samples})
    exterior.nearby.view(lens)
    renderer.setRenderTarget(target)
    renderer.clear()
    renderer.render(exterior.scene,lens)
    this.image.value=target.texture
    this.amount.value=1
    this.at.copy(lens.center)
    this.up.copy(lens.vertical)
    this.aim.subVectors(lens.center,lens.position).normalize()
    this.light.copy(exterior.sun.position)
    this.beam=exterior.sun.intensity
    this.lamp=exterior.lamp.intensity
    this.last=now
  }
}

export class WristMirrors {
  private sets=new Map<Spacewalker,Mirror[]>()
  private gain={value:1}
  private kind=''
  constructor(private exterior:Exterior,private limited:boolean){}
  prepare(body:Spacewalker){
    if(this.sets.has(body))return
    const mirrors:Mirror[]=[]
    body.model.traverse(m=>{
      if(m instanceof Mesh&&m.material.name==='glove-optical')
        mirrors.push(new Mirror(m,this.exterior,this.gain,body.orlan))
    })
    this.sets.set(body,mirrors)
  }
  reset(){
    for(const mirrors of this.sets.values())for(const m of mirrors){
      m.target?.dispose()
      m.target=undefined
      m.image.value=this.exterior.earthshine
      m.amount.value=0
      m.last=-Infinity
    }
  }
  update(body:Spacewalker,renderer:WebGLRenderer,camera:Camera,view:MainView,now:number,lighting:number,photo:boolean){
    const list=this.sets.get(body)
    if(!list?.length||!body.model.visible)return
    const kind=view.samples+' '+(view.display??'linear')
    if(this.kind!==kind){this.reset();this.kind=kind}
    const {exterior}=this
    this.gain.value=exterior.exposure
    const height=screenHeight(renderer)
    // Spread a pair of wrist views over successive live frames. A
    // still photograph needs all the visible glass at the same time.
    let first:Mirror|undefined
    for(const m of list){
      const pixels=this.limited||!lighting?0:m.lens.aim(camera,height)
      m.inView=pixels>=(photo?4:16)
      if(!m.inView){
        m.amount.value=0
        m.last=-Infinity
      }else if((!first||m.last<first.last)&&(photo||m.due(exterior,now,pixels)))first=m
    }
    if(!first)return
    const old=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
    renderer.getClearColor(clear)
    try{
      renderer.setClearColor(0,0)
      // Neither lens may read the target it is drawing into.
      for(const m of list)m.lens.glass.visible=false
      first.render(renderer,exterior,view,now)
      if(photo)for(const m of list)if(m!==first&&m.inView)m.render(renderer,exterior,view,now)
    }finally{
      for(const m of list)m.lens.glass.visible=true
      renderer.setRenderTarget(old)
      renderer.setClearColor(clear,alpha)
      exterior.nearby.view(camera)
    }
  }
}
