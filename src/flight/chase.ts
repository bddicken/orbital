import {Euler,MathUtils,Matrix4,Quaternion,Vector3,type PerspectiveCamera} from 'three'
import type {Pilot} from './pilot'
import type {Controls} from './controls'
import type {Profile} from './profile'
import type {FlightSpace} from './clearance'
import {EvaBoom,evaOcclusion} from './eva-camera'
import {modules} from '../station/layout'

const {clamp,damp,smoothstep}=MathUtils
const up=new Vector3(),target=new Vector3(),aim=new Matrix4()
const identity=new Quaternion(),basis=new Quaternion(),swing=new Quaternion(),angles=new Euler()
const offset=new Vector3(),proposed=new Vector3(),check=new Vector3(),temp=new Vector3()
const heading=new Vector3(),back=new Vector3(),bodyTurn=new Quaternion(),flightFrame=new Quaternion()
const mount=new Vector3(),move=new Vector3(),original=new Vector3()
const recovery=new Vector3(),candidate=new Vector3()
const lockView=modules.crewlock.world(.296,.578,modules.crewlock.length*.5-.31)
const samples=Array.from({length:28},(_,i)=>{
  const z=1-2*(i+.5)/28,r=Math.sqrt(1-z*z)
  return new Vector3(r*Math.cos(2.39996*i),r*Math.sin(2.39996*i),z)
})

// Broad angle choices around hardware, in order of preference. Always
// keep a little lateral or vertical separation from the astronaut.
const positions=[
  [1,1,1,0], [.55,.74,1,.037], [.02,.722,1,.082], [-.63,.76,1,.14],
  [.52,.289,1,.148], [-.16,.46,1,.152], [.038,.058,1,.293],
  [1.25,.926,.62,.187],[-1.02,1.15,.65,.255],[.816,-.82,.685,.323],
  [-1.37,.213,.493,.34],[1.37,.13,.492,.35],[.04,1.57,.459,.381],
]
// In a narrow cabin, a shorter boom above the shoulder can clear both
// the trailing feet and the overhead lip of the previous pressure hatch.
const cabinPositions=[
  positions[0],[1.02,1.22,.636,.032],[.65,1.64,.65,.054],...positions.slice(1),
]
// If an exterior orbit runs into a panel, try looking along its face
// before collapsing the camera into the astronaut's shoulders.
const exteriorPositions=[...positions,
  [1.413,.648,.177,.381],[-1.413,.648,.177,.381],[.65,2.21,.219,.407],
  [.37,-2.26,.231,.419],[1.473,.14,-.128,.448],[-1.473,.14,-.128,.448],
]

export class ChaseCamera {
  private boom=new EvaBoom()
  private offset=new Vector3()
  private rear=new Quaternion()
  private position=new Vector3()
  private eye=new Vector3()
  private direction=new Quaternion()
  private orbit=new Quaternion()
  private yaw=0
  private pitch=0
  private radius=1
  private request=1
  private grip?:Pilot['grip']
  private angle=0
  private side=0
  private wake=true
  private choice=0
  private inside=true
  distance=0

  reset(){
    this.wake=true
    this.boom.reset()
    this.grip=undefined
    this.angle=this.side=0
    this.yaw=this.pitch=this.choice=0
    this.orbit.identity()
    this.radius=this.request=1
  }

  framing(){
    return {yaw:this.yaw,pitch:this.pitch,radius:this.request}
  }

  restore(view:ReturnType<ChaseCamera['framing']>,inside:boolean){
    this.inside=inside
    this.yaw=view.yaw
    this.pitch=view.pitch
    this.radius=this.request=view.radius
  }

  control(controls:Controls,dt:number){
    const {pan,look}=controls
    this.request=clamp(this.request*Math.exp(controls.zoom),this.inside?.42:.299,this.inside?1.59:2.87)
    controls.zoom=0
    this.radius=damp(this.radius,this.request,10,dt)
    if(pan.lengthSq()){
      // Take over a composed rail view without snapping to the rear.
      this.yaw+=this.angle
      this.pitch-=Math.abs(this.angle)*.171
      this.angle=this.side=0
      this.yaw-=pan.x*.0057*controls.sensitivity
      this.pitch=clamp(this.pitch-pan.y*.0057*controls.sensitivity,-1.52,1.52)
    }else if(look.lengthSq()||controls.key('ArrowUp','ArrowDown','ArrowLeft','ArrowRight')){
      this.yaw=this.pitch=this.side=0
    }
  }

