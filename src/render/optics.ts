import {screenSize} from './display-size'
import type {ViewDepth} from './view-depth'
import type {CabinPrograms} from './cabin-programs'
import type {WebGPUContext} from './webgpu/context'
import {
  Color,DepthTexture,HalfFloatType,MathUtils,Mesh,NearestFilter,OrthographicCamera,
  PerspectiveCamera,PlaneGeometry,RGFormat,Scene,ShaderMaterial,UnsignedIntType,Vector2,Vector3,
  WebGLRenderer,WebGLRenderTarget,type ColorSpace,type Texture,type Vector4,
} from 'three'
import {FXAAShader} from 'three/addons/shaders/FXAAShader.js'
import type {CrewRig} from '../crew/rig'
import type {OccupantLight} from './occupant-light'
import {CrewShadow} from './crew-shadow'
import {FeedTarget} from './feed-target'
import type {Profile} from '../flight/profile'
import {FineLight,lensResponse} from './fine-light'
import {eyeTone} from './eye-response'
import contact from './contact.frag?raw'
import combine from './combine.frag?raw'

// Sample the scene inside the existing composite. FXAA needs neither an
// extra full-resolution texture nor an additional trip through the canvas.
const fxaa=FXAAShader.fragmentShader.match(/#define EDGE_STEP_COUNT[\s\S]*?(?=void main\s*\()/)?.[0]
if(!fxaa)throw Error('Missing FXAA filter')
const composite='uniform float uEyeShadows;\n#ifdef USE_FXAA\n'+fxaa+'\n#endif\n'+lensResponse+
  combine.replace('#include <tonemapping_fragment>',eyeTone)

const vertexShader=`varying vec2 vUV;
void main(){vUV=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`
const filter=`varying vec2 vUV;
uniform sampler2D uInput;
uniform vec2 uStep,uFootprint;
vec3 luminous(vec2 uv){
  vec4 c=texture2D(uInput,uv);
  float y=dot(c.rgb,vec3(.21,.72,.07));
  // Preserve the tint of a bright diffuser when limiting its peak.
  float peak=max(c.r,max(c.g,c.b));
  return c.rgb*(smoothstep(.88,2.4,y)*min(1.,8./max(.001,peak))*c.a);
}
vec3 bright(vec2 uv){
  // Thin lamps and specular glints can slip between downsampled rows.
  vec2 s=uFootprint,t=vec2(s.x,-s.y);
  return .25*(luminous(uv-s)+luminous(uv+s)+luminous(uv-t)+luminous(uv+t));
}
void main(){
  vec3 outColor=.2161*bright(vUV);
  outColor+=.2382*(bright(vUV+uStep*1.3846)+bright(vUV-uStep*1.3846));
  outColor+=.1209*(bright(vUV+uStep*3.2308)+bright(vUV-uStep*3.2308));
  outColor+=.03285*(bright(vUV+uStep*5.25)+bright(vUV-uStep*5.25));
  gl_FragColor=vec4(outColor,1.);
}`

interface Caster {profile:Profile; rig:CrewRig; light:OccupantLight}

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
    uEyeShadows:{value:0},
    uScene:{value:this.full.texture},uDepth:{value:this.full.depthTexture},
    uAO:{value:this.ao.texture},uGlow:{value:this.glow.texture},
    uAOSize:{value:new Vector2()},uGlowSize:{value:new Vector2()},
    uPixel:{value:new Vector2()},uClip:{value:new Vector2()},uFov:{value:new Vector2()},
    uCrewSize:{value:0},uBody:{value:new Float32Array(24*8)},
    uCrewCenter:{value:new Vector3()},
    uSurface:{value:null as Texture|null},uBounce:{value:null as Texture|null},uVeil:{value:null as Texture|null},
    uBounceSize:{value:new Vector2()},
    uRange:{value:6},uCabin:{value:false},uOcclusion:{value:1.18},uDiffusion:{value:.063},
  }
  private shade=new ShaderMaterial({vertexShader,fragmentShader:contact,uniforms:this.uniforms,depthTest:false,depthWrite:false})
  private scatter=new ShaderMaterial({vertexShader,fragmentShader:filter,depthTest:false,depthWrite:false,
    uniforms:{uInput:{value:this.full.texture},uStep:{value:new Vector2()},uFootprint:{value:new Vector2()}}})
  private finish=new ShaderMaterial({vertexShader,fragmentShader:composite,uniforms:this.uniforms,depthTest:false,depthWrite:false,transparent:true})
  private quad=new Mesh(new PlaneGeometry(2,2),this.shade)
  private foreground?:FeedTarget
  private saved=false
  private clearColor=new Color()
  private copy=new ShaderMaterial({
    vertexShader,fragmentShader:`uniform sampler2D uImage;
      void main(){gl_FragColor=texelFetch(uImage,ivec2(gl_FragCoord.xy),0);}`,
    uniforms:{uImage:{value:null as Texture|null}},transparent:true,premultipliedAlpha:true,
    toneMapped:false,depthTest:false,depthWrite:false,
  })
  readonly fine=new FineLight(this.uniforms)
  private camera?:PerspectiveCamera
  private cabin=false
  enabled:boolean
  constructor(private renderer:WebGLRenderer,private limited:boolean,private depth:ViewDepth) {
    this.full.depthTexture!.type=depth.type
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
    Object.assign(this.uniforms,this.fine.uniforms)
    // A subsequent window resize must only release attachments created
    // in the current context.
    renderer.domElement.addEventListener('webglcontextlost',()=>{
      this.full.dispose()
      this.ao.dispose()
      this.glow.dispose()
      this.fine.reset()
      this.releaseForeground()
    })
  }
  get active(){return this.available&&this.enabled}
  get sampleCount(){return this.full.samples}
  shadowScene(rig:CrewRig){return this.crewShadow.model(rig).scene}
  get coverage(){return this.full.texture}
  /** Whether these settings draw through an intermediate image. */
  needed(aa:number,effects:number){return this.available&&(effects>0||aa!==this.canvasSamples)}
  /** `fine` adds the Ultra lighting passes. They need the effects. */
  configure(aa:number,effects:number,fine=false){
    // The canvas sample count is fixed at context creation. Use it directly
    // when it already matches and no post-processing was requested.
    const enabled=this.needed(aa,effects)
    const samples=aa>1?aa:0
    if(this.full.samples!==samples||this.enabled&&!enabled){
      this.full.dispose()
      this.full.samples=samples
    }
    if(this.effects&&!effects){
      this.ao.dispose()
      this.glow.dispose()
    }
    fine&&=enabled&&effects>0&&!this.limited
    this.filters(aa,effects,fine)
    if(fine!==this.fine.on)this.fine.enable(fine)
    if(this.foreground)this.releaseForeground()
    this.effects=effects
    this.enabled=enabled
  }
  private filters(aa:number,effects:number,fine:boolean){
    const {USE_FXAA,NO_EFFECTS,FINE_LIGHT}=this.finish.defines
    if(!!USE_FXAA!==(aa===1)||!!NO_EFFECTS!==!effects||!!FINE_LIGHT!==fine){
      this.finish.defines={}
      if(aa===1)this.finish.defines.USE_FXAA=1
      if(!effects)this.finish.defines.NO_EFFECTS=1
      if(fine)this.finish.defines.FINE_LIGHT=1
      // The lens scatters light past the station's outline.
      this.finish.premultipliedAlpha=fine
      this.finish.needsUpdate=true
    }
    if(!!this.shade.defines.FINE_LIGHT!==fine){
      this.shade.defines=fine?{FINE_LIGHT:1}:{}
      this.shade.needsUpdate=true
    }
  }
  // The last composite uses display shaders even when all its inputs
  // are linear. Link the exact variants without reallocating live targets
  // or discarding the cabin's reflection history during preparation.
  async prepare(programs:Pick<CabinPrograms,'prepare'>,aa:number,effects:number,fine:boolean,backend?:Pick<WebGPUContext,'prepare'>){
    const part=(material:ShaderMaterial)=>new Mesh(this.quad.geometry,material)
    const display=part(this.finish)
    const linear=effects?[part(this.shade),...(fine?this.fine.parts:[part(this.scatter)])]:[]
    const select=<T>(run:()=>T)=>{
      const currentAA=this.finish.defines.USE_FXAA?1:0
      this.filters(aa,effects,fine)
      try{return run()}finally{this.filters(currentAA,this.effects,this.fine.on)}
    }
    await select(()=>Promise.all([programs.prepare(display,undefined,false),
      ...linear.map(mesh=>programs.prepare(mesh,undefined,true))]))
    const {renderer}=this
    if(!backend||renderer.getContext().isContextLost())return
    // WebGPU specializes the depth reads for the camera's sample count.
    // Resolve a single pixel to supply the right input without resizing
    // the live view. prepare() selects pipelines but writes no pixels.
    const input=new WebGLRenderTarget(1,1,{samples:aa>1?aa:0,depthTexture:new DepthTexture(1,1,this.depth.type)})
    const old=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel()
    const depth=this.uniforms.uDepth.value
    try{
      return select(()=>backend.prepare(()=>{
        renderer.setRenderTarget(input)
        renderer.render(new Scene(),this.view)
        this.uniforms.uDepth.value=input.depthTexture
        for(const mesh of linear){
          renderer.setRenderTarget(mesh.material===this.shade?this.ao:this.glow)
          renderer.render(mesh,this.view)
        }
        renderer.setRenderTarget(null)
        renderer.render(display,this.view)
      }))
    }finally{
      renderer.setRenderTarget(old,face,mip)
      this.uniforms.uDepth.value=depth
      input.dispose()
    }
  }
  begin(camera:PerspectiveCamera,cabin:boolean,shadows=0,region?:Vector4,caster?:Caster){
    const renderer=this.renderer
    this.saved=false
    this.camera=camera
    this.cabin=cabin
    this.fine.begin(camera,cabin)
    const {x:w,y:h}=screenSize(renderer,this.size)
    if(this.foreground&&(!cabin||this.foreground.width!==w||this.foreground.height!==h))this.releaseForeground()
    const small=Math.max(1,Math.sqrt(w*h/3_000_000))
    const res=Math.min(.59,.53/small)*(this.effects===1?.66:1)
    const aw=Math.ceil(w*res),ah=Math.ceil(h*res)
    // Tie the halo to the image, including at higher render scales.
    const spread=(this.effects===1?8:5)*MathUtils.clamp(h/810,.72,1.72)
    const gw=Math.ceil(w/spread),gh=Math.ceil(h/spread)
    this.full.setSize(w,h)
    // Only restrict the cabin draw and its resolve. Re-evaluate contact
    // shadows and glow over the whole image, including the surrounding walls.
    this.full.scissorTest=!!region
    if(region)this.full.scissor.copy(region)
    this.ao.setSize(aw,ah)
    this.glow.setSize(gw,gh)
    this.scatter.uniforms.uStep.value.set(1/gw,0)
    this.scatter.uniforms.uFootprint.value.set(.25/gw,.25/gh)
    const u=this.uniforms
    u.uAOSize.value.set(aw,ah)
    u.uGlowSize.value.set(gw,gh)
    u.uClip.value.set(...this.depth.planes)
    const d=Math.tan(MathUtils.degToRad(camera.fov)*.5)/camera.zoom
    u.uFov.value.set(d*camera.aspect,d)
    u.uPixel.value.set(1/w,1/h)
    u.uRange.value=cabin?5.5:48
    u.uCabin.value=cabin
    // Dark adaptation depends on the illumination, including on Ultra.
    u.uEyeShadows.value=shadows
    u.uOcclusion.value=cabin?1.34:.95
    u.uDiffusion.value=cabin?.116:.058
    // Finish the light maps before clearing the multisample target.
    // Switching targets between clear and draw can force tile-based
    // GPUs to store and reload full-resolution colour and depth.
    if(this.effects&&caster){
      const {profile,rig,light}=caster
      u.uCrewSize.value=profile.pack(camera.matrixWorldInverse,u.uBody.value)
      this.crewShadow.capture(renderer,camera,rig,profile,light)
      u.uCrewCenter.value.copy(profile.center).applyMatrix4(camera.matrixWorldInverse)
    }else u.uCrewSize.value=0
    renderer.setRenderTarget(this.full)
    renderer.setClearAlpha(0)
    this.depth.clear(()=>renderer.clear())
  }
  end(background?:()=>void,reuse=false){
    const renderer=this.renderer
    renderer.setClearAlpha(1)
    if(this.effects){
      renderer.setRenderTarget(this.ao)
      this.quad.material=this.shade
      // On Ultra this pass only draws the shadow of a crew member.
      if(!this.fine.on||this.uniforms.uCrewSize.value)renderer.render(this.scene,this.view)
      if(this.fine.on)this.fine.update(renderer,this.camera!,this.cabin,this.full.width,this.full.height)
      else{
        renderer.setRenderTarget(this.glow)
        this.quad.material=this.scatter
        renderer.render(this.scene,this.view)
      }
    }
    renderer.setRenderTarget(null)
    background?.()
    this.composite(reuse)
  }
  private releaseForeground(){
    this.foreground?.dispose()
    this.foreground=undefined
    this.copy.uniforms.uImage.value=null
    this.saved=false
  }
  // Only Earth and the station move behind the windows. Resolve the
  // unchanged HDR, contact shadows and bloom to premultiplied display
  // pixels once per cabin draw. Leave compact devices on the direct path.
  composite(reuse=false){
    const {renderer,quad,scene,view}=this
    quad.material=this.finish
    if(reuse&&this.effects&&!this.limited){
      if(!this.saved){
        const {width,height}=this.full
        const target=this.foreground??=new FeedTarget(width,height,0,renderer.outputColorSpace as ColorSpace)
        target.depthBuffer=false
        target.setSize(width,height)
        const alpha=renderer.getClearAlpha()
        renderer.getClearColor(this.clearColor)
        try{
          renderer.setRenderTarget(target)
          renderer.setClearColor(0,0)
          renderer.clear()
          renderer.render(scene,view)
        }finally{
          renderer.setRenderTarget(null)
          renderer.setClearColor(this.clearColor,alpha)
        }
        this.copy.uniforms.uImage.value=target.texture
        this.saved=true
      }
      quad.material=this.copy
    }
    renderer.render(scene,view)
  }
}
