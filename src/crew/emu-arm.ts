import {MathUtils,Matrix4,Quaternion,Vector3,type Bone,type Group} from 'three'
import type {RailGrip} from '../flight/handrails'
import {HandContact} from '../flight/eva-motion'
import {HandClearance} from './hand-clearance'
import type {Pilot} from '../flight/pilot'
import {Reach} from './reach'
import {wristToBar,type Gauntlet} from './gauntlet'

const x=new Vector3(),y=new Vector3(),z=new Vector3(),basis=new Matrix4()
const q=new Quaternion(),roll=new Quaternion(),turn=new Quaternion(),frame=new Quaternion()
const palm=new Vector3(),approach=new Vector3(),target=new Vector3(),pole=new Vector3()
const wrist=new Vector3(),elbow=new Vector3(),delta=new Vector3(),relative=new Vector3()
const mount=new Vector3(),pad=new Vector3(),localX=new Vector3(1,0,0),localZ=new Vector3(0,0,1)
const {clamp,damp}=MathUtils
const originWorld=new Vector3(),middleWorld=new Vector3(),endWorld=new Vector3()
const around=new Vector3(),suggestion=new Vector3()
const swivels=[0,-.41,.383,-.782,.817,-1.148,1.166,-1.544,1.522,-2.051,2.168]
const rolls=[0,.236,-.236,.465,-.465,.7,-.7,.966,-.966]
// Cross-section of the curled glove and cuff relative to the bar,
// projected along the handrail. Coordinates are in metres.
const outline=[
 [-.053,.03],[-.052,.027],[-.019,-.054],[-.015,-.058],[-.004,-.063],[.016,-.064],[.032,-.063],
 [.046,-.056],[.048,-.054],[.058,-.04],[.112,.119],[.116,.147],[-.033,.159],
]
const panelPoint=new Vector3()

function orient(result:Quaternion){
  return result.setFromRotationMatrix(basis.makeBasis(x,y,z))
}

/** The centre of the wrist bearing and the rail contact are 23 cm
 * apart. Solve back from the bar through the glove, then the elbow.
 * Keep the hinge behind the hand throughout closing and release. */
export class PressureArm {
  readonly shoulder:Bone
  readonly elbow:Bone
  readonly wrist:Bone
  private origin:Vector3
  private bearing:Quaternion
  private inverse:Quaternion
  private reach:Reach
  private length:number
  private contact=new HandContact()
  private tuck=0
  private swivel=0
  private held?:RailGrip
  private panel=new Vector3()
  private panelDistance=0
  private angle=0
  private clearance:HandClearance
  private progress=0
  private hand=new Quaternion()
  private holdAim=new Quaternion()
  private destination=new Vector3()

  constructor(bones:Record<string,Bone>,readonly side:number,readonly glove:Gauntlet){
    this.clearance=new HandClearance(side)
    const k=side<0?'L':'R'
    this.shoulder=bones['Shoulder'+k]
    this.elbow=bones['Elbow'+k]
    this.wrist=bones['Wrist'+k]
    this.origin=this.shoulder.position.clone()
    this.reach=new Reach(this.elbow.position,this.wrist.position)
    this.length=this.reach.firstLength+this.reach.lastLength
    z.copy(this.wrist.position).normalize().negate()
    y.set(side*.726,.661,-.175)
    x.crossVectors(y,z).normalize()
    y.crossVectors(z,x)
    this.bearing=orient(new Quaternion())
    this.inverse=this.bearing.clone().invert()
  }

  reset(){
    this.contact.reset()
    this.held=undefined
    this.clearance.reset()
    this.tuck=this.swivel=this.progress=0
    this.shoulder.position.copy(this.origin)
  }

