import {screenSize} from './display-size'
import {
  MathUtils,Matrix3,Matrix4,Mesh,PerspectiveCamera,PlaneGeometry,ShaderMaterial,Vector2,Vector4,WebGLRenderTarget,
  type WebGLRenderer,
} from 'three'
import type {OrbitFrame} from '../orbit'
import {SkyView} from './sky-view'

type State={key:string;fade:string;now:number}
/** Paints one view with the lighting, clock and terrain of the frame it
 * was requested in, however many frames later it is called. */
export type HeldPaint=(lens:PerspectiveCamera,shift:Vector2,angle:Vector2,pose:Matrix3)=>void

// One saved image of the planet and the view it was painted for.
class Layer {
  readonly target=new WebGLRenderTarget(1,1,{depthBuffer:false})
  readonly view=new SkyView()
  readonly padded=new Vector2()
  readonly shift=new Vector2()
  readonly origin=new Vector2()
  readonly angle=new Vector2()
  readonly pose=new Matrix3()
  time=NaN
  state?:State
}
interface Job {
  width:number
  height:number
  key:string
  lens:PerspectiveCamera
  paint:HeldPaint
  // The part of the target to shade, in physical pixels.
  area:Vector4
  bands:number
  next:number
}
const spin=new Matrix4()

/** Cache only the full-size planet and diffuse sky. Stars, the station
 * and the suit are projected at the current instant on every frame.
 *
 * Shading the planet is the most expensive thing on screen. Painting a
 * new image in the one frame that runs out of the old one makes that
 * frame twice as long as its neighbours, a visible catch on every third
 * frame of a pan. So the next image is painted ahead of need, a band per
 * frame, into a second target, and the two are exchanged when it is whole. */
export class SkyCache {
  private front=new Layer()
  private back=new Layer()
  // The image before the front one, while the front one fades in.
  private prior=new Layer()
  private shown=0
  private lifetime=1
  private job?:Job
  private size=new Vector2()
  private lens=new PerspectiveCamera()
  private rect=new Vector4()
  private halfAngle=new Vector2()
  private center=new Vector2()
  private zero=new Vector2()
  private lastPose=new Matrix3()
  private perFrame=new Matrix3()
  private ahead=new Matrix3()
  private lastAngle=new Vector2()
  private lastTime=NaN
  private quad:Mesh

  /** The inputs of the shader that maps a saved image to the present view. */
  static uniforms(camera:Matrix3,angle:Vector2){
    return {
      uSkyFrame:{value:null},uCamera:{value:camera},uAngle:{value:angle},
      uGuard:{value:null},uShift:{value:new Vector2()},uLastShift:{value:null},
      uToStars:{value:null},uToGround:{value:null},uOffset:{value:null},
      uEye:{value:null},uAxis:{value:null},uLastAngle:{value:null},uClearance:{value:0},
      uPriorFrame:{value:null},uPriorStars:{value:null},uPriorGround:{value:null},uPriorOffset:{value:null},
      uPriorAngle:{value:null},uPriorShift:{value:null},uBlend:{value:1},
    }
  }
  constructor(private renderer:WebGLRenderer,private display:ShaderMaterial){
    const {front,back,prior}=this
    front.target.texture.name=back.target.texture.name=prior.target.texture.name='Orbital sky'
    this.quad=new Mesh(new PlaneGeometry(2,2),display)
    this.quad.frustumCulled=false
    renderer.domElement.addEventListener('webglcontextlost',()=>{
      front.target.dispose()
      back.target.dispose()
      prior.target.dispose()
    })
    renderer.domElement.addEventListener('webglcontextrestored',()=>this.forget())
  }
  /** The quad that maps a saved image to the screen, for linking ahead of
   * the first movement of the camera. */
  get mesh(){return this.quad}
  private forget(){
    this.front.view.reset()
    this.prior.view.reset()
    this.job=undefined
  }
  // The pose a steady turn reaches after this many more frames.
  private predict(matrix:Matrix3,frames:number){
    const pose=this.ahead.copy(matrix)
    for(let i=0;i<frames;i++)pose.multiply(this.perFrame)
    return pose
  }

