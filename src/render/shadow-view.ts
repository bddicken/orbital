import {
  DepthTexture, LessEqualCompare, LinearFilter, Matrix4, OrthographicCamera, RedFormat,
  UnsignedIntType, Vector2, Vector3, WebGLRenderTarget, type Camera, type Object3D,
} from 'three'

const toUV=new Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1)
const error=new Vector3()

export function toShadow(camera:Camera,out:Matrix4){
  return out.copy(toUV).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse)
}

// Start from the orbit normal so the image doesn't spin near zenith.
// A grid parallel to the truss can miss an entire 16 mm slot between
// two solar panels in one cast and hit it along its full length in the
// next. A fixed irrational slope distributes the samples along the slot.
const skew=(Math.sqrt(5)-1)*.5
export function lightUp(direction:Vector3,up:Vector3){
  if(Math.abs(direction.z)>.9999){up.set(0,1,0);return}
  up.set(0,0,1).addScaledVector(direction,-direction.z)
  up.x-=direction.y*skew
  up.y+=direction.x*skew
  up.normalize()
}

// The Sun moves continuously, but the station and each close-up map
// refresh at different times. At Ultra keep the preceding cast in the
// other row of the same texture. Blend *visibility* at the same point on
// the model, so moving the camera never drags pixels from a previous view.
export class ShadowHistory {
  // Current row and contribution of the other row.
  readonly state=new Vector2()
  readonly previous=new Matrix4()
  private at=0
  private when=NaN
  private duration=0
  settle(){
    this.duration=0
    this.state.y=0
  }
  reset(){
    this.settle()
    this.state.x=0
    this.when=NaN
  }
  capture(projection:Matrix4,now:number,when:number,continuous:boolean){
    const interval=Math.abs(when-this.when)
    this.previous.copy(projection)
    this.state.x=1-this.state.x
    // Skip cuts, first use and long jumps. Let a paused clock settle on
    // its final map, and shorten the transition during time lapse.
    this.duration=continuous&&interval>0&&interval<1400?Math.min(interval,520):0
    this.at=now
    this.when=when
    this.state.y=this.duration?1:0
  }
  advance(now:number,when:number){
    if(!this.duration)return
    const elapsed=Math.max(0,now-this.at,Math.abs(when-this.when))
    if(elapsed>=this.duration)this.settle()
    else this.state.y=1-elapsed/this.duration
  }
}

export function comparisonTarget(){
  // Bind a valid comparison texture even in orbit or on the economy
  // setting. Allocate the full surface only when the pass is needed.
  const depth=new DepthTexture(2,2,UnsignedIntType)
  depth.compareFunction=LessEqualCompare
  depth.minFilter=depth.magFilter=LinearFilter
  return new WebGLRenderTarget(2,2,{format:RedFormat,depthTexture:depth})
}

// Each step outward covers 2.6 times the width of the one inside it. A
// texel then stays near one CSS pixel from the first metre to about 20 m,
// where the map of the whole station takes over.
export const tiles=3
export const tileStep=2.6
export const tileScale=Array.from({length:tiles},(_,i)=>tileStep**-i)

export class ShadowView {
  readonly history=new ShadowHistory()
  readonly fromEye={value:new Matrix4()}
  readonly fromWorld=new Matrix4()
  readonly blendCenter={value:new Vector3()}
  private center=new Vector3(Infinity,0,0)
  private direction=new Vector3()
  readonly lens:OrthographicCamera
  // The materials have no texture unit to spare for another map. Views
  // that share a target sit side by side in one depth texture.
  constructor(halfWidth:number,private size:number,readonly target=comparisonTarget(),private slot=0,private slots=1){
    this.lens=new OrthographicCamera(-halfWidth,halfWidth,halfWidth,-halfWidth,.05,204)
  }
  reset(){this.center.x=Infinity;this.history.reset()}
  // How far the map lags its best position, where 1 is time to redraw.
  // Wider maps have coarser texels and tolerate more in proportion.
  lag(center:Vector3,light:Vector3){
    const scale=this.lens.right/3.28
    return Math.max(this.center.distanceTo(center)/(.38*scale),this.direction.distanceTo(light)/(.00034*scale))
  }
  moved(center:Vector3,light:Vector3){
    return this.lag(center,light)>1
  }
  project(center:Vector3,light:Vector3,paired=false){
    const {lens,target,size}=this
    const height=paired?size*2:size
    if(target.height!==height)target.setSize(size*this.slots,height)
    this.center.copy(center)
    this.direction.copy(light)
    lens.position.copy(center).addScaledVector(light,102)
    lightUp(light,lens.up)
    lens.lookAt(center)
    lens.updateMatrixWorld()
    // Keep the world origin on the same texel phase across recentering.
    error.setFromMatrixPosition(lens.matrixWorldInverse)
    const pitch=(lens.right-lens.left)/size
    error.set(error.x-Math.round(error.x/pitch)*pitch,error.y-Math.round(error.y/pitch)*pitch,0)
    lens.position.add(error.applyQuaternion(lens.quaternion))
    lens.updateMatrixWorld()
    toShadow(lens,this.fromWorld)
  }
  // Limit the next draw to this view's part of a shared target.
  bind(){
    const {target,size}=this
    target.viewport.set(size*this.slot,size*this.history.state.x,size,size)
    target.scissor.copy(target.viewport)
    target.scissorTest=this.slots>1||target.height>size
    return target
  }
  // The sampling projection stays on the cached texels. The blend
  // between resolutions follows the observer even on reused frames.
  follow(center:Vector3){
    this.blendCenter.value.copy(center).applyMatrix4(this.fromWorld)
  }
  view(camera:Camera){
    this.fromEye.value.multiplyMatrices(this.fromWorld,camera.matrixWorld)
  }
}

// A receiver on a rotating joint must be tested at its position when
// the map was rendered. A 0.03 degree turn moves an outer blanket by
// nearly 2 cm along the light ray, much more than the depth tolerance.
// Keep both casts, since the global and close maps refresh independently.
export class ShadowPose {
  readonly toCast={value:new Matrix4()}
  readonly previousFromWorld={value:new Matrix4()}
  readonly localFromEye={value:Array.from({length:tiles},()=>new Matrix4())}
  readonly oldLocalFromEye={value:Array.from({length:tiles},()=>new Matrix4())}
  private far=new Matrix4()
  private oldFar=new Matrix4()
  private close=Array.from({length:tiles},()=>new Matrix4())
  private oldClose=Array.from({length:tiles},()=>new Matrix4())
  private inverse=new Matrix4()
  constructor(readonly joint:Object3D,readonly arm=false){}

  captureLocal(map:ShadowView,tile=0){
    this.oldClose[tile].copy(this.close[tile])
    this.close[tile].multiplyMatrices(map.fromWorld,this.joint.matrixWorld)
  }

  view(camera:Camera,casting:boolean,local:boolean,history?:ShadowHistory){
    const pose=this.joint.matrixWorld
    if(casting){
      this.oldFar.copy(this.far)
      this.far.copy(pose)
    }
    this.inverse.copy(pose).invert()
    this.toCast.value.multiplyMatrices(this.far,this.inverse)
    if(history?.state.y)this.previousFromWorld.value.multiplyMatrices(history.previous,this.oldFar).multiply(this.inverse)
    this.inverse.multiply(camera.matrixWorld)
    if(local)for(const [i,eye] of this.localFromEye.value.entries()){
      eye.multiplyMatrices(this.close[i],this.inverse)
      if(history)this.oldLocalFromEye.value[i].multiplyMatrices(this.oldClose[i],this.inverse)
    }
  }
}
