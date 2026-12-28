import {Matrix4,PerspectiveCamera,Vector3,type Camera,type Mesh} from 'three'

const eye=new Vector3(),point=new Vector3(),basis=new Matrix4()

// Both plates are rigid. Their sides run around the cuff and along
// the glove (+Z toward the wrist disconnect).
// Measure the actual compressed asset, including its dequantization.
export class MirrorLens extends PerspectiveCamera {
  readonly center=new Vector3()
  readonly across=new Vector3()
  readonly vertical=new Vector3()
  readonly normal=new Vector3()
  private origin=new Vector3()
  private face=new Vector3()
  private along=new Vector3()
  private width=0
  private height=0
  constructor(readonly glass:Mesh){
    super(50,1,.1,180)
    this.layers.enable(1)
    const g=glass.geometry
    if(!g.boundingBox)g.computeBoundingBox()
    g.boundingBox!.getCenter(this.origin)
    this.face.fromBufferAttribute(g.attributes.normal,0).normalize()
    this.along.set(0,0,1).projectOnPlane(this.face).normalize()
    this.across.crossVectors(this.face,this.along)
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      point.fromBufferAttribute(p,i).sub(this.origin)
      this.width=Math.max(this.width,Math.abs(point.dot(this.across)))
      this.height=Math.max(this.height,Math.abs(point.dot(this.along)))
    }
  }

  // Compute the visible area of the projected plate, including views
  // where a narrow strip of the cuff just grazes the frame.
  private area(camera:Camera,w:number,h:number){
    let left=1,right=-1,bottom=1,top=-1
    for(let i=0;i<4;i++){
      point.copy(this.center).addScaledVector(this.across,i&1?w:-w).addScaledVector(this.vertical,i&2?h:-h)
      point.applyMatrix4(camera.matrixWorldInverse)
      if(point.z>=0)continue
      point.applyMatrix4(camera.projectionMatrix)
      left=Math.min(left,point.x)
      right=Math.max(right,point.x)
      top=Math.max(top,point.y)
      bottom=Math.min(bottom,point.y)
    }
    const x=Math.min(1,right)-Math.max(-1,left),y=Math.min(1,top)-Math.max(-1,bottom)
    return x>0&&y>0?x*y*camera.projectionMatrix.elements[5]/camera.projectionMatrix.elements[0]:0
  }

  // Reflect the eye across the glass. The glass itself is the near
  // plane, keeping the back of the glove out of the reflection.
  aim(camera:Camera,height:number){
    const {glass,center,across,vertical,normal}=this
    const frame=glass.matrixWorld
    center.copy(this.origin).applyMatrix4(frame)
    normal.copy(this.face).transformDirection(frame)
    eye.subVectors(camera.position,center)
    const h=normal.dot(eye)
    if(h<.016)return 0
    vertical.copy(this.along).transformDirection(frame)
    across.crossVectors(normal,vertical)
    const scale=frame.getMaxScaleOnAxis()
    const w=this.width*scale,v=this.height*scale
    const area=this.area(camera,w,v)
    if(!area||Math.min(w,v)<.001)return 0
    this.position.copy(camera.position).addScaledVector(normal,-2*h)
    this.quaternion.setFromRotationMatrix(basis.makeBasis(across,vertical,point.copy(normal).negate()))
    this.updateMatrixWorld()
    const x=-eye.dot(across),y=-eye.dot(vertical)
    this.near=h
    this.projectionMatrix.makePerspective(x-w,x+w,y+v,y-v,h,this.far)
    this.projectionMatrixInverse.copy(this.projectionMatrix).invert()
    across.divideScalar(2*w)
    vertical.divideScalar(2*v)
    return .5*height*Math.sqrt(area)
  }
}
