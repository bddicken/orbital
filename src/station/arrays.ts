import {Group, LOD, MathUtils, Mesh, type Object3D, Vector3} from 'three'

import {ServiceArrays} from './service-arrays'
import type {PVR} from './pvr'
import {radians,type JointAngles,type Wing} from './angles'
import {bay,bays,hingesPerBlock,jumper,junction,lidReach} from './mast-layout'
export {bay,faceHalf,hingesPerBlock} from './mast-layout'

// Offsets in tenths of a millimetre from the station assembly. Base
// is in the gimbal frame, kit and leg in the inclined iROSA frame.
type Rollout={base:number[];kit:number[];leg:number}

// A solar alpha rotary joint turns the outboard truss at each end of
// the station. Four independent beta gimbals sit on each rotating truss.
export class ArrayDrive {
  readonly service:ServiceArrays
  readonly banks = new Map<string, Group>()
  readonly betas: {group:Group; side:number; wing:Wing; lid:[number,number]; rollout:Rollout}[] = []
  coolers=new Map<PVR,Group>()
  private measured=false
  private pointedAt=NaN
  moving=false
  // Cumulative angular travel. The exterior and each cabin projection
  // can sample the same drive without resetting one another's history.
  shadowTravel=0

  constructor(station: Group) {
    this.service=new ServiceArrays(station)
    for(const side of ['PORT', 'STBD']) {
      const alpha = new Group()
      alpha.name = side
      station.add(alpha)
      this.banks.set(side, alpha)
    }
  }

  attach(child: Object3D) {
    const joint = child.userData.joint as string
    const side = joint.split('_')[0]
    const bank = this.banks.get(side)
    if(!bank)return false
    if(joint.includes('ALPHA_ROT')) {
      bank.add(child)
    } else if(joint.includes('BETA_ROT')) {
      const pivot = new Group()
      pivot.name = joint
      pivot.position.fromArray(child.userData.pivot)
      child.position.sub(pivot.position)
      pivot.add(child)
      bank.add(pivot)
      const {lid,rollout}=child.userData
      this.betas.push({group:pivot,side:side==='PORT'?1:-1,wing:joint.slice(-2) as Wing,lid,rollout})
    } else return false
    return true
  }

