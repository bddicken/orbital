import {Box3,MathUtils,Matrix4,Object3D,Quaternion,Ray,Vector3} from 'three'
import {GripFit,sections} from '../station/rail-section'
import {Rail} from './rail'
import {evaClearance,requiresSupport,type Hull} from './collision'

const delta=new Vector3(),near=new Vector3(),onAxis=new Vector3()
const test=new Vector3(),inHand=new Vector3(),corner=new Vector3(),reserved=new Vector3()
const world=new Matrix4(),local=new Matrix4(),ray=new Ray()
const rotation=new Quaternion()
const reach=.815
const gripWidth=.074
// Half the insulated glove, the gate and a little room for the thumb.
const hookClearance=.092,handSpacing=.112
const centred=[0],eitherSide=[0,handSpacing,-handSpacing]
const cellSize=2.4
const empty:Rail[]=[]

function key(x:number,y:number,z:number){
  return (x*1024+y)*1024+z
}
interface Shaft {point:Vector3;axis:Vector3}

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
      rail.expand(this.bounds)
      if(this.rails.length<32)continue
      rail.expand(box.makeEmpty()).expandByScalar(reach)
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
  private hands?:{at:Vector3;along:Vector3;point:Vector3;axis:Vector3}[]
  private bank:Bank
  readonly side:number
  readonly twoHands:boolean
  constructor(bank:Bank,private rail:Rail,private distance:number,eye:Vector3,attitude:Quaternion,hook?:Vector3){
    this.bank=bank
    const section=sections.get(rail.mm)
    if(section)this.fit=new GripFit(section)
    const orientation=attitude.clone().invert()
    const matrix=bank.transform()
    rail.at(distance,this.at,this.along)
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
    const projected=this.along.clone().transformDirection(matrix).applyQuaternion(orientation)
    const room=Math.min(distance,rail.length-distance)
    this.twoHands=room>.201&&Math.abs(screen.x)<.143&&Math.abs(projected.x)>.724
    // A clip between two palms is fine. A clip directly under one of
    // them leaves a one-handed hold at the aim point instead.
    if(this.twoHands&&hook){
      for(const side of [-1,1]){
        rail.at(distance+side*handSpacing,corner)
        if(corner.applyMatrix4(matrix).distanceToSquared(hook)<hookClearance**2)this.twoHands=false
      }
    }
    // Once the grip is set, rolling the helmet must not flip the hand.
    const sign=Math.abs(projected.x)>.6?Math.sign(projected.x):Math.sign(projected.y)*this.side
    this.along.multiplyScalar(sign||1)
    // The two palms straddle the selected point. On a curved bar each
    // wrist has its own tangent and the palms sit inside the centre tangent.
    if(this.twoHands&&rail.curved){
      this.hands=[-1,1].map(side=>{
        const at=new Vector3(),along=new Vector3()
        rail.at(distance+handSpacing*side*(sign||1),at,along)
        return {at,along:along.multiplyScalar(sign||1),point:new Vector3(),axis:new Vector3()}
      })
    }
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
    if(this.hands)for(const hand of this.hands){
      hand.point.copy(hand.at).applyMatrix4(matrix)
      hand.axis.copy(hand.along).transformDirection(matrix)
    }
    if(this.fit)this.wide.copy(this.fit.section.wide).transformDirection(matrix)
    return true
  }
  handAxis(side:number){return this.hands?this.hands[side<0?0:1].axis:this.axis}
  hand(side:number,target:Vector3){
    if(this.hands)return target.copy(this.hands[side<0?0:1].point)
    target.copy(this.point)
    if(this.twoHands)target.addScaledVector(this.axis,side*handSpacing)
    return target
  }
  clearForHook(point:Vector3){
    if(!this.twoHands)return this.point.distanceToSquared(point)>=hookClearance**2
    return this.hand(-1,corner).distanceToSquared(point)>=hookClearance**2&&
      this.hand(1,corner).distanceToSquared(point)>=hookClearance**2
  }
  // Clip after grabbing. Probe the actual shaft on either side of the
  // palm, or the gap between the palms. Stay on the same moving span.
  besideHands(eye:Vector3,hull:Hull,rails:Handrails){
    const spot=new Vector3(),direction=new Vector3()
    // Put the reel on the inboard side of a horizontal grip, or below
    // a vertical one, so the line toward the waist clears the cuff.
    this.rail.at(this.distance,spot,direction)
    direction.transformDirection(this.bank.transform())
    const towardWaist=new Vector3(-this.side,-1,0).applyQuaternion(this.facing)
    const side=direction.dot(towardWaist)>0?1:-1
    for(const step of this.twoHands?[0,side*2,-side*2]:[side,-side]){
      const d=MathUtils.clamp(this.distance+step*handSpacing,.043,this.rail.length-.043)
      this.rail.at(d,spot)
      spot.applyMatrix4(this.bank.transform())
      if(!this.clearForHook(spot))continue
      const range=direction.subVectors(spot,eye).length()
      const hit=hull.contact(eye,direction.normalize(),range+.012)
      if(!hit||requiresSupport(hit.mesh))continue
      const shaft=rails.shaft(hit.point)
      if(shaft&&shaft.point.distanceToSquared(spot)<.022**2&&this.clearForHook(shaft.point))return hit
    }
  }
}

