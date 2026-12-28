import {Box3,Group,MathUtils,Mesh,Quaternion,Vector3,type Object3D} from 'three'
import {Ventilator} from './ventilator'
import {openingLight} from './compartment-light'
import type {Carrier} from './cable-carrier'
import type {Hull} from '../flight/collision'
import {bodyRadius,modules,type RoomId,type XYZ} from './layout'

/** A translation over a normalized interval of a motion. */
export interface Stroke{
  start:number
  end:number
  delta:XYZ
}

/** The pivot, axis and offsets use the room's local coordinates. */
export interface Motion {
  name:string
  pivot:XYZ
  axis:XYZ
  angle:number
  shift:XYZ
  seconds:number
  labels:[string,string]
  /** Crew quarters index for a three-position ventilation dial. */
  fan?:number
  /** Outlet origin and shaft axis of the local blower run by this switch. */
  blower?:{origin:XYZ;normal:XYZ}
  /** Index of the pane eclipsed by a shade in its deployed position. */
  shade?:number
  /** An item behind a lid can only move when that lid is fully open. */
  behind?:string
  /** A glazed cover restricts access without hiding the contents. */
  glazed?:boolean
  /** A rotary stage fits under the cover in either detent. */
  contained?:boolean
  carrier?:Carrier
  hoses?:(Carrier&{radius:number;color:number})[]
  /** Synchronized linear stages, with normalized movement intervals. */
  travel?:Stroke[]
  drive?:string
  /** Lamp positions in the resting pose, with the illuminated interval. */
  indicators?:{at:XYZ;from:number;to:number}[]
}

// Keep the lenses together in a single draw. Bind the actual vertices
// after GLTF decoding, which may have reordered or quantized the mesh.
function sequencer(mesh:Mesh,origin:Vector3,lights:NonNullable<Motion['indicators']>){
  const geometry=mesh.geometry,p=geometry.getAttribute('position')
  const color=geometry.getAttribute('color')
  const local=new Vector3()
  const signals=lights.map(({at,from,to})=>({
    center:new Vector3(...at).sub(origin),from,to,active:true,
    samples:[] as {i:number,r:number,g:number,b:number}[],
  }))
  for(let i=0;i<p.count;i++){
    local.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld)
    let closest=signals[0],distance=Infinity
    for(const lamp of signals){
      const d=lamp.center.distanceToSquared(local)
      if(d<distance){closest=lamp;distance=d}
    }
    closest.samples.push({i,r:color.getX(i),g:color.getY(i),b:color.getZ(i)})
  }
  return (fraction:number)=>{
    for(const lamp of signals){
      const on=fraction>=lamp.from&&fraction<=lamp.to
      if(on===lamp.active)continue
      lamp.active=on
      for(const {i,r,g,b} of lamp.samples){
        if(on)color.setXYZ(i,r,g,b)
        else color.setXYZ(i,.007,.014,.011)
      }
      color.needsUpdate=true
    }
  }
}

