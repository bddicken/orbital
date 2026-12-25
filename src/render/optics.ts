import {
  DepthTexture,HalfFloatType,MathUtils,Mesh,NearestFilter,OrthographicCamera,
  PerspectiveCamera,PlaneGeometry,RGFormat,Scene,ShaderMaterial,UnsignedIntType,Vector2,Vector3,
  WebGLRenderer,WebGLRenderTarget,
} from 'three'
import {FXAAShader} from 'three/addons/shaders/FXAAShader.js'
import type {CrewRig} from '../crew/rig'
import type {OccupantLight} from './occupant-light'
import {CrewShadow} from './crew-shadow'
import type {Profile} from '../flight/profile'
import {cabinTone} from './cabin-response'
import contact from './contact.frag?raw'
import combine from './combine.frag?raw'

// Sample the scene inside the existing composite. FXAA needs neither an
// extra full-resolution texture nor an additional trip through the canvas.
const fxaa=FXAAShader.fragmentShader.match(/#define EDGE_STEP_COUNT[\s\S]*?(?=void main\s*\()/)?.[0]
if(!fxaa)throw Error('Missing FXAA filter')
const composite='uniform float uCabinShadows;\n#ifdef USE_FXAA\n'+fxaa+'\n#endif\n'+
  combine.replace('#include <tonemapping_fragment>',cabinTone)

const vertexShader=`varying vec2 vUV;
void main(){vUV=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`
const filter=`varying vec2 vUV;
uniform sampler2D uInput;
uniform vec2 uStep;
vec3 bright(vec2 uv){
  vec4 c=texture2D(uInput,uv);
  float y=max(c.r,max(c.g,c.b));
  return min(c.rgb,vec3(4.0))*smoothstep(.72,2.,y)*c.a;
}
void main(){
  vec3 outColor=.2161*bright(vUV);
  outColor+=.2382*(bright(vUV+uStep*1.3846)+bright(vUV-uStep*1.3846));
  outColor+=.1209*(bright(vUV+uStep*3.2308)+bright(vUV-uStep*3.2308));
  outColor+=.03285*(bright(vUV+uStep*5.25)+bright(vUV-uStep*5.25));
  gl_FragColor=vec4(outColor,1.);
}`

export class Optics {
  readonly available:boolean
  readonly samples:number[]
  readonly canvasSamples:number
  private effects=2
  private full=new WebGLRenderTarget(1,1,{
    type:HalfFloatType,depthTexture:new DepthTexture(1,1,UnsignedIntType),samples:4,
  })
  // The bilateral filter reads just occlusion and eye-space distance.
  private ao=new WebGLRenderTarget(1,1,{format:RGFormat,type:HalfFloatType,depthBuffer:false,minFilter:NearestFilter,magFilter:NearestFilter})
  private glow=new WebGLRenderTarget(1,1,{type:HalfFloatType,depthBuffer:false})
  private view=new OrthographicCamera(-1,1,1,-1,.1,2)
  private scene=new Scene()
  private size=new Vector2()
  private crewShadow=new CrewShadow()
  private uniforms={
    ...this.crewShadow.uniforms,
    uCabinShadows:{value:0},
    uScene:{value:this.full.texture},uDepth:{value:this.full.depthTexture},
    uAO:{value:this.ao.texture},uGlow:{value:this.glow.texture},
    uAOSize:{value:new Vector2()},uGlowSize:{value:new Vector2()},
    uPixel:{value:new Vector2()},uClip:{value:new Vector2()},uFov:{value:new Vector2()},
    uCrewSize:{value:0},uBody:{value:new Float32Array(24*8)},
    uCrewCenter:{value:new Vector3()},
    uRange:{value:6},uCabin:{value:false},uOcclusion:{value:1.18},uDiffusion:{value:.063},
  }
  private shade=new ShaderMaterial({vertexShader,fragmentShader:contact,uniforms:this.uniforms,depthTest:false,depthWrite:false})
  private scatter=new ShaderMaterial({vertexShader,fragmentShader:filter,depthTest:false,depthWrite:false,
    uniforms:{uInput:{value:this.full.texture},uStep:{value:new Vector2()}}})
  private finish=new ShaderMaterial({vertexShader,fragmentShader:composite,uniforms:this.uniforms,depthTest:false,depthWrite:false,transparent:true})
  private quad=new Mesh(new PlaneGeometry(2,2),this.shade)
  enabled:boolean
  constructor(private renderer:WebGLRenderer,limited:boolean) {
    const context=renderer.getContext() as WebGL2RenderingContext
    this.available=!!context.getExtension('EXT_color_buffer_float')
    const samples:Int32Array=this.available?context.getInternalformatParameter(context.RENDERBUFFER,context.RGBA16F,context.SAMPLES):new Int32Array()
    this.samples=Array.from(samples).filter(n=>n>1&&n<=4).sort((a,b)=>a-b)
    const canvasSamples=context.getParameter(context.SAMPLES)
    this.canvasSamples=canvasSamples>1?canvasSamples:0
    this.full.samples=this.samples.at(-1)??0
    this.enabled=this.available&&!limited
    this.quad.frustumCulled=false
    this.scene.add(this.quad)
    // A subsequent window resize must only release attachments created
    // in the current context.
    renderer.domElement.addEventListener('webglcontextlost',()=>{
      this.full.dispose()
      this.ao.dispose()
      this.glow.dispose()
    })
  }
  get active(){return this.available&&this.enabled}
  get coverage(){return this.full.texture}
  configure(aa:number,effects:number){
    // The canvas sample count is fixed at context creation. Use it directly
    // when it already matches and no post-processing was requested.
    const enabled=this.available&&(effects>0||aa!==this.canvasSamples)
    const samples=aa>1?aa:0
    if(this.full.samples!==samples||this.enabled&&!enabled){
      this.full.dispose()
      this.full.samples=samples
    }
    if(this.effects&&!effects){
      this.ao.dispose()
      this.glow.dispose()
    }
    if(!!this.finish.defines.USE_FXAA!==(aa===1)||!!effects!==!!this.effects){
      this.finish.defines={}
      if(aa===1)this.finish.defines.USE_FXAA=1
      if(!effects)this.finish.defines.NO_EFFECTS=1
      this.finish.needsUpdate=true
    }
    this.effects=effects
    this.enabled=enabled
  }
  begin(camera:PerspectiveCamera,cabin:boolean,shadows=0){
    const renderer=this.renderer
    const {x:w,y:h}=renderer.getDrawingBufferSize(this.size)
    const small=Math.max(1,Math.sqrt(w*h/3_000_000))
    const res=Math.min(.59,.53/small)*(this.effects===1?.66:1)
    const aw=Math.ceil(w*res),ah=Math.ceil(h*res)
    const spread=this.effects===1?8:5
    const gw=Math.ceil(w/spread),gh=Math.ceil(h/spread)
    this.full.setSize(w,h)
    this.ao.setSize(aw,ah)
    this.glow.setSize(gw,gh)
    this.scatter.uniforms.uStep.value.set(1/gw,0)
    const u=this.uniforms
    u.uAOSize.value.set(aw,ah)
    u.uGlowSize.value.set(gw,gh)
    u.uClip.value.set(camera.near,camera.far)
    const d=Math.tan(MathUtils.degToRad(camera.fov)*.5)/camera.zoom
    u.uFov.value.set(d*camera.aspect,d)
    u.uPixel.value.set(1/w,1/h)
    u.uRange.value=cabin?5.5:48
    u.uCrewSize.value=0
    u.uCabin.value=cabin
    u.uCabinShadows.value=cabin?shadows:0
    u.uOcclusion.value=cabin?1.34:.95
    u.uDiffusion.value=cabin?.088:.058
    renderer.setRenderTarget(this.full)
    renderer.setClearAlpha(0)
    renderer.clear()
  }
  shadow(camera:PerspectiveCamera,profile:Profile,rig:CrewRig,light:OccupantLight){
    if(!this.effects)return
    const u=this.uniforms
    u.uCrewSize.value=profile.pack(camera.matrixWorldInverse,u.uBody.value)
    this.crewShadow.capture(this.renderer,camera,rig,profile,light)
    u.uCrewCenter.value.copy(profile.center).applyMatrix4(camera.matrixWorldInverse)
  }
  end(background?:()=>void){
    const renderer=this.renderer
    renderer.setClearAlpha(1)
    if(this.effects){
      renderer.setRenderTarget(this.ao)
      this.quad.material=this.shade
      renderer.render(this.scene,this.view)
      renderer.setRenderTarget(this.glow)
      this.quad.material=this.scatter
      renderer.render(this.scene,this.view)
    }
    renderer.setRenderTarget(null)
    background?.()
    this.quad.material=this.finish
    renderer.render(this.scene,this.view)
  }
}
