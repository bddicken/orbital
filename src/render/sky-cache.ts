import {
  MathUtils,Matrix3,Mesh,PerspectiveCamera,PlaneGeometry,ShaderMaterial,Vector2,Vector4,WebGLRenderTarget,
  type WebGLRenderer,
} from 'three'
import type {OrbitFrame} from '../orbit'
import {SkyView} from './sky-view'
import vertex from './background.vert?raw'
import fragment from './reproject.frag?raw'

/** Cache only the full-size planet and diffuse sky. Stars, the station
 * and the suit are projected at the current instant on every frame. */
export class SkyCache {
  private view=new SkyView()
  private target=new WebGLRenderTarget(1,1,{depthBuffer:false})
  private size=new Vector2()
  private lens=new PerspectiveCamera()
  private rect=new Vector4()
  private halfAngle=new Vector2()
  private center=new Vector2()
  private padded=new Vector2()
  private shift=new Vector2()
  private origin=new Vector2()
  private zero=new Vector2()
  private lastPose=new Matrix3()
  private lastAngle=new Vector2()
  private lastTime=NaN
  private saved?:{key:string;fade:string;now:number}
  private savedAngle=new Vector2()
  private savedPose=new Matrix3()
  private savedTime=NaN
  private display:ShaderMaterial
  private quad:Mesh

  constructor(private renderer:WebGLRenderer,camera:Matrix3,angle:Vector2){
    const {view,target}=this
    target.texture.name='Orbital sky'
    this.display=new ShaderMaterial({
      vertexShader:vertex,fragmentShader:fragment,depthTest:false,depthWrite:false,
      uniforms:{
        uSkyFrame:{value:target.texture},uCamera:{value:camera},uAngle:{value:angle},
        uGuard:{value:this.zero},uShift:{value:this.zero},uLastShift:{value:this.shift},
        uToStars:{value:view.stars},uToGround:{value:view.ground},uOffset:{value:view.offset},
        uEye:{value:view.eye},uAxis:{value:view.axis},uLastAngle:{value:this.padded},uClearance:{value:0},
      },
    })
    this.quad=new Mesh(new PlaneGeometry(2,2),this.display)
    this.quad.frustumCulled=false
    renderer.domElement.addEventListener('webglcontextlost',()=>target.dispose())
    renderer.domElement.addEventListener('webglcontextrestored',()=>view.reset())
  }

  draw(frame:OrbitFrame,camera:PerspectiveCamera,matrix:Matrix3,angle:Vector2,state:{key:string;fade:string;now:number},
       paint:(lens:PerspectiveCamera,shift?:Vector2)=>void){
    const {renderer,target,view}=this
    const {x:w,y:h}=renderer.getDrawingBufferSize(this.size)
    // An integer guard band keeps texel centres aligned when stationary.
    const guard=Math.ceil(Math.max(w,h)*.043)
    const width=w+2*guard,height=h+2*guard
    const fast=Math.abs(frame.when-this.lastTime)>160
    const stopped=frame.when===this.lastTime&&matrix.equals(this.lastPose)&&angle.equals(this.lastAngle)
    const a=this.lastPose.elements,b=matrix.elements
    const turn=a[6]*b[6]+a[7]*b[7]+a[8]*b[8]
    const dx=-(a[0]*b[6]+a[1]*b[7]+a[2]*b[8])
    const dy=-(a[3]*b[6]+a[4]*b[7]+a[5]*b[8])
    this.lastTime=frame.when
    this.lastPose.copy(matrix)
    const zoom=Math.abs(angle.y-this.lastAngle.y)>.03*angle.y
    this.lastAngle.copy(angle)
    // During a large pan, a zoom or a time lapse draw at screen resolution.
    if(fast||turn<.99972||zoom||angle.y<.19||Math.max(width,height)>renderer.capabilities.maxTextureSize){
      view.reset()
      paint(camera)
      return
    }
    // Take one exact sample when the camera stops on a paused orbit.
    // Subsequent frames read a single texel without a reconstruction filter.
    let aligned=frame.when===this.savedTime&&angle.equals(this.savedAngle)&&matrix.equals(this.savedPose)
    // Loaded terrain pages, regional scenes and new aurora forecasts fade
    // in over many frames. Batch their small opacity changes at ~16 Hz.
    const oldState=this.saved
    const refresh=(stopped&&!aligned)||!oldState||oldState.key!==state.key||
      oldState.fade!==state.fade&&Math.abs(state.now-oldState.now)>=62
    // Track just the rays visible through a port. The texture and shader
    // projection stay full-size so moving the scissor never rescales texels.
    const {rect,halfAngle,center}=this
    const clipped=renderer.getScissorTest()
    if(clipped){
      renderer.getScissor(rect).multiplyScalar(renderer.getPixelRatio()).round()
      halfAngle.set(angle.x*rect.z/w,angle.y*rect.w/h)
      center.set(angle.x*((2*rect.x+rect.z)/w-1),angle.y*((2*rect.y+rect.w)/h-1))
    }else{
      halfAngle.copy(angle)
      center.set(0,0)
    }
    if(refresh||width!==target.width||height!==target.height||!view.reuse(frame,matrix,halfAngle,center)){
      target.setSize(width,height)
      target.scissorTest=clipped
      if(clipped){
        // Include the guard band on both sides and three more pixels for
        // the reconstruction filter. Offscreen scissors use physical pixels.
        const left=Math.max(0,rect.x-3),bottom=Math.max(0,rect.y-3)
        target.scissor.set(left,bottom,Math.min(width,rect.x+rect.z+2*guard+3)-left,
          Math.min(height,rect.y+rect.w+2*guard+3)-bottom)
      }
      this.padded.set(angle.x*width/w,angle.y*height/h)
      // Put more of the spare pixels ahead of an ongoing turn. The
      // asymmetric frustum still contains the whole current screen.
      const limit=.76*guard
      const sx=Math.round(MathUtils.clamp(dx*(1+angle.x**2)*w/angle.x,-limit,limit))
      const sy=Math.round(MathUtils.clamp(dy*(1+angle.y**2)*h/angle.y,-limit,limit))
      this.origin.set(guard-sx,guard-sy)
      this.shift.set(2*sx*angle.x/w,2*sy*angle.y/h)
      const lens=this.lens.copy(camera,false)
      lens.setViewOffset(w,h,sx-guard,-guard-sy,width,height)
      const old=renderer.getRenderTarget()
      const x=angle.x,y=angle.y
      try{
        angle.copy(this.padded)
        renderer.setRenderTarget(target)
        paint(lens,this.shift)
      }finally{
        renderer.setRenderTarget(old)
        angle.set(x,y)
      }
      aligned=true
      this.saved=state
      this.savedTime=frame.when
      this.savedAngle.copy(angle)
      this.savedPose.copy(matrix)
      // Only the shaded region can be reused as the lens or port moves.
      halfAngle.add(this.padded).sub(angle)
      view.save(frame,matrix,halfAngle,center.add(this.shift))
    }
    this.display.uniforms.uGuard.value=aligned?this.origin:this.zero
    this.display.uniforms.uClearance.value=view.clearance
    renderer.render(this.quad,camera)
  }
}
