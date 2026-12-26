import {Box3,Matrix4,Plane,Vector3,type Camera,type PerspectiveCamera,type Sphere} from 'three'

// Unbroken cylindrical belts in station.glb. Each lies between two
// coaxial cylinders. The asset test checks the radial bounds and closed
// loops of triangles across the whole belt, including the long lab walls.
// Keep the ports, tapered ends and the JEM hatch out of these intervals.
export const belts=[
  {name:'USLab',axis:0,center:[0,-4.849,.007],low:-1.79,high:5.84},
  {name:'PMM',axis:0,center:[0,-4.856,-6.638],low:-1.41,high:3.23},
  {name:'Columbus',axis:2,center:[10.956,-4.851,0],low:2.82,high:7.91},
  {name:'JEM_PM',axis:2,center:[10.957,-4.849,0],low:-8.36,high:-3.76},
  {name:'JEM_PS',axis:1,center:[10.959,0,-9.955],low:-2.21,high:.34},
  {name:'Airlock',axis:2,center:[-4.445,-4.851,0],low:2.66,high:4.24},
] as const
export const inner=2.14,outer=2.38

const axis=new Vector3(),across=new Vector3(),forward=new Vector3()
const inverse=new Matrix4(),vertex=new Vector3(),extent=new Box3()
const corners=[new Vector3(),new Vector3(),new Vector3(),new Vector3()]

class Cover {
  planes=Array.from({length:5},()=>new Plane())
  count=0

  // Project the inscribed rectangle from the eye. If a side already
  // contains the entire frustum, we can ignore that side for boxes that
  // protrude offscreen. A rectangle filling the view needs just one test.
  side(eye:Vector3,side:Vector3,distance:number,offset:number){
    const plane=this.planes[this.count]
    const normal=plane.normal.copy(forward).multiplyScalar(offset).addScaledVector(side,distance)
    let count=0
    for(const ray of corners)if(normal.dot(ray)>0)count++
    if(count===0)return false
    if(count<4){
      plane.constant=-normal.dot(eye)
      this.count++
    }
    return true
  }
  contains(box:Box3){
    const {min,max}=box
    for(let i=0;i<this.count;i++){
      const {normal:{x,y,z},constant}=this.planes[i]
      if(x*(x<0?max.x:min.x)+y*(y<0?max.y:min.y)+z*(z<0?max.z:min.z)+constant<=0)return false
    }
    return true
  }
}

// Only use this for the colour view of the fixed station. All casters,
// rigid transforms, handrail cuts and collision surfaces stay intact.
export class ShellOcclusion {
  private covers=belts.map(()=>new Cover())
  private count=0
  private limit=new Box3()
  view(camera:Camera,projection:Matrix4,eye:Vector3){
    const {near,isPerspectiveCamera}=camera as PerspectiveCamera
    if(!isPerspectiveCamera)return
    const p=camera.projectionMatrix.elements
    // Even the corners of the near plane must be outside the hull.
    const clearance=outer+.01+near*Math.hypot(1,(1+Math.abs(p[8]))/p[0],(1+Math.abs(p[9]))/p[5])
    this.count=0
    this.limit.min.setScalar(-Infinity)
    this.limit.max.setScalar(Infinity)
    let computed=false
    for(const belt of belts){
      const z=eye.getComponent(belt.axis)
      forward.fromArray(belt.center).sub(eye).setComponent(belt.axis,0)
      const r=forward.length()
      if(r<=clearance||r>32)continue
      // Tangent points of the inner cylinder form the two long edges.
      // The segment from the eye to this rectangle MUST cross the shell.
      // For eyes beyond an end, trim it until even the earliest possible
      // entry into the outer cylinder occurs between the ends.
      const distance=r-inner*inner/r
      const width=inner*Math.sqrt(distance/r)
      const t=(r-outer)/distance
      const low=(belt.low-z)/(z<belt.low?t:1),high=(belt.high-z)/(z>belt.high?t:1)
      if(low>=high)continue
      if(!computed){
        computed=true
        inverse.copy(projection).invert()
        for(let i=0;i<4;i++)corners[i].set(i&1?1.01:-1.01,i&2?1.01:-1.01,0)
          .applyMatrix4(inverse).transformDirection(camera.matrixWorld)
      }
      axis.setScalar(0).setComponent(belt.axis,1)
      forward.multiplyScalar(1/r)
      across.crossVectors(forward,axis)
      const cover=this.covers[this.count]
      cover.count=1
      cover.planes[0].set(forward,-forward.dot(eye)-distance)
      if(cover.side(eye,axis,distance,-low)&&cover.side(eye,axis,-distance,high)
        &&cover.side(eye,across,distance,width)&&cover.side(eye,across,-distance,width)){
        this.count++
        if(cover.count===1){
          // The wall fills the view. A large box can straddle the side
          // of the frustum and the wall plane without reaching the small
          // visible space between them.
          extent.set(eye,eye)
          for(const ray of corners)extent.expandByPoint(vertex.copy(eye).addScaledVector(ray,distance/forward.dot(ray)))
          this.limit.intersect(extent)
        }
      }
    }
    return this.count?this:undefined
  }
  outside(sphere:Sphere){
    return !this.limit.intersectsSphere(sphere)
  }
  hidden(box:Box3){
    if(!this.limit.intersectsBox(box))return true
    for(let i=0;i<this.count;i++)if(this.covers[i].contains(box))return true
    return false
  }
}
