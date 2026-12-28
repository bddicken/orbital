import {MathUtils} from 'three'
import {deckWindows,modules} from './layout'

// No. 9 has a protective lid inside the well. The glass underneath
// stays fixed. Distances are from the deck and from the optical axis.
export const serviceLid={
  seat:-.246,pin:.339,lift:.0325,radius:.2985,seal:.295,lip:.024,arc:2.13,
  catchX:.205,catchY:-.289,
}
const {catchX,catchY,seat,lift}=serviceLid
// The deck looks into the room, so its horizontal axis is -room X.
export const serviceCatch=modules.zvezda.world(-catchX,seat+lift-modules.zvezda.radius,
  deckWindows.zvezda!.offset+catchY)

// Fast has two vertex samples. The 16 traced poses on the felt show
// that the lid clears almost all of it in the first 40% of the swing.
export function serviceBacking(closed:number){
  return MathUtils.smoothstep(closed,0,.4)
}

// Fallback without an angular light table. Project the circular lid
// onto the glass along the window normal. For each chord of the pane,
// the projected near edge of the lid divides light from shadow.
export function serviceOpening(closed:number){
  const {radius:r}=deckWindows.zvezda!
  const {pin,arc,seal:radius,lip}=serviceLid
  const theta=arc*(1-closed),c=Math.cos(theta)
  if(c<=0)return 1
  const center=pin*(1-c)-lip*Math.sin(theta)
  if(center-radius*c>=r)return 1
  if(center-radius*c<=-r)return 0
  let open=0,area=0
  const n=48
  for(let i=0;i<n;i++){
    const x=r*(i+.5)/n
    const h=Math.sqrt(r*r-x*x)
    const edge=center-c*Math.sqrt(radius*radius-x*x)
    open+=Math.max(0,Math.min(2*h,edge+h))
    area+=2*h
  }
  return open/area
}

export class ServiceCover {
  closed=0
  revision=0
  private open=1
  move(closed:number){
    if(this.closed===closed)return
    this.closed=closed
    this.open=serviceOpening(closed)
    this.revision++
  }
  transmission(){return this.open}
}
