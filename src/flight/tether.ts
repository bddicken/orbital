import {MathUtils,Matrix4,Vector3,type Mesh} from 'three'
import type {Handrails} from './handrails'
import {requiresSupport,type Contact,type Hull} from './collision'

export const tetherMax=26
const clearance=.012
const maxTurns=18
const axis=new Vector3(),offset=new Vector3(),candidate=new Vector3(),along=new Vector3()
const inverse=new Matrix4()
const cross=new Vector3(),height=new Vector3(),touch=new Vector3()

// Clipping a moving piece of hardware fixes the point in its local frame.
// The station can slew an array without leaving the hook floating in space.
class Guide {
  point=new Vector3()
  private local=new Vector3()
  private mesh?:Mesh
  bind(at:Vector3,mesh?:Mesh){
    this.point.copy(at)
    this.mesh=mesh
    if(mesh)this.local.copy(at).applyMatrix4(inverse.copy(mesh.matrixWorld).invert())
    return this
  }
  follow(){
    if(this.mesh)this.point.copy(this.local).applyMatrix4(this.mesh.matrixWorld)
  }
}

export class Tether {
  private eye=new Guide()
  private lead=new Guide()
  private axle=new Guide()
  onRail=false
  readonly bar=new Vector3()
  private previous=new Vector3()
  private fixed=0
  private turns:Guide[]=[]
  private attached=false
  private free:Guide[]=[]
  private hull:Hull
  constructor(hull:Hull,private rails?:Handrails){this.hull=hull}
  get anchor(){return this.eye.point}
  get bends(){return this.turns.length}
  get count(){return 1+Number(this.attached)+this.turns.length}
  guide(i:number){
    if(i===0)return this.eye.point
    if(i===1&&this.attached)return this.lead.point
    return this.turns[i-1-Number(this.attached)].point
  }
  get last(){return this.guide(this.count-1)}
  length(position:Vector3){return this.fixed+this.last.distanceTo(position)}
  private clearFrom(first:number){
    while(this.turns.length>first)this.free.push(this.turns.pop()!)
  }
  private measure(){
    this.fixed=0
    for(let i=1;i<this.count;i++)this.fixed+=this.guide(i-1).distanceTo(this.guide(i))
  }
  attach(position:Vector3,target:Vector3,hit?:Contact){
    this.clearFrom(0)
    const rail=hit&&this.rails?.shaft(target)
    this.onRail=!!rail
    if(rail){
      target=rail.point
      this.bar.copy(rail.axis)
      this.axle.bind(offset.addVectors(target,this.bar),hit?.mesh)
    }
    this.eye.bind(target,hit?.mesh)
    this.attached=!!hit
    if(hit){
      // Recesses and a glancing view can hide the base of the fitting.
      // Keep a short fairlead on the exposed side of the picked triangle.
      axis.subVectors(position,target).normalize()
      candidate.copy(hit.normal).lerp(axis,.42)
      if(rail)candidate.addScaledVector(rail.axis,-candidate.dot(rail.axis))
      candidate.setLength(rail?.168:.212).add(target)
      if(this.hull.obstruction(candidate,position,clearance))
        candidate.copy(target).addScaledVector(axis,Math.min(.146,target.distanceTo(position)*.6))
      this.lead.bind(candidate,hit.mesh)
    }
    this.previous.copy(position)
    this.measure()
  }
  attachNear(position:Vector3,requested:Vector3){
    const surface=this.hull.near(requested,4)??requested
    const d=axis.subVectors(surface,position).length()
    const hit=this.hull.contact(position,axis.normalize(),d+.18)
    const safe=hit&&requiresSupport(hit.mesh)?
      this.rails?.anchor(position,this.hull,24)??this.hull.support(position,hit):hit
    // A preset may specify a centreline station. An oblique sightline
    // strikes the near lip several millimetres along the bar. Preserve
    // the station when the actual hit confirms this section is exposed.
    const centred=safe&&safe===hit&&safe.point.distanceToSquared(requested)<.035**2&&this.rails?.shaft(requested,.001)
    this.attach(position,centred?requested:safe?.point??(hit?requested:surface),safe)
  }

