import {
  Bone,Mesh,MeshStandardMaterial,Quaternion,SkinnedMesh,Vector3,
  type Group,type Texture,
} from 'three'
import {fabricSurface} from '../render/surfaces'
import {trimSuit} from '../render/suit-visibility'
import type {Exterior} from '../station/exterior'
import type {Pilot} from '../flight/pilot'
import {Profile} from '../flight/profile'
import {PressureLeg,waistClip} from './emu-leg'
import {PressureArm} from './emu-arm'
import {Balance,flightEye} from './emu-balance'
import {ChestDisplay} from './dcm'
import {orlanHelmet} from './orlan'
import type {Gauntlet} from './gauntlet'

const a=new Vector3(),b=new Vector3(),c=new Vector3(),d=new Vector3()
const tilt=new Quaternion(),spin=new Quaternion()
const localX=new Vector3(1,0,0),localZ=new Vector3(0,0,1)
const {sin,cos}=Math

export class Spacewalker {
  readonly bones:Record<string,Bone>={}
  readonly balance=new Balance()
  readonly outline=new Profile()
  readonly arms:PressureArm[]
  readonly legs:PressureLeg[]
  readonly harness=new Vector3()
  readonly lamp=new Vector3()
  readonly floods=[new Vector3(),new Vector3()] as const
  readonly beam=new Vector3()
  private aim=new Vector3()
  readonly visorCenter=new Vector3()
  readonly forward=new Vector3()
  readonly chest=new Vector3()
  readonly meshes:SkinnedMesh[]=[]
  readonly lights:MeshStandardMaterial[]=[]
  private readonly shell:SkinnedMesh[]=[]
  readonly display:ChestDisplay
  private wearing=false
  visor?:SkinnedMesh
  private waking=true
  constructor(readonly model:Group,gloves:Gauntlet[],readonly orlan=false){
    this.display=new ChestDisplay(orlan)
    model.traverse(o=>{
      if(o instanceof Bone)this.bones[o.name]=o
      if(!(o instanceof SkinnedMesh))return
      this.meshes.push(o)
      const mat=o.material as MeshStandardMaterial
      if(mat.name==='emu-lamp')this.lights.push(mat)
      if(mat.name==='emu-visor')this.visor=o
      o.frustumCulled=false
      o.receiveShadow=true
    })
    this.arms=gloves.map((g,i)=>new PressureArm(this.bones,i===0?-1:1,g))
    this.legs=[new PressureLeg(this.bones,-1),new PressureLeg(this.bones,1)]
    model.getObjectByName('HelmetAndPack')?.traverse(o=>{
      if(o instanceof SkinnedMesh)this.shell.push(o)
    })
    model.add(...gloves.map(g=>g.root),this.display.mesh)
    model.visible=false
  }
  prepare(exterior:Exterior,cloth:Texture,levels=exterior.levels){
    const prepared=new Set<MeshStandardMaterial>()
    for(const mesh of this.meshes){
      const material=mesh.material as MeshStandardMaterial
      if(prepared.has(material))continue
      prepared.add(material)
      if(material.name==='emu-soft')fabricSurface(material,cloth,'pressure')
      if(material.name==='emu-print')material.map!.anisotropy=8
      exterior.suitSurface(material)
    }
    exterior.nearby.receive(this.display.mesh.material,'suit')
    levels.install(this.model)
    for(const mesh of this.meshes)trimSuit(mesh)
    for(const arm of this.arms)arm.glove.root.traverse(o=>{
      if(o instanceof Mesh)trimSuit(o)
    })
    exterior.nearby.crew.add(this.model)
  }
  // The external shell would put the camera behind its opaque shield.
  // Layer 1 stays visible to the local Sun camera in both perspectives.
  helmetView(active:boolean){
    if(this.wearing===active)return
    this.wearing=active
    for(const mesh of this.shell)mesh.layers.set(active?1:0)
  }
  reset(){
    this.model.visible=false
    this.waking=true
    for(const arm of this.arms)arm.reset()
  }
  private point(out:Vector3,x:number,y:number,z:number){
    return out.set(x,y,z).applyQuaternion(this.model.quaternion).add(this.model.position)
  }