  private frameGrip(pilot:Pilot,space:FlightSpace,profile:Profile,dt:number){
    const {grip}=pilot
    if(grip!==this.grip){
      this.grip=grip
      this.side=0
      const reduced=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches
      if(grip&&!reduced&&Math.abs(this.yaw)+Math.abs(this.pitch)<.07){
        // Frame the arms in profile from the clearer side of the hull.
        let best=.65
        for(const sign of [-1,1]){
          proposed.set(sign*2.19,.316,.664).applyQuaternion(pilot.attitude).add(profile.center)
          const view=space.limit(pilot.position,proposed,.158,4)
            -.53*evaOcclusion(proposed,pilot,space,profile,profile.gap(proposed))
          if(view>best){best=view;this.side=sign*1.301}
        }
      }
    }
    if(this.wake)this.angle=this.side
    else this.angle+=clamp((this.side-this.angle)*(1-Math.exp(-4.7*dt)),-1.92*dt,1.92*dt)
    swing.setFromEuler(angles.set(this.pitch-Math.abs(this.angle)*.171,this.yaw+this.angle,0,'YXZ'))
    if(this.wake)this.orbit.copy(swing)
    else this.orbit.slerp(swing,1-Math.exp(-18*dt))
  }

  /** Escape a closing gap between a foot and hatch hardware. Check
   * alternate lens positions on both sides of the flight direction,
   * keeping a clear path from the previous lens as well as the eye. */
  private clearLens(eye:Vector3,space:FlightSpace,profile:Profile,lens:number,step:number){
    const safe=lens*.72
    if(profile.gap(proposed)>.134&&space.free(eye,proposed,safe))return
    let cost=Infinity
    for(const distance of [.063,.129,.219,.298]){
      for(const offset of samples){
        candidate.copy(proposed).addScaledVector(offset,distance)
        const travel=original.distanceTo(candidate)
        if(travel>step+.168||candidate.distanceToSquared(eye)<.34**2)continue
        const gap=profile.gap(candidate)
        if(gap<.058)continue
        const loss=distance+.43*travel+Math.max(0,.167-gap)*1.28
        if(loss>=cost||!space.free(eye,candidate,safe)||!space.free(original,candidate,safe*.7))continue
        cost=loss
        recovery.copy(candidate)
      }
      if(cost<distance+.081)break
    }
    if(Number.isFinite(cost))proposed.copy(recovery)
  }

