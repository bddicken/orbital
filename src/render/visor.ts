import {
  Color,CubeCamera,HalfFloatType,LinearFilter,LinearMipmapLinearFilter,MeshStandardMaterial,PerspectiveCamera,
  UnsignedByteType,Vector3,WebGLCoordinateSystem,WebGLCubeRenderTarget,
  type Camera,type WebGLRenderer,
} from 'three'
import type {Spacewalker} from '../crew/emu'
import type {Exterior} from '../station/exterior'
import glass from './visor.glsl?raw'

const sight=new Vector3(),clear=new Color()

/** A probe is only needed when the gold shield faces the observer.
 * Reprojecting into an Earth disc and a local cubemap keeps the cost of
 * refraction, weather and the planet's terrain independent of face count. */
export class Visor {
  private target:WebGLCubeRenderTarget
  private cube:CubeCamera
  private gain={value:1}
  private last=Number.NEGATIVE_INFINITY
  private stamps=Array.from({length:6},()=>new Vector3(Infinity,0,0))
  private current=0
  private age=0
  private lamp=false
  private sunlight=new Vector3()
  private beam=0

  constructor(private body:Spacewalker,private exterior:Exterior,renderer:WebGLRenderer,limited:boolean){
    this.target=new WebGLCubeRenderTarget(limited?144:256,{
      type:renderer.extensions.has('EXT_color_buffer_float')?HalfFloatType:UnsignedByteType,
      minFilter:LinearMipmapLinearFilter,magFilter:LinearFilter,generateMipmaps:true,
    })
    this.target.texture.name='EVVA surroundings'
    // Project from inside the clear bubble, beyond its own rim but close
    // enough to see the hands and chest unit in the lower half.
    this.cube=new CubeCamera(.249,182,this.target)
    this.cube.coordinateSystem=WebGLCoordinateSystem
    this.cube.updateCoordinateSystem()
    const m=body.visor!.material as MeshStandardMaterial
    const setup=m.onBeforeCompile
    m.customProgramCacheKey=()=> 'EMU gold outer shield'
    m.onBeforeCompile=(shader,renderer)=>{
      setup.call(m,shader,renderer)
      shader.uniforms.uLocalScene={value:this.target.texture}
      shader.uniforms.uOrbitalDisc={value:exterior.earthshine}
      shader.uniforms.uVisorGain=this.gain
      shader.fragmentShader=shader.fragmentShader
        .replace('void main() {',glass+'\nvoid main() {')
        .replace('#include <opaque_fragment>',`
          outgoingLight=reflectedVisor(normal,reflectedLight.directSpecular);
          #include <opaque_fragment>
        `)
    }
  }

  reset(){this.last=-Infinity;this.age=0}

  update(renderer:WebGLRenderer,camera:Camera,now:number,fast:boolean,force=false){
    const {body,cube,exterior,target}=this
    const at=body.visorCenter
    if(!body.model.visible)return
    const distance=sight.subVectors(camera.position,at).length()
    const facing=sight.dot(body.forward)/Math.max(.001,distance)
    this.gain.value=exterior.exposure
    // In the usual view from behind the pack the shield is fully hidden.
    if(facing<-.384&&!force)return
    const elapsed=now-this.last
    const interval=fast?96:distance>3.4?64:25
    // A switch or a time jump must not leave half the reflected station
    // in daylight while the other half is illuminated by the helmet.
    const lamp=exterior.lamp.intensity>0
    const changed=this.lamp!==lamp||Math.abs(this.beam-exterior.sun.intensity)>.67||
      this.sunlight.distanceToSquared(exterior.sun.position)>.0144*exterior.sun.position.lengthSq()
    if(elapsed<interval&&!force&&!changed)return
    let count=1
    const position=this.stamps[this.current]
    const movement=position.distanceToSquared(at)
    if(force||changed||this.last===-Infinity||movement>1.43**2)count=6
    else if(!fast&&(movement>.16**2||elapsed>310))count=2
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
        renderer.setRenderTarget(target,index)
        renderer.clear()
        renderer.render(exterior.scene,lens)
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
