import {Vector3,type Object3D} from 'three'
import {kiboGlass,stationWindows} from './window-layout'
import {clearSegment,positionShield} from './lab-window'

// IGOAL 220 (forward) and 219 (aft). The two drive tabs point outboard
// and 30 degrees down. The stop is fitted to the clearance between the
// end cone, the handrails and the remote manipulator stowage fittings.
export const jemShield={arm:.411,lift:.058,rim:.364,arc:5*Math.PI/6}
export const jemPorts=stationWindows('kibo').map(({center,outward},pane)=>{
  const radial=new Vector3((pane?-1:1)*Math.sqrt(.75),-.5,0)
  const pin=center.clone().addScaledVector(radial,jemShield.arm).addScaledVector(outward,jemShield.lift)
  const axis=outward.clone().cross(radial)
  const name=pane?'Kibo aft':'Kibo forward'
  return {...jemShield,center,outward,axis,pin,glass:0,radius:kiboGlass.radius,
    element:220-pane,port:name+' window',lid:name+' shutter'}
})

// The GLB carries each panel in its parked position. Its ink and metal
// parts share the same hinge in station space.
export function positionJem(lid:Object3D,pane:number,closed:number){
  positionShield(lid,jemPorts[pane],closed)
}

export class KiboShutters {
  readonly open=[1,1]
  revision=0
  move(pane:number,closed:number){
    if(this.open[pane]===1-closed)return
    this.open[pane]=1-closed
    this.revision++
  }
  transmission(pane:number){return clearSegment(jemPorts[pane],this.open[pane])}
}
