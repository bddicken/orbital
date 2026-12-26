import {Matrix3,Vector2,Vector3} from 'three'
import type {OrbitFrame} from '../orbit'

const delta=new Vector3(),corner=new Vector3()
const rotation=new Matrix3()
const polar2=1.00336409**2
const cloudRadius=6378.137+4

// A saved Earth image has two reference frames. Map distant directions
// by the rotation of the star field. Map terrain and clouds by a ray to
// a low shell on the moving ellipsoid, including the new eye position.
// Always project from the last full sample. Never filter a filtered image.
export class SkyView {
  readonly stars=new Matrix3()
  readonly ground=new Matrix3()
  readonly offset=new Vector3()
  readonly eye=new Vector3()
  readonly axis=new Vector3()
  readonly angle=new Vector2()
  readonly shift=new Vector2()
  clearance=0
  private frame?:OrbitFrame
  private lens=new Matrix3()
  private fromEarth=new Matrix3()
  private fromStars=new Matrix3()

  reset(){this.frame=undefined}

  save(frame:OrbitFrame,camera:Matrix3,angle:Vector2,shift?:Vector2){
    this.frame=frame
    this.lens.copy(camera).transpose()
    this.fromEarth.copy(frame.worldToEarth).transpose().premultiply(this.lens)
    this.fromStars.copy(frame.worldToStars).transpose().premultiply(this.lens)
    this.angle.copy(angle)
    if(shift)this.shift.copy(shift)
    else this.shift.set(0,0)
    this.align(frame)
  }

  /** Update the mapping from the present instant to the saved image. */
  align(frame:OrbitFrame){
    this.stars.multiplyMatrices(this.fromStars,frame.worldToStars)
    this.ground.multiplyMatrices(this.fromEarth,frame.worldToEarth)
    this.offset.subVectors(frame.position,this.frame!.position).applyMatrix3(this.fromEarth)
    rotation.copy(frame.worldToEarth).transpose()
    this.axis.set(0,0,1).applyMatrix3(rotation)
    this.eye.copy(frame.position)
    this.eye.z*=polar2
    this.clearance=this.eye.dot(frame.position)-cloudRadius**2
    this.eye.applyMatrix3(rotation)
  }

  /** Whether the saved image still contains this view. `lead` asks the
   * same question for a moment that many milliseconds further on. */
  covers(frame:OrbitFrame,camera:Matrix3,angle:Vector2,center?:Vector2,lead=0,age=180){
    const previous=this.frame
    if(!previous||previous.epoch!==frame.epoch||previous.source!==frame.source)return false
    if(Math.abs(frame.when-previous.when)+lead>age)return false
    const distance=delta.subVectors(frame.position,previous.position).length()+frame.speed*lead*.001
    if(distance>age/120)return false
    // A conservative angular margin covers orbital translation, the
    // moving sky and the reconstruction filter, even in a long lens.
    const margin=.002+distance/356
    rotation.multiplyMatrices(this.lens,camera)
    for(let y=-1;y<=1;y+=2)for(let x=-1;x<=1;x+=2){
      const ray=corner.set(x*angle.x+(center?.x??0),y*angle.y+(center?.y??0),-1).applyMatrix3(rotation)
      const slack=ray.length()*margin
      if(Math.abs(ray.x+ray.z*this.shift.x)+slack>(-ray.z-slack)*this.angle.x||
         Math.abs(ray.y+ray.z*this.shift.y)+slack>(-ray.z-slack)*this.angle.y)return false
    }
    return true
  }

  reuse(frame:OrbitFrame,camera:Matrix3,angle:Vector2,center?:Vector2){
    if(!this.covers(frame,camera,angle,center))return false
    this.align(frame)
    return true
  }
}
