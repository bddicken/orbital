import {Box3,MathUtils,Matrix4,Object3D,Quaternion,Ray,Vector3} from 'three'
import {GripFit,sections} from '../station/rail-section'
import {evaClearance,requiresSupport,type Hull} from './collision'

const delta=new Vector3(),near=new Vector3(),onAxis=new Vector3()
const test=new Vector3(),inHand=new Vector3(),corner=new Vector3()
const world=new Matrix4(),local=new Matrix4(),ray=new Ray()
const rotation=new Quaternion()
const reach=.815
const gripWidth=.074
const cellSize=2.4
const empty:Rail[]=[]

function key(x:number,y:number,z:number){
  return (x*1024+y)*1024+z
}
interface Shaft {point:Vector3;axis:Vector3}

class Rail {
  a=new Vector3()
  b=new Vector3()
  direction=new Vector3()
  length:number
  constructor(readonly mm:number[]){
    this.a.fromArray(mm).multiplyScalar(.001)
    this.b.fromArray(mm,3).multiplyScalar(.001)
    this.length=this.a.distanceTo(this.b)
    this.direction.subVectors(this.b,this.a).normalize()
  }
}

// Coordinates in the GLB are millimetres in the unarticulated station.
// Cancel the mesh compressor's translation and scale before applying
// today's solar array drive angle to both the hand and contact point.
class Bank {
  node:Object3D
  bounds=new Box3()
  inverse:Matrix4
  rails:Rail[]
  private cells=new Map<number,Rail[]>()
  constructor(node:Object3D,spans:number[][]){
    this.node=node
    this.inverse=node.matrixWorld.clone().invert()
    this.rails=spans.map(span=>new Rail(span))
    // Expand in bank space once so even a rotating truss only needs a
    // single cell lookup for each glove. Keep span order for tied picks.
    const box=new Box3()
    for(const rail of this.rails){
      this.bounds.expandByPoint(rail.a).expandByPoint(rail.b)
      if(this.rails.length<32)continue
      box.makeEmpty().expandByPoint(rail.a).expandByPoint(rail.b).expandByScalar(reach)
      const lo=box.min.divideScalar(cellSize).floor(),hi=box.max.divideScalar(cellSize).floor()
      for(let x=lo.x;x<=hi.x;x++)for(let y=lo.y;y<=hi.y;y++)for(let z=lo.z;z<=hi.z;z++){
        const id=key(x,y,z),list=this.cells.get(id)
        if(list)list.push(rail)
        else this.cells.set(id,[rail])
      }
    }
  }
  nearby(point:Vector3,radius:number){
    if(!this.cells.size||radius>reach)return this.rails
    const cell=corner.copy(point).divideScalar(cellSize).floor()
    return this.cells.get(key(cell.x,cell.y,cell.z))??empty
  }
  transform(){
    return world.multiplyMatrices(this.node.matrixWorld,this.inverse)
  }
}