  // When a previously visible span hits an edge, find the farthest
  // reachable point on the previous clear span. This preserves which
  // side of the obstacle the astronaut went around, including on a roll.
  private wrap(mesh:Mesh,from:Vector3,position:Vector3){
    if(this.turns.length>=maxTurns||from.distanceToSquared(this.previous)<.0001)return false
    if(this.hull.obstruction(this.previous,position,clearance)||
       this.hull.obstruction(from,this.previous,clearance*.8))return false
    let lo=0,hi=1
    for(let j=0;j<13;j++){
      const t=(lo+hi)/2
      candidate.lerpVectors(from,this.previous,t)
      if(this.hull.obstruction(candidate,position,clearance))lo=t
      else hi=t
    }
    candidate.lerpVectors(from,this.previous,Math.min(1,hi+.00047))
    this.turns.push((this.free.pop()??new Guide()).bind(candidate,mesh))
    return true
  }

  // A time jump can sweep a rotating array through a straight line
  // without a previous tangent to follow. Try detours on both sides.
  private detour(mesh:Mesh,from:Vector3,position:Vector3){
    if(this.turns.length>=maxTurns)return false
    const length=axis.subVectors(position,from).length()
    if(length<.02)return false
    axis.normalize()
    const hit=this.hull.contact(from,axis,length,.001)
    if(hit)touch.copy(hit.point)
    else touch.lerpVectors(from,position,.5)
    cross.set(0,1,0)
    if(Math.abs(axis.y)>.95)cross.set(1,0,0)
    cross.cross(axis).normalize()
    height.crossVectors(axis,cross)
    const distance=touch.distanceTo(from)
    let best=Infinity
    for(let span=.026;span<7.6;span*=2.24){
      for(let i=0;i<12;i++){
        const angle=i*Math.PI/6
        candidate.copy(touch).addScaledVector(cross,span*Math.cos(angle)).addScaledVector(height,span*Math.sin(angle))
        const cost=candidate.distanceTo(from)+candidate.distanceTo(position)
        if(cost>=best||cost+this.fixed>=tetherMax-.02)continue
        if(this.hull.obstruction(from,candidate,clearance)||this.hull.obstruction(candidate,position,clearance))continue
        best=cost;offset.copy(candidate)
      }
      if(Number.isFinite(best)){
        this.turns.push((this.free.pop()??new Guide()).bind(offset,mesh))
        return true
      }
    }
    // A closed obstacle is now across both spans. Stay on the clipped
    // side of the first contact and retain the normal movement limits.
    if(hit&&distance>.4)position.copy(touch).addScaledVector(axis,-.388)
    return false
  }
  private route(position:Vector3){
    this.eye.follow()
    this.lead.follow()
    if(this.onRail){
      this.axle.follow()
      this.bar.subVectors(this.axle.point,this.eye.point).normalize()
    }
    const base=this.attached?1:0
    for(const turn of this.turns)turn.follow()
    for(let i=base;i+1<this.count;i++){
      if(this.hull.obstruction(this.guide(i),this.guide(i+1),clearance*.48)){
        this.clearFrom(i-base)
        break
      }
    }
    // Local shortcuts keep a winding around a module until the astronaut
    // comes back round its edge. A clear opposite chord alone isn't enough.
    for(let i=this.count-1;i>base;i--){
      const a=this.guide(i-1),via=this.guide(i)
      const b=i+1<this.count?this.guide(i+1):position
      const radius=i===this.count-1?clearance:.007
      if(!this.hull.obstruction(a,b,radius)&&!this.hull.swept(a,via,b)){
        this.free.push(this.turns.splice(i-1-base,1)[0])
      }
    }
    const blocked=this.hull.obstruction(this.last,position,clearance)
    if(blocked&&!this.wrap(blocked,this.last,position))this.detour(blocked,this.last,position)
  }
  constrain(position:Vector3,velocity:Vector3) {
    this.route(position)
    this.measure()
    while(this.fixed>tetherMax-.2&&this.turns.length){
      this.clearFrom(this.turns.length-1)
      this.measure()
    }
    const length=along.subVectors(position,this.last).length()+this.fixed
    if(length>tetherMax-.6){
      along.normalize()
      if(length>tetherMax)position.addScaledVector(along,tetherMax-length)
      const radial=along.dot(velocity)
      if(radial>0)velocity.addScaledVector(along,-radial*MathUtils.smoothstep(length,tetherMax-.6,tetherMax))
    }
    this.previous.copy(position)
  }
}

