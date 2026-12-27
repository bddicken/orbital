import {
  HalfFloatType,LinearFilter,LinearMipmapLinearFilter,Matrix4,Mesh,OrthographicCamera,PlaneGeometry,Scene,ShaderMaterial,
  Vector2,Vector3,Vector4,WebGLRenderTarget,type PerspectiveCamera,type Texture,type WebGLRenderer,
} from 'three'
import {ShaderVariant} from './shader-variant'
import lens from './scene-lens.glsl?raw'
import surface from './surface.frag?raw'
import bounce from './bounce.frag?raw'
import blur from './bounce-blur.frag?raw'
import veil from './veil.frag?raw'

const vertexShader=`varying vec2 vUV;
void main(){vUV=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`
// Enough for a satin reflection. The bounce is blurred anyway.
const surfacePixels=1_500_000,bouncePixels=700_000
const veilLevels=5

// Scatter a fraction of each source in the lens, subtracting that
// same fraction from the sharp image at the final composite.
export const lensResponse=`
  float scatterShare(vec3 c){
    return .12+.88*smoothstep(.49,1.56,dot(c,vec3(.21,.72,.07)));
  }
`

export interface SceneInputs {
  uScene:{value:Texture}
  uDepth:{value:Texture|null}
  uClip:{value:Vector2}
  uFov:{value:Vector2}
  uPixel:{value:Vector2}
}

