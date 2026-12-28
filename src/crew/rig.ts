import {
  Bone, Group, MathUtils, Quaternion, SkinnedMesh, Vector3, type MeshStandardMaterial,type PerspectiveCamera,
} from 'three'
import {hair} from './hair'
import {garment} from './garment'
import {TiedHair} from './tied-hair'
import {tissue} from './skin'
import {Cornea} from './cornea'
import {Wristwatch} from './watch'
import {Reach} from './reach'
import type {Specialist} from './station'
import type {ArmPose,CrewPose,LegPose} from './pose'

const v=new Vector3(),armTurn=new Quaternion(),wrist=new Quaternion()
const across=new Vector3(),around=new Vector3()

export type Side='L'|'R'
type Bones=Record<string,Bone>

// The solved thigh includes the extra bend needed to clear a hatch.
// Recover flexion from its quaternion, including past a right angle.
function flexion({x,y,z,w}:Quaternion){
  return Math.atan2(-2*(w*x+y*z),1-2*(x*x+y*y))
}

class Hand {
  private digits:Bone[][]=[]
  private axis=new Vector3()
  private thumbAxis=new Vector3()
  private restSpread:Quaternion[]=[]
  private roll:number
  constructor(bones:Bones,s:Side){
    this.roll=s==='L'?1:-1
    for(let i=1;i<=5;i++){
      const joint=(j:number)=>bones[`finger${s}${i}${j}`]
      this.digits.push([joint(1),joint(2),joint(3)])
    }
    const index=this.digits[1][0].position
    const pinky=this.digits[4][0].position
    this.axis.subVectors(pinky,index).normalize().multiplyScalar(this.roll)
    const thumb=this.digits[0][1].position
    this.thumbAxis.crossVectors(thumb,this.digits[2][0].position).normalize()
    for(const [i,joints] of this.digits.entries()){
      const along=v.addVectors(joints[1].position,joints[2].position)
      along.add(new Vector3().fromArray(joints[2].userData.tip))
      const axis=new Vector3().crossVectors(along,this.axis).normalize()
      const close=[0,.251,.081,-.059,-.165][i]
      this.restSpread.push(new Quaternion().setFromAxisAngle(axis,this.roll*close))
    }
  }

  apply(pose:ArmPose){
    for(let i=0;i<5;i++){
      const joints=this.digits[i]
      const curl=pose.grip?.[i]??pose.curl
      if(i===0){
        joints[0].quaternion.setFromAxisAngle(this.thumbAxis,.164+curl*.437)
        joints[1].quaternion.setFromAxisAngle(this.thumbAxis,.158+curl*.309)
        joints[2].quaternion.setFromAxisAngle(this.thumbAxis,.139+curl*.327)
      }else{
        const grip=curl*(i===1?1-pose.point:1)*(.82+i*.078)
        joints[0].quaternion.setFromAxisAngle(this.axis,.861*grip).premultiply(this.restSpread[i])
        joints[1].quaternion.setFromAxisAngle(this.axis,1.147*grip)
        joints[2].quaternion.setFromAxisAngle(this.axis,.685*grip)
      }
    }
    return wrist.setFromAxisAngle(this.axis,pose.wrist)
  }
}

class Limb {
  readonly shoulder:Bone
  readonly arm:Bone
  readonly elbow:Bone
  readonly twist:Bone
  readonly hand:Bone
  readonly reach:Reach
  readonly thigh:Bone
  readonly knee:Bone
  readonly foot:Bone
  private fingers:Hand
  constructor(bones:Bones,s:Side){
    this.shoulder=bones['clavicle'+s]
    this.arm=bones['arm'+s]
    this.elbow=bones['elbow'+s]
    this.twist=bones['twist'+s]
    this.hand=bones['hand'+s]
    this.thigh=bones['thigh'+s]
    this.knee=bones['knee'+s]
    this.foot=bones['foot'+s]
    this.reach=new Reach(this.elbow.position,v.addVectors(this.twist.position,this.hand.position))
    this.fingers=new Hand(bones,s)
  }

  private bend(arm:ArmPose){
    this.shoulder.quaternion.copy(arm.clavicle)
    const solve=this.reach.solve(arm.reach,arm.pole)
    this.arm.quaternion.copy(arm.clavicle).invert().multiply(solve.upper)
    this.elbow.quaternion.copy(solve.upper).invert().multiply(solve.lower)
    return solve
  }

