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

export class ShadowView {
  readonly target=comparisonTarget()
  readonly fromEye={value:new Matrix4()}
  readonly fromWorld=new Matrix4()
  readonly blendCenter={value:new Vector3()}
  private center=new Vector3(Infinity,0,0)
  private direction=new Vector3()
  readonly lens:OrthographicCamera
  constructor(halfWidth:number,private size:number){
    this.lens=new OrthographicCamera(-halfWidth,halfWidth,halfWidth,-halfWidth,.05,204)
  }
  reset(){this.center.x=Infinity}
  moved(center:Vector3,light:Vector3){
    return this.center.distanceToSquared(center)>.38**2||this.direction.distanceToSquared(light)>.00034**2
  }
  project(center:Vector3,light:Vector3){
    const {lens,target,size}=this
    if(target.width!==size)target.setSize(size,size)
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
  readonly localFromEye={value:new Matrix4()}
  private far=new Matrix4()
  private close=new Matrix4()
  private inverse=new Matrix4()
  constructor(readonly joint:Object3D){}

  captureLocal(map:ShadowView){
    this.close.multiplyMatrices(map.fromWorld,this.joint.matrixWorld)
  }

  view(camera:Camera,casting:boolean,local:boolean){
    const pose=this.joint.matrixWorld
    if(casting)this.far.copy(pose)
    this.inverse.copy(pose).invert()
    this.toCast.value.multiplyMatrices(this.far,this.inverse)
    if(local)this.localFromEye.value.multiplyMatrices(this.close,this.inverse).multiply(camera.matrixWorld)
  }
}