  private align(grip:RailGrip,model:Group,pilot:Pilot,dt:number){
    const {side}=this
    frame.copy(model.quaternion).invert()
    grip.hand(side,palm)
    x.copy(grip.handAxis(side)).applyQuaternion(frame)
    y.subVectors(grip.point,palm).add(grip.offset).applyQuaternion(frame).normalize()
    palm.sub(model.position).applyQuaternion(frame)
    z.crossVectors(x,y).normalize()
    if(z.lengthSq()<.1)return false
    y.crossVectors(z,x).normalize()
    orient(this.holdAim)
    // Allow rotation about the rail. The preferred orientation has the
    // knuckles facing the helmet. Extend the elbow before rolling farther.
    relative.subVectors(mount,palm).applyQuaternion(q.copy(this.holdAim).invert())
    const a=Math.atan2(-relative.y,relative.z)+Math.atan2(wristToBar.y,wristToBar.z)
    const yz=Math.hypot(relative.y,relative.z),w=wristToBar.length()
    const bound=(length:number)=>Math.acos(clamp((relative.lengthSq()+w*w-length*length)/Math.max(1e-6,2*w*yz),-1,1))
    // Take up the first 15 mm at the shoulder bearing before rolling the
    // glove further. This keeps the closing pads clear of the rail lips
    // as the pilot's momentum briefly loads the arm.
    const maxBend=bound(this.length+.015)
    const limit=bound(this.length+.082)
    const centre=MathUtils.euclideanModulo(a+.367+Math.PI,Math.PI*2)-Math.PI
    const ideal=-clamp(centre,-maxBend,maxBend)
    let best=-.367+centre+ideal
    // The back of the hand can clear a bracket while the wrist ring
    // still hits it. Roll about the same contact point within reach.
    if(this.held!==grip){
      grip.hand(side,originWorld)
      const nearest=pilot.hull.near(originWorld,.142,panelPoint,true)
      this.panelDistance=0
      if(nearest){
        this.panel.subVectors(nearest,originWorld)
          .applyQuaternion(turn.multiplyQuaternions(model.quaternion,this.holdAim).invert())
        const h=this.panel.length()
        this.panel.normalize()
        if(Math.abs(this.panel.x)<.55)this.panelDistance=h
      }
    }
    let bestCost=Infinity
    for(const shift of rolls){
      const tilt=ideal+shift
      if(Math.abs(tilt)>limit+.0001)continue
      const angle=-.367+centre+tilt
      let cost=0
      if(this.panelDistance){
        const n=this.panel
        const c=Math.cos(angle),s=Math.sin(angle)
        const y=c*n.y+s*n.z,z=c*n.z-s*n.y
        for(const [h,d] of outline)cost=Math.max(cost,h*y+d*z+.001-this.panelDistance)
      }
      // Strongly discourage rolling past the rail lip. This keeps the
      // thumb free to open while the shoulder is still under tension.
      cost+=.003*Math.abs(shift)+.31*Math.max(0,Math.abs(angle+.367)-1.32)
      if(cost>=bestCost)continue
      turn.copy(this.holdAim).multiply(roll.setFromAxisAngle(localX,angle))
      endWorld.copy(wristToBar).applyQuaternion(turn).add(palm)
      middleWorld.copy(endWorld).lerp(mount,.202).applyQuaternion(model.quaternion).add(model.position)
      endWorld.applyQuaternion(model.quaternion).add(model.position)
      if(pilot.hull.obstruction(endWorld,middleWorld,.114))cost+=.084
      if(cost<bestCost){bestCost=cost;best=angle}
      if(!bestCost)break
    }
    // Keep the rail-relative roll while the fingers are unhooking.
    // Re-solving it against the retreating shoulder can snap the
    // fingertips through the flange immediately after a push-off.
    if(this.held!==grip)this.angle=best
    else if(pilot.grip===grip){
      const diff=best-this.angle
      this.angle+=Math.atan2(Math.sin(diff),Math.cos(diff))*(-Math.expm1(-9.32*dt))
    }
    this.held=grip
    this.holdAim.multiply(roll.setFromAxisAngle(localX,this.angle))
    this.destination.copy(wristToBar).applyQuaternion(this.holdAim).add(palm)
    return true
  }

  // Advance through the remaining swing from the previous wrist pose.
  // The free and gripping poses can pass through a relative half turn
  // as the elbow unfolds. Blending those two from scratch every frame
  // would reverse the arc halfway through a catch.
  private turnHand(k:number,dt:number,first:boolean){
    const step=MathUtils.smoothstep(k,0,.734)
    const current=this.glove.root.quaternion
    if(step===1)this.hand.copy(this.holdAim)
    else if(!first){
      const advance=step-this.progress
      if(advance>0)this.hand.copy(current).slerp(this.holdAim,advance/(1-this.progress))
      if(advance<0)this.hand.copy(turn.copy(current).slerp(this.hand,-advance/this.progress))
    }
    if(!first)this.hand.copy(turn.copy(current).rotateTowards(this.hand,dt*(step>.001?14:7.4)))
    this.progress=step
  }

