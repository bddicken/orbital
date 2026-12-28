import {PerspectiveCamera} from 'three'
import {nearHatch} from '../station/cabin-stream'
import {modules,type RoomId} from '../station/layout'
import {Sightlines} from '../station/sightlines'
import {windows,type Viewpoint} from '../station/viewpoints'
import {Pilot} from './pilot'

export const cabinFov=(aspect:number)=>76+Math.max(0,1-aspect)*21

// In portrait, fit the Earth-facing ports by width. Only Destiny needs
// a half turn to keep the handwheel clear of the left thumbstick.
export function frameWindow(view:Viewpoint,aspect:number):Viewpoint{
  if(aspect>=1||view!==windows.worf&&view!==windows.service)return view
  const zoom=view.zoom*aspect*Math.tan(cabinFov(aspect)*Math.PI/360)/Math.tan(cabinFov(1)*Math.PI/360)
  return {...view,up:view===windows.worf?'back':view.up,zoom:Math.max(.88,zoom)}
}

// Predict the first view without moving the live pilot. Only immediate
// neighbours can be promoted from distant shells by CabinStream at rest.
// A room behind the pilot or two hatches away needn't delay entry.
export function arrivalView(id:RoomId,aspect:number,view?:Viewpoint,stop?:ReturnType<Pilot['park']>,compact=false){
  const pilot=new Pilot()
  if(stop)pilot.resume(stop)
  else if(view)pilot.observe(frameWindow(view,aspect))
  else pilot.enter(id)
  const camera=new PerspectiveCamera(cabinFov(aspect),aspect,.021,180)
  camera.position.copy(pilot.position)
  camera.quaternion.copy(pilot.attitude)
  camera.zoom=pilot.zoom
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  const room=modules[id]
  const visible=new Sightlines().update(room,camera)
  const neighbours=room.openings.filter(h=>visible.has(h.destination.id)&&
    (!compact||nearHatch(h.center,pilot.position))).map(h=>h.destination.id)
  return {neighbours,eye:pilot.position}
}
