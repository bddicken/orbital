import {Group,MathUtils,Vector3,type Object3D} from 'three'
import {berths,hatchX,hatchY,leaves,occupied,type Berth} from './berths'
import {bodyRadius,modules} from './layout'
import type {Hull} from '../flight/collision'

const room=modules.harmony
const center=new Vector3()
export class QuarterDoor {
  readonly pivot=new Group()
  readonly hinges=leaves.map(()=>new Group())
  open:boolean
  fraction:number
  constructor(readonly berth:Berth){
    this.open=berth.name==='Port'
    this.fraction=this.open?1:0
    this.pivot.applyMatrix4(berth.transform)
    this.hinges.forEach((hinge,i)=>{
      hinge.position.set(leaves[i].x,hatchY,-.019)
      this.pivot.add(hinge)
    })
    this.rotate()
  }
  rotate(){
    this.hinges.forEach((hinge,i)=>{
      hinge.rotation.y=MathUtils.smoothstep(this.fraction,0,1)*leaves[i].angle
    })
    this.pivot.updateWorldMatrix(true,true)
  }
  get moving(){return this.fraction!==Number(this.open)}
  get clear(){return this.fraction===1&&this.open}
  inSweep(position:Vector3){
    const p=this.berth.local(room,position)
    return p.z<bodyRadius+.057&&p.z>-.58&&Math.abs(p.x-hatchX)<.563&&Math.abs(p.y-hatchY)<.731
  }
  toggle(position:Vector3){
    if(this.inSweep(position))return false
    this.open=!this.open
    return true
  }
  step(dt:number,position:Vector3){
    if(!this.moving)return false
    // Reopen on obstruction. A crew member in the doorway must always
    // have a way out, even if they coast into a closing leaf.
    if(!this.open&&this.inSweep(position))this.open=true
    this.fraction=MathUtils.clamp(this.fraction+(this.open?1:-1)*dt/.739,0,1)
    this.rotate()
    return true
  }
}

export type QuarterAction={
  door:QuarterDoor
  kind:'enter'|'leave'|'switch'
  label:string
}

export class Quarters {
  onTravel?:(door:QuarterDoor,from:number)=>void
  readonly doors=berths.map(b=>new QuarterDoor(b))
  mount(group:Group,templates:Object3D[]){
    for(const door of this.doors){
      group.add(door.pivot)
      for(const part of templates)door.hinges[part.userData.leaf].add(part.clone())
    }
  }
  update(dt:number,position:Vector3,collider?:Hull){
    let changed=false
    for(const door of this.doors){
      const from=door.fraction
      if(!door.step(dt,position))continue
      changed=true
      if(from!==door.fraction)this.onTravel?.(door,from)
    }
    if(changed)collider?.update()
  }
  current(pos:Vector3){
    const berth=occupied(room,pos)
    if(berth)return this.doors.find(d=>d.berth===berth)
  }
  resolve(pos:Vector3,look:Vector3,hull?:Hull):QuarterAction|undefined{
    const inside=this.current(pos)
    const direction=look.clone().transformDirection(room.inverse)
    let range=3.1
    let result:QuarterAction|undefined
    for(const door of this.doors){
      if((inside&&door!==inside)||door.moving)continue
      const {berth}=door
      const start=berth.local(room,pos)
      const aim=direction.clone().transformDirection(berth.inverse)
      if(Math.abs(aim.z)<.15)continue
      if(inside&&door.open&&aim.z>0){
        const depth=(-.327-start.z)/aim.z
        center.copy(start).addScaledVector(aim,depth)
        if(depth>.02&&Math.abs(Math.abs(center.x-hatchX)-.347)<.091&&Math.abs(center.y-hatchY)<.134&&
          !hull?.raycast(pos,look,Math.max(0,depth-.054)))
          return {door,kind:'switch',label:'Close '+berth.name.toLowerCase()+' quarters'}
      }
      const dist=-start.z/aim.z
      if(dist<=0||dist>range)continue
      center.copy(start).addScaledVector(aim,dist)
      const u=Math.abs(center.x-hatchX),v=Math.abs(center.y-hatchY)
      if(u>.45||v>.596)continue
      // Closed faces have raised hardware, the open door has a lever on
      // each jamb. Exclude clicks blocked by a laptop or a different rack.
      const latch=door.open&&(u>.259||v>.501)
      const stop=dist-(latch?.402:.117)
      if(stop>.02&&hull?.raycast(pos,look,stop))continue
      if(!door.open||latch){
        result={door,kind:'switch',label:(door.open?'Close ':'Open ')+berth.name.toLowerCase()+' quarters'}
      }else if(!inside){
        result={door,kind:'enter',label:'Enter '+berth.name.toLowerCase()+' quarters'}
      }else result={door,kind:'leave',label:'Leave crew quarters'}
      range=dist
    }
    return result
  }
}