  update(pilot:Pilot,dt:number,reveal=1){
    const {model,bones,balance}=this
    const first=this.waking
    pilot.evaMotion.sample(pilot.position,pilot.attitude,pilot.grip?.velocity??pilot.velocity,dt)
    balance.align(pilot,dt,first)
    model.quaternion.copy(balance.pose)
    if(pilot.grip)pilot.grip.collar.set(0,1,0).applyQuaternion(balance.pose)
    model.position.copy(pilot.position).sub(a.copy(flightEye).applyQuaternion(balance.pose))
    if(pilot.ride)bones.Waist.quaternion.copy(pilot.ride.bend).invert()
    else{
      const {turn,lag}=pilot.evaMotion
      tilt.setFromAxisAngle(localX,.028+.041*sin(balance.clock*.601)-.139*balance.gripBlend-.83*lag.z-.024*turn.x)
      spin.setFromAxisAngle(localZ,.038*cos(balance.clock*.572)+.83*lag.x-.036*turn.z)
      bones.Waist.quaternion.multiplyQuaternions(spin,tilt)
    }
    if(balance.nearby)bones.Waist.updateWorldMatrix(true,false)
    for(const leg of this.legs)leg.pose(balance,pilot,dt,first)
    for(const arm of this.arms)arm.pose(model,pilot,balance.clock,balance.speed,dt,first,balance.nearby,reveal)
    model.updateMatrixWorld(true)
    this.harness.copy(waistClip).applyMatrix4(bones.Waist.matrixWorld)
    // One origin just ahead of each lens pair on the active helmet.
    // The virtual lamp above the visor is also the common aiming point.
    if(this.orlan){
      const {y,z,temple,lensHeight,lensDepth}=orlanHelmet
      this.point(this.lamp,0,y+.103,z-.289)
      this.point(this.floods[0],-temple,y+lensHeight,z-lensDepth-.01)
      this.point(this.floods[1],temple,y+lensHeight,z-lensDepth-.01)
      this.point(this.visorCenter,0,y,z-.09)
    }else{
      this.point(this.lamp,0,1.673,-.291)
      this.point(this.floods[0],-.23,1.639,-.173)
      this.point(this.floods[1], .23,1.639,-.173)
      this.point(this.visorCenter,0,1.578,-.046)
    }
    this.point(this.chest,0,1.16,.021)
    this.forward.set(0,0,-1).applyQuaternion(balance.pose)
    // Aim in helmet axes. Allow a small downward cant in free flight
    // and ease the focus towards the bar during the two-handed reach.
    a.set(0,-.101,-1).normalize()
    if(pilot.grip){
      b.subVectors(pilot.grip.point,this.lamp).applyQuaternion(tilt.copy(balance.pose).invert())
      const depth=Math.max(.32,-b.z)
      b.setZ(0).clampLength(0,.55*depth).setZ(-depth).normalize()
      a.lerp(b,.91)
    }
    if(first)this.aim.copy(a)
    else this.aim.lerp(a,-Math.expm1(-8.6*dt))
    this.beam.copy(this.aim).normalize().applyQuaternion(balance.pose)
    for(const mat of this.lights){
      mat.emissive.set(0xf6ffef)
      mat.emissiveIntensity=pilot.lamp?3.46:.017
      mat.color.setScalar(pilot.lamp?1:.497)
    }
    this.profile(this.outline)
    this.waking=false
  }

  profile(profile:Profile){
    profile.begin(this.visorCenter,this.chest)
    this.point(a,-.218,1.646,-.097)
    this.point(b,.218,1.646,-.097)
    profile.add(a,b,.129,true)
    profile.add(this.visorCenter,this.visorCenter,.222,true)
    a.setFromMatrixPosition(this.bones.Waist.matrixWorld)
    this.point(b,0,1.344,.015)
    profile.add(a,b,.237)
    this.point(a,0,1.246,-.181)
    this.point(b,0,1.042,-.24)
    profile.add(a,b,.191)
    for(const x of [-.16,.16]){
      this.point(a,x,1.577,.286)
      this.point(b,x,.864,.286)
      profile.add(a,b,.203,true)
    }
    for(const {hip,knee,ankle} of this.legs){
      a.setFromMatrixPosition(hip.matrixWorld)
      b.setFromMatrixPosition(knee.matrixWorld)
      c.setFromMatrixPosition(ankle.matrixWorld)
      d.set(0,-.091,-.157).applyMatrix4(ankle.matrixWorld)
      profile.add(a,b,.138)
      profile.add(b,c,.12)
      profile.add(c,d,.127)
    }
    for(const {shoulder,elbow,wrist,glove} of this.arms){
      a.setFromMatrixPosition(shoulder.matrixWorld)
      b.setFromMatrixPosition(elbow.matrixWorld)
      c.setFromMatrixPosition(wrist.matrixWorld)
      d.set(0,-.059,-.241).applyMatrix4(glove.root.matrixWorld)
      profile.add(a,b,.143)
      profile.add(b,c,.118)
      profile.add(c,d,.092)
    }
  }
}
