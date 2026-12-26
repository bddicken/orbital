import {Vector3} from 'three'
import {modules} from './layout'

// The barrel points to starboard. The EVA aperture is 20 cm toward the
// equipment lock from mid-bay, with its flattened side toward the end cap.
export const questOrigin=new Vector3(-4.45,-4.85,6.406)
export const questOffset=questOrigin.z-modules.crewlock.center.z
export const questMouth=new Vector3(questOrigin.x,-5.892,questOrigin.z)
// Position of the hinge pin relative to the D-shaped aperture, measured
// toward the end cap and inward from the shell. Shared by mesh and motion.
export const pressureHinge={offset:.447,height:.246}
export const pressurePivot=new Vector3(0,-modules.crewlock.radius+pressureHinge.height,questOffset+pressureHinge.offset)
export const dogPivot=new Vector3(0,-modules.crewlock.radius+.293,questOffset)
export const blanketPivot=new Vector3(questOrigin.x,-5.91,questOrigin.z+.522)
export const openingRadius=.508
export const cutDepth=.1016
export const lockLength=modules.crewlock.length

export function withinOpening(x:number,z:number,margin=0){
  const r=openingRadius-margin
  return x*x+z*z<=r*r&&z<=r-cutDepth
}
