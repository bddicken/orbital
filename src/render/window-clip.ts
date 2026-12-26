import {Matrix4,Plane,Vector4,type PerspectiveCamera} from 'three'

// Move only the near clip plane to the outside skin of a window.
// This preserves the horizontal and vertical projection and lets
// the fixed-function clipper reject the hull. No per-material clipping
// variants are needed on first turning toward a port.
export class WindowClip {
  private projection=new Matrix4()
  private inverse=new Matrix4()
  private plane=new Plane()
  private corner=new Vector4()
  clip(camera:PerspectiveCamera,cut:Plane){
    const p=this.plane.copy(cut).applyMatrix4(camera.matrixWorldInverse)
    const n=p.normal
    if(p.constant>=-.025)return false
    // Use the far corner furthest into the visible half-space. Scale
    // the new near plane so that corner remains on the far plane.
    const reversed=camera.reversedDepth
    const q=this.corner.set(Math.sign(n.x),Math.sign(n.y),reversed?0:1,1).applyMatrix4(camera.projectionMatrixInverse)
    const extent=n.x*q.x+n.y*q.y+n.z*q.z+p.constant*q.w
    if(extent<.00001)return false
    const k=(reversed?1:2)/extent
    this.projection.copy(camera.projectionMatrix)
    this.inverse.copy(camera.projectionMatrixInverse)
    const m=camera.projectionMatrix.elements
    if(reversed){m[2]=-n.x*k;m[6]=-n.y*k;m[10]=-1-n.z*k;m[14]=-p.constant*k}
    else{m[2]=n.x*k;m[6]=n.y*k;m[10]=n.z*k+1;m[14]=p.constant*k}
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    return true
  }
  restore(camera:PerspectiveCamera){
    camera.projectionMatrix.copy(this.projection)
    camera.projectionMatrixInverse.copy(this.inverse)
  }
}
