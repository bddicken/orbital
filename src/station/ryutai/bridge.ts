// Marangoni surface cell, representative MEIS-3 geometry (mm).
// A bridge pinned between matching discs in zero gravity has constant
// mean curvature. In units of disc radius, q'' = (1+q'²)(1/q - C√(1+q'²)).
// Shooting from q'(0)=0 with q(1)=1 and integral[0..1] q² dx = 0.95
// gives C=0.95500413. This even polynomial fits q to within 3e-10.
import cell from './cell.json'
export const {discRadius,spacing,volumeFraction}=cell
const [a,b,c,d,e]=cell.profile
export function surface(axial:number){
  const t=axial*axial
  const reduction=a+t*(b+t*(c+t*(d+t*e)))
  return 1-(1-t)*reduction
}