  /** Sweep from the eyes towards the desired lens position. A candidate
   * must clear the bulkhead as well as the moving limbs and backpack. */
  place(camera:PerspectiveCamera,pilot:Pilot,space:FlightSpace,narrow:number,dt:number,profile:Profile){
    this.inside=pilot.inside
    this.frameGrip(pilot,space,profile,dt)
    const eye=pilot.position
    heading.set(0,0,-1).applyQuaternion(pilot.attitude)
    flightFrame.copy(pilot.attitude)
    if(pilot.inside){
      back.subVectors(profile.head,profile.center).normalize()
      const angle=heading.angleTo(back)
      bodyTurn.setFromUnitVectors(heading,back)
      // When the pilot turns to look across a seal the hips may
      // still point through it. Preserve the view of the new target.
      const fraction=smoothstep(narrow,.31,.858)*.896*(1-smoothstep(angle,.76,1.61))
      swing.identity().slerp(bodyTurn,fraction)
      flightFrame.premultiply(swing)
    }
    if(this.wake)this.rear.copy(flightFrame)
    else this.rear.rotateTowards(flightFrame,Math.min(dt*3.14,this.rear.angleTo(flightFrame)*(1-Math.exp(-14*dt))))
    basis.multiplyQuaternions(this.rear,this.orbit)
    const orbit=smoothstep(this.orbit.angleTo(identity),.066,1.22)
    const portrait=pilot.inside?(1-orbit)*(1-smoothstep(camera.aspect,.47,1.08)):0
    const ratio=clamp(camera.aspect*.89,.59+.19*portrait,1)
    const scale=.743+.257*Math.min(1,this.radius)
    const d=(pilot.inside?1.745+.201*portrait:2.966-.46*Math.abs(this.angle))*this.radius
    const x=(pilot.inside?.568:1.448)*ratio*scale
    const y=(pilot.inside?.502:.681)*scale
    const lens=clamp((pilot.inside?.024:.048)*Math.sqrt(1+(camera.aspect*1.018)**2)+.012,.048,.16)
    mount.subVectors(profile.center,eye).multiplyScalar(orbit*.912)
    let best=-Infinity,winner=0
    const choices=pilot.inside?cabinPositions:exteriorPositions
    for(let i=0;i<choices.length;i++){
      const [horizontal,vertical,length,penalty]=choices[i]
      // If the eye is quite close to the wall, retaining an offset over
      // the shoulder is preferable to moving straight into the backpack.
      const adjust=i===0?(1-.24*narrow)*(1-orbit):1
      offset.set(x*horizontal*adjust,y*vertical*adjust,d*length)
        .applyQuaternion(basis).add(mount)
      proposed.copy(offset).add(eye)
      const portion=space.limit(eye,proposed,lens+.008,5)
      proposed.copy(eye).addScaledVector(offset,portion)
      const gap=profile.gap(proposed)
      const safe=smoothstep(gap,.064,.223)
      const distance=eye.distanceTo(proposed)
      let utility=Math.min(1,distance/d)+.32*safe-penalty
        -1.8*(1-smoothstep(gap,.038,.153))+(this.choice===i?.075:0)
      if(pilot.inside&&utility>best){
        // A centred sightline along the spine can clear both ankles
        // yet put the soles across the middle of a portrait display.
        const lateral=temp.subVectors(proposed,eye)
        lateral.addScaledVector(back,-back.dot(lateral))
        utility-=(.31+.28*portrait)*(1-orbit)*(1-smoothstep(lateral.length(),.084,.446))
      }
      if(!pilot.inside&&utility>best){
        // When flying freely, favor a continuous retreat over taking a
        // shortcut to a clearer angle on the other side of a truss beam.
        if(pilot.grip||Math.abs(this.yaw)+Math.abs(this.pitch)>.1)
          utility-=evaOcclusion(proposed,pilot,space,profile,gap)
        else if(gap<.47)utility-=.48*(1-smoothstep(gap,.158,.47))
        if(!this.wake&&utility>best&&i!==this.choice&&this.position.distanceToSquared(proposed)>.38&&
            !space.free(this.position,proposed,lens*.91))utility-=.287
      }
      if(utility>best){
        winner=i
        best=utility
        check.copy(offset).multiplyScalar(portion)
      }
      if(utility>1.302||best>1.32-penalty+.076)break
    }
    this.choice=winner
    check.add(eye)
    // Looking down at the EVA hatch, the player's legs occupy the
    // equipment-lock tunnel behind the head. Look back from the clear
    // end cap, yielding to a deliberate orbit or a turn to the exit.
    let lock=0
    if(pilot.inside&&pilot.room===modules.crewlock&&orbit<1){
      const room=modules.crewlock
      const z=temp.subVectors(eye,room.center).dot(room.axis)
      lock=(1-orbit)*smoothstep(-heading.dot(room.up),.56,.954)*
        (1-smoothstep(Math.abs(z),.31,.828))*smoothstep(lockView.distanceTo(eye),.38,.84)
      if(lock){
        proposed.subVectors(lockView,eye).multiplyScalar(scale).add(eye)
        const span=space.limit(eye,proposed,lens)
        proposed.lerp(eye,1-span)
        lock*=smoothstep(span,.52,.96)*smoothstep(profile.gap(proposed),.133,.332)
        check.lerp(proposed,lock)
        check.lerpVectors(eye,check,space.limit(eye,check,lens))
      }
    }
    if(this.wake)this.position.copy(check)
    else{
      // Keep lens speed bounded even when the best side of a hatch
      // changes. Slide around nearby objects from the previous lens
      // position instead of teleporting to the newly available side.
      const maxSpeed=(pilot.inside?3.32:6.83)+pilot.velocity.length()+orbit*1.8
      const step=maxSpeed*dt
      original.copy(this.position)
      move.subVectors(check,this.position).multiplyScalar(1-Math.exp(-dt*9.2)).clampLength(0,step)
      if(pilot.inside)proposed.addVectors(original,move)
      else this.boom.guide(proposed,original,move,check,eye,this.offset,dt)
      const shift=(end:Vector3)=>{
        profile.repel(end,.163)
        space.push(original,end,lens,eye)
      }
      shift(proposed)
      const trailing=this.distance>Math.max(d*1.36,d+.45)
      if(trailing||!space.free(eye,proposed,lens*.94)){
        // Run back along the last clear sightline. Continuing to push
        // towards the goal here would jam the lens behind a corner.
        let backoff=step*1.23
        // A view accepted at .72 clearance must still be valid at
        // the next frame. Leave a little room for a glancing turn.
        if(!pilot.inside&&space.free(eye,original,lens*.67))
          backoff=Math.min(backoff,this.boom.retreat(this.offset,dt))
        temp.lerpVectors(original,this.eye,Math.min(.73,backoff/this.distance))
        shift(temp)
        if(pilot.inside&&temp.distanceToSquared(original)<(.35*step)**2&&space.center(original,eye,temp,step*.85))
          shift(temp)
        if(trailing&&space.free(eye,temp,lens*.81))proposed.copy(temp)
        else if(space.free(eye,temp,lens*.51)){
          let lo=0,hi=1
          for(let i=0;i<4;i++){
            const mix=(lo+hi)*.5
            move.lerpVectors(temp,proposed,mix)
            if(space.free(eye,move,lens*.714))lo=mix
            else hi=mix
          }
          proposed.lerp(temp,1-lo)
        }else{
          proposed.copy(temp)
          if(!space.free(eye,proposed,.019)){
            const remaining=space.limit(eye,proposed,lens*.814)
            temp.lerpVectors(eye,proposed,remaining)
            if(profile.gap(temp)>.144&&temp.distanceTo(original)<step*2.6)proposed.copy(temp)
          }
        }
      }
      this.clearLens(eye,space,profile,lens,step)
      if(!pilot.inside){
        if(orbit>.05)this.boom.stabilize(original,proposed,eye,profile,space,lens,dt)
        this.boom.settle(original,proposed,maxSpeed,dt)
      }
      this.position.copy(proposed)
    }
    this.eye.copy(eye)
    this.offset.subVectors(this.position,eye)
    this.distance=this.offset.length()
    camera.position.copy(this.position)
    const gap=profile.gap(camera.position)
    const display=Math.min(smoothstep(gap,-.008,.073),smoothstep(this.distance,.175,.37))
    const facing=offset.set(0,0,1).applyQuaternion(basis).dot(this.offset)/Math.max(.01,this.distance)
    const aimDepth=smoothstep(facing,.08,.79)
    target.set(.203*portrait,pilot.inside?-.076+.28*portrait:-.568,-(pilot.inside?2.45:3.63)*aimDepth)
      .applyQuaternion(basis).add(eye).lerp(profile.center,orbit)
    if(lock)target.lerp(temp.set(.005,.03,-.54).applyQuaternion(pilot.attitude).add(eye),lock)
    if(!pilot.inside&&orbit>0){
      temp.subVectors(profile.center,profile.head)
      target.addScaledVector(temp,orbit*.66*smoothstep(this.radius,.36,.802))
    }
    // Pull the aim up to the eyes when there is no room to frame the torso.
    if(!pilot.inside)target.lerp(eye,1-smoothstep(this.distance,.532,1.756))
    up.set(0,1,0).applyQuaternion(basis)
    swing.setFromRotationMatrix(aim.lookAt(camera.position,target,up))
    if(this.wake)this.direction.copy(swing)
    else this.direction.rotateTowards(swing,Math.min(3.28*dt,(1-Math.exp(-20*dt))*this.direction.angleTo(swing)))
    // Keep the eyes in the safe part of the frame even on a tall phone.
    const vertical=Math.tan(MathUtils.degToRad(camera.fov)*.5)/camera.zoom
    const horizontal=vertical*camera.aspect
    temp.subVectors(eye,camera.position).normalize().applyQuaternion(swing.copy(this.direction).invert())
    const maxX=horizontal*.87,maxY=vertical*.84
    if(Math.abs(temp.x)>-temp.z*maxX||Math.abs(temp.y)>-temp.z*maxY){
      const z=Math.max(.06,-temp.z)
      move.set(clamp(temp.x/z,-maxX,maxX),clamp(temp.y/z,-maxY,maxY),-1).normalize()
      this.direction.multiply(swing.setFromUnitVectors(move,temp))
    }
    camera.quaternion.copy(this.direction)
    this.wake=false
    return display
  }
}