// The Ultra lighting level. Light passes once more between the surfaces
// on screen, polished parts of the cabin mirror the room that was drawn
// in the last frame, and bright areas scatter in the lens. Nothing is
// allocated, compiled or drawn on the other levels.
export class FineLight {
  readonly mirror=new ShaderVariant()
  private surface=new WebGLRenderTarget(1,1,{type:HalfFloatType,depthBuffer:false,
    generateMipmaps:true,minFilter:LinearMipmapLinearFilter,magFilter:LinearFilter})
  private gathered=new WebGLRenderTarget(1,1,{type:HalfFloatType,depthBuffer:false})
  private softened=new WebGLRenderTarget(1,1,{type:HalfFloatType,depthBuffer:false})
  private veils=Array.from({length:veilLevels},()=>new WebGLRenderTarget(1,1,{type:HalfFloatType,depthBuffer:false}))
  readonly uniforms={
    uSurface:{value:this.surface.texture},
    uBounce:{value:this.gathered.texture},
    uVeil:{value:this.veils[0].texture},
    uBounceSize:{value:new Vector2()},
  }
  // Read by the cabin's own materials during the next draw.
  readonly reflection={
    uMirror:{value:this.surface.texture},
    uMirrorFromEye:{value:new Matrix4()},
    // Tangents of the half field of view, then the strength.
    uMirrorLens:{value:new Vector4()},
  }
  private pose=new Matrix4()
  private eye=new Vector3()
  private at=new Vector3()
  private tangents=new Vector2()
  private cabin=false
  private known=false
  private using=false
  private inputs:SceneInputs
  private view=new OrthographicCamera(-1,1,1,-1,.1,2)
  private scene=new Scene()
  private quad:Mesh
  private capture:ShaderMaterial
  private gather:ShaderMaterial
  private soften:ShaderMaterial
  private scatter:ShaderMaterial
  get on(){return this.using}
  constructor(inputs:SceneInputs){
    this.inputs=inputs
    const shared={uFov:inputs.uFov,uSurface:this.uniforms.uSurface}
    const pass=(source:string,uniforms:object,defines={})=>new ShaderMaterial({
      vertexShader,fragmentShader:source,uniforms:{...shared,...uniforms} as ShaderMaterial['uniforms'],
      defines,depthTest:false,depthWrite:false,toneMapped:false,
    })
    this.capture=pass(surface,{uScene:inputs.uScene,uDepth:inputs.uDepth,uClip:inputs.uClip,uSurface:{value:null}})
    this.gather=pass('#include <common>\n'+lens+bounce,{
      uDepth:inputs.uDepth,uClip:inputs.uClip,uPixel:inputs.uPixel,uFrame:{value:new Vector2()},
      uReach:{value:1},uFarthest:{value:10},uCabin:{value:false},
    },{SLICES:3,STEPS:8})
    this.soften=pass(lens+blur,{uImage:{value:null},uAlong:{value:new Vector2()}})
    this.scatter=pass(lens+lensResponse+veil,{uWider:{value:null},uLevel:{value:0},uShare:{value:0}})
    this.quad=new Mesh(new PlaneGeometry(2,2),this.capture)
    this.quad.frustumCulled=false
    this.scene.add(this.quad)
  }
  /** Returns true if materials now need different programs. */
  enable(on:boolean){
    this.using=on
    if(!on)this.reset()
    return this.mirror.enable(on)
  }
  reset(){
    this.known=false
    this.reflection.uMirrorLens.value.setScalar(0)
    for(const target of this.targets){
      target.dispose()
      target.setSize(1,1)
    }
  }
  /** For linking in advance. */
  get parts(){
    return [this.capture,this.gather,this.soften,this.scatter].map(material=>new Mesh(this.quad.geometry,material))
  }
  private get targets(){return [this.surface,this.gathered,this.softened,...this.veils]}
  // A mirror needs the picture from close to where it is seen. After a
  // jump to another room the baked reflection covers the first frame.
  begin(camera:PerspectiveCamera,cabin:boolean){
    const lens=this.reflection.uMirrorLens.value
    lens.setScalar(0)
    if(!this.using||!cabin||!this.known||!this.cabin)return
    if(this.at.setFromMatrixPosition(camera.matrixWorld).distanceToSquared(this.eye)>.36)return
    lens.set(this.tangents.x,this.tangents.y,1,0)
    this.reflection.uMirrorFromEye.value.multiplyMatrices(this.pose,camera.matrixWorld)
  }
  private draw(renderer:WebGLRenderer,material:ShaderMaterial,target:WebGLRenderTarget){
    this.quad.material=material
    renderer.setRenderTarget(target)
    renderer.render(this.scene,this.view)
  }
  // Other cameras share these materials. They must not see the mirror.
  update(renderer:WebGLRenderer,camera:PerspectiveCamera,cabin:boolean,width:number,height:number){
    this.reflection.uMirrorLens.value.setScalar(0)
    const area=width*height
    const part=Math.min(.5,Math.sqrt(surfacePixels/area)),fine=Math.min(.5,Math.sqrt(bouncePixels/area))
    const w=Math.ceil(width*part),h=Math.ceil(height*part)
    const gw=Math.ceil(width*fine),gh=Math.ceil(height*fine)
    this.surface.setSize(w,h)
    this.gathered.setSize(gw,gh)
    this.softened.setSize(gw,gh)
    this.uniforms.uBounceSize.value.set(gw,gh)
    this.draw(renderer,this.capture,this.surface)
    const g=this.gather.uniforms
    g.uFrame.value.set(w,h)
    g.uCabin.value=cabin
    // Racks and lockers inside. Modules and radiators outside.
    g.uReach.value=cabin?1.75:5.5
    g.uFarthest.value=cabin?14:170
    this.draw(renderer,this.gather,this.gathered)
    const {uImage,uAlong}=this.soften.uniforms
    uImage.value=this.gathered.texture
    uAlong.value.set(1/gw,0)
    this.draw(renderer,this.soften,this.softened)
    uImage.value=this.softened.texture
    uAlong.value.set(0,1/gh)
    this.draw(renderer,this.soften,this.gathered)
    const s=this.scatter.uniforms
    for(let i=veilLevels-1;i>=0;i--){
      const target=this.veils[i],level=i+1
      target.setSize(Math.max(1,w>>level),Math.max(1,h>>level))
      s.uLevel.value=level
      s.uShare.value=i===veilLevels-1?0:cabin?.694:.58
      s.uWider.value=i===veilLevels-1?null:this.veils[i+1].texture
      this.draw(renderer,this.scatter,target)
    }
    s.uWider.value=null
    uImage.value=null
    this.pose.copy(camera.matrixWorldInverse)
    this.eye.setFromMatrixPosition(camera.matrixWorld)
    this.tangents.copy(this.inputs.uFov.value)
    this.cabin=cabin
    this.known=true
  }
}
