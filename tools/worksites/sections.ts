import {Quaternion,type Curve,type Vector3} from 'three'
import {X,Y} from './machine'

// Retain exact samples at attachments and at the junctions between
// curves. Add a ring wherever a chord cuts more than 0.4 mm off a bend.
// Measure distances in space, since a spline's parameter need not be
// proportional to the distance travelled.
export function cableSections(path:Curve<Vector3>,knots:number[]){
  const cuts=[...new Set([0,...knots,1])].sort((a,b)=>a-b)
  const times=[0]
  const divide=(a:number,b:number)=>{
    const mid=(a+b)/2
    const chord=path.getPoint(a).lerp(path.getPoint(b),.5)
    if((b-a)>1e-6&&(path.getPoint(a).distanceTo(path.getPoint(b))>.064||chord.distanceTo(path.getPoint(mid))>.0004||
      path.getTangent(a).dot(path.getTangent(b))<.987)){
      divide(a,mid)
      divide(mid,b)
    }else times.push(b)
  }
  for(let i=1;i<cuts.length;i++)divide(cuts[i-1],cuts[i])
  // Parallel transport the longitudinal seam through the bends.
  const spin=new Quaternion()
  const tangent=path.getTangent(0)
  const normal=(Math.abs(tangent.x)>.99?Y:X).clone().projectOnPlane(tangent).normalize()
  return times.map(t=>{
    const axis=path.getTangent(t)
    normal.applyQuaternion(spin.setFromUnitVectors(tangent,axis))
    tangent.copy(axis)
    return {t,axis,at:path.getPoint(t),x:normal.clone(),y:axis.clone().cross(normal)}
  })
}
