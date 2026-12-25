import {Group,Matrix4,Object3D,Vector3} from 'three'
import {domeStep,paneNormal,paneVertical,pinPhase,shutterIndices,type Shutters} from './cupola'
import {modules} from './layout'
import type {Hull} from '../flight/collision'

const axis=new Vector3(0,0,1)
// An operating knob below each side window, and one in the corner
// between W3 and W4 at the perimeter of the circular scratch pane.
// Both the frame generator and the player use these same spindle axes.
export const spindles=shutterIndices.map(i=>{
  const top=i===6
  const angle=top?pinPhase:i*domeStep
  const origin=(top?new Vector3(.43,0,.422):paneNormal.clone().multiplyScalar(.548)
    .addScaledVector(paneVertical,-.357)).applyAxisAngle(axis,angle)
  const normal=(top?axis:paneNormal).clone().negate().applyAxisAngle(axis,angle)
  const up=(top?new Vector3(-1,0,0):paneVertical.clone()).applyAxisAngle(axis,angle)
  const face=origin.clone().addScaledVector(normal,.031).applyMatrix4(modules.cupola.transform)
  return {origin,normal,up,face}
})

const arm=new Vector3()
const basis=new Matrix4()
export class ShutterControls {
  readonly wheels:Group[]=[]
  private revision=-1
  mount(cabin:Group,source:Object3D){
    for(const {origin,normal,up} of spindles){
      const socket=new Group()
      socket.position.copy(origin)
      socket.quaternion.setFromRotationMatrix(basis.makeBasis(new Vector3().crossVectors(up,normal),up,normal))
      const wheel=new Group()
      wheel.name='Cupola W'+(this.wheels.length+1)
      wheel.add(source.clone())
      socket.add(wheel)
      cabin.add(socket)
      this.wheels.push(wheel)
    }
  }
  update(shutters:Shutters){
    if(this.revision===shutters.revision||!this.wheels.length)return false
    this.revision=shutters.revision
    for(const i of shutterIndices){
      const wheel=this.wheels[i]
      // The two sets of face markings repeat at 60° of lid travel.
      wheel.rotation.z=.61+(1-shutters.open[i])*5*Math.PI
      wheel.updateWorldMatrix(true,true)
    }
    return true
  }
  resolve(eye:Vector3,ray:Vector3,hull?:Hull){
    let best=.074,selected:number|undefined
    for(const i of shutterIndices){
      arm.subVectors(spindles[i].face,eye)
      const distance=arm.dot(ray)
      if(distance<.001||distance>2.48)continue
      const miss=arm.addScaledVector(ray,-distance).length()
      if(miss>best)continue
      // Aim at the centre to keep controls behind the workstation or
      // the rim out of reach, while giving fingers a generous hit area.
      if(hull&&hull.raycast(eye,arm.subVectors(spindles[i].face,eye).normalize(),distance-.018))continue
      best=miss
      selected=i
    }
    return selected
  }
}