const v=new Vector3(),q=new Quaternion(),travel=new Vector3()
const radius=bodyRadius+.015
export class Mechanism {
  readonly mount=new Group()
  readonly origin:Vector3
  readonly axis:Vector3
  readonly shift:Vector3
  readonly bounds=new Box3()
  private setting?:number
  open=false
  fraction=0
  moving=false
  /** Light on a fixed backing can return before the hinge reaches its stop. */
  backingLight?:(fraction:number)=>number
  private relight=new Set<(fraction:number)=>void>()
  private instruments=new Set<(fraction:number)=>void>()
  private cover?:Mechanism
  private cargo:Mechanism[]=[]
  readonly followers:Mechanism[]=[]
  hoseClearance?:(point:Vector3,progress:number)=>number
  constructor(readonly id:RoomId,readonly motion:Motion,node:Object3D){
    if(motion.fan!==undefined)this.fraction=this.setting=.5
    this.origin=new Vector3(...motion.pivot)
    this.axis=new Vector3(...motion.axis).normalize()
    this.shift=new Vector3(...motion.shift)
    this.mount.name=motion.name
    node.position.sub(this.origin)
    this.mount.add(node)
    this.mount.updateMatrixWorld(true)
    node.traverse(o=>{
      if(o instanceof Mesh){
        if(motion.indicators?.length&&o.material.name==='lamp')
          this.instruments.add(sequencer(o,this.origin,motion.indicators))
        const solve=openingLight(o)
        if(solve)this.relight.add(solve)
      }
    })
    // The packed parts use axis-aligned positions and scales in their
    // rest pose. Their glTF bounds are exact here, before pivot rotation.
    this.bounds.setFromObject(node)
    this.apply()
  }
  onLight(handler:(fraction:number)=>void){
    this.relight.add(handler)
    handler(this.progress(this.fraction))
    return ()=>{this.relight.delete(handler)}
  }
  get label(){
    return this.setting===0?'Set fan medium':this.motion.labels[Number(this.open)]
  }
  private get next(){
    if(this.setting===undefined)return Number(!this.open)
    return this.setting===1?0:this.setting+.5
  }
  enclose(part:Mechanism){
    part.cover=this
    part.mount.visible=!!part.motion.glazed||this.fraction>0
    this.cargo.push(part)
  }
  get accessible(){
    return !this.cover||this.cover.fraction===1&&!this.cover.moving
  }
  get blocker(){
    if(this.setting!==undefined&&this.moving)return 'Fan moving'
    if(!this.accessible)return this.cover?.motion.labels[0]
    if(this.open){
      const extended=this.cargo.find(child=>child.moving||(child.motion.contained?
        child.fraction>0&&child.fraction<1:child.open||child.fraction>0))
      if(extended)return extended.motion.contained&&extended.moving?'Stage moving':extended.motion.labels[1]
    }
  }
  private progress(t:number){
    return t*t*(3-2*t)
  }
  private displacement(fraction:number,out:Vector3){
    const strokes=this.motion.travel
    if(!strokes)return out.copy(this.shift).multiplyScalar(this.progress(fraction))
    out.setScalar(0)
    for(const {start,end,delta} of strokes){
      if(fraction<=start)continue
      const t=this.progress(Math.min(1,(fraction-start)/(end-start)))
      out.x+=t*delta[0];out.y+=t*delta[1];out.z+=t*delta[2]
    }
    return out
  }
  private apply(){
    const t=this.progress(this.fraction)
    this.displacement(this.fraction,this.mount.position).add(this.origin)
    this.mount.quaternion.setFromAxisAngle(this.axis,this.motion.angle*t)
    this.mount.updateWorldMatrix(true,true)
    for(const solve of this.relight)solve(t)
    for(const change of this.instruments)change(this.fraction)
    for(const child of this.cargo)child.mount.visible=!!child.motion.glazed||t>0
    for(const link of this.followers){
      link.open=this.open
      link.moving=this.moving
      link.fraction=this.fraction
      link.apply()
    }
  }
  // Evaluate a trial pose before committing. This also prevents a
  // closing lid catching a pilot who has drifted into its path.
  private clearance(eye:Vector3,fraction:number):number{
    const t=this.progress(fraction)
    q.setFromAxisAngle(this.axis,-this.motion.angle*t)
    v.copy(eye).applyMatrix4(modules[this.id].inverse)
    const hoses=this.hoseClearance?.(v,t)??Infinity
    v.sub(this.origin).sub(this.displacement(fraction,travel)).applyQuaternion(q)
    let gap=Math.min(hoses,this.bounds.distanceToPoint(v))
    for(const link of this.followers)gap=Math.min(gap,link.clearance(eye,fraction))
    return gap
  }
  canMove(eye:Vector3){
    if(this.blocker)return false
    const start=this.fraction,end=this.next
    let prior=this.clearance(eye,start)
    for(let i=1;i<=20;i++){
      const next=this.clearance(eye,MathUtils.lerp(start,end,i/20))
      if(next<radius&&next<prior-1e-6)return false
      prior=next
    }
    return true
  }
  toggle(eye:Vector3){
    if(!this.canMove(eye))return false
    const target=this.next
    if(this.setting!==undefined)this.setting=target
    this.open=target===1
    this.moving=true
    return true
  }
  // An explicit window destination also restores its clear sightline.
  // Call only at the preset eye position, outside the swept volume.
  parkShade(){
    if(this.motion.shade===undefined||(!this.moving&&this.fraction===0))return false
    this.fraction=0
    this.open=this.moving=false
    this.apply()
    return true
  }
  tick(dt:number,eye:Vector3){
    if(!this.moving)return false
    const offset=Math.min(.06,dt)/this.motion.seconds
    const target=this.setting??Number(this.open)
    const t=MathUtils.clamp(target,this.fraction-offset,this.fraction+offset)
    const gap=this.clearance(eye,t)
    if(gap<radius&&gap<this.clearance(eye,this.fraction)-1e-6){
      // Stop here. A second press reverses, including while parked.
      this.moving=false
      return false
    }
    this.fraction=t
    this.moving=t!==target
    this.apply()
    return true
  }
}

