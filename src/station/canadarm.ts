import {Group,Matrix4,Quaternion,Vector3,type Object3D} from 'three'

// IGOAL SSRMS_Base, SHR / SHY / SHP, ELP and WRP / WRY / WRR in the
// station frame, in metres. The three pitch axes are parallel. The short
// doglegs are significant, particularly when the booms fold together.
function frame(name:string,x:number,y:number,z:number,u:number,v:number,w:number) {
  return {name,pivot:new Vector3(x,y,z),axis:new Vector3(u,v,w).normalize()}
}
export const armature=[
  frame('Grapple',7.5862943,-7.1961259,-.3957472,-.0016053,.9871666,.1596855),
  frame('Shoulder roll',7.5884765,-8.5375874,-.6127427,-.0016045,.9871667,.159685),
  frame('Shoulder yaw',8.2878486,-8.5471621,-.5465336,.9954564,-.0136287,.0942386),
  frame('Shoulder pitch',8.2962991,-9.0909939,-.7143907,-.0148365,.9554157,.2948909),
  frame('Elbow pitch',2.2811527,-10.7445413,2.7296073,-.0148365,.9554157,.2948909),
  frame('Wrist pitch',9.3292082,-11.4812225,3.5407151,-.0148365,.9554157,.2948909),
  frame('Wrist yaw',10.0248222,-11.5002784,3.6374494,-.9901043,.0271224,-.1376876),
  frame('Wrist roll',9.9840612,-11.5861591,3.9136458,.139547,.2940155,-.9455588),
]

function grapple(origin:Vector3,normal:Vector3,up:Vector3){
  const right=up.clone().cross(normal).normalize()
  return new Matrix4().makeBasis(right,normal.clone().cross(right),normal).setPosition(origin)
}
// The two ends are identical. The face of a Latching End Effector is at
// z=1.064 in this frame, the worksite socket is along the +Y side.
export const baseFrame=grapple(armature[0].pivot.clone().addScaledVector(armature[0].axis,-1.064),
  armature[0].axis,new Vector3(-.9999,.0095,-.011))
export const wristFrame=grapple(armature[7].pivot,armature[7].axis.clone().negate(),
  new Vector3(.7818,.5533,.2874))
export const footFrame=new Matrix4().makeRotationY(1.088).setPosition(0,1.044,.779)
export const shoulderSpan=7.11

export class Canadarm {
  readonly mount=new Group()
  readonly links:Group[]=[]
  readonly wrist=new Matrix4()
  readonly platform=new Matrix4()
  readonly orientation=new Quaternion()
  readonly feet=new Vector3()
  private neutral=new Matrix4()
  readonly plate=new Group()
  get swivel(){return this.plate.rotation.y}
  constructor(){
    for(const [index,{pivot,name}] of armature.entries()){
      const joint=new Group()
      joint.name=name
      joint.position.copy(pivot)
      if(index)joint.position.sub(armature[index-1].pivot)
      this.links.push(joint)
      const parent=index?this.links[index-1]:this.mount
      parent.add(joint)
    }
    const p=armature[7].pivot
    this.neutral.makeTranslation(-p.x,-p.y,-p.z).multiply(wristFrame)
    const bearing=new Group()
    bearing.matrixAutoUpdate=false
    bearing.matrix.copy(this.neutral).multiply(footFrame)
    bearing.add(this.plate)
    this.links[7].add(bearing)
    this.update()
  }
  install(hardware:Object3D) {
    for(const [i,link] of this.links.entries()){
      const piece=hardware.children.find(o=>o.userData.part===link.name)
      if(!piece)throw new Error('Missing robotic arm assembly '+link.name)
      piece.position.sub(armature[i].pivot)
      link.add(piece)
    }
    const restraint=hardware.children.find(o=>o.userData.part==='Boot plate')
    if(!restraint)throw new Error('Missing foot restraint')
    restraint.applyMatrix4(wristFrame.clone().multiply(footFrame).invert())
    this.plate.add(restraint)
    hardware.add(this.mount)
    this.update()
  }
  pose(radians:readonly number[]){
    for(let i=1;i<this.links.length;i++)
      this.links[i].quaternion.setFromAxisAngle(armature[i].axis,radians[i-1])
    this.update()
  }
  turnTo(yaw:number){
    this.plate.rotation.y=yaw
    this.plate.updateWorldMatrix(false,true)
    this.updatePlatform()
  }
  private update(){
    this.mount.updateWorldMatrix(true,true)
    this.wrist.multiplyMatrices(this.links[7].matrixWorld,this.neutral)
    this.updatePlatform()
  }
  private updatePlatform(){
    this.platform.copy(this.plate.matrixWorld)
    this.orientation.setFromRotationMatrix(this.platform)
    this.feet.setFromMatrixPosition(this.platform)
  }
}
