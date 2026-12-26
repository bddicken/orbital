import {Box3,Frustum,Matrix4,Vector3,type Mesh,type PerspectiveCamera} from 'three'
import type {Hull} from '../flight/collision'
import type {Passage} from './layout'

const projection=new Matrix4(),direction=new Vector3()
const center=new Vector3(),width=new Vector3(),height=new Vector3()
const corners=[[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]]
const points=[[0,0],...corners,[0,-.5],[0,.5],[-.5,0],[.5,0]]

// Project all four corners onto the hatch plane. Only reject a panel
// when that entire rectangle misses the opening, including its trim.
// When the eye or a corner crosses the plane, keep the feed live.
const bounds=new Box3(),offset=new Vector3()
function misses(eye:Vector3,rim:Vector3,hatch:Passage){
  const depth=offset.subVectors(rim,eye).dot(hatch.direction)
  bounds.makeEmpty()
  for(const [x,y] of corners){
    direction.subVectors(center,eye).addScaledVector(width,x).addScaledVector(height,y)
    const t=depth/direction.dot(hatch.direction)
    if(!(t>0&&t<1))return false
    bounds.expandByPoint(direction.multiplyScalar(t).sub(offset))
  }
  // The passage cross sections align with the station's axes.
  const {min,max}=bounds
  return Math.max(min.x,min.y,min.z,-max.x,-max.y,-max.z)>hatch.radius+.045
}

// A tiny display can require a second render of the station and Earth.
// Limit feed updates only. The panel and its last image stay in the scene.
export class ScreenView {
  private frustum=new Frustum()
  private samples=new WeakMap<Mesh,{eye:Vector3;at:number;visible:boolean}>()

  update(camera:PerspectiveCamera){
    this.frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),
      camera.coordinateSystem,camera.reversedDepth)
  }
  visible(panel:Mesh,eye:Vector3,hull:Hull|undefined,now:number,hatch?:Passage){
    // Each panel is a unit plane scaled to its actual width and height.
    // Check the whole rectangle so it stays live at the edge of the view.
    center.setFromMatrixPosition(panel.matrixWorld)
    width.setFromMatrixColumn(panel.matrixWorld,0)
    height.setFromMatrixColumn(panel.matrixWorld,1)
    for(const plane of this.frustum.planes){
      const d=plane.distanceToPoint(center)
      if(d<0&&-2*d>Math.abs(plane.normal.dot(width))+Math.abs(plane.normal.dot(height)))return false
    }
    if(hatch&&(misses(eye,hatch.a,hatch)||misses(eye,hatch.b,hatch)))return false
    if(!hull||eye.distanceToSquared(center)<1.5**2)return true
    // Turning in place doesn't change the line of sight. Recheck on
    // movement and periodically for moving doors and workstation hardware.
    let sample=this.samples.get(panel)
    if(!sample){
      sample={eye:new Vector3(),at:-Infinity,visible:false}
      this.samples.set(panel,sample)
    }
    const travel=sample.visible?.21:.032
    if(now-sample.at<360&&sample.eye.distanceToSquared(eye)<travel**2)return sample.visible
    sample.eye.copy(eye)
    sample.at=now
    sample.visible=this.exposed(panel,eye,hull)
    return sample.visible
  }
  private exposed(panel:Mesh,eye:Vector3,hull:Hull){
    // Block only when all nine sightlines hit a nearby layer of opaque
    // hardware. Leave a gap at the screen itself for its recessed bezel.
    let depth=0
    for(const [x,y] of points){
      direction.set(x,y,0).applyMatrix4(panel.matrixWorld).sub(eye)
      const distance=direction.length()
      const hit=hull.contact(eye,direction.divideScalar(distance),distance-.04)
      if(!hit||Array.isArray(hit.mesh.material)||hit.mesh.material.transparent)return true
      const d=hit.point.distanceTo(eye)
      if(!depth)depth=d
      else if(Math.abs(depth-d)>.18)return true
    }
    return false
  }
}