  // Rotating the elbow pole about the shoulder-to-wrist line changes
  // neither the glove attachment nor the bone lengths.
  private freeElbow(model:Group,pilot:Pilot,dt:number,first:boolean){
    const {reach,side}=this
    originWorld.copy(mount).applyQuaternion(model.quaternion).add(model.position)
    endWorld.addVectors(mount,approach).applyQuaternion(model.quaternion).add(model.position)
    around.copy(approach).normalize()
    let best=0,cost=Infinity
    for(const angle of swivels){
      const penalty=angle*angle+(angle-this.swivel)**2*1.57
      if(penalty>=cost)continue
      suggestion.copy(pole).applyAxisAngle(around,angle*side)
      reach.solve(approach,suggestion)
      middleWorld.addVectors(mount,reach.middle).applyQuaternion(model.quaternion).add(model.position)
      const score=penalty+(pilot.hull.obstruction(originWorld,middleWorld,.135)?10:0)
        +(pilot.hull.obstruction(middleWorld,endWorld,.113)?10:0)
      if(score<cost){cost=score;best=angle}
      if(score<.238)break
    }
    this.swivel=first?best:damp(this.swivel,best,best?16:6.27,dt)
    pole.applyAxisAngle(around,this.swivel*side)
  }

  // Guide the open slot over the rail lips before curling the fingers.
  // If the arm is nearly straight the reach solver will remove most of
  // an outward correction. Compensate for its component along the arm.
  private seat(k:number){
    if(k<=.52)return false
    const active=relative.subVectors(wrist,palm).sub(pad.copy(wristToBar).applyQuaternion(this.hand))
    active.applyQuaternion(q.copy(this.holdAim).invert())
    const {smoothstep}=MathUtils
    const gap=smoothstep(active.z,.001,.029)*(1-smoothstep(active.z,.122,.177))
    const turn=this.holdAim.angleTo(this.hand)
    const clearance=.051*gap+Math.sin(Math.min(1.5,turn))*.084
    const up=Math.max(0,clearance-active.y)*smoothstep(active.y,-.177,-.086)*smoothstep(k,.5,.73)
    const out=Math.max(-active.z,0)*smoothstep(active.z,-.162,-.042)*smoothstep(k,.66,.86)*(1-smoothstep(active.y,.07,.146))
    if(up+out<.00001)return false
    const motion=delta.set(0,up,out).applyQuaternion(this.holdAim)
    const along=pad.subVectors(wrist,mount).normalize().dot(motion)/Math.max(motion.length(),1e-8)
    const stretch=MathUtils.smoothstep(this.reach.end.length()/this.length,.9,.998)
    if(along>0)motion.multiplyScalar(1+Math.min(2,along*along/Math.max(.24,1-along*along))*stretch)
    wrist.add(motion)
    return true
  }

