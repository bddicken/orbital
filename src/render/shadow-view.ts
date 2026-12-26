import {
  DepthTexture, LessEqualCompare, LinearFilter, Matrix4, OrthographicCamera, RedFormat,
  UnsignedIntType, Vector3, WebGLRenderTarget, type Camera, type Object3D,
} from 'three'

const toUV=new Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1)
const error=new Vector3()

export function toShadow(camera:Camera,out:Matrix4){
  return out.copy(toUV).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse)
}

// Anchor the projections to the orbit normal. With +Y as the reference
// they spin through half a turn as the Sun passes near station zenith.
export function lightUp(direction:Vector3,up:Vector3){
  if(Math.abs(direction.z)<.9999)up.set(0,0,1)
  else up.set(0,1,0)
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
  reset(){this.center.x=Infinity}
  // How far the map lags its best position, where 1 is time to redraw.
  // Wider maps have coarser texels and tolerate more in proportion.
  lag(center:Vector3,light:Vector3){
    const scale=this.lens.right/3.28
    return Math.max(this.center.distanceTo(center)/(.38*scale),this.direction.distanceTo(light)/(.00034*scale))
  }
  moved(center:Vector3,light:Vector3){
    return this.lag(center,light)>1
  }
  project(center:Vector3,light:Vector3){
    const {lens,target,size}=this
    if(target.height!==size)target.setSize(size*this.slots,size)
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
    target.viewport.set(size*this.slot,0,size,size)
    target.scissor.copy(target.viewport)
    target.scissorTest=this.slots>1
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
  readonly localFromEye={value:Array.from({length:tiles},()=>new Matrix4())}
  private far=new Matrix4()
  private close=Array.from({length:tiles},()=>new Matrix4())
  private inverse=new Matrix4()
  constructor(readonly joint:Object3D,readonly arm=false){}

  captureLocal(map:ShadowView,tile=0){
    this.close[tile].multiplyMatrices(map.fromWorld,this.joint.matrixWorld)
  }

  view(camera:Camera,casting:boolean,local:boolean){
    const pose=this.joint.matrixWorld
    if(casting)this.far.copy(pose)
    this.inverse.copy(pose).invert()
    this.toCast.value.multiplyMatrices(this.far,this.inverse)
    if(local)for(const [i,eye] of this.localFromEye.value.entries())
      eye.multiplyMatrices(this.close[i],this.inverse).multiply(camera.matrixWorld)
  }
}
