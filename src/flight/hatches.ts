import {MathUtils,Vector3} from 'three'
import {transitAt,type Opening,type Room} from '../station/layout'
import type {Hull} from './collision'

const offset=new Vector3(),diff=new Vector3(),direct=new Vector3()
const travel=new Vector3(),correction=new Vector3(),proposal=new Vector3()
const {clamp,smoothstep}=MathUtils

// Hatches range from a small round probe-and-cone passage to a metre-wide
// rectangular CBM. Test the opening in its own plane, including the jamb,
// handles and placard. A visible hatch can be selected from the opposite
// end of the room. A laptop or bag in front still blocks the pick.
export function sightHatch(room:Room,position:Vector3,view:Vector3,hull?:Hull,eye=position){
  const passage=transitAt(position)
  if(passage){
    const dot=view.dot(passage.direction)
    if(Math.abs(dot)<.15)return
    const side=dot>0?passage.from:passage.to
    return side.openings.find(h=>h.connection===passage)
  }
  let best:Opening|undefined
  let first=Infinity
  for(const door of room.openings){
    const face=view.dot(door.normal)
    if(face<.075)continue
    const depth=diff.subVectors(door.center,eye).dot(door.normal)
    if(depth<-.03)continue
    const distance=depth/face
    if(distance>=first)continue
    const {radius:r,round}=door.connection
    offset.copy(diff).addScaledVector(view,-distance)
    const length2=offset.lengthSq()
    if(length2>(r+.5)**2)continue
    const axis=door.face==='ceiling'||door.face==='floor'?room.axis:room.up
    const y=-offset.dot(axis)
    const x=Math.sqrt(Math.max(0,length2-y*y))
    const throat=round?length2<(r+.122)**2
      :Math.max(x,Math.abs(y))<r+.164&&x+Math.abs(y)<1.77*r+.242
    const sign=x<.43&&y>r&&y<r+.369
    if(!throat&&!sign)continue
    // Allow small raised details in the face of the hatch itself. On
    // shallow approaches use the minimum of the ray and plane margins.
    const near=distance-Math.min(.41,.155/face)
    if(near>.02&&hull?.raycast(eye,view,near))continue
    best=door
    first=distance
  }
  return best
}

// Close to a connector the straight-ahead command should carry a flyer
// all the way through, even when approaching a side port at an angle.
// Only correct the velocity. The player retains control of their gaze.
export class HatchGuide {
  private following?:Opening
  reset(){this.following=undefined}
  steer(room:Room,position:Vector3,wanted:Vector3,hull?:Hull){
    const speed=wanted.length()
    if(speed<.001)return
    direct.copy(wanted).divideScalar(speed)
    let gate=this.following
    if(gate){
      const along=diff.subVectors(position,gate.center).dot(gate.normal)
      if(direct.dot(gate.normal)<.118||along>gate.connection.length+.37||along< -1.98)gate=undefined
    }
    if(!gate)gate=sightHatch(room,position,direct,hull)
    this.following=undefined
    if(!gate)return
    const bridge=gate.connection
    const along=diff.subVectors(position,gate.center).dot(gate.normal)
    if(along< -1.82||direct.dot(gate.normal)<.136)return
    const t=clamp(along/bridge.length,0,1)
    const sign=gate.normal.dot(bridge.direction)
    correction.lerpVectors(bridge.a,bridge.b,sign>0?t:1-t).sub(position)
    correction.addScaledVector(bridge.direction,-correction.dot(bridge.direction))
    if(correction.lengthSq()>.92**2)return
    const offAxis=correction.length()
    const entry=smoothstep(along,-1.82,-.61)
    const leave=1-smoothstep(along-bridge.length,.032,.37)
    if(entry>.33||offAxis<bridge.radius+.07)this.following=gate
    travel.subVectors(bridge.b,bridge.a).multiplyScalar(sign/bridge.length)
    if(along<-.015||along>bridge.length)travel.copy(gate.normal)
    // Spend more of the available speed on centring while we are still
    // outside the seal, then follow the true slope of the PMA-1 tunnel.
    const align=1-.6*smoothstep(offAxis,bridge.radius*.41,bridge.radius*1.16)
    proposal.copy(travel).multiplyScalar(speed*align)
      .addScaledVector(correction,Math.min(6.8,2.84+speed*1.31))
      .clampLength(0,speed)
    wanted.lerp(proposal,entry*leave)
  }
}
