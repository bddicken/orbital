import { MathUtils, Matrix4, PerspectiveCamera, Quaternion, Vector3, type Object3D } from 'three'
import type {OrbitFrame} from '../orbit'
import {frameModel} from './framing'
import type {Inspection} from './inspection'
import type {Site} from './site'
import type {Controls} from './controls'
const up=new Vector3(0,1,0),zero=new Vector3()
const {clamp,damp}=MathUtils
export class Overview {
  private yaw=-1.086
  private tilt=.369
  private roll=.14
  private distance=150
  private follow=true
  private previous=0
  private eye=new Vector3()
  private center=new Vector3(0,-2.6,0)
  private target=this.center.clone()
  private yawTarget=this.yaw
  private tiltTarget=this.tilt
  private rollTarget=this.roll
  private range=this.distance
  private projection=new Matrix4()
  private orientation=new Quaternion()
  private inv=new Quaternion()
  private test=new Vector3()
  private autoDelta=0
  private solar=1
  private homeYaw=1.16
  private horizon?:Vector3
  private framedAspect=0
  private disk=new Vector3()
  private mount?:Inspection
  private subject?:{model:Object3D;at:Vector3;offset:Vector3;aspect:number}
  private upright=new Vector3()
  drift=true
  site?:Site
  home(frame:OrbitFrame){
    this.subject=undefined
    this.mount=undefined
    this.site=undefined
    this.horizon=undefined
    const sign=(Math.sign(frame.sun.x)||1)*(frame.sun.y<-.34?-1:1)
    this.solar=sign
    this.homeYaw=1.114+.217*Math.abs(frame.sun.x)**2
    this.yawTarget=sign*this.homeYaw
    this.tiltTarget=.393+.078*(1-frame.illumination)
    this.rollTarget=-sign*.133
    this.target.set(0,-2.6,0)
    this.autoDelta=0
    this.follow=true
  }
  get following(){return this.follow}
  get watchingSun(){return !!this.horizon&&this.follow}
  watchSun(frame:OrbitFrame){
    this.home(frame)
    this.horizon=frame.sun.clone()
    this.framedAspect=0
  }
  private composeHorizon(camera:PerspectiveCamera){
    const sun=this.horizon!
    const half=Math.tan(camera.fov*Math.PI/360)
    const portrait=MathUtils.smoothstep(camera.aspect,.63,1.21)
    // Aim above a wing on a phone and just beyond the wing on a wide
    // screen. Solve the camera yaw and tilt from a normalized screen point.
    const x=half*Math.min(2.17,camera.aspect)*(.44+.34*portrait)
    const y=half*(.438-.157*portrait)
    const roll=.116
    const u=x*Math.cos(roll)-y*Math.sin(roll),v=x*Math.sin(roll)+y*Math.cos(roll)
    const cos=Math.hypot(sun.x,sun.z)
    const delta=Math.asin(u/(cos*Math.hypot(1,x,y)))
    const yaw=Math.atan2(-sun.x,-sun.z)
    const cost=(a:number)=>Math.abs(Math.abs(Math.sin(a))-.84)
    const sign=cost(yaw+delta)<cost(yaw-delta)?1:-1
    this.solar=sign
    this.homeYaw=yaw*sign+delta
    this.yawTarget=sign*this.homeYaw
    this.tiltTarget=Math.atan2(-sun.y,cos*Math.cos(delta))+Math.atan(v)
    this.rollTarget=sign*roll
    this.framedAspect=camera.aspect
  }
  focus(site:Site,camera:PerspectiveCamera) {
    const point=site.position()
    const roll=this.rollTarget
    this.inspect(point,this.eye.subVectors(camera.position,point))
    this.rollTarget=roll
    this.site=site
    this.range=site.framing(camera)
  }
  followEquipment(mount:Inspection){
    this.inspect(mount.site.position(),mount.offset)
    this.mount=mount
    this.site=mount.site
  }
  private align(mount:Inspection){
    // Start in the moving part's reference frame. Keep that orientation
    // during time lapse until the viewer takes control of the orbit.
    this.eye.copy(mount.offset).transformDirection(mount.frame.matrixWorld)
    this.yawTarget=Math.atan2(this.eye.x,this.eye.z)
    this.tiltTarget=Math.asin(clamp(this.eye.y,-1,1))
    this.projection.lookAt(this.eye,zero,up)
    this.inv.setFromRotationMatrix(this.projection).invert()
    this.upright.copy(mount.up).transformDirection(mount.frame.matrixWorld).applyQuaternion(this.inv)
    this.rollTarget=Math.atan2(-this.upright.x,this.upright.y)
  }
  inspect(at:Vector3,offset:Vector3,model?:Object3D) {
    this.subject=model?{model,at:at.clone(),offset:offset.clone(),aspect:0}:undefined
    this.mount=undefined
    this.site=undefined
    this.target.copy(at)
    this.range=offset.length()
    this.follow=false
    this.yawTarget=Math.atan2(offset.x,offset.z)
    this.tiltTarget=clamp(Math.asin(offset.y/this.range),-1.558,1.558)
    this.rollTarget=0
  }
  zoomBy(logarithm:number) {
    this.subject=undefined
    if(this.mount)this.mount.resize=undefined
    this.follow=false
    this.range=clamp(this.range*Math.exp(logarithm),this.site?.28:2.2,450)
  }
  private fit(frame:OrbitFrame,camera:PerspectiveCamera){
    const yLimit=Math.tan(camera.fov*Math.PI/360)*.762
    const scale=this.watchingSun?1.14-.31*MathUtils.smoothstep(camera.aspect,.63,1.21):1.025
    const xLimit=yLimit*camera.aspect*scale
    const test=this.test
    const alpha=Math.atan2(-frame.sun.x,frame.sun.y)
    const ca=Math.cos(alpha),sa=Math.sin(alpha)
    let fit=67
    this.inv.copy(this.orientation).invert()
    // If a screen is nearly square, a tip can cover the Sun. Compute
    // three more ranges, each enough to separate the solar disc from
    // the projected array hull along a different screen axis.
    const watch=this.watchingSun
    let fitX=0,fitY=0,fitXY=0,sx=0,sy=0
    if(watch){
      const s=this.disk.copy(this.horizon!).applyQuaternion(this.inv)
      sx=s.x/Math.max(.1,-s.z)
      sy=s.y/Math.max(.1,-s.z)
    }
    const margin=.033
    const dxMax=1/Math.max(.001,Math.abs(sx)-margin)*Math.sign(sx)
    const dyMax=1/Math.max(.001,Math.abs(sy)-margin)*Math.sign(sy)
    const xyMax=1/Math.max(.001,sx*sx+sy*sy-margin*Math.hypot(sx,sy))
    // Fit the moving wing tips in camera space including the near-side perspective.
    for(const side of [-1,1])for(const dx of [-36.9,36.9])for(const y of [-6.5,6.5]){
      const yy=y*frame.sun.z
      test.set(ca*dx-sa*yy,sa*dx+ca*yy,side*48.5+y*Math.sqrt(1-frame.sun.z**2))
      test.sub(this.center).applyQuaternion(this.inv)
      fit=Math.max(fit,test.z+Math.abs(test.x)/xLimit,test.z+Math.abs(test.y)/yLimit)
      if(watch){
        fitX=Math.max(fitX,test.z+test.x*dxMax)
        fitY=Math.max(fitY,test.z+test.y*dyMax)
        fitXY=Math.max(fitXY,test.z+(test.x*sx+test.y*sy)*xyMax)
      }
    }
    return Math.min(560,Math.max(fit,Math.min(fitX,fitY,fitXY)))
  }
  tick(camera:PerspectiveCamera,c:Controls,frame:OrbitFrame,dt:number,snap=false) {
    const now=performance.now()
    const x=c.look.x*.0046*c.sensitivity+dt*1.08*(c.key('ArrowRight','KeyD')-c.key('ArrowLeft','KeyA'))
    const y=c.look.y*.0046*c.sensitivity+dt*.87*(c.key('ArrowUp','KeyW')-c.key('ArrowDown','KeyS'))
    const roll=dt*(c.key('KeyQ')-c.key('KeyE'))+(c.twist||0)
    const zoom=c.zoom+dt*(c.key('Minus')-c.key('Equal'))
    const dragging=(x||y||zoom||roll||c.pan.lengthSq())
    // A drag can arrive on the first frame after selecting a ship.
    // Apply it to the fitted view, then release automatic framing.
    if(this.subject&&(!this.subject.aspect||(!dragging&&this.subject.aspect!==camera.aspect))){
      const {model,at,offset}=this.subject
      const view=frameModel(model,at,offset,camera)
      this.target.copy(view.target)
      this.range=view.distance
      this.rollTarget=view.roll
      this.subject.aspect=camera.aspect
      snap=true
    }
    if(x||y||roll||c.pan.lengthSq())this.mount=undefined
    if(this.mount?.resize&&this.mount.aspect!==camera.aspect){
      const view=this.mount.resize(camera.aspect)
      if(view){
        this.followEquipment(view)
        snap=true
      }else this.mount.aspect=camera.aspect
    }
    this.site?.position(this.target)
    if(this.mount){
      this.align(this.mount)
      this.yaw=this.yawTarget
      this.tilt=this.tiltTarget
      this.roll=this.rollTarget
      this.center.copy(this.target)
    }
    if(c.pan.lengthSq())this.site=undefined
    if(dragging){
      this.subject=undefined
      this.follow=false
      this.previous=now
      this.autoDelta=0
      this.yawTarget-=x
      this.tiltTarget=clamp(this.tiltTarget+y,-1.558,1.558)
      this.rollTarget+=roll
      if(zoom)this.zoomBy(zoom)
    }
    if(this.watchingSun&&this.framedAspect!==camera.aspect)this.composeHorizon(camera)
    if(this.drift&&now-this.previous>4500&&this.follow) {
      this.autoDelta+=dt*.018
      this.yawTarget=this.solar*(this.homeYaw+(this.horizon?.04:.096)*Math.sin(this.autoDelta))
    }
    if(snap){
      this.yaw=this.yawTarget
      this.tilt=this.tiltTarget
      this.roll=this.rollTarget
    }
    // Follow the short arc, including when a preset straddles the seam.
    const delta=this.yawTarget-this.yaw
    this.yaw+=damp(0,Math.atan2(Math.sin(delta),Math.cos(delta)),15,dt)
    this.tilt=damp(this.tilt,this.tiltTarget,15,dt)
    this.roll=damp(this.roll,this.rollTarget,13,dt)
    this.eye.set(Math.sin(this.yaw)*Math.cos(this.tilt),Math.sin(this.tilt),Math.cos(this.yaw)*Math.cos(this.tilt))
    this.projection.lookAt(this.eye,zero,up)
    this.orientation.setFromRotationMatrix(this.projection)
    camera.quaternion.copy(this.orientation)
    camera.rotateZ(this.roll)
    this.orientation.copy(camera.quaternion)
    // A new preset can also change the roll. Pan along the axes that
    // will be on screen, including the first frame of a portrait view.
    if(c.pan.lengthSq()){
      const scale=(snap?this.range:this.distance)*Math.tan(camera.fov*Math.PI/360)*2/innerHeight
      this.target.add(this.test.set(-c.pan.x*scale,c.pan.y*scale,0).applyQuaternion(this.orientation)).clampLength(0,64)
    }
    if(snap)this.center.copy(this.target)
    else this.center.lerp(this.target,1-Math.exp(-8*dt))
    if(this.follow)this.range=this.fit(frame,camera)
    this.distance=snap?this.range:damp(this.distance,this.range,9,dt)
    camera.position.copy(this.center).addScaledVector(this.eye,this.distance)
  }
}