export class CabinMechanisms {
  blower?:Ventilator
  onTravel?:(part:Mechanism,from:number)=>void
  readonly rooms=new Map<RoomId,Mechanism[]>()
  private controls=new WeakMap<Mesh,Mechanism>()
  attach(part:Mechanism,mesh:Mesh){
    this.controls.set(mesh,part)
  }
  mount(id:RoomId,parent:Group,node:Object3D,motion:Motion){
    const part=new Mechanism(id,motion,node)
    if(motion.blower)this.blower=new Ventilator(part)
    if(!this.rooms.has(id))this.rooms.set(id,[])
    const parts=this.rooms.get(id)!
    if(motion.behind){
      const lid=parts.find(other=>other.motion.name===motion.behind)
      if(!lid)throw Error('Missing cover for '+motion.name)
      lid.enclose(part)
    }
    let control=part
    if(motion.drive){
      const drive=parts.find(other=>other.motion.name===motion.drive)
      if(!drive)throw Error('Missing drive for '+motion.name)
      drive.followers.push(part)
      control=drive
    }else parts.push(part)
    parent.add(part.mount)
    node.traverse(o=>{if(o instanceof Mesh)this.controls.set(o,control)})
    return part
  }
  update(id:RoomId,dt:number,eye:Vector3,hull?:Hull){
    const list=this.rooms.get(id)
    if(!list||!hull)return false
    let changed=false
    for(const item of list){
      const from=item.fraction
      if(!item.tick(dt,eye))continue
      changed=true
      if(from!==item.fraction)this.onTravel?.(item,from)
    }
    if(changed)hull.update()
    return changed
  }
  resolve(id:RoomId,eye:Vector3,ray:Vector3,hull?:Hull){
    const parts=this.rooms.get(id)
    if(!parts||!hull)return
    const first=hull.contact(eye,ray,1.68)
    const item=first&&this.controls.get(first.mesh)
    if(item?.accessible)return item
    // Keep the exposed visor usable from the same position as its
    // cover. The first hit must be on this suit, clear of its shoulder.
    if(first&&id==='quest'&&!Array.isArray(first.mesh.material)&&first.mesh.material.name==='visor'){
      v.copy(first.point).applyMatrix4(modules.quest.inverse)
      return parts.find(p=>p.motion.name.startsWith('EMU ')&&p.origin.x*v.x>0)
    }
    // The switch is a finger wide. Let the first hit on its shroud or
    // grille select it, without reaching through surrounding equipment.
    if(first&&id==='zvezda'&&this.blower){
      const inverse=modules.zvezda.inverse
      v.copy(first.point).applyMatrix4(inverse)
      travel.copy(ray).transformDirection(inverse)
      if(this.blower.nearby(v,travel))return this.blower.control
    }
    // The scale and nameplate around the small knob are usable too.
    // Test the first surface hit, on the inside of the sloping panel.
    if(first&&id==='harmony'){
      const inverse=modules.harmony.inverse
      v.copy(first.point).applyMatrix4(inverse)
      travel.copy(ray).transformDirection(inverse)
      return parts.find(p=>p.motion.fan!==undefined&&p.axis.dot(travel)<-.15&&
        p.origin.distanceToSquared(v)<.081**2)
    }
  }
}
