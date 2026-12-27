import {
  MathUtils,Matrix4,PerspectiveCamera,Vector3,type Camera,type SpotLight,type WebGLRenderTarget,
} from 'three'
import type {Hull} from '../flight/collision'
import {comparisonTarget,toShadow} from './shadow-view'

// Both floods aim along the helmet's beam. A hand close to one lens
// can block it completely while still receiving light from the other.
export class HelmetShadow {
  readonly target=comparisonTarget()
  readonly lens:PerspectiveCamera
  readonly count={value:0}
  readonly uniforms={
    uLampCount:this.count,
    uLampFocus:{value:0},
    uLampDepth:{value:this.target.depthTexture},
    uLampFromEye:{value:[new Matrix4(),new Matrix4()]},
    uLampOrigin:{value:[new Vector3(),new Vector3()]},
  }
  floods?:readonly [Vector3,Vector3]
  private fromWorld=[new Matrix4(),new Matrix4()]
  private origins=[new Vector3(),new Vector3()]
  private aim=new Vector3()
  private across=new Vector3()
  private ray=new Vector3()
  private last=-Infinity
  private focus=0
  constructor(private lamp:SpotLight,private limited:boolean){
    this.lens=new PerspectiveCamera(MathUtils.radToDeg(lamp.angle)*2,1,.067,26)
    // Include the shell even when hidden from the first-person camera.
    this.lens.layers.enable(1)
  }
  // The one lamp switch covers the two EMU beam settings. Use the
  // flood pattern at arm's length, the spot for a distant worksite.
  // Follow the suit's aim even if the camera is orbiting the astronaut.
  range(hull:Pick<Hull,'raycast'>,gripping:boolean,now:number,dt:number){
    const {lamp,aim,across,ray,uniforms:{uLampFocus}}=this
    if(!lamp.intensity){this.last=-Infinity;return}
    const reset=now<this.last||now-this.last>360
    if(gripping){
      // A long hold is still a continuous view. Ease back toward the
      // narrower spot after release, just as on any other change of aim.
      this.last=now
      this.focus=0
    }else if(reset||now-this.last>65){
      this.last=now
      aim.subVectors(lamp.target.position,lamp.position).normalize()
      across.crossVectors(aim,lamp.up).normalize()
      let nearest=2.4
      for(let i=-1;i<=1;i++){
        ray.copy(aim).addScaledVector(across,.11*i).normalize()
        const point=hull.raycast(lamp.position,ray,nearest)
        if(point)nearest=point.distanceTo(lamp.position)
      }
      this.focus=MathUtils.smoothstep(nearest,1.1,2.4)
    }
    uLampFocus.value=reset?this.focus:MathUtils.damp(uLampFocus.value,this.focus,this.focus?5:15,dt)
  }
  select(detailed:boolean,ultra:boolean){
    this.count.value=!detailed||!this.lamp.intensity?0:ultra&&this.floods&&!this.limited?2:1
    return this.count.value
  }
  capture(draw:(camera:Camera,target:WebGLRenderTarget)=>void){
    const {lamp,lens,target,floods,count:{value:n}}=this
    if(!n)return
    // The two views share one depth texture and roughly the same
    // number of texels as the single projection on Full.
    const size=this.limited?512:n===2?768:1024
    target.setSize(n*size,size)
    lens.position.copy(lamp.position)
    lens.up.copy(lamp.up)
    lens.lookAt(lamp.target.position)
    target.scissorTest=n===2
    for(let i=0;i<n;i++){
      if(n===2)lens.position.copy(floods![i])
      this.origins[i].copy(lens.position)
      lens.updateMatrixWorld()
      toShadow(lens,this.fromWorld[i])
      target.viewport.set(i*size,0,size,size)
      target.scissor.copy(target.viewport)
      draw(lens,target)
    }
  }
  view(camera:Camera){
    const {uLampFromEye,uLampOrigin}=this.uniforms
    for(let i=0;i<this.count.value;i++){
      uLampFromEye.value[i].multiplyMatrices(this.fromWorld[i],camera.matrixWorld)
      if(this.count.value===2)uLampOrigin.value[i].copy(this.origins[i]).applyMatrix4(camera.matrixWorldInverse)
    }
  }
}
