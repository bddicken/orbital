import {Vector3,type PerspectiveCamera} from 'three'
import type {Hull} from '../flight/collision'

const local=new Vector3()
const hit={point:new Vector3(),distance:0,faceIndex:-1}
const padding=.24,minimum=.088,maximum=48

// A single sphere around the wings leaves the lens at 88 mm throughout
// most of an approach. At 65 m two layers of a blanket only 2 mm apart
// can then round to the same depth. Use the clearance to the moving
// structure, with room for the small fittings outside the collision hull.
export function orbitNear(camera:PerspectiveCamera,hull:Hull,meshCount:number){
  const eye=camera.position
  const m=camera.projectionMatrix.elements
  // Every corner of the near rectangle must fit inside the clear sphere.
  const corner=Math.hypot(1,(1+Math.abs(m[8]))/m[0],(1+Math.abs(m[9]))/m[5])
  let distance=eye.length()-70
  if(distance>=maximum*corner+padding)return maximum
  if(meshCount&&hull.surfaces.length===meshCount){
    distance=maximum*corner+padding
    for(const surface of hull.surfaces){
      const d=surface.bounds.distanceToPoint(eye)
      if(d>=distance)continue
      // Boxes for disconnected parts span the gaps between modules.
      // Query the existing tree only in the last few metres. Limit the
      // refinement to 7 m so crossing that boundary stays continuous.
      if(d>=7){distance=d;continue}
      const {inverse,tree}=surface
      const scale=inverse.getMaxScaleOnAxis()
      const reach=Math.min(7,distance)*scale
      local.copy(eye).applyMatrix4(inverse)
      const contact=tree.closestPointToPoint(local,hit,0,reach)
      // Under non-uniform scale the local lower bound can be looser
      // than the world box. Both are safe, so keep the tighter one.
      const localGap=contact?Math.min(reach,contact.distance):reach
      distance=Math.max(d,localGap/scale)
      if(distance<=padding+minimum*corner)return minimum
    }
  }
  return Math.max(minimum,Math.min(maximum,(distance-padding)/corner))
}
