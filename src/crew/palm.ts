import {Euler,Matrix4,Quaternion,Vector3,type Bone} from 'three'
import type {ArmPose} from './pose'
import type {CrewRig} from './rig'

const matrix=new Matrix4(),x=new Vector3(),y=new Vector3(),z=new Vector3()
const rotation=new Quaternion(),offset=new Vector3(),pivot=new Vector3()

function basis(forward:Vector3,palm:Vector3,result:Quaternion){
  x.copy(forward).normalize()
  z.crossVectors(x,palm).normalize()
  y.crossVectors(z,x)
  return result.setFromRotationMatrix(matrix.makeBasis(x,y,z))
}

/** The animated finger pad or the space enclosed by a curled hand is
 * constrained to the hardware. The wrist is a consequence of the grip. */
export class Palm {
  readonly limb
  readonly at=new Vector3()
  readonly direction=new Vector3()
  readonly inward=new Vector3()
  readonly orientation=new Quaternion()
  readonly pole=new Vector3()
  readonly wrist=new Vector3()
  private pad=new Vector3()
  readonly index:Bone
  readonly side:number
  private bind=new Quaternion()
  private tilt=new Quaternion()
  private center=new Vector3()
  private tip=new Vector3()
  finger=true
  miss=0

  constructor(rig:CrewRig,id:number){
    this.side=id?1:-1
    const s=id?'R':'L'
    this.limb=rig.limbs[id]
    this.index=rig.bones['finger'+s+'23']
    this.tip.fromArray(this.index.userData.tip)
    const i=rig.bones['finger'+s+'21'].position
    const p=rig.bones['finger'+s+'51'].position
    const across=new Vector3().subVectors(p,i).multiplyScalar(-this.side)
    const axis=new Vector3().lerpVectors(i,p,.47)
    const palm=new Vector3().crossVectors(across,axis)
    basis(axis,palm,this.bind).invert()
    this.center.copy(axis)
  }
  aim(){
    basis(this.direction,this.inward,this.orientation)
    this.orientation.multiply(this.tilt).multiply(this.bind)
  }
  fingertip(along:number,depth:number,side:number){
    this.pad.set(along,depth,side).applyQuaternion(rotation.copy(this.bind).invert())
  }
  grip(along:number,depth:number,side:number,roll:number,skew:number,bend:number){
    this.finger=false
    this.tilt.setFromEuler(new Euler(roll,skew,bend))
    this.center.set(along,depth,side).applyQuaternion(rotation.copy(this.bind).invert())
  }
  solve(arm:ArmPose,chest:Vector3,inverse:Quaternion){
    const {limb}=this
    if(this.finger){
      // Include all three flexion joints in the pad location.
      offset.copy(this.tip)
      for(let bone=this.index;bone!==limb.hand;bone=bone.parent as Bone){
        offset.applyQuaternion(bone.quaternion).add(bone.position)
      }
      offset.add(this.pad)
    }else offset.copy(this.center)
    this.wrist.copy(this.at).sub(offset.applyQuaternion(this.orientation))
    pivot.copy(limb.arm.position).applyQuaternion(arm.clavicle).add(limb.shoulder.position)
    arm.reach.subVectors(this.wrist,chest).applyQuaternion(inverse).sub(pivot)
    arm.pole.copy(this.pole).applyQuaternion(inverse)
    this.miss=Math.max(0,arm.reach.length()-limb.reach.firstLength-limb.reach.lastLength+.00012)
    limb.contact(arm,rotation.copy(inverse).multiply(this.orientation))
  }
}
