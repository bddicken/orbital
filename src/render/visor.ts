import {
  Color,CubeCamera,DepthTexture,HalfFloatType,LinearFilter,LinearMipmapLinearFilter,MeshStandardMaterial,PerspectiveCamera,
  UnsignedByteType,UnsignedIntType,Vector3,WebGLCoordinateSystem,WebGLCubeRenderTarget,WebGLRenderTarget,
  type Camera,type ColorSpace,type Texture,type WebGLRenderer,
} from 'three'
import {FeedTarget} from './feed-target'
import {WristMirrors} from './wrist-mirrors'
import type {Spacewalker} from '../crew/emu'
import type {Exterior} from '../station/exterior'
import glass from './visor.glsl?raw'

const sight=new Vector3(),clear=new Color()

/** The sample count of the target the main view is drawn into, and for
 * the canvas the colour space it is shown in. */
export type MainView={samples:number;display?:ColorSpace}

/** A probe is only needed when the gold shield faces the observer.
 * Reprojecting into an Earth disc and a local cubemap keeps the cost of
 * refraction, weather and the planet's terrain independent of face count. */
export class Visor {
  readonly wrists:WristMirrors
  private target!:WebGLCubeRenderTarget
  private cube:CubeCamera
  private gain={value:1}
  private last=Number.NEGATIVE_INFINITY
  private stamps=Array.from({length:6},()=>new Vector3(Infinity,0,0))
  private current=0
  private age=0
  private lamp=false
  private sunlight=new Vector3()
  private beam=0
  // Faces still to draw of a first capture, and how far the finished
  // reflection has faded in.
  private filling=0
  private shown=1

  // The GPU builds a pipeline for every program the first time it draws
  // into a target of a new format, and a face of a plain cube is one: the
  // whole station's worth at once, over a second with the figure already
  // on screen. Draw each face into a small target of exactly the main
  // view's format and sample count instead, where those pipelines already
  // exist, and copy the result across.
  private stage?:WebGLRenderTarget
  private kind=''
  private size:number
  private float:boolean
  private surroundings:{value:Texture|null}={value:null}
  private prepared=new WeakSet<Spacewalker>()
  constructor(private exterior:Exterior,renderer:WebGLRenderer,limited:boolean,like?:MainView){
    this.wrists=new WristMirrors(exterior,limited)
    this.size=limited?144:256
    this.float=renderer.extensions.has('EXT_color_buffer_float')
    this.match(renderer,like)
    // Project from inside the clear bubble, beyond its own rim but close
    // enough to see the hands and chest unit in the lower half.
    this.cube=new CubeCamera(.249,182,this.target)
    this.cube.coordinateSystem=WebGLCoordinateSystem
    this.cube.updateCoordinateSystem()
  }
  // A second suit can finish loading while the first is still flying.
  // Share the probe but always render it from the active helmet.
  prepare(body:Spacewalker){
    if(this.prepared.has(body))return
    this.prepared.add(body)
    this.wrists.prepare(body)
    const m=body.visor!.material as MeshStandardMaterial
    const setup=m.onBeforeCompile
    m.customProgramCacheKey=()=> 'EMU gold outer shield'
    m.onBeforeCompile=(shader,renderer)=>{
      setup.call(m,shader,renderer)
      shader.uniforms.uLocalScene=this.surroundings
      shader.uniforms.uOrbitalDisc={value:this.exterior.earthshine}
      shader.uniforms.uVisorGain=this.gain
      shader.fragmentShader=shader.fragmentShader
        .replace('void main() {',glass+'\nvoid main() {')
        .replace('#include <opaque_fragment>',`
          outgoingLight=reflectedVisor(normal,reflectedLight.directSpecular);
          #include <opaque_fragment>
        `)
    }
  }

