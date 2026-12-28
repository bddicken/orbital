import type {Object3D,Vector3} from 'three'

/** Shared geometry of a laboratory debris pane and its hinged shield.
 * The unit axis gives the opening direction by the right-hand rule. */
export interface LabWindow {
  port:string
  lid:string
  center:Vector3
  outward:Vector3
  pin:Vector3
  axis:Vector3
  radius:number
  glass:number
  arm:number
  rim:number
  arc:number
}

// The export shows the full-open stop. Bring the shield back over the
// port without moving the fixed journal. The offline ray solver reads
// the children before any scene traversal, so propagate the matrix now.
export function positionShield(lid:Object3D,{axis,pin,arc}:LabWindow,closed:number){
  lid.matrix.makeRotationAxis(axis,-arc*closed)
  lid.position.copy(pin).applyMatrix4(lid.matrix).negate().add(pin)
  lid.matrix.setPosition(lid.position)
  lid.matrixAutoUpdate=false
  lid.updateWorldMatrix(true,true,true)
}

// Fallback before the directional tables load. Estimate the exposed
// circular segment from the leading edge at normal incidence.
export function clearSegment({arm,rim,arc,radius}:LabWindow,open:number){
  const edge=(arm+rim)*Math.cos(open*arc)-arm
  const x=Math.max(-1,Math.min(1,edge/radius))
  return (Math.acos(x)-x*Math.sqrt(1-x*x))/Math.PI
}
