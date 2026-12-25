import {Euler,MathUtils,Quaternion,Vector3} from 'three'
import {Profile} from '../flight/profile'
import {CrewPose} from './pose'
import type {CrewRig} from './rig'
import type {CrewStation} from './station'
import {Tasks} from './tasks'

const {sin,cos,atan2,hypot}=Math
const {clamp}=MathUtils
const turn=new Euler()
const twist=(q:Quaternion,x:number,y=0,z=0)=>q.setFromEuler(turn.set(x,y,z,'YXZ'))
const body=new Quaternion(),upper=new Quaternion(),inverse=new Quaternion(),head=new Quaternion()
const chest=new Vector3(),socket=new Vector3(),eye=new Vector3(),target=new Vector3(),base=new Vector3()

/** Moving around a fixed handhold is a different constraint from the
 * player's free flight. Solve in the equipment frame, then place the
 * whole skeleton in the room. Each member uses their own bone lengths. */
export class Operator {
  readonly profile=new Profile()
  readonly pose=new CrewPose()
  readonly task:Tasks
  private optical=new Vector3()
  constructor(readonly rig:CrewRig,readonly site:CrewStation){
    this.task=new Tasks(site,rig)
    this.optical.lerpVectors(rig.bones.eyeL.position,rig.bones.eyeR.position,.5)
  }

  update(seconds:number){
    const {pose:p,task,rig,site}=this
    const t=seconds
    p.face(t)
    task.update(p,t)
    const roll=.037*sin(t*.69)+.028*cos(t*.32)
    const lag=.072*sin(.58*t-.74)
    const trainer=site.person==='lev',payload=site.person==='rae'
    twist(body,0,Math.PI+task.twist)
    twist(p.pelvis,task.lean-.122+.042*sin(.58*t),lag,-roll)
    twist(p.spine,.082-.014*sin(.58*t),-lag*.61,roll*.75)
    twist(p.chest,.04-.027*sin(.58*t),-lag*.39,roll+.011*sin(1.17*t))
    upper.copy(body).multiply(p.pelvis).multiply(p.spine).multiply(p.chest)
    inverse.copy(upper).invert()

    // Drive the shoulders first. Knees and feet lag the upper body,
    // without alternating footfalls or a ground plane.
    chest.copy(task.center)
    for(let i=0;i<2;i++){
      const s=i?-1:1
      const {arm,shoulder}=rig.limbs[i]
      const a=p.arms[i],leg=p.legs[i]
      const breath=.031*sin(t*.96+s*.74)+.016*sin(1.52*t)
      twist(a.clavicle,0,-s*(.102+breath),s*(.061+.037*cos(t*.57+s)))
      socket.copy(arm.position).applyQuaternion(a.clavicle).add(shoulder.position)
      chest.addScaledVector(socket.applyQuaternion(upper),-.5)
      const bend=(trainer?.76:payload?.748:.603)+.066*s+.054*sin(.72*t+.38*s)
      const lift=(trainer?1.304:payload?1.154:1.415)+(payload||trainer?-.035:.108)*s+.077*cos(.714*t+s)
      twist(leg.thigh,-bend,s*.077,s*(.032+.045*cos(.67*t+s)))
      twist(leg.knee,bend+lift)
      twist(leg.foot,.398+.083*cos(.534*t+.62*s),s*.101,s*.079)
    }
    this.watch(t)
    rig.pose(p)
    for(let i=0;i<2;i++)task.hands[i].solve(p.arms[i],chest,inverse)
    rig.model.quaternion.copy(site.rotation).multiply(body)
    site.world(chest,rig.model.position)
    rig.model.position.sub(rig.point(rig.bones.chest,base).applyQuaternion(rig.model.quaternion))
    rig.tiedHair?.advance(t*1000)
    this.profile.crew(rig)
  }

  private watch(t:number){
    const {rig,pose:p,task,site}=this
    const b=rig.bones
    // First choose the head direction. Recompute the actual centres of
    // the eyes after neck flexion for the shorter and faster gaze shift.
    target.subVectors(task.look,chest).applyQuaternion(inverse)
      .sub(b.neck.position).sub(b.head.position).sub(this.optical)
    const pitch=clamp(atan2(-target.y,hypot(target.x,target.z))*.604-.036,-.477,.704)
    const yaw=clamp(atan2(target.x,target.z)*.681,-.893,.893)
    twist(p.neck,.43*pitch,.374*yaw,.026*sin(.821*t))
    twist(p.head,.57*pitch+.014*sin(.741*t),.626*yaw,-.073*yaw+.021*sin(.57*t))
    head.copy(upper).multiply(p.neck)
    eye.copy(b.neck.position).applyQuaternion(upper).add(chest)
      .add(base.copy(b.head.position).applyQuaternion(head))
    head.multiply(p.head)
    eye.add(base.copy(this.optical).applyQuaternion(head))
    target.subVectors(task.eyes,eye).applyQuaternion(head.invert())
    p.sightDistance=target.length()
    const vertical=atan2(-target.y,hypot(target.x,target.z))-.097
    const horizontal=atan2(target.x,target.z)
    twist(p.gaze,clamp(vertical+.009*sin(t*4.64),-.387,.391),
      clamp(horizontal+.015*sin(t*2.17),-.53,.53))
    const lid=(site.person==='rae'?.138:.052)+.38*Math.max(0,vertical)
    p.eyesClosed+=lid*(1.-p.eyesClosed)
    p.seal=.32+.52*p.seal
    p.focus+=.062
    p.smile+=.048
  }
}