  // Match a known wrist frame in chest coordinates. Separate rotation
  // about the radius from flexion at the wrist before sharing the twist.
  contact(arm:ArmPose,orientation:Quaternion){
    const solve=this.bend(arm)
    const local=armTurn.copy(solve.lower).invert().multiply(orientation)
    const axis=solve.axis
    if(local.w<0)local.set(-local.x,-local.y,-local.z,-local.w)
    const turn=2*Math.atan2(axis.x*local.x+axis.y*local.y+axis.z*local.z,local.w)
    this.twist.quaternion.setFromAxisAngle(axis,turn*.72)
    this.hand.quaternion.copy(this.twist.quaternion).invert().multiply(local)
  }

  apply(arm:ArmPose,leg:LegPose){
    const solve=this.bend(arm)
    // Divide pronation between radius and wrist. The ulnar head stays
    // aligned with the elbow when the palm turns to take a grip.
    this.twist.quaternion.setFromAxisAngle(solve.axis,arm.twist*.72)
    armTurn.setFromAxisAngle(solve.axis,arm.twist*.28)
    this.hand.quaternion.copy(armTurn).multiply(this.fingers.apply(arm))

    this.thigh.quaternion.copy(leg.thigh)
    this.knee.quaternion.copy(leg.knee)
    this.foot.quaternion.copy(leg.foot)
  }
}

export function crewFile(id:Specialist|'flight',compact=false){
  return `./models/crew/${id}${compact?'-compact':''}.glb?rev=1`
}

export class CrewRig {
  readonly model:Group
  readonly bones:Bones={}
  readonly limbs:Limb[]
  readonly meshes:SkinnedMesh[]=[]
  watch?:Wristwatch
  cornea?:Cornea
  readonly tiedHair?:TiedHair
  private strands?:SkinnedMesh
  private ribbons=1
  private gathers:{values:number[];index:number}[]=[]
  private expressions:{values:number[];index:number;key:'eyesClosed'|'smile'|'breath'|'seal'|'lift'|'focus'}[]=[]
  /** Reference point halfway between the eyes in head coordinates. */
  private eye=new Vector3()

  constructor(scene:Group,readonly file?:string){
    this.model=scene
    scene.traverse(node=>{
      if(node instanceof Bone)this.bones[node.name]=node
      if(!(node instanceof SkinnedMesh))return
      // A mesh's AABB describes the fitted pose. Culling it independently
      // could leave the outfit behind when the astronaut folds into a hatch.
      node.frustumCulled=false
      // Three still uses the sphere centre for sorting. Start with the
      // fitted bounds so the first draw doesn't skin every vertex on the
      // CPU (once for the upload pass and again for the visible rig).
      if(node.geometry.boundingSphere)node.boundingSphere=node.geometry.boundingSphere.clone()
      node.receiveShadow=node.castShadow=true
      const m=node.material as MeshStandardMaterial
      if(m.map)m.map.anisotropy=8
      if(m.name==='dial'&&typeof document!=='undefined'){
        this.watch=new Wristwatch()
        this.watch.install(m)
      }
      if(m.name==='polo'||m.name==='trousers')garment(m)
      if(m.name==='embroidered'){
        // Each patch follows a thin offset copy of the polo. Preserve
        // the fractional coverage of fine thread at smaller mip levels.
        // The fabric beneath already casts the full silhouette.
        m.transparent=true
        m.depthWrite=false
        m.alphaTest=0
        node.castShadow=false
        m.polygonOffset=true
        m.polygonOffsetFactor=-1
        m.polygonOffsetUnits=-1
      }
      if(m.name==='brows'||m.name==='lashes'){
        node.castShadow=false
        // Tapered fibres have real depth and move with the skin.
        m.depthWrite=true
        m.forceSinglePass=true
      }
      if(m.name==='iris'&&m.map&&node.geometry.hasAttribute('_ocular'))this.cornea=new Cornea(m)
      if(m.name==='hair')m.alphaToCoverage=true
      if(m.name==='strands'){
        this.strands=node
        // Each style packs equal-length strips of triangles, fringe first.
        // A strip has two more vertices than triangles. Count the strips
        // so a shorter draw range still includes only complete strands.
        const {index,attributes}=node.geometry
        if(index){
          const count=(attributes.position.count-index.count/3)/2
          if(Number.isInteger(count)&&count>0&&index.count%(3*count)===0)this.ribbons=count
        }
        // Shade the fine ribbons after the opaque head and the hair cap.
        // Depth can then reject strands buried in the cap or behind the head.
        node.renderOrder=1
        node.castShadow=false
        node.visible=false
        m.forceSinglePass=true
      }
      if(node.morphTargetInfluences)for(const [target,index] of Object.entries(node.morphTargetDictionary??{})){
        if(target==='gather')this.gathers.push({values:node.morphTargetInfluences,index})
        const key=target.startsWith('blink_')?'eyesClosed':target
        if(key==='eyesClosed'||key==='smile'||key==='breath'||key==='seal'||key==='lift'||key==='focus'){
          this.expressions.push({values:node.morphTargetInfluences,index,key})
        }
      }
      this.meshes.push(node)
    })
    if(this.cornea)for(const node of this.meshes){
      const material=node.material as MeshStandardMaterial
      if(node.geometry.hasAttribute('_fiber'))hair(material,this.cornea.reflections)
      if(node.geometry.hasAttribute('_dermis'))tissue(material,this.cornea.reflections)
    }
    if(this.bones.tail0)this.tiedHair=new TiedHair(this.bones.tail0)
    this.limbs=[new Limb(this.bones,'L'),new Limb(this.bones,'R')]
    this.eye.lerpVectors(this.bones.eyeL.position,this.bones.eyeR.position,.5)
    this.eye.z+=.012
  }

