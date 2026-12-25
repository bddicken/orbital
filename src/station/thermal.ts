import {Group,MathUtils,type Object3D} from 'three'
import type {OrbitFrame} from '../orbit'
import {radians,type JointAngles} from './angles'
const maxRate=MathUtils.degToRad(.75)
const limit=MathUtils.degToRad(105)

// NASA's TFAWS thermal design example (2015, slide 34). Actual parked
// angles vary with operations and are available on the optional downlink.
export const parked={P1:-40,S1:25}

// The truss extends along Z. Each radiator beam turns about X, with a
// zenith-facing normal (0,cos(gamma),sin(gamma)) at zero gamma. Find
// the nearest edge-on attitude and return to Earth-facing in eclipse.
// When the solar projection nearly vanishes, avoid a sudden half-turn.
export function thermalGoal({sun,solarElevation}:Pick<OrbitFrame,'sun'|'solarElevation'>){
  const projection=Math.max(Math.abs(sun.z),.088)
  const edge=(sun.z<0?1:-1)*Math.atan2(sun.y,projection)
  return MathUtils.clamp(edge*MathUtils.smoothstep(solarElevation,-6,6),-limit,limit)
}

export class Radiators {
  readonly pivots:Group[]=[]
  private when=NaN
  auto=false
  readonly angles={P1:0,S1:0}
  moving=false
  constructor(private station:Group){}
  // Worksite meshes and their screw positions are exported in the
  // station's zero-angle frame. Carry that whole frame on the joint.
  attachFittings(worksites:Group){
    for(const pivot of this.pivots){
      const parts=worksites.children.filter(p=>p.userData.joint===pivot.name)
      if(!parts.length)continue
      const group=new Group()
      group.position.copy(pivot.position).negate()
      group.add(...parts)
      pivot.add(group)
    }
  }
  attach(child:Object3D,details:Group){
    const joint=child.userData.joint as string
    if(!joint?.endsWith('TRRJ_GAMMA_ROT'))return false
    const port=joint.startsWith('PORT')
    const pivot=new Group()
    pivot.name=joint
    pivot.position.fromArray(child.userData.pivot)
    child.position.sub(pivot.position)
    pivot.add(child)
    // The two radiator beams have 180-degree symmetry. The offset along
    // the rotation axis in IGOAL cancels for the panel frame at X=0.
    const panels=new Group()
    panels.name=port?'P1 heat rejection':'S1 heat rejection'
    if(port)panels.rotation.x=Math.PI
    panels.position.x=-pivot.position.x
    const append=(name:string)=>{
      const original=details.children.find(o=>o.userData.part===name)!
      panels.add(original.clone())
    }
    append('Heat rejection')
    append(port?'Port panel':'S1-3 panel 7')
    pivot.add(panels)
    this.pivots.push(pivot)
    this.station.add(pivot)
    return panels
  }
  point(frame:Pick<OrbitFrame,'sun'|'solarElevation'|'when'>,sample?:JointAngles){
    const goal=thermalGoal(frame)
    const step=maxRate*Math.abs(this.when-frame.when)*.001
    this.moving=false
    for(const key of ['P1','S1'] as const){
      const target=sample?sample[key]*radians:this.auto?goal:parked[key]*radians
      const a=this.angles[key]
      this.angles[key]=Number.isFinite(this.when)?a+MathUtils.clamp(target-a,-step,step):target
      if(Math.abs(this.angles[key]-target)>.001)this.moving=true
    }
    this.when=frame.when
    for(const bank of this.pivots){
      bank.rotation.x=this.angles[bank.name.startsWith('PORT')?'P1':'S1']
    }
  }
}
