import {Matrix4,Plane,Vector3,Vector4,type PerspectiveCamera} from 'three'
import type {Hull} from '../flight/collision'
import {modules,type RoomId} from '../station/layout'
import {kiboGlass} from '../station/window-layout'
import {worf} from '../station/worf'

// In Kibo and the deck windows the exterior model continues beyond
// the glass. Rays and the near plane must clear the same hull skin.
const kibo=[new Plane(new Vector3(0,0,-1),modules.kibo.end.z-kiboGlass.recess-.003)]
const nauka=[new Plane(new Vector3(-1,0,0),-25.389)]
// Just beyond the outer debris pane, on the cabin side of the lid.
const lab=[new Plane(new Vector3(0,-1,0),worf.center.y-worf.glass-.003)]
const deck=[new Plane(new Vector3(0,-1,0),-7.28)]
export const noCut:Plane[]=[]
export function windowCut(id:RoomId){
  return id==='cupola'||id==='poisk'?noCut:id==='kibo'?kibo:id==='nauka'?nauka:id==='destiny'?lab:deck
}

// At a clipped pane rays already start outside the skin. Keep the
// same 3 mm bias as window_transfer.py so even a thin shutter close
// to the glass can shade the room and hide the image of the Sun.
export const outerRayBias=.003

// Exclude the Cupola shell and the Poisk glass that the cabin replaces.
// The Poisk pressure hull has open bores and still shades both hatches.
export function windowBlockers(hull:Hull,id:RoomId,origin:Vector3,direction:Vector3,width:number){
  return hull.lightBundle(origin,direction,width).filter(({mesh})=>
    mesh.userData.windowShell!==id&&!(id==='cupola'&&mesh.userData.fixedDome))
}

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
