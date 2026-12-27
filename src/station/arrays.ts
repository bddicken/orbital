import {Group, LOD, MathUtils, Mesh, type Object3D, type Vector3} from 'three'

import {ServiceArrays} from './service-arrays'
import type {PVR} from './pvr'
import {radians,type JointAngles,type Wing} from './angles'
import {bay,bays,hingesPerBlock} from './mast-layout'
export {bay,faceHalf,hingesPerBlock} from './mast-layout'

// A solar alpha rotary joint turns the outboard truss at each end of
// the station. Four independent beta gimbals sit on each rotating truss.
export class ArrayDrive {
  readonly service:ServiceArrays
  readonly banks = new Map<string, Group>()
  readonly betas: {group:Group; side:number; wing:Wing}[] = []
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
      this.betas.push({group:pivot,side:side==='PORT'?1:-1,wing:joint.slice(-2) as Wing})
    } else return false
    return true
  }

  fitMasts(source:Group,prepare:(mesh:Mesh,solid?:boolean)=>void,
           display?:(base:Group,lattice:Object3D)=>void){
    const part=(name:string)=>source.children.find(o=>o.userData.part===name)!
    const fittings=part('FAST fittings'),mast=part('FAST mast')
    for(const {group,side} of this.betas){
      const along=Math.sign(group.position.x)
      const base=new Group()
      const tip=side>0?33.592:33.581
      base.position.set(along*(tip-bays*bay),0,-.139*side)
      if(along<0)base.rotation.y=Math.PI
      base.rotateX(.164)
      group.add(base)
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
