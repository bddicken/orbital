import {Group,MathUtils,Matrix4,Mesh,Quaternion,Vector3,type Texture} from 'three'
import {gloveProfile,palmToBar} from '../crew/gauntlet'
import {fabricSurface,type Sleeve} from '../render/surfaces'
import {modules} from '../station/layout'
import {latchCenter,onPoiskHatch,poiskLatch,poiskPull,poiskTravel} from '../station/poisk-door'
import type {PoiskPassage} from './poisk-passage'
import {crank,crankCenter,questOrigin,pressureTravel,pullBar,pullCenter} from '../station/quest'
import {padTravel} from '../station/rail-section'
import type {Passage} from './airlock'
import {Profile} from './profile'

const {smoothstep}=MathUtils
const shaft=new Vector3(0,-1,0)
const hinge=new Vector3(1,0,0)
const outward=new Vector3(0,1,0)
const straight=new Vector3(0,0,1)
const joint=new Vector3(0,-.003,.212)
const bend=new Vector3(),back=new Vector3(),sleeve=new Vector3()
const frame=new Matrix4(),inverse=new Quaternion(),aim=new Quaternion()
const shoulder=questOrigin.clone().add(new Vector3(.355,.09,.25))
const rest=questOrigin.clone().add(new Vector3(.17,-.013,.38))
const cleared=questOrigin.clone().add(new Vector3(.283,.046,.528))
const handle=new Vector3(),lifted=new Vector3(),take=new Quaternion()
const knuckles=new Vector3(),wrist=new Vector3(),cuff=new Vector3(),arm=new Vector3()

const shoulderAt=new Vector3(),barFrame=new Quaternion(),turn=new Quaternion()
// Keep the wrist on the short key as it turns around the fixed socket.
// The hand then transfers to the fluted pull on the moving pressure plug.
function poiskHand(hand:Group,pose:PoiskPassage){
  const {side,grip,lever,pressure,pull}=pose
  const room=modules.poisk
  const center=hand.position,rotation=hand.quaternion
  const caught=grip>0?smoothstep(pull,.212,.808):1
  const lift=pull>grip?1-smoothstep(pull,.701,.907):1-smoothstep(grip,.647,.86)
  const swing=pull===0?1-smoothstep(grip,0,.604):grip===0?1-smoothstep(pull,0,.718):0
  latchCenter(center,side,lever)
  barFrame.setFromAxisAngle(outward,-side*Math.PI/2)
  handle.set(side,0,0)
  sleeve.set(0,-.722-.21*lever,side*.743).normalize()
  back.crossVectors(sleeve,handle)
  rotation.setFromRotationMatrix(frame.makeBasis(handle,back,sleeve))
  if(caught>0){
    poiskTravel(frame,side,pressure)
    onPoiskHatch(handle,side,poiskPull.x,0,poiskPull.height).applyMatrix4(frame)
    center.lerp(handle,caught)
    take.setFromRotationMatrix(frame).multiply(barFrame)
      .multiply(turn.setFromAxisAngle(straight,Math.PI/2)).multiply(turn.setFromAxisAngle(hinge,.446))
    rotation.slerp(take,caught)
  }
  center.x-=side*(.009+.141*lift)*(1-caught)+side*.168*lift*caught
  if(grip===0)center.z+=side*.149*(1-smoothstep(pull,.583,.813))
  center.applyMatrix4(room.transform)
  rotation.premultiply(room.rotation)
  shoulderAt.copy(pose.position).addScaledVector(room.axis,side*.342)
    .addScaledVector(room.up,-.364-.16*lever*(1-caught)).addScaledVector(room.across,-side*.109)
  lifted.copy(pose.position).addScaledVector(room.axis,side*.334)
    .addScaledVector(room.up,-.364).addScaledVector(room.across,side*.151)
  center.lerp(lifted,swing)
  hand.rotateY((grip>0?-.94:-.52)*swing)
}

