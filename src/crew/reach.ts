import {MathUtils,Matrix4,Quaternion,Vector3} from 'three'

const basis=new Matrix4()
const aimed=new Vector3(),other=new Vector3(),perp=new Vector3(),plane=new Vector3(),side=new Vector3()
const direction=new Vector3()

// This frame makes the vector from shoulder to elbow its first axis and
// the hinge axis its third. The two arm segments share the same hinge.
function alignment(along:Vector3,axis:Vector3,result:Quaternion){
  aimed.copy(along).normalize()
  other.crossVectors(axis,aimed).normalize()
  perp.crossVectors(aimed,other)
  return result.setFromRotationMatrix(basis.makeBasis(aimed,other,perp))
}

/**
 * Analytic hinge chain in its parent's coordinates. An elbow or knee is
 * always on the intersection circle of spheres about its two end points.
 * The pole chooses a point on that circle, independently of wrist roll.
 */
export class Reach {
  readonly upper=new Quaternion()
  readonly lower=new Quaternion()
  readonly middle=new Vector3()
  readonly end=new Vector3()
  readonly firstLength:number
  readonly lastLength:number
  readonly axis=new Vector3()
  private inverseUpper=new Quaternion()
  private inverseLower=new Quaternion()

  constructor(first:Vector3,last:Vector3,bend?:Vector3){
    this.firstLength=first.length()
    this.lastLength=last.length()
    this.axis.copy(last).normalize()
    if(bend)plane.copy(bend)
    else plane.crossVectors(first,last)
    if(plane.lengthSq()<1e-10)throw Error('Missing hinge direction')
    plane.normalize()
    alignment(first,plane,this.inverseUpper).invert()
    alignment(last,plane,this.inverseLower).invert()
  }

  solve(target:Vector3,pole:Vector3){
    const a=this.firstLength,b=this.lastLength
    const length=target.length()
    const d=MathUtils.clamp(length,Math.abs(a-b)+.0004,a+b-.00012)
    if(length>1e-5)direction.copy(target).divideScalar(length)
    else direction.set(0,0,1)
    plane.crossVectors(pole,direction)
    if(plane.lengthSq()<1e-8){
      if(Math.abs(direction.y)<.98)plane.set(0,1,0)
      else plane.set(1,0,0)
      plane.cross(direction)
    }
    plane.normalize()
    side.crossVectors(direction,plane)
    const longitudinal=(a*a+d*d-b*b)/(2*d)
    const perpendicular=Math.sqrt(Math.max(0,a*a-longitudinal**2))
    this.middle.copy(direction).multiplyScalar(longitudinal).addScaledVector(side,perpendicular)
    this.end.copy(direction).multiplyScalar(d)
    alignment(this.middle,plane,this.upper).multiply(this.inverseUpper)
    alignment(side.subVectors(this.end,this.middle),plane,this.lower).multiply(this.inverseLower)
    return this
  }
}

