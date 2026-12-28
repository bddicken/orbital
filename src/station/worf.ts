import {Vector3,type Object3D} from 'three'
import {modules,deckWindows} from './layout'

// IGOAL 548/549 locate the cover and hinge. The rack, exterior fitting,
// clipping plane and daylight sampler all use the same optical axis.
const deck=deckWindows.destiny!
export const worf={
  port:'Destiny observation window',lid:'Destiny shutter',
  center:modules.destiny.world(0,-2.216,deck.offset),
  radius:deck.radius,glass:.026,arm:.382,lift:.101,rim:.355,arc:Math.PI,
}
export const worfPin=worf.center.clone().add(new Vector3(-worf.arm,-worf.lift,0))

// The export shows the full-open stop. Rotation about station +Z brings
// the shield back over the port without moving the fixed journal.
export function positionWorf(lid:Object3D,closed:number){
  lid.matrix.makeRotationZ(worf.arc*closed)
  lid.position.copy(worfPin).applyMatrix4(lid.matrix).negate().add(worfPin)
  lid.matrix.setPosition(lid.position)
  lid.matrixAutoUpdate=false
  // Direct matrix writes bypass Object3D's transform dirtiness. The
  // offline ray solver reads the children before any scene traversal.
  lid.updateWorldMatrix(true,true,true)
}

export class WorfShutter {
  closed=0
  revision=0
  move(closed:number){
    if(this.closed===closed)return
    this.closed=closed
    this.revision++
  }
  // Fallback if the directional transfer table has not loaded. Estimate
  // the exposed circular segment from the leading edge at normal incidence.
  transmission(){
    const edge=(worf.arm+worf.rim)*Math.cos((1-this.closed)*worf.arc)-worf.arm
    const x=Math.max(-1,Math.min(1,edge/worf.radius))
    return (Math.acos(x)-x*Math.sqrt(1-x*x))/Math.PI
  }
}