  pose(model:Group,pilot:Pilot,time:number,speed:number,dt:number,first:boolean,near:boolean,reveal=1){
    const {side,reach,origin}=this
    const t=time*.692+side*1.743
    const fraction=this.contact.update(pilot.grip,side,dt,first)
    this.shoulder.position.copy(origin)
    mount.addVectors(this.shoulder.parent!.position,origin)
    // A relaxed ready position leaves both wrists in peripheral vision.
    // Stow them below the hatch rim during the airlock transition.
    const stow=1-reveal
    target.set(side*(.339+.027*Math.sin(t*.81)+.023*speed),
      1.199+side*.014+.024*Math.sin(t)+.042*speed-.343*stow,
      -.461+.017*Math.cos(t*1.13)-.039*speed+.228*stow)
    const {lag,turn:spin}=pilot.evaMotion
    if(!pilot.ride){
      target.x+=lag.x*.88+.039*spin.y-.016*spin.z
      target.y+=lag.y*.84-.031*spin.x-side*.029*spin.z
      target.z+=lag.z*.91+side*.028*spin.y
    }
    const grip=this.contact.grip&&this.align(this.contact.grip,model,pilot,dt)
    const k=grip?fraction:0
    // Retract in front of pressure shells. Check the fingertips in
    // addition to the wrist, otherwise a long glove can cross a panel.
    if(k<.998){
      const collision=(inward:number)=>{
        pad.set(side*.048*inward,.117*inward,.195*inward).add(target)
        return !!pilot.hull.obstruction(
          wrist.copy(pad).applyQuaternion(model.quaternion).add(model.position),
          delta.set(0,.114*inward,-.265).add(pad).applyQuaternion(model.quaternion).add(model.position),.089)
      }
      const amount=!near||!collision(0)?0:!collision(.513)?.513:1
      this.tuck=first?amount:damp(this.tuck,amount,this.tuck<amount?16:5.4,dt)
      target.x+=side*.048*this.tuck
      target.y+=this.tuck*.117
      target.z+=this.tuck*.195
    }
    if(k>0){
      // A small outboard arc lifts the open hand over the rail before
      // closing the index and middle fingers.
      target.lerp(this.destination,k*(1+.78*k*(1-k)))
      const arc=Math.sin(k*Math.PI)
      target.x+=side*arc*.036
      target.z+=arc*.027
      target.addScaledVector(delta.set(0,1,0).applyQuaternion(this.holdAim),arc*.13)
      const {smoothstep}=MathUtils
      const clearance=smoothstep(k,.014,.32)*(1-smoothstep(k,.63,.937))
      const forward=delta.copy(localZ).applyQuaternion(this.holdAim)
      const d=relative.subVectors(target,this.destination).dot(forward)
      const bend=Math.min(.149,.172-d)*smoothstep(d,-.118,.007)*clearance
      target.addScaledVector(forward,Math.max(0,bend))
      if(d<0)target.addScaledVector(forward,-d*smoothstep(k,.58,.91))
    }
    approach.subVectors(target,mount)
    const extra=clamp(approach.length()-this.length+.0021,0,.089)*k
    if(extra>0){
      delta.copy(approach).setLength(extra)
      this.shoulder.position.add(delta)
      mount.add(delta)
      approach.sub(delta)
    }
    pole.set(side*.32,-1,.183).lerp(delta.set(side*.51,-.89,.437),k)
    if(near)this.freeElbow(model,pilot,dt,first)
    else this.swivel=0
    reach.solve(approach,pole)
    elbow.addVectors(mount,reach.middle)
    wrist.addVectors(mount,reach.end)
    // Find a relaxed dorsal direction without carrying twist from the
    // upper arm around a near-straight elbow.
    z.subVectors(elbow,wrist).normalize()
    y.set(side*(.78+.081*Math.sin(t)),.718,.023)
    x.crossVectors(y,z).normalize()
    if(x.lengthSq()<.04)x.crossVectors(localZ,z).normalize()
    y.crossVectors(z,x)
    orient(this.hand).multiply(turn.setFromAxisAngle(localX,.081+.119*Math.cos(t)+.371*this.tuck))
    this.turnHand(k,dt,first)
    const slide=near&&this.clearance.avoid(model,pilot,this.contact.grip,palm,wrist,this.hand,k,first?1:dt)
    if(!near)this.clearance.reset()
    const align=grip&&this.seat(k)
    const thumb=near&&grip&&this.clearance.oppose(wrist,this.hand,k)
    if(slide||align||thumb){
      // Solve the same bones again with the clearance correction. Never
      // detach the wrist ring from the forearm to place the glove.
      approach.subVectors(wrist,mount)
      reach.solve(approach,pole)
      wrist.addVectors(mount,reach.end)
    }
    this.shoulder.quaternion.copy(reach.upper)
    this.elbow.quaternion.copy(reach.upper).invert().multiply(reach.lower)
    q.copy(reach.lower).invert().multiply(this.hand).multiply(this.inverse)
    this.wrist.quaternion.identity().rotateTowards(q,.763)
    if(grip){
      // A displacement along the shaft is harmless. Limit finger
      // closure until the web and the opposed thumb straddle the bar.
      const lateral=relative.subVectors(wrist,this.destination).applyQuaternion(q.copy(this.holdAim).invert())
      const gap=Math.hypot(lateral.y*.22,lateral.z)+.065*this.hand.angleTo(this.holdAim)
      this.contact.limit(gap,first?1:dt)
    }
    const curl=this.contact.curl(clamp(.38+.091*Math.sin(1.346*t)+.111*speed,.17,.78))
    this.contact.press(this.glove.aperture,model.quaternion,this.hand)
    this.glove.align(wrist,this.hand,curl,this.contact)
  }
}