export class Handrails {
  private banks:Bank[]=[]
  get count(){return this.banks.reduce((n,b)=>n+b.rails.length,0)}
  load(root:Object3D){
    this.banks.length=0
    root.updateMatrixWorld(true)
    root.traverse(node=>{
      const {spans,gripPaths,gripAxes}=node.userData
      const holds=gripPaths?.length?[...(spans??[]),...gripPaths]:spans
      if(!holds?.length)return
      // Some rails are already modeled at full resolution in the
      // fittings. They have no cutout for RailProfiles to measure.
      if(gripAxes)for(const [i,axis] of gripAxes.entries()){
        if(axis)sections.set(holds[i],{wide:new Vector3().fromArray(axis),width:.019,depth:axis[3]})
      }
      this.banks.push(new Bank(node,holds))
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
        const u=rail.project(test)
        if(u<margin||u>rail.length-margin)continue
        rail.at(u,onAxis)
        const d=onAxis.distanceToSquared(test)
        if(d>=best)continue
        best=d
        found??=reuse??{point:new Vector3(),axis:new Vector3()}
        rail.at(u,found.point,found.axis)
        found.point.applyMatrix4(matrix)
        found.axis.transformDirection(matrix)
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
        const distance=MathUtils.clamp(rail.project(test),gripWidth,rail.length-gripWidth)
        rail.at(distance,onAxis)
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

  pick(eye:Vector3,look:Vector3,attitude:Quaternion,hull:Hull,hook?:Vector3){
    let chosen:RailGrip|undefined,score=Infinity
    if(hook&&eye.distanceToSquared(hook)>(reach+handSpacing+hookClearance)**2)hook=undefined
    for(const bank of this.banks){
      const matrix=bank.transform()
      local.copy(matrix).invert()
      ray.origin.copy(eye).applyMatrix4(local)
      if(bank.bounds.distanceToPoint(ray.origin)>reach)continue
      ray.direction.copy(look).transformDirection(local)
      if(hook)reserved.copy(hook).applyMatrix4(local)
      for(const rail of bank.nearby(ray.origin,reach)){
        if(ray.origin.distanceToSquared(rail.a)>(rail.length+reach)**2)continue
        const distanceAlong=rail.aim(ray,.118)
        if(distanceAlong===undefined)continue
        const aim=MathUtils.clamp(distanceAlong,gripWidth,rail.length-gripWidth)
        rail.at(aim,test)
        const close=hook&&test.distanceToSquared(reserved)<hookClearance**2
        // When the aim coincides with an attached hook, retain a wide
        // two-handed hold if it fits. Otherwise try both sides of it.
        const clip=close?rail.project(reserved):0
        for(const shift of close?eitherSide:centred){
          const s=shift?MathUtils.clamp(clip+shift,gripWidth,rail.length-gripWidth):aim
          if(shift)rail.at(s,test)
          const range=delta.subVectors(test,ray.origin).length()
          if(range>reach||delta.dot(ray.direction)<.185)continue
          const miss=ray.distanceToPoint(test)
          const cost=miss+.028*range
          if(miss>.118||!shift&&miss>range*.207||cost>=score)continue
          inHand.copy(test).applyMatrix4(matrix)
          corner.copy(eye).sub(inHand).setLength(.048).add(inHand)
          if(hull.obstruction(eye,corner,.024))continue
          const grip=new RailGrip(bank,rail,s,eye,attitude,hook)
          if(hook&&!grip.clearForHook(hook))continue
          chosen=grip
          score=cost
          if(!shift)break
        }
      }
    }
    return chosen
  }
}
