import {Line3,Quaternion,Vector3,type Curve} from 'three'
import {X,Y} from './machine'

// Retain exact samples at attachments and at the junctions between
// curves. Add a ring wherever a chord cuts more than 0.4 mm off a bend.
// Measure distances in space, since a spline's parameter need not be
// proportional to the distance travelled.
export function cableSections(path:Curve<Vector3>,knots:number[],constantProfileSpan?:number){
  const cuts=[...new Set([0,...knots,1])].sort((a,b)=>a-b)
  const times=[0]
  const line=new Line3(),chord=new Vector3()
  const offLine=(t:number)=>{
    const p=path.getPoint(t)
    return line.closestPointToPoint(p,true,chord).distanceToSquared(p)>.00038**2
  }
  const divide=(a:number,b:number)=>{
    const t=(a+b)/2
    line.set(path.getPoint(a),path.getPoint(b))
    // A plain wire can span a straight length even if the spline speed
    // varies. A shaped jacket also needs even sampling along its folds.
    // Sample both quarters to catch the two lobes of an S bend.
    const bend=constantProfileSpan?offLine(t)||offLine((a+t)/2)||offLine((t+b)/2):
      line.at(.5,chord).distanceTo(path.getPoint(t))>.0004
    if((b-a)>1e-6&&(line.distance()>(constantProfileSpan??.064)||bend||
      path.getTangent(a).dot(path.getTangent(b))<.987)){
      divide(a,t)
      divide(t,b)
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