  draw(frame:OrbitFrame,camera:PerspectiveCamera,matrix:Matrix3,angle:Vector2,state:State,
       paint:(lens:PerspectiveCamera,shift?:Vector2)=>void,hold:()=>HeldPaint){
    const {renderer}=this
    const {x:w,y:h}=screenSize(renderer,this.size)
    // An integer guard band keeps texel centres aligned when stationary.
    const guard=Math.ceil(Math.max(w,h)*.043)
    const width=w+2*guard,height=h+2*guard
    // Nothing precedes the first frame.
    const elapsed=Math.abs(frame.when-this.lastTime)||0
    const fast=elapsed>160
    const stopped=frame.when===this.lastTime&&matrix.equals(this.lastPose)&&angle.equals(this.lastAngle)
    const a=this.lastPose.elements,b=matrix.elements
    const turn=a[6]*b[6]+a[7]*b[7]+a[8]*b[8]
    const dx=-(a[0]*b[6]+a[1]*b[7]+a[2]*b[8])
    const dy=-(a[3]*b[6]+a[4]*b[7]+a[5]*b[8])
    this.perFrame.copy(this.lastPose).transpose().multiply(matrix)
    this.lastTime=frame.when
    this.lastPose.copy(matrix)
    const zoom=Math.abs(angle.y-this.lastAngle.y)>.03*angle.y
    this.lastAngle.copy(angle)
    // During a large pan, a zoom or a time lapse draw at screen resolution.
    if(fast||turn<.99972||zoom||angle.y<.19||Math.max(width,height)>renderer.capabilities.maxTextureSize){
      this.forget()
      paint(camera)
      return
    }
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
    let {front}=this
    // Take one exact sample when the camera stops on a paused orbit.
    // Subsequent frames read a single texel without a reconstruction filter.
    const exact=()=>frame.when===front.time&&angle.equals(front.angle)&&matrix.equals(front.pose)
    const old=front.state
    const usable=!!old&&old.key===state.key&&front.target.width===width&&front.target.height===height&&
      front.view.covers(frame,matrix,halfAngle,center)
    // Nothing to show in the meantime, or a still view that has not had
    // its exact sample: paint the whole image now.
    const whole=!usable||stopped&&!exact()
    let {job}=this
    if(job&&(whole||job.width!==width||job.height!==height||job.key!==state.key))job=this.job=undefined
    if(!job){
      const share=clipped?rect.z*rect.w/(w*h):1
      // An image is only good for 180 ms of flight. At a low frame rate
      // there is no time to spread one over several frames.
      const time=Math.floor((180/Math.max(1,elapsed)-1)/2)
      const bands=whole?1:Math.max(1,Math.min(share>.5?3:share>.2?2:1,time))
      // Loaded terrain pages, regional scenes and new aurora forecasts fade
      // in over many frames. Batch their small opacity changes at ~16 Hz.
      const faded=!!old&&old.fade!==state.fade&&Math.abs(state.now-old.now)>=62
      // Begin while the present image still has a few frames left in it.
      const lead=bands+1
      const lasting=!whole&&front.view.covers(frame,this.predict(matrix,lead),halfAngle,center,elapsed*lead)
      if(whole||faded||!lasting){
        const back=this.back
        back.target.setSize(width,height)
        const area=new Vector4(0,0,width,height)
        if(clipped){
          // Include the guard band on both sides and three more pixels for
          // the reconstruction filter. Offscreen scissors use physical pixels.
          const left=Math.max(0,rect.x-3),bottom=Math.max(0,rect.y-3)
          area.set(left,bottom,Math.min(width,rect.x+rect.z+2*guard+3)-left,
            Math.min(height,rect.y+rect.w+2*guard+3)-bottom)
        }
        back.padded.set(angle.x*width/w,angle.y*height/h)
        // Put more of the spare pixels ahead of an ongoing turn. The
        // asymmetric frustum still contains the whole current screen.
        const limit=.76*guard
        const sx=Math.round(MathUtils.clamp(dx*(1+angle.x**2)*w/angle.x,-limit,limit))
        const sy=Math.round(MathUtils.clamp(dy*(1+angle.y**2)*h/angle.y,-limit,limit))
        back.origin.set(guard-sx,guard-sy)
        back.shift.set(2*sx*angle.x/w,2*sy*angle.y/h)
        const lens=this.lens.copy(camera,false)
        lens.setViewOffset(w,h,sx-guard,-guard-sy,width,height)
        // Only the shaded region can be reused as the lens or port moves.
        const covered=halfAngle.clone().add(back.padded).sub(angle),middle=center.clone().add(back.shift)
        // Aim a banded image where the turn will be when it is complete,
        // as long as that still contains the view of every frame until then.
        back.pose.copy(bands>1?this.predict(matrix,bands):matrix)
        back.view.save(frame,back.pose,covered,middle)
        if(bands>1&&!back.view.covers(frame,matrix,halfAngle,center)){
          back.pose.copy(matrix)
          back.view.save(frame,matrix,covered,middle)
        }
        if(!back.pose.equals(matrix)){
          const e=back.pose.elements
          lens.quaternion.setFromRotationMatrix(spin.set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1))
          lens.updateMatrixWorld()
        }
        back.angle.copy(angle)
        back.time=frame.when
        back.state=state
        job=this.job={width,height,key:state.key,lens,paint:hold(),area,bands,next:0}
      }
    }
    if(job){
      const back=this.back,{target}=back,{area}=job
      const prior=renderer.getRenderTarget()
      try{
        renderer.setRenderTarget(target)
        // A whole image is due this frame. Otherwise shade one share of
        // it, as thin strips spread over its height: the limb, the clouds
        // and empty space cost very different amounts, and a frame that
        // drew only the planet would again be longer than the next.
        const strips=job.bands>1?job.bands*4:1
        for(const last=whole?job.bands:job.next+1;job.next<last;job.next++){
          for(let strip=job.next;strip<strips;strip+=job.bands){
            const from=Math.floor(area.w*strip/strips),to=Math.floor(area.w*(strip+1)/strips)
            target.scissorTest=clipped||strips>1
            target.scissor.set(area.x,area.y+from,area.z,to-from)
            // Apply the new scissor to the target that is already bound.
            renderer.setRenderTarget(target)
            job.paint(job.lens,back.shift,back.padded,back.pose)
          }
        }
      }finally{
        renderer.setRenderTarget(prior)
      }
      if(job.next>=job.bands){
        this.job=undefined
        this.back=this.prior
        this.prior=front
        front=this.front=back
        this.lifetime=Math.max(1,this.shown)
        this.shown=0
      }
    }
    front.view.align(frame)
    const u=this.display.uniforms,{view}=front,{prior}=this
    // The previous image stays good enough to fade from for a third of a
    // second of flight, as long as it still contains the view.
    const fading=this.shown<this.lifetime&&prior.state?.key===state.key&&
      prior.target.width===width&&prior.target.height===height&&
      prior.view.covers(frame,matrix,halfAngle,center,0,330)
    this.shown++
    u.uBlend.value=fading?this.shown/(this.lifetime+1):1
    if(fading)prior.view.align(frame)
    u.uPriorFrame.value=prior.target.texture
    u.uPriorStars.value=prior.view.stars
    u.uPriorGround.value=prior.view.ground
    u.uPriorOffset.value=prior.view.offset
    u.uPriorAngle.value=prior.padded
    u.uPriorShift.value=prior.shift
    u.uSkyFrame.value=front.target.texture
    u.uLastShift.value=front.shift
    u.uLastAngle.value=front.padded
    u.uToStars.value=view.stars
    u.uToGround.value=view.ground
    u.uOffset.value=view.offset
    u.uEye.value=view.eye
    u.uAxis.value=view.axis
    u.uGuard.value=exact()?front.origin:this.zero
    u.uClearance.value=view.clearance
    renderer.render(this.quad,camera)
  }
}