export class RailGrip {
  point=new Vector3()
  axis=new Vector3()
  offset=new Vector3()
  readonly facing=new Quaternion()
  readonly wide=new Vector3()
  readonly fit?:GripFit
  readonly collar=new Vector3()
  readonly carry=new Vector3()
  private initial=new Quaternion()
  private eyeOffset=new Vector3()
  private rest=new Vector3()
  private detached=false
  private flex?:{peak:Vector3;velocity:Vector3;rate:number;phase:number}
  private posture=new Quaternion()
  private at=new Vector3()
  private along=new Vector3()
  private bank:Bank
  readonly side:number
  readonly twoHands:boolean
  constructor(bank:Bank,rail:Rail,distance:number,eye:Vector3,attitude:Quaternion){
    this.bank=bank
    const section=sections.get(rail.mm)
    if(section)this.fit=new GripFit(section)
    const orientation=attitude.clone().invert()
    const matrix=bank.transform()
    this.at.copy(rail.a).addScaledVector(rail.direction,distance)
    this.point.copy(this.at).applyMatrix4(matrix)
    this.offset.subVectors(eye,this.point)
    this.initial.setFromRotationMatrix(matrix).invert()
    this.eyeOffset.copy(this.offset)
    this.rest.copy(eye)
    const up=corner.set(0,1,0).applyQuaternion(attitude)
    if(Math.abs(up.dot(delta.copy(this.offset).normalize()))>.958)up.set(1,0,0).applyQuaternion(attitude)
    this.posture.setFromRotationMatrix(local.lookAt(eye,this.point,up))
    const screen=this.offset.clone().negate().applyQuaternion(orientation)
    this.side=screen.x<-.02?-1:1
    const projected=rail.direction.clone().transformDirection(matrix).applyQuaternion(orientation)
    const room=Math.min(distance,rail.length-distance)
    this.twoHands=room>.201&&Math.abs(screen.x)<.143&&Math.abs(projected.x)>.724
    // Once the grip is set, rolling the helmet must not flip the hand.
    const sign=Math.abs(projected.x)>.6?Math.sign(projected.x):Math.sign(projected.y)*this.side
    this.along.copy(rail.direction).multiplyScalar(sign||1)
    this.follow()
    this.collar.set(0,1,0).applyQuaternion(this.facing)
  }
  // Bent arms absorb the approach. For a critically damped catch the
  // furthest displacement is v / (e * rate), after 1 / rate seconds.
  // Limit that single excursion by reach, tether slack and hull clearance.
  brace(velocity:Vector3,hull:Hull,slack:number){
    if(velocity.lengthSq()<.012**2||slack<=0)return
    const rate=this.twoHands?8.6:7.2
    const peak=velocity.clone().multiplyScalar(1/(Math.E*rate)).clampLength(0,Math.min(slack,.06))
    delta.addVectors(peak,this.eyeOffset).clampLength(0,reach)
    peak.subVectors(delta,this.eyeOffset)
    const blocked=(scale:number)=>hull.obstruction(this.rest,test.copy(this.rest).addScaledVector(peak,scale),evaClearance)
    if(blocked(1)){
      let lo=0,hi=1
      for(let i=0;i<6;i++){
        const mid=(lo+hi)*.5
        if(blocked(mid))hi=mid
        else lo=mid
      }
      peak.multiplyScalar(lo)
    }
    if(peak.lengthSq()>.0001**2)this.flex={peak,velocity:peak.clone().multiplyScalar(Math.E*rate),rate,phase:0}
  }
  get velocity(){return this.flex?.velocity??this.carry}
  // The helmet's lower seal is a physical stop when the shoulders are
  // planted. Leave yaw and roll free, and permit looking down at the DCM.
  limitLook(aim:Quaternion,previous:Quaternion){
    const forward=delta.set(0,0,-1).applyQuaternion(aim)
    const cosine=forward.dot(this.collar)
    const low=-.845
    if(cosine>=low)return
    // A single large mouse delta can cross the pole. Stay on the side
    // we approached from instead of rotating through the neck seal.
    near.copy(forward).addScaledVector(this.collar,-cosine)
    test.set(0,0,-1).applyQuaternion(previous).projectOnPlane(this.collar)
    if(test.dot(near)<0||near.lengthSq()<1e-6)near.copy(test)
    if(near.lengthSq()<1e-6)near.set(0,0,-1).applyQuaternion(this.facing)
    near.setLength(Math.sqrt(1-low*low)).addScaledVector(this.collar,low)
    aim.premultiply(rotation.setFromUnitVectors(forward,near)).normalize()
  }
  // Both gloves use this pose for a short time after a release. On a
  // clock jump, leave the last reachable pose intact for the withdrawal.
  follow(dt?:number){
    if(this.detached)return false
    const matrix=this.bank.transform()
    rotation.setFromRotationMatrix(matrix).multiply(this.initial).normalize()
    near.copy(this.at).applyMatrix4(matrix)
    onAxis.copy(this.along).transformDirection(matrix)
    corner.copy(this.eyeOffset).applyQuaternion(rotation)
    test.addVectors(near,corner)
    if(near.distanceToSquared(this.point)>.14**2||test.distanceToSquared(this.rest)>.14**2||
       this.axis.lengthSq()>.5&&onAxis.dot(this.axis)<.94){
      this.detached=true
      return false
    }
    if(dt){
      const motion=delta.subVectors(test,this.rest).multiplyScalar(1/dt).clampLength(0,.45)
      this.carry.lerp(motion,-Math.expm1(-dt*13))
    }else if(dt===0)this.carry.setScalar(0)
    this.rest.copy(test)
    this.offset.copy(corner)
    if(this.flex){
      const flex=this.flex
      const t=flex.phase+=flex.rate*(dt??0)
      if(t>=11)this.flex=undefined
      else{
        const decay=Math.exp(1-t)
        delta.copy(flex.peak).applyQuaternion(rotation)
        this.offset.addScaledVector(delta,t*decay)
        flex.velocity.copy(this.carry).addScaledVector(delta,flex.rate*(1-t)*decay)
      }
    }
    this.facing.multiplyQuaternions(rotation,this.posture)
    this.point.copy(near)
    this.axis.copy(onAxis)
    if(this.fit)this.wide.copy(this.fit.section.wide).transformDirection(matrix)
    return true
  }
  hand(side:number,target:Vector3){
    target.copy(this.point)
    if(this.twoHands)target.addScaledVector(this.axis,side*.112)
    return target
  }
}

