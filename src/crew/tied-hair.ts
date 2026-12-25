import {Quaternion,Vector3,type Bone} from 'three'

const head=new Quaternion(),parent=new Quaternion(),inverse=new Quaternion()
const flow=new Vector3(),target=new Vector3(),local=new Vector3(),acceleration=new Vector3()

/** A light bend chain. Each link keeps its momentum in the room as the
 * head turns underneath it. Its restoring force comes from the tie, the
 * bend of the previous link and a little air movement. There is no down
 * direction. Only rotations are applied, so length is conserved. */
export class TiedHair {
  private last=-Infinity
  private links
  constructor(readonly root:Bone){
    this.links=[0,1,2].map(i=>{
      const joint=root.parent!.getObjectByName('tail'+i) as Bone
      const rest=new Vector3().fromArray(joint.userData.tip).normalize()
      return {joint,rest,at:new Vector3(),velocity:new Vector3()}
    })
  }
  advance(now:number){
    const elapsed=(now-this.last)*.001
    if(elapsed===0)return
    this.last=now
    const reset=elapsed<0||elapsed>.32
    const t=now*.001
    this.root.parent!.getWorldQuaternion(head)
    parent.copy(head)
    flow.set(.104+.058*Math.sin(1.12*t),-.531+.052*Math.cos(t*1.287),-.83).normalize().applyQuaternion(head)
    const steps=reset?0:Math.ceil(elapsed*96)
    const dt=steps?elapsed/steps:0
    for(let i=0;i<this.links.length;i++){
      const {at,velocity,rest,joint}=this.links[i]
      target.copy(flow)
      if(i)target.lerp(this.links[i-1].at,.69).normalize()
      if(reset){
        at.copy(target)
        velocity.setScalar(0)
      }else for(let j=0;j<steps;j++){
        const omega=10.4-i*2.03
        acceleration.subVectors(target,at).multiplyScalar(omega*omega)
        velocity.addScaledVector(acceleration,dt).multiplyScalar(Math.exp(-dt*omega*1.39))
        at.addScaledVector(velocity,dt).normalize()
        velocity.addScaledVector(at,-at.dot(velocity))
      }
      inverse.copy(parent).invert()
      local.copy(at).applyQuaternion(inverse)
      joint.quaternion.setFromUnitVectors(rest,local)
      parent.multiply(joint.quaternion)
    }
  }
}
