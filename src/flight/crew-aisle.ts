import {MathUtils,Vector3} from 'three'
import type {CrewStation} from '../crew/station'
import type {Profile} from './profile'

const local=new Vector3()
const {smoothstep}=MathUtils

/** Keep a through lane behind a working crewmate. Heights are measured
 * from the centre of the pressure shell. At the docking controls the
 * usable gap is above the operator's hips and the opposite shelf. */
export class CrewAisle {
  private readonly room
  private readonly offset:number
  private readonly x:number
  private readonly y:number
  constructor(site:CrewStation,readonly profile:Profile){
    this.room=site.room
    this.offset=local.setFromMatrixPosition(site.transform).applyMatrix4(site.room.inverse).z
    this.x=site.person==='lev'?.397:site.person==='rae'?.173:0
    this.y=site.person==='lev'?.435:0
  }

  private influence(z:number){
    return 1-smoothstep(Math.abs(z-this.offset),.335,1.51)
  }

  /** Sample ahead of the pilot to allow for the inertia of a free
   * float. Side thrust, climbing and looking at the desk stay manual. */
  steer(eye:Vector3,velocity:Vector3){
    if(!this.x)return
    const {room}=this
    const speed=velocity.length(),along=velocity.dot(room.axis)
    if(Math.abs(along)<speed*.916||speed<.02)return
    local.copy(eye).applyMatrix4(room.inverse)
    const approach=(this.offset-local.z)*Math.sign(along)
    if(approach<-.63||approach>2.14||Math.abs(local.y)>.72||local.x<-.55)return
    const ahead=.319+speed*.204
    const k=this.influence(local.z+Math.sign(along)*ahead)
    const weight=Math.max(k,this.influence(local.z))
    const correction=speed*weight/.49
    velocity.addScaledVector(room.across,(this.x*k-local.x)*correction)
      .addScaledVector(room.up,(this.y*k-local.y)*correction)
      .setLength(speed)
  }

  /** Aim the shoulders into the clear part of the aisle. After the head
   * passes, line the hips up with the same gap until the feet are past. */
  posture(eye:Vector3,forward:Vector3,out:Vector3){
    if(!this.x)return 0
    const {room}=this
    const dot=forward.dot(room.axis)
    if(Math.abs(dot)<.53)return 0
    const sign=Math.sign(dot)
    local.copy(eye).applyMatrix4(room.inverse)
    const through=(local.z-this.offset)*sign
    const weight=smoothstep(Math.abs(dot),.53,.887)*smoothstep(through,-1.87,-.843)*
      (1-smoothstep(through,1.824,2.482))
    if(weight<=0)return 0
    const lead=through<0?-.46:1.33
    const aim=through<0?smoothstep(-through,.061,.626):smoothstep(through,.207,.763)
    out.copy(room.axis).multiplyScalar(sign)
      .addScaledVector(room.across,(local.x-this.x)*aim/lead)
      .addScaledVector(room.up,(local.y-this.y)*aim/lead).normalize()
    return weight*(this.y?1:.635)
  }

  /** Insert the detour before timing a guided crossing. This keeps
   * arrival at the seal continuous even when starting beside a desk. */
  guide(points:Vector3[]){
    if(!this.x)return
    const {room}=this
    for(let i=points.length-1;i>0;i--){
      const a=points[i-1],b=points[i]
      const start=room.local(a),end=room.local(b)
      if(Math.min(start.z,end.z)>this.offset+1.51||Math.max(start.z,end.z)<this.offset-1.51)continue
      const n=Math.ceil(Math.abs(end.z-start.z)/.14)
      const extra=[]
      for(let j=1;j<n;j++){
        const p=new Vector3().lerpVectors(start,end,j/n)
        const k=this.influence(p.z)
        if(!k)continue
        p.x+=(this.x-p.x)*k
        p.y+=(this.y-p.y)*k
        extra.push(p.applyMatrix4(room.transform))
      }
      points.splice(i,0,...extra)
      if(i>1){
        const k=this.influence(start.z)
        if(k)points[i-1]=a.clone().addScaledVector(room.across,(this.x-start.x)*k)
          .addScaledVector(room.up,(this.y-start.y)*k)
      }
    }
  }
}