// One hand transfers from the crank to the fixed pull. Use the full
// forearm and the same pressure pads and sleeve articulation as the EVA
// gloves, lit here by the crew lock fixtures.
export class HatchGlove {
  readonly model:Group
  readonly meshes:Mesh[]=[]
  readonly profile=new Profile()
  readonly elbow=new Quaternion()
  sleeve?:Sleeve&{mesh:Mesh}
  private shapes:number[][]=[]
  private pads:number
  private pullPads:number
  private keyPads:number
  private handlePads:number
  constructor(right:Group,cloth:Texture){
    const {aperture}=gloveProfile(right)
    const pads=(r:number)=>aperture.length?MathUtils.clamp((r-Math.min(...aperture)*.00001)/padTravel,-1,1):0
    this.pads=pads(crank.radius)
    this.pullPads=pads(pullBar.radius)
    this.keyPads=pads(poiskLatch.radius+.00011)
    this.handlePads=pads(poiskPull.radius)
    const hand=this.model=right.clone()
    hand.position.set(0,0,0)
    hand.quaternion.identity()
    hand.updateMatrixWorld(true)
    hand.traverse(o=>{
      if(!(o instanceof Mesh))return
      o.material=o.material.clone()
      o.castShadow=true
      this.meshes.push(o)
      o.frustumCulled=false
      if(o.morphTargetInfluences)this.shapes.push(o.morphTargetInfluences.fill(0))
      if(o.material.name==='glove-soft'){
        const pivot=o.worldToLocal(joint.clone()),scale=o.matrixWorld.getMaxScaleOnAxis()
        this.sleeve={mesh:o,rotation:this.elbow,pivot,scale}
        fabricSurface(o.material,cloth,this.sleeve)
      }
    })
    hand.visible=false
  }
  update(pose:Passage|PoiskPassage,enabled:boolean){
    const {grip,pull}=pose
    const hand=this.model
    hand.visible=enabled&&(grip>0||pull>0)
    if(!hand.visible)return
    const crankFingers=smoothstep(grip,.74,1)
    const pullFingers=smoothstep(pull,.818,.994)
    if(pose.room==='poisk')poiskHand(hand,pose)
    else this.questHand(pose,crankFingers)
    sleeve.copy(straight).applyQuaternion(hand.quaternion)
    back.copy(outward).applyQuaternion(hand.quaternion)
    hand.position.addScaledVector(back,palmToBar.y).addScaledVector(sleeve,palmToBar.z)
    // Keep the metal disconnect rigid. Fold the cloth behind it toward
    // the shoulder, limiting the bend even at the end of a reach.
    inverse.copy(hand.quaternion).invert()
    bend.subVectors(shoulderAt,hand.position)
    bend.applyQuaternion(inverse).sub(joint).normalize()
    this.elbow.identity().rotateTowards(aim.setFromUnitVectors(straight,bend),pose.room==='poisk'?1.29:1.02)
    bend.copy(straight).applyQuaternion(this.elbow)
    // The lamp projectors and the room's light probes use the same
    // moving limits as the articulated forearm.
    knuckles.copy(hand.position).addScaledVector(sleeve,-.103).addScaledVector(back,-.026)
    wrist.copy(hand.position).addScaledVector(sleeve,.103)
    cuff.copy(joint).applyQuaternion(hand.quaternion).add(hand.position)
    arm.copy(bend).applyQuaternion(hand.quaternion).multiplyScalar(.426).add(cuff)
    this.profile.begin(knuckles,wrist)
    this.profile.add(knuckles,hand.position,.06)
    this.profile.add(hand.position,cuff,.071)
    this.profile.add(cuff,arm,.086)
    for(const shape of this.shapes){
      shape[1]=crankFingers+pullFingers
      if(shape.length>2)shape[2]=1-shape[1]
      if(shape.length>3)shape[3]=pose.room==='poisk'?
        this.keyPads*crankFingers+this.handlePads*pullFingers:this.pads*crankFingers+this.pullPads*pullFingers
    }
  }
  private questHand({grip,lever,pressure,pull}:Passage,crankFingers:number){
    const hand=this.model
    const center=hand.position

    // Clear the end ferrule before sliding down the shaft. Oppose the
    // thumb to pass it, then settle the pads against the rubber lands.
    const lift=1-smoothstep(grip,.544,.843)
    const releasing=grip===0
    const swing=releasing?1-smoothstep(pull,0,.738):pull===0?1-smoothstep(grip,0,.575):0
    if(releasing)center.copy(cleared)
    else{
      crankCenter(center,lever)
      // Leave room for the cuff at the safety catch and gearbox.
      center.y+=.018+.191*lift
      center.lerp(rest,swing)
    }
    // The knob spins under the glove. Keep the thumb toward the
    // operator while the lever carries the hand around the gearbox.
    sleeve.subVectors(shoulder,center).setY(0)
    sleeve.x=Math.max(.16,sleeve.x)
    sleeve.z=Math.max(.22,sleeve.z)
    sleeve.normalize()
    back.crossVectors(sleeve,shaft)
    hand.quaternion.setFromRotationMatrix(frame.makeBasis(shaft,back,sleeve))
    hand.rotateY(releasing?-1.4:-1.14*swing)
    center.addScaledVector(back,.014*(1-crankFingers))
    if(pull>0){
      // Roll onto the crossbar. Follow its swept centre while allowing
      // the wrist to roll back around it as the door starts to swing.
      const caught=releasing?1-swing:smoothstep(pull,.34,.709)
      take.setFromAxisAngle(hinge,pressureTravel*pressure*.55-.8)
      lifted.copy(outward).applyQuaternion(take)
      pullCenter(handle,pressure)
      handle.x+=.009
      handle.addScaledVector(lifted,.137*(1-smoothstep(pull,.706,.914)))
      center.lerp(handle,caught)
      hand.quaternion.slerp(take,caught)
    }
    shoulderAt.copy(shoulder)
    shoulderAt.x-=.152*swing
    shoulderAt.y+=(releasing?.34:.51)*swing
  }
}
