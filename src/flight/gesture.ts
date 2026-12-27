import {MathUtils,Matrix4,Quaternion,Vector3,type Object3D,type PerspectiveCamera} from 'three'
import type {Pilot} from './pilot'
import {HandContact} from './eva-motion'
import {palmToBar} from '../crew/gauntlet'

const x=new Vector3(),y=new Vector3(),z=new Vector3()
const wrist=new Vector3(),tip=new Vector3(),palm=new Vector3()
const local=new Vector3(),aim=new Vector3(),clear=new Vector3()
const basis=new Matrix4(),bend=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),-.367)
const orient=new Quaternion(),fold=new Quaternion(),position=new Vector3()
const straight=new Vector3(0,0,1),relative=new Vector3(),back=new Quaternion()
const {damp}=MathUtils

// A camera can approach a wall more closely than a pair of outstretched
// arms. Sweep a capsule down the glove and cuff and draw the wrists back
// when they could intersect hardware. Reach out again more gradually.
export class Gesture {
  readonly elbow=new Quaternion()
  private side:number
  private tucked=0
  readonly contact=new HandContact()
  constructor(side:number){this.side=side}
  reset(){
    this.contact.reset()
    this.elbow.identity()
    this.tucked=0
  }
  private clearance(hand:Object3D,camera:PerspectiveCamera,pilot:Pilot,dt:number){
    const probe=(amount:number)=>{
      position.copy(hand.position)
      position.x*=1-.423*amount
      position.y-=.049*amount
      position.z+=.333*amount
      fold.setFromAxisAngle(x.set(1,0,0),-.281*amount).premultiply(hand.quaternion)
      tip.set(0,-.031,-.177).applyQuaternion(fold).add(position).applyMatrix4(camera.matrixWorld)
      wrist.set(0,0,.203).applyQuaternion(fold).add(position).applyMatrix4(camera.matrixWorld)
      return !!pilot.hull.obstruction(wrist,tip,.101)
    }
    let amount=0
    if(probe(0)){
      let lo=0,hi=1
      for(let j=0;j<5;j++){
        const mid=(lo+hi)*.5
        if(probe(mid))lo=mid
        else hi=mid
      }
      amount=hi
    }
    this.tucked=Math.max(amount,damp(this.tucked,amount,7.3,dt))
    if(this.tucked>.001){
      probe(this.tucked)
      hand.position.copy(position)
      hand.quaternion.copy(fold)
    }
  }
  pose(hand:Object3D,camera:PerspectiveCamera,pilot:Pilot,dt:number,curl:number,wake=false){
    const side=this.side
    if(wake)this.reset()
    const k=this.contact.update(pilot.grip,side,dt,wake)
    const grip=this.contact.grip
    if(k<.998)this.clearance(hand,camera,pilot,dt)
    hand.visible=true
    this.elbow.identity()
    if(!grip)return curl
    // Work in helmet space. The back of the hand faces the astronaut
    // while the knuckles stay parallel to the bar, even during a roll.
    grip.hand(side,palm)
    local.copy(palm).applyMatrix4(camera.matrixWorldInverse)
    x.copy(grip.handAxis(side)).transformDirection(camera.matrixWorldInverse)
    y.subVectors(camera.position,palm).transformDirection(camera.matrixWorldInverse)
    z.crossVectors(x,y).normalize()
    if(z.lengthSq()<.1)return curl
    y.crossVectors(z,x).normalize()
    orient.setFromRotationMatrix(basis.makeBasis(x,y,z)).multiply(bend)
    aim.copy(palmToBar).applyQuaternion(orient).add(local)
    const arc=Math.sin(k*Math.PI)
    clear.copy(y).multiplyScalar(.094*arc).addScaledVector(x,.033*arc*side)
    hand.position.lerp(aim,k).add(clear)
    hand.quaternion.slerp(orient,k)
    // Guide each forearm back toward its own shoulder, allowing the
    // pressure garment to bend after the rigid wrist disconnect.
    relative.set(side*.278,-.301,.076)
    relative.sub(hand.position).applyQuaternion(back.copy(hand.quaternion).invert())
    relative.z-=.212
    relative.x*=side
    relative.normalize()
    if(relative.z>-.975){
      back.setFromUnitVectors(straight,relative)
      this.elbow.rotateTowards(back,.891*k)
    }
    if(k>.96&&local.z>-.036)hand.visible=false
    return this.contact.curl(curl)
  }
}
