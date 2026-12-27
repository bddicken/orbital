import {Group,MathUtils,Vector3,type Object3D,type Vector4} from 'three'
import {modules} from './layout'

// The barrel points to starboard. The EVA aperture is 20 cm toward the
// equipment lock from mid-bay, with its flattened side toward the end cap.
export const questOrigin=new Vector3(-4.45,-4.85,6.406)
export const questOffset=questOrigin.z-modules.crewlock.center.z
export const questMouth=new Vector3(questOrigin.x,-5.892,questOrigin.z)
// Position of the hinge pin relative to the D-shaped aperture, measured
// toward the end cap and inward from the shell. Shared by mesh and motion.
export const pressureHinge={offset:.447,height:.246}
export const pressureTravel=1.657
export const pullBar={offset:.108,height:.296,radius:.018}
const pressurePivot=new Vector3(0,-modules.crewlock.radius+pressureHinge.height,questOffset+pressureHinge.offset)
export function pullCenter(out:Vector3,pressure:number){
  const a=pressure*pressureTravel,c=Math.cos(a),s=Math.sin(a)
  const h=pullBar.height-pressureHinge.height,d=pullBar.offset-pressureHinge.offset
  return out.set(0,pressurePivot.y+c*h-s*d,pressureHinge.offset+s*h+c*d).add(questOrigin)
}
export const actuatorHeight=.245
export const crank={height:.285,arm:.17,phase:1.35,base:.026,grip:.14,radius:.023}
const dogPivot=new Vector3(0,-modules.crewlock.radius+crank.height,questOffset-actuatorHeight)
export const crankTravel=440*Math.PI/180
// The knob spins freely about its own shaft. Only the lever rotates
// through the full travel of the latch gearbox.
export function crankCenter(out:Vector3,lever:number){
  const a=crank.phase+crankTravel*lever
  return out.set(crank.arm*Math.cos(a),dogPivot.y+crank.base+crank.grip/2,
    -actuatorHeight-crank.arm*Math.sin(a)).add(questOrigin)
}
export const rockerTravel=1.26
export const blanketPivot=new Vector3(questOrigin.x,-5.91,questOrigin.z+.522)
export const blanketTravel=1.918
export const openingRadius=.508
export const cutDepth=.1016
export const lockLength=modules.crewlock.length

// The pressure door opens first, followed by the thermal cover. Store
// four samples along that path. The sealed door blocks the lamps entirely.
export const hatchStops=[.55,1,1.42,2] as const
export function hatchWeights(weights:Vector4,pressure:number,cover:number){
  const [p,q,r,s]=hatchStops,t=pressure+cover
  const a=MathUtils.smoothstep(t,0,p),b=MathUtils.smoothstep(t,p,q)
  const c=MathUtils.smoothstep(t,q,r),d=MathUtils.smoothstep(t,r,s)
  return weights.set(a-b,b-c,c-d,d)
}

export function withinOpening(x:number,z:number,margin=0){
  const r=openingRadius-margin
  return x*x+z*z<=r*r&&z<=r-cutDepth
}

// The low-pressure face carries the linkage. Each bar joins two
// parallel crank arms of equal throw. As the gearbox turns, both eyes
// therefore travel through the same arc without stretching the rod.
// Coordinates on the face run along cabin X and negative cabin Z.
export type HatchPart='leaf'|'crank'|{bearing:[number,number]}|{throw:[number,number]}

export class PressureHatch {
  readonly door=new Group()
  readonly lever=new Group()
  readonly back=new Group()
  private bearings:Group[]=[]
  private rods:{group:Group;x:number;y:number}[]=[]
  constructor(){
    this.door.position.copy(pressurePivot)
    this.lever.position.subVectors(dogPivot,pressurePivot)
    this.back.position.copy(pressurePivot).negate()
    this.door.add(this.lever,this.back)
    this.back.visible=false
  }
  mount(part:Object3D,motion:HatchPart){
    if(motion==='leaf'){
      part.position.sub(pressurePivot)
      this.door.add(part)
      return
    }
    if(motion==='crank'){
      part.position.sub(dogPivot)
      this.lever.add(part)
      return
    }
    const group=new Group()
    if('bearing' in motion){
      const [x,y]=motion.bearing
      group.position.set(x,dogPivot.y,questOffset-y)
      part.position.sub(group.position)
      this.bearings.push(group)
    }else{
      const [x,y]=motion.throw
      this.rods.push({group,x,y})
    }
    group.add(part)
    this.back.add(group)
  }
  set(lever:number,pressure:number){
    this.door.rotation.x=pressureTravel*pressure
    this.lever.rotation.y=crankTravel*lever
    // Sandwiched between the closed leaf and the thermal cover.
    this.back.visible=pressure>0
    const a=rockerTravel*lever,c=Math.cos(a)-1,s=Math.sin(a)
    for(const bearing of this.bearings)bearing.rotation.y=a
    for(const {group,x,y} of this.rods)group.position.set(c*x-s*y,0,-s*x-c*y)
  }
}