  detail(camera:PerspectiveCamera,enabled:boolean){
    if(!this.strands)return
    const span=this.world(this.bones.head,v).distanceTo(camera.position)/camera.projectionMatrix.elements[5]
    // Thin the coat first, keeping the silhouette until the very end.
    // A turn in place leaves the same strands visible.
    const keep=enabled?Math.round(this.ribbons*(1-MathUtils.smoothstep(span,1.28,1.92))):0
    const {geometry}=this.strands
    if(geometry.index)geometry.setDrawRange(0,keep*(geometry.index.count/this.ribbons))
    this.strands.visible=keep>0
  }

  pose(pose:CrewPose){
    const b=this.bones
    b.pelvis.quaternion.copy(pose.pelvis)
    b.spine.quaternion.copy(pose.spine)
    b.chest.quaternion.copy(pose.chest)
    b.neck.quaternion.copy(pose.neck)
    b.head.quaternion.copy(pose.head)
    // Each optical axis turns towards the same depth. The separation
    // between the joints belongs to this particular face.
    const distance=MathUtils.clamp(pose.sightDistance,.36,7)
    for(const eye of [b.eyeL,b.eyeR]){
      eye.quaternion.copy(pose.gaze)
      eye.rotateY(-Math.atan(eye.position.x/distance))
    }
    this.cornea?.pose(pose.gaze,pose.eyesClosed)
    for(const {values,index,key} of this.expressions)values[index]=MathUtils.clamp(pose[key],0,1)
    for(let i=0;i<2;i++)this.limbs[i].apply(pose.arms[i],pose.legs[i])
    if(this.gathers.length){
      // The higher knee draws the whole hem up over the waistband.
      const bend=Math.max(flexion(pose.legs[0].thigh),flexion(pose.legs[1].thigh))
      const lift=MathUtils.clamp(bend-1,0,1)
      for(const {values,index} of this.gathers)values[index]=lift
    }
  }

  /** A landmark in model coordinates. Evaluating just the ancestor chain
   * lets the camera and contact solvers run before the final world update. */
  point(joint:Bone,out:Vector3,offset?:Vector3){
    if(offset)out.copy(offset)
    else out.set(0,0,0)
    for(let b:Bone|null=joint;b instanceof Bone;b=b.parent as Bone|null){
      out.applyQuaternion(b.quaternion).add(b.position)
    }
    return out
  }

  eyes(out:Vector3){
    return this.point(this.bones.head,out,this.eye)
  }

  place(at:Vector3,rotation:Quaternion){
    this.model.quaternion.copy(rotation)
    this.model.position.copy(at).sub(this.eyes(across).applyQuaternion(rotation))
  }

  world(joint:Bone,out:Vector3,offset?:Vector3){
    return this.point(joint,out,offset).applyQuaternion(this.model.quaternion).add(this.model.position)
  }

  landmark(joint:Bone,x:number,y:number,z:number,out:Vector3){
    return this.world(joint,out,around.set(x,y,z))
  }
}