  reset(){this.last=-Infinity;this.age=0;this.filling=0;this.wrists.reset()}
  /** Follow the main view when a setting moves it between the canvas and
   * an HDR target. Without `like` the faces are drawn into the cube. */
  match(renderer:WebGLRenderer,like?:MainView){
    const kind=like?like.samples+' '+(like.display??'linear'):'cube'
    if(kind===this.kind)return
    this.kind=kind
    this.stage?.dispose()
    this.target?.dispose()
    const {size}=this,display=like?.display
    // The canvas holds eight bits. Copying needs the cube to hold the same.
    this.target=new WebGLCubeRenderTarget(size,{
      type:this.float&&display===undefined?HalfFloatType:UnsignedByteType,
      minFilter:LinearMipmapLinearFilter,magFilter:LinearFilter,generateMipmaps:true,
    })
    this.target.texture.name='EVVA surroundings'
    this.surroundings.value=this.target.texture
    this.stage=!like?undefined:display!==undefined?new FeedTarget(size,size,like.samples,display):
      this.float?new WebGLRenderTarget(size,size,{type:HalfFloatType,depthTexture:new DepthTexture(size,size,UnsignedIntType),samples:like.samples}):undefined
    // Nothing is drawn into the cube itself then. Create it now.
    if(this.stage)renderer.initRenderTarget(this.target)
    this.reset()
  }
  private handle(renderer:WebGLRenderer){
    return (renderer.properties.get(this.target.texture) as {__webglTexture?:WebGLTexture}).__webglTexture
  }
  private transfer(renderer:WebGLRenderer,face:number,filter:boolean){
    const gl=renderer.getContext() as WebGL2RenderingContext,stage=this.stage!
    const from=(renderer.properties.get(stage) as {__webglFramebuffer?:WebGLFramebuffer}).__webglFramebuffer
    // A restored context has forgotten the cube.
    if(!this.handle(renderer))renderer.initRenderTarget(this.target)
    const cube=this.handle(renderer)
    if(!from||!cube)return
    // The stage was resolved when its draw ended.
    renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER,from)
    renderer.state.bindTexture(gl.TEXTURE_CUBE_MAP,cube)
    gl.copyTexSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+face,0,0,0,0,0,stage.width,stage.height)
    if(filter)gl.generateMipmap(gl.TEXTURE_CUBE_MAP)
    renderer.state.unbindTexture()
  }

  update(body:Spacewalker,renderer:WebGLRenderer,camera:Camera,now:number,fast:boolean,force=false){
    const {cube,exterior,target}=this
    const at=body.visorCenter
    if(!body.model.visible)return
    const distance=sight.subVectors(camera.position,at).length()
    const facing=sight.dot(body.forward)/Math.max(.001,distance)
    // Six views of the station in the frame that first shows the suit
    // stop it for several frames. Draw them two at a time and bring the
    // reflection up once the last is in place.
    if(this.last===-Infinity&&!force&&!this.filling){
      this.filling=6
      this.shown=0
    }
    if(!this.filling&&this.shown<1)this.shown=Math.min(1,this.shown+(now-this.last)/140)
    this.gain.value=exterior.exposure*this.shown
    // In the usual view from behind the pack the shield is fully hidden.
    if(facing<-.384&&!force&&!this.filling)return
    const elapsed=now-this.last
    const interval=fast?96:distance>3.4?64:25
    // A switch or a time jump must not leave half the reflected station
    // in daylight while the other half is illuminated by the helmet.
    const lamp=exterior.lamp.intensity>0
    const changed=this.lamp!==lamp||Math.abs(this.beam-exterior.sun.intensity)>.67||
      this.sunlight.distanceToSquared(exterior.sun.position)>.0144*exterior.sun.position.lengthSq()
    const position=this.stamps[this.current]
    const movement=position.distanceToSquared(at)
    // While the wearer moves, one face on every frame keeps up as well as
    // two on every other frame, and no frame is longer than the next.
    const brisk=!fast&&movement>.16**2
    if(elapsed<(brisk?12:interval)&&!force&&!changed&&!this.filling)return
    let count=1
    if(force||changed&&!this.filling){
      count=6
      this.filling=0
      this.shown=1
    }else if(this.filling){
      count=Math.min(2,this.filling)
      this.filling-=count
    }else if(movement>1.43**2)count=6
    else if(!fast&&elapsed>310)count=2
    else if(movement<.002**2&&elapsed<(fast?173:57)&&this.age>7)return
    this.last=now
    this.lamp=lamp
    this.beam=exterior.sun.intensity
    this.sunlight.copy(exterior.sun.position)
    const old=renderer.getRenderTarget()
    const face=renderer.getActiveCubeFace()
    const level=renderer.getActiveMipmapLevel()
    const alpha=renderer.getClearAlpha()
    renderer.getClearColor(clear)
    const visor=body.visor!
    cube.position.copy(at)
    cube.updateMatrixWorld(true)
    const previous=visor.visible
    try{
      visor.visible=false
      renderer.setClearColor(0,0)
      for(let i=0;i<count;i++){
        // Filter once per batch, even when a photo requests all six faces.
        target.texture.mipmapsAutoUpdate=i===count-1
        const index=this.current
        this.current=(index+1)%6
        const lens=cube.children[index] as PerspectiveCamera
        this.stamps[index].copy(at)
        exterior.nearby.view(lens)
        if(this.stage){
          renderer.setRenderTarget(this.stage)
          renderer.clear()
          renderer.render(exterior.scene,lens)
          this.transfer(renderer,index,i===count-1)
        }else{
          renderer.setRenderTarget(target,index)
          renderer.clear()
          renderer.render(exterior.scene,lens)
        }
        this.age++
      }
    }finally{
      target.texture.mipmapsAutoUpdate=true
      renderer.setRenderTarget(old,face,level)
      renderer.setClearColor(clear,alpha)
      exterior.nearby.view(camera)
      visor.visible=previous
    }
  }
}