export class Handrails {
  private banks:Bank[]=[]
  get count(){return this.banks.reduce((n,b)=>n+b.rails.length,0)}
  load(root:Object3D){
    this.banks.length=0
    root.updateMatrixWorld(true)
    root.traverse(node=>{
      const spans=node.userData.spans
      if(Array.isArray(spans)&&spans.length)this.banks.push(new Bank(node,spans))
    })
  }
  // Centre the large tether hook around the shaft. A surface ray by
  // itself ends on the near side of the tube and gives no hinge axis.
  // A hook needs free shaft on both sides. A negative end margin lets
  // a glove feel the bar while its centre is still beyond the end.
  shaft(point:Vector3,radius=.038,margin=.038,reuse?:Shaft){
    const range=radius-Math.min(0,margin)
    let best=radius*radius,found:Shaft|undefined
    for(const bank of this.banks){
      const matrix=bank.transform()
      test.copy(point).applyMatrix4(local.copy(matrix).invert())
      if(bank.bounds.distanceToPoint(test)>range)continue
      for(const rail of bank.nearby(test,range)){
        if(test.distanceToSquared(rail.a)>(rail.length+range)**2)continue
        const u=delta.subVectors(test,rail.a).dot(rail.direction)
        if(u<margin||u>rail.length-margin)continue
        onAxis.copy(rail.a).addScaledVector(rail.direction,u)
        const d=onAxis.distanceToSquared(test)
        if(d>=best)continue
        best=d
        found??=reuse??{point:new Vector3(),axis:new Vector3()}
        found.point.copy(onAxis).applyMatrix4(matrix)
        found.axis.copy(rail.direction).transformDirection(matrix)
      }
    }
    return found
  }

  // Look for a real handrail with a clear span for a new safety
  // line. Work in each bank's local frame so a rotating truss can be
  // searched without creating a new point for every rail every frame.
  anchor(eye:Vector3,hull:Hull,max=16){
    const candidates:{cost:number;point:Vector3}[]=[]
    for(const bank of this.banks){
      const matrix=bank.transform()
      local.copy(matrix).invert()
      test.copy(eye).applyMatrix4(local)
      if(bank.bounds.distanceToPoint(test)>max)continue
      for(const rail of bank.rails){
        if(test.distanceToSquared(rail.a)>(max+rail.length)**2)continue
        const distance=MathUtils.clamp(delta.subVectors(test,rail.a).dot(rail.direction),gripWidth,rail.length-gripWidth)
        onAxis.copy(rail.a).addScaledVector(rail.direction,distance)
        const cost=test.distanceTo(onAxis)
        if(cost<max)candidates.push({cost,point:onAxis.clone().applyMatrix4(matrix)})
      }
    }
    candidates.sort((a,b)=>a.cost-b.cost)
    for(const {cost,point} of candidates.slice(0,32)){
      const hit=hull.contact(eye,delta.subVectors(point,eye).normalize(),cost+.06)
      if(!hit||requiresSupport(hit.mesh)||point.distanceToSquared(hit.point)>.053**2)continue
      corner.copy(hit.point).lerp(eye,Math.min(.5,.112/cost))
      if(!hull.obstruction(eye,corner,.015))return hit
    }
  }

  pick(eye:Vector3,look:Vector3,attitude:Quaternion,hull:Hull){
    let chosen:Rail|undefined,handle:Bank|undefined
    let score=Infinity,distance=0
    for(const bank of this.banks){
      const matrix=bank.transform()
      local.copy(matrix).invert()
      ray.origin.copy(eye).applyMatrix4(local)
      if(bank.bounds.distanceToPoint(ray.origin)>reach)continue
      ray.direction.copy(look).transformDirection(local)
      for(const rail of bank.nearby(ray.origin,reach)){
        if(ray.origin.distanceToSquared(rail.a)>(rail.length+reach)**2)continue
        if(ray.distanceSqToSegment(rail.a,rail.b,near,onAxis)>.118**2)continue
        const s=MathUtils.clamp(delta.subVectors(onAxis,rail.a).dot(rail.direction),gripWidth,rail.length-gripWidth)
        test.copy(rail.a).addScaledVector(rail.direction,s)
        const range=delta.subVectors(test,ray.origin).length()
        if(range>reach||delta.dot(ray.direction)<.185)continue
        const miss=ray.distanceToPoint(test)
        const cost=miss+.028*range
        if(miss>Math.min(.118,range*.207)||cost>=score)continue
        inHand.copy(test).applyMatrix4(matrix)
        corner.copy(eye).sub(inHand).setLength(.048).add(inHand)
        if(hull.obstruction(eye,corner,.024))continue
        chosen=rail
        handle=bank
        distance=s
        score=cost
      }
    }
    if(chosen&&handle)return new RailGrip(handle,chosen,distance,eye,attitude)
  }
}
