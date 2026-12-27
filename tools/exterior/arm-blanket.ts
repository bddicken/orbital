import {TAU,type Build,type XYZ,type Paint} from '../interior/mesh'

export const ring=(a:number,r:number,z:number):XYZ=>[r*Math.cos(a),r*Math.sin(a),z]

// Crinkles come from tension in the blanket, not a changing bump map.
// A pair of diagonal waves models the compression around tie-down seams.
export function wrinkle(a:number,z:number,seed:number){
  const t=z*19.24+seed
  const m=2*a+1.5*Math.sin(3*a+seed)
  const fold=.5+.5*Math.sin(6*a+t+Math.sin(5*a-.23*t))
  return .0034*Math.cos(4*a+seed-.48*t)+.0032*Math.sin(m-1.6*t)
    +.0016*Math.sin(11*a-.32*t+Math.cos(14*a+t))-.0049*fold**8
}

export function blanket(b:Build,profile:number[][],color:Paint,seed=0,n=32){
  const rows=profile.map(([z,r,k=1])=>Array.from({length:n},(_,j)=>{
    const a=j*TAU/n
    return ring(a,r+k*wrinkle(a,z,seed),z+k*.004*Math.sin(a*4+seed))
  }))
  b.loft(rows,color)
}
