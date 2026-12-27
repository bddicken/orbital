import {MathUtils,Vector3,type Quaternion} from 'three'

// Dimensions of one quadrant of the extruded EVA handhold, in mm. This
// outline supplies both the rendered shaft and the glove's contact surface.
export const quarter=[
  [0,5.2],[9.9,5.2],[11.1,5.38],[12.1,6.3],[12.46,7.84],[12.84,8.97],
  [13.62,9.63],[14.72,9.94],[16.78,9.94],[17.93,9.71],[18.75,9.06],
  [19,8.21],[18.81,7.03],[17.72,5.28],[16.89,3.03],[16.57,0],
]

// Clockwise looking down the shaft, in metres. Omit each quadrant's
// final point so there is just one normal at a join.
export const railOutline=[[1,1],[1,-1],[-1,-1],[-1,1]].flatMap(([x,y])=>{
  const edge=x===y?quarter:[...quarter].reverse()
  return edge.slice(0,-1).map(([w,h])=>[w*.001*x,h*.001*y])
})

// A span is the original millimetre array on its rotating bank. Using it
// as the key lets the render and flight systems load in either order.
export interface RailSection {wide:Vector3;width:number;depth:number}
export const sections=new WeakMap<number[],RailSection>()

export const palmToBar=new Vector3(0,.0432,.0945)
export const padTravel=.008
const axis=new Vector3()

// Half a turn spans the whole aperture because the bar is symmetric.
// Interpolate the measured inner radius of the glove under each lip.
function inner(radii:number[],angle:number){
  const n=radii.length
  const v=MathUtils.euclideanModulo(angle,Math.PI)*n/Math.PI
  const i=Math.floor(v)
  return MathUtils.lerp(radii[i%n],radii[(i+1)%n],v-i)*.00001
}

export class GripFit {
  private lips:{angle:number;radius:number}[]=[]
  constructor(readonly section:RailSection){
    for(const [y,z] of quarter.slice(6)){
      const a=y*section.width/19,b=z*section.depth/10
      this.lips.push({angle:Math.atan2(b,a),radius:Math.hypot(a,b)})
    }
  }
  pressure(radii:number[],wide:Vector3,worldToHand:Quaternion){
    if(!radii.length)return 0
    axis.copy(wide).applyQuaternion(worldToHand)
    const angle=Math.atan2(axis.z,axis.y)
    let offset=-padTravel
    for(const lip of this.lips){
      const opening=Math.min(inner(radii,angle+lip.angle),inner(radii,angle-lip.angle))
      offset=Math.max(offset,lip.radius-opening)
    }
    return MathUtils.clamp((offset+.0001)/padTravel,-1,1)
  }
}
