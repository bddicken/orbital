import {Matrix4,Vector3,type BufferGeometry,type Material,type Mesh} from 'three'
import {modules} from './layout'
import type {Mechanism} from './mechanisms'

// The fan in systems.m4a peaks at 144 Hz. Interpret this as seven
// blades passing a point each turn. Both speed and inertia are estimates.
const radians=2*Math.PI*144/7
const turn=new Matrix4(),translation=new Vector3()
export class Ventilator {
  private readonly origin:Vector3
  private readonly normal:Vector3
  readonly outlet:Vector3
  readonly airflow:Vector3
  private rotor?:Mesh<BufferGeometry,Material>
  private rest=new Matrix4()
  private pivot=new Vector3()
  private axis=new Vector3()
  private time?:number
  private phase=0
  private goal=1
  speed=1
  constructor(readonly control:Mechanism){
    const {origin,normal}=control.motion.blower!
    this.origin=new Vector3(...origin)
    this.normal=new Vector3(...normal).normalize()
    this.outlet=modules[control.id].world(...origin)
    this.airflow=this.normal.clone().applyQuaternion(modules[control.id].rotation)
  }
  nearby(point:Vector3,ray:Vector3){
    return this.normal.dot(ray)<-.18&&point.distanceToSquared(this.origin)<.133**2
  }
  mount(mesh?:Mesh<BufferGeometry,Material>){
    this.rotor=mesh
    if(!mesh)return
    if(mesh.matrixAutoUpdate)mesh.updateMatrix()
    mesh.matrixAutoUpdate=false
    // glTF places the quantized room under a scale and an offset.
    // Convert the shaft into the mesh parent's coordinates once per load.
    const parent=mesh.parent!
    parent.updateWorldMatrix(true,false)
    const local=turn.copy(parent.matrixWorld).invert().multiply(modules[this.control.id].transform)
    this.pivot.copy(this.origin).applyMatrix4(local)
    this.axis.copy(this.normal).transformDirection(local)
    this.rest.copy(mesh.matrix)
    this.pose()
  }
  private pose(){
    const mesh=this.rotor
    if(!mesh)return
    // At a 1/60 s exposure, adjacent blades merge well before cruise.
    // Keep just the swept disk at speed, avoiding backwards strobing
    // and any repeated draws of a motionless cabin.
    const coverage=Math.min(1,this.speed*144/60)
    mesh.visible=coverage<1
    if(!mesh.visible)return
    mesh.material.opacity=1-coverage*coverage*(3-2*coverage)
    turn.makeRotationAxis(this.axis,-this.phase)
    translation.copy(this.pivot).applyMatrix4(turn).negate().add(this.pivot)
    mesh.matrix.multiplyMatrices(turn.setPosition(translation),this.rest)
    mesh.matrixWorldNeedsUpdate=true
    mesh.updateMatrixWorld()
  }
  // Integrate the exponential coast, including a reversal between clicks.
  // A single long step after looking away gives the same final pose.
  advance(now:number){
    const target=this.control.fraction>=.5?0:1
    const dt=Math.max(0,now-(this.time??now))*.001
    this.time=now
    const delta=this.speed-this.goal
    const changed=target!==this.goal
    if(!delta&&!changed)return false
    if(delta){
      const tau=this.goal?.19:.54
      const end=tau*Math.log(Math.abs(delta)/.003)
      const t=Math.min(dt,Math.max(0,end))
      const tail=delta*Math.exp(-t/tau)
      this.phase=(this.phase+radians*(this.goal*t+tau*(delta-tail)))%(2*Math.PI)
      this.speed=t>=end?this.goal:this.goal+tail
      this.pose()
    }
    this.goal=target
    return true
  }
}
