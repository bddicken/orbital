import {MathUtils} from 'three'
import {V,tau,type Fixture,type XYZ} from './machine'

// Rounded edges on the flat-sided rails visible in ISS028-E-020930
// and ISS030-E-078391. Distances run along the centreline, not its chord.
export interface Run {
  length:number
  point:(distance:number)=>XYZ
  outward:XYZ
}
const alloy=0x766650,band=0xe5e1d4
export function rail(b:Fixture,run:Run,marks:number[],width=.0254,depth=width){
  const {length,point}=run,up=V(run.outward)
  const shoulder=.0027
  const profile=Array.from({length:12},(_,i)=>{
    const quadrant=Math.floor(i/3),a=(quadrant+(i%3)/2)*tau/4
    return [(width*.5-shoulder)*(quadrant===0||quadrant===3?1:-1)+shoulder*Math.cos(a),
      (depth*.5-shoulder)*(quadrant<2?1:-1)+shoulder*Math.sin(a)]
  })
  const stations=[0,length]
  for(const d of marks)stations.push(d-.024,d+.024)
  stations.sort((a,d)=>a-d)
  const cuts=[0]
  for(let i=1;i<stations.length;i++){
    const a=stations[i-1],d=stations[i],n=Math.ceil((d-a)/.036)
    for(let j=1;j<=n;j++)cuts.push(MathUtils.lerp(a,d,j/n))
  }
  const rows=cuts.map(d=>{
    const at=V(point(d))
    const tangent=V(point(Math.min(d+.001,length))).sub(V(point(Math.max(d-.001,0)))).normalize()
    const x=up.clone().cross(tangent).normalize()
    const y=tangent.clone().cross(x)
    return profile.map(([u,v])=>at.clone().addScaledVector(x,u).addScaledVector(y,v).toArray())
  })
  b.loft(rows,i=>marks.some(d=>Math.abs((cuts[i]+cuts[i+1])*.5-d)<.024)?band:alloy,
    color=>color===band?'paint':'anodized')
}

export function hold(b:Fixture,{point}:Run,from:number,to:number){
  // Keep one station at midspan, and limit the chord error to a fraction
  // of a millimetre even on the short curves of the airlock rails.
  const n=2*Math.ceil((to-from)/.076)
  b.gripPath(Array.from({length:n+1},(_,i)=>point(MathUtils.lerp(from,to,i/n))))
}
