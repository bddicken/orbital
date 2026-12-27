import {Group,MathUtils,Matrix4,Vector3,type Object3D} from 'three'
import {modules,poiskHatchZ} from './layout'
import {poiskGlass} from './poisk'

// Coordinates on the blue face of the door. X runs to the right when
// viewed from inside, Z points into the compartment.
export const poiskLatch={phase:.88,seat:.527,travel:1.43,height:.233,arm:.163,radius:.018}
export const poiskPull={x:.256,height:.125,radius:.0184}
export function onPoiskHatch(out:Vector3,side:number,x:number,y:number,z:number){
  return out.set(side*(poiskGlass.seat-z),y,poiskHatchZ+side*x)
}
export function latchPivot(out:Vector3,side:number){
  const {phase,seat,height}=poiskLatch
  return onPoiskHatch(out,side,-Math.sin(phase)*seat,Math.cos(phase)*seat,height)
}
export function latchCenter(out:Vector3,side:number,lever:number){
  const {arm,phase,travel}=poiskLatch
  const a=phase+travel*lever
  latchPivot(out,side)
  out.y-=arm*Math.cos(a)
  out.z+=side*arm*Math.sin(a)
  return out
}

const {smoothstep}=MathUtils
const center=new Vector3()
// The plug comes free of the seal before it can turn. Guide it between
// the overhead sleeves and the opposite lamp, then park it across the
// Zvezda end of the bay. This is a swept fit to the cabin, with no fixed
// hinge. The same rigid motion carries the inside and outside hardware.
export function poiskTravel(out:Matrix4,side:number,t:number){
  if(t===0)return out.identity()
  const retreat=.275*smoothstep(t,0,.33)
  const pivot=poiskHatchZ-.51
  out.makeRotationY(-side*Math.PI*.5*smoothstep(t,.33,1))
  center.set(-side*poiskGlass.seat,0,-pivot).applyMatrix4(out)
  center.x+=side*(poiskGlass.seat-retreat)
  center.y=-.069*smoothstep(t,.27,.43)+.026*smoothstep(t,.58,.86)
  center.z+=pivot-.154*smoothstep(t,.295,.47)
  return out.setPosition(center)
}

export function movePoiskSkin(skin:Group,side:number,t:number){
  const room=modules.poisk
  if(t===0)skin.matrix.identity()
  else poiskTravel(skin.matrix,side,t).premultiply(room.transform).multiply(room.inverse)
  skin.matrixWorldNeedsUpdate=true
}

export type PoiskPart='panel'|'latch'
export class PoiskDoor {
  readonly lights:{part:PoiskPart;update:(t:number)=>void}[]=[]
  readonly panel=new Group()
  readonly latch=new Group()
  constructor(readonly side:number){
    this.panel.matrixAutoUpdate=false
    latchPivot(this.latch.position,side)
  }
  mount(node:Object3D,part:PoiskPart){
    if(part==='latch')node.position.sub(this.latch.position)
    this[part].add(node)
  }
  set(lever:number,pressure:number){
    this.latch.rotation.x=-this.side*poiskLatch.travel*lever
    poiskTravel(this.panel.matrix,this.side,pressure)
    this.panel.matrixWorldNeedsUpdate=true
    for(const {part,update} of this.lights)update(part==='panel'?smoothstep(pressure,0,.59):lever)
  }
}
