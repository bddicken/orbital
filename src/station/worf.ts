import {Vector3,type Object3D} from 'three'
import {modules,deckWindows} from './layout'
import {clearSegment,positionShield} from './lab-window'

// IGOAL 548/549 locate the cover and hinge. The rack, exterior fitting,
// clipping plane and daylight sampler all use the same optical axis.
const deck=deckWindows.destiny!
const center=modules.destiny.world(0,-2.216,deck.offset),arm=.382,lift=.101
export const worfPin=center.clone().add(new Vector3(-arm,-lift,0))
export const worf={
  port:'Destiny observation window',lid:'Destiny shutter',
  center,arm,lift,pin:worfPin,axis:new Vector3(0,0,-1),outward:new Vector3(0,-1,0),
  radius:deck.radius,glass:.026,rim:.355,arc:Math.PI,
}

export function positionWorf(lid:Object3D,closed:number){
  positionShield(lid,worf,closed)
}

export class WorfShutter {
  closed=0
  revision=0
  move(closed:number){
    if(this.closed===closed)return
    this.closed=closed
    this.revision++
  }
  transmission(){return clearSegment(worf,1-this.closed)}
}
