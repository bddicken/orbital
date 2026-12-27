import {Box3,Matrix4,Mesh,RedFormat,Vector3,type DirectionalLight} from 'three'
import type {Canadarm} from './canadarm'

// A few millimetres of wrist travel can change the shadow of the arm,
// but not the projection of the entire truss. Keep the previous camera
// and redraw every caster in the union of the two silhouettes. Including
// the old silhouette restores any surface uncovered by the movement.
export class ArmShadow {
  private parts:Mesh[]=[]
  private feet=new Vector3(Infinity,0,0)
  private swivel=0
  private last=new Box3()
  private current=new Box3()
  private box=new Box3()
  private matrix=new Matrix4()
  private partial=false

  constructor(private sun:DirectionalLight,private arm:Canadarm){
    const shadow=sun.shadow
    const update=shadow.updateMatrices.bind(shadow)
    shadow.updateMatrices=light=>{
      const {map,camera}=shadow
      const rows=shadow.getFrameExtents().y
      const height=(map?.height??0)/rows,base=shadow.getViewport(0).y*height
      if(this.partial&&map){
        const area=this.last.union(this.project())
        const x=Math.max(0,Math.floor(area.min.x*map.width)-2)
        const y=Math.max(0,Math.floor(area.min.y*height)-2)
        const w=Math.min(map.width,Math.ceil(area.max.x*map.width)+2)-x
        const h=Math.min(height,Math.ceil(area.max.y*height)+2)-y
        // WebGLShadowMap binds the target just before clearing it. Keep
        // the full viewport and texel phase, scissor the clear and draw.
        map.scissor.set(x,y+base,w,h)
        map.scissorTest=true
        // Allow for independently rotating panels whose recorded pose is
        // a few centimetres from the one used in Three's sphere test.
        const crop=this.matrix.set(
          map.width/(w+8),0,0,(map.width-2*x-w)/(w+8),
          0,height/(h+8),0,(height-2*y-h)/(h+8),
          0,0,1,0,
          0,0,0,1,
        ).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse)
        shadow.getFrustum().setFromProjectionMatrix(crop,camera.coordinateSystem,camera.reversedDepth)
      }else{
        if(map){
          // Only the depth is sampled. A single colour channel is enough
          // for the attachment that Three creates alongside it.
          map.texture.format=RedFormat
          map.viewport.set(0,base,map.width,height)
          map.scissorTest=rows>1
          map.scissor.set(0,base,map.width,height)
        }
        update(light)
        this.project()
      }
      this.last.copy(this.current)
      this.feet.copy(arm.feet)
      this.swivel=arm.swivel
    }
  }
  install(){
    this.arm.mount.traverse(o=>{
      if(!(o instanceof Mesh)||!o.castShadow)return
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
      this.parts.push(o)
    })
  }
  private project(){
    this.current.makeEmpty()
    for(const part of this.parts){
      this.matrix.multiplyMatrices(this.sun.shadow.matrix,part.matrixWorld)
      this.current.union(this.box.copy(part.geometry.boundingBox!).applyMatrix4(this.matrix))
    }
    return this.current
  }
  // Called with current world transforms, after port and sunlight
  // invalidations. A window-clipped map always needs its own frustum.
  view(complete:boolean){
    const {sun,arm}=this,shadow=sun.shadow
    this.partial=false
    if(!shadow.needsUpdate&&sun.intensity>0&&(
      this.feet.distanceToSquared(arm.feet)>.012**2||Math.abs(this.swivel-arm.swivel)>.02)){
      this.partial=complete&&!!shadow.map&&!this.last.isEmpty()
      shadow.needsUpdate=true
    }
    return this.partial
  }
}