  fitMasts(source:Group,prepare:(mesh:Mesh,solid?:boolean)=>void,
           display?:(base:Group,lattice:Object3D)=>void){
    const part=(name:string)=>source.children.find(o=>o.userData.part===name)!
    const fittings=part('FAST fittings'),mast=part('FAST mast')
    for(const {group,side,lid:[x,y],rollout} of this.betas){
      // The two plate centres in the source are up to 21 mm off the
      // nominal beta axis. Carry this small angle through the lattice,
      // so the end ferrules meet the sockets on all eight wings.
      const along=Math.sign(group.position.x)
      const axis=new Group()
      axis.rotation.z=Math.atan2(y,along*x)
      if(side<0)axis.rotateX(Math.PI)
      group.add(axis)
      const end=Math.hypot(x,y)*.001
      const mount=(parent:Group,name:string,x:number)=>{
        const body=part(name).clone()
        body.position.x+=x
        parent.add(body)
        body.traverse(o=>{if(o instanceof Mesh)prepare(o)})
        const trim=new LOD()
        const detail=part(name+' fittings').clone()
        // Socket placements are in the local frame of each end of
        // the wing. Let ShieldHardware track the rotating parent.
        if(detail.userData.fittings)detail.userData.joint=group.name
        detail.traverse(o=>{if(o instanceof Mesh)prepare(o,false)})
        trim.position.x=x
        trim.addLevel(detail,0)
        trim.addLevel(new Group(),14,.08)
        parent.add(trim)
      }
      mount(axis,'Blanket base',end-lidReach)
      mount(axis,'Blanket lid',end)
      // The roll-out hardware is tilted from the gimbal, independent
      // of the small cant of the much longer original mast above.
      const frame=new Group()
      frame.position.fromArray(rollout.base).multiplyScalar(.0001)
      if(along<0)frame.rotation.z=Math.PI
      if(side<0)frame.rotateX(Math.PI)
      frame.rotateY(-Math.PI/18)
      group.add(frame)
      mount(frame,'Roll-out drum',19)
      mount(frame,'Roll-out beam',0)

      // The two deployment frames are independently surveyed. Move
      // the lower ends to the original box and keep the plug plane at
      // the beam fixed. The correction varies linearly down the wire.
      const tilt=new Vector3(end-lidReach+junction.x,0,junction.z)
        .applyQuaternion(axis.quaternion).sub(frame.position)
        .applyQuaternion(frame.quaternion.clone().invert())
        .sub(new Vector3(jumper.x,0,jumper.z))
        .divideScalar(jumper.z-jumper.socketZ)
      const loom=new Group()
      loom.matrixAutoUpdate=false
      loom.matrix.set(1,0,tilt.x,-tilt.x*jumper.socketZ,
                      0,1,tilt.y,-tilt.y*jumper.socketZ,
                      0,0,1+tilt.z,-tilt.z*jumper.socketZ,
                      0,0,0,1)
      const wires=part('Roll-out jumpers').clone()
      loom.add(wires)
      frame.add(loom)
      wires.traverse(o=>{if(o instanceof Mesh)prepare(o)})
      const base=new Group()
      base.position.set(end-.303-bays*bay,0,-.139)
      base.rotateX(.164)
      axis.add(base)
      const lattice=mast.clone()
      base.add(lattice)
      lattice.traverse(o=>{if(o instanceof Mesh)prepare(o)})
      display?.(base,lattice)
      for(let i=0;i<bays;i+=hingesPerBlock){
        const lod=new LOD()
        const detail=fittings.clone()
        const mid=hingesPerBlock*.5*bay
        detail.position.x-=mid
        detail.traverse(o=>{if(o instanceof Mesh)prepare(o,false)})
        lod.position.x=i*bay+mid
        lod.addLevel(detail,0)
        lod.addLevel(new Group(),12,.08)
        base.add(lod)
      }
    }
  }

  point(direction: Vector3, sample?:JointAngles, when=NaN) {
    const alpha=Math.atan2(-direction.x,direction.y)
    const step=Math.abs(when-this.pointedAt)*.001
    const move=!!sample||this.measured||this.moving
    const limit=move&&Number.isFinite(step)&&step<60?.6*radians*step:Infinity
    this.measured=!!sample
    this.pointedAt=when
    this.moving=false
    let travel=this.service.point(alpha)
    // Measured angles wrap at 360 degrees. Slew along the shorter arc,
    // including when returning to ideal tracking after loss of signal.
    const rotate=(now:number,goal:number)=>{
      const delta=goal-now
      const d=Math.atan2(Math.sin(delta),Math.cos(delta))
      const turn=MathUtils.clamp(d,-limit,limit)
      if(Math.abs(d-turn)>.00001)this.moving=true
      travel=Math.max(travel,Math.abs(turn))
      return turn===d?goal:now+turn
    }
    for(const [id,bank] of this.banks){
      const angle=sample?(id==='PORT'?-sample.port:sample.starboard)*radians:alpha
      bank.rotation.z=rotate(bank.rotation.z,angle)
    }
    // A beta resolver's positive axis points out along its own mast.
    // The starboard assemblies face -Z in the IGOAL reference pose.
    for(const {group,side,wing} of this.betas) {
      const angle=sample?Math.sign(group.position.x)*sample[wing]*radians:
        -side*Math.acos(MathUtils.clamp(side*direction.z,-1,1))
      group.rotation.x=rotate(group.rotation.x,angle)
    }
    this.shadowTravel+=travel
  }
  angles(){
    const degrees=(angle:number)=>MathUtils.euclideanModulo(angle/radians,360)
    const beta={} as Record<Wing,number>
    for(const {group,wing} of this.betas)beta[wing]=degrees(Math.sign(group.position.x)*group.rotation.x)
    return {
      port:degrees(-this.banks.get('PORT')!.rotation.z),
      starboard:degrees(this.banks.get('STBD')!.rotation.z),...beta,
    }
  }
}
