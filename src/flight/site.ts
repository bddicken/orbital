import {MathUtils,Matrix4,Quaternion,Vector3,type Mesh,type PerspectiveCamera} from 'three'
import {accessible,modules} from '../station/layout'
import {identify,type Component} from '../station/components'
import {requiresSupport,type Contact} from './collision'
import type {Pilot} from './pilot'

const normalUp = new Vector3(0,1,0)
type Arrival = {eye:Vector3; attitude:Quaternion; hook:Contact}

// The original ray can be recovered even after a change of time. The
// surface point, its normal and both view axes live in the selected
// part's coordinate system, including its glTF quantization transform.
export class Site {
  readonly component:Component
  private mesh:Mesh
  private local:Vector3
  private normal:Vector3
  private original:Vector3
  private approach:Vector3
  private vertical:Vector3
  private range=3
  constructor(hit:Contact,eye:Vector3,up=normalUp){
    this.mesh=hit.mesh
    this.component=identify(hit)
    const inverse=hit.mesh.matrixWorld.clone().invert()
    this.local=hit.point.clone().applyMatrix4(inverse)
    this.normal=hit.normal.clone().transformDirection(inverse)
    this.original=new Vector3().subVectors(eye,hit.point).transformDirection(inverse)
    this.approach=this.original.clone()
    this.vertical=up.clone().transformDirection(inverse)
  }
  position(out=new Vector3()){
    return out.copy(this.local).applyMatrix4(this.mesh.matrixWorld)
  }
  framing(camera:PerspectiveCamera){
    const {room,ship,name}=this.component
    // Allow for the pressure shell and room around the part. The
    // selected surface stays on the original line of sight, including
    // when a wide wing was near the edge of the image.
    const scale=room?modules[room].length+2*modules[room].radius:
      ship?11:/wing|array|radiators/.test(name)?16:/truss|carrier|stowage|base system/i.test(name)?10:4.55
    const span=scale*1.72/MathUtils.clamp(camera.aspect,.57,1)
    return MathUtils.clamp(camera.position.distanceTo(this.position())*.425,2.24,Math.min(36,span))
  }
  from(camera:PerspectiveCamera){
    const inverse=this.mesh.matrixWorld.clone().invert()
    const d=this.approach.subVectors(camera.position,this.position()).length()
    this.approach.transformDirection(inverse)
    this.vertical.set(0,1,0).applyQuaternion(camera.quaternion).transformDirection(inverse)
    const mat=this.mesh.material
    this.range=!Array.isArray(mat)&&mat.name==='EVA handrail'?.691:MathUtils.clamp(d*.255,d<1.3?.661:1.32,4.29)
    return this
  }
  choose(pilot:Pilot):Arrival|undefined {
    const surface=this.position()
    const basis=this.mesh.matrixWorld
    const outward=this.normal.clone().transformDirection(basis)
    const preferred=this.approach.clone().transformDirection(basis)
    const original=this.original.clone().transformDirection(basis)
    const up=this.vertical.clone().transformDirection(basis)
    const {hull}=pilot
    const eye=new Vector3(),foot=new Vector3(),toTarget=new Vector3()
    const mat=new Matrix4()
    // Keep the visor and torso clear. Prefer an uninterrupted view from
    // the player's chosen side. Try shorter and longer stand-offs before
    // turning the view or accepting another exposed surface in front.
    const approach=(axis:Vector3,distances:number[])=>{
      if(axis.lengthSq()<.01)return
      axis.normalize()
      for(const d of distances){
        eye.copy(surface).addScaledVector(axis,d)
        if(hull.near(eye,.488)||accessible(eye,-.18))continue
        mat.lookAt(eye,surface,up)
        foot.set(0,-.614,.088).applyMatrix4(mat).add(eye)
        if(hull.obstruction(foot,eye,.347))continue
        const hit=hull.contact(eye,toTarget.copy(axis).negate(),d+.06)
        if(!hit)continue
        const gap=hit.point.distanceTo(surface)
        if(gap>.045)continue
        // Look for a handrail before clipping to an arbitrary fitting.
        const panel=requiresSupport(hit.mesh)
        const anchor=pilot.handrails.anchor(eye,hull,panel?24:10)??(panel?hull.support(eye,hit):undefined)
        if(!anchor){
          if(panel)continue
          foot.copy(hit.point).lerp(eye,Math.min(.47,.105/eye.distanceTo(hit.point)))
          if(hull.obstruction(foot,eye,.012))continue
        }
        return {eye,attitude:new Quaternion().setFromRotationMatrix(mat),hook:anchor??hit}
      }
    }
    // A turn of the array may leave only a narrow view past a hinge
    // or a cross brace. Widen a cone around the selected view before
    // moving so far away that the selected fitting is hard to see.
    const view=new Matrix4().lookAt(preferred,new Vector3(),up)
    const axis=new Vector3()
    for(const distances of [[this.range,2.44,1.51,4.85,6.7,.84],[9.36,12.7,17.4,21.8]]){
      for(const direction of [preferred,original,original.clone().lerp(outward,.36),outward]){
        const choice=approach(direction,distances)
        if(choice)return choice
      }
      for(let j=0;j<96;j++){
        const z=1-2*((j+.5)/96)**2,r=Math.sqrt(1-z*z)
        axis.set(Math.cos(j*2.39996)*r,Math.sin(j*2.39996)*r,z).applyMatrix4(view)
        const choice=approach(axis,distances)
        if(choice)return choice
      }
    }
  }
  arrive(pilot:Pilot,choice:Arrival){
    pilot.stop()
    pilot.inside=false
    pilot.position.copy(choice.eye)
    pilot.target.copy(choice.attitude)
    pilot.attitude.copy(choice.attitude)
    pilot.zoom=pilot.zoomTarget=1
    pilot.tether.attach(choice.eye,choice.hook.point,choice.hook)
    pilot.move(0)
  }
}
