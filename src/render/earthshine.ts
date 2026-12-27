import {LinearFilter,LinearMipmapLinearFilter,Mesh,PlaneGeometry,ShaderMaterial,WebGLRenderTarget,
  type Camera,type WebGLRenderer} from 'three'
import type {OrbitFrame} from '../orbit'
import filter from './earth-filter.frag?raw'

export interface EarthSample {
  when:number
  epoch:number
  side:number
  pixels:Uint8Array
}

// A Lambert azimuthal map centred on nadir fits Earth, its atmosphere
// and a little black sky into one square. Materials use its mip levels
// to vary the blur of reflections with surface roughness.
export class Earthshine {
  private target:WebGLRenderTarget
  private lighting:WebGLRenderTarget
  private filter:Mesh
  private stamp=NaN
  private last=-Infinity
  private weather=NaN
  private clear=false
  private revision=-1
  private detail=-1
  private next=-Infinity
  private sampled=-Infinity
  private pending?:EarthSample
  sample?:EarthSample
  constructor(limited:boolean){
    const size=limited?384:768
    this.target=new WebGLRenderTarget(size,size,{
      generateMipmaps:true,minFilter:LinearMipmapLinearFilter,magFilter:LinearFilter,depthBuffer:false,
    })
    this.target.texture.name='Earthshine'
    const tile=limited?32:64
    this.lighting=new WebGLRenderTarget(tile*5,tile,{depthBuffer:false})
    this.lighting.texture.name='Earth radiance and diffuse light'
    this.filter=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
      defines:{TILE:tile,TAPS:limited?32:64},
      uniforms:{uDisc:{value:this.texture}},
      vertexShader:'void main(){gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader:filter,depthTest:false,depthWrite:false,
    }))
    this.filter.frustumCulled=false
  }
  get texture(){return this.target.texture}
  get light(){return this.lighting.texture}
  reset(){
    this.next=this.sampled=this.last=-Infinity
    this.stamp=NaN
    this.pending=this.sample=undefined
  }
  // The sharpest octahedral tile already contains the light of ocean,
  // land and clouds. Read just that tile asynchronously near a window.
  // Leave the previous sample live until all of the next one arrives.
  async measure(renderer:WebGLRenderer,now:number){
    if(this.pending||now<this.next||this.last===this.sampled)return
    this.sampled=this.last
    this.next=now+425
    const side=this.lighting.height
    const reading=this.pending={side,when:this.stamp,epoch:this.revision,pixels:new Uint8Array(4*side*side)}
    try{
      await renderer.readRenderTargetPixelsAsync(this.lighting,0,0,side,side,reading.pixels)
      if(this.pending===reading)this.sample=reading
    }catch{
      // A renderer without asynchronous readback retains analytic daylight.
      if(this.pending===reading)this.next=Infinity
    }finally{
      if(this.pending===reading)this.pending=undefined
    }
  }
  update(renderer:WebGLRenderer,screen:Mesh,camera:Camera,frame:OrbitFrame,now:number,weather:number,
         detail:number,photo:boolean){
    const shader=screen.material as ShaderMaterial
    const uniforms=shader.uniforms
    const elapsed=Math.abs(frame.when-this.stamp)
    const change=weather!==this.weather||this.clear!==uniforms.uClear.value||this.revision!==frame.epoch
    // The orbit can be paused while night lights or surface tiles finish
    // streaming. Refresh mirrors too, at a lower rate during those fades.
    if(!photo){
      if(!change&&elapsed<290&&(detail===this.detail||now-this.last<420))return
      if(now-this.last<135&&elapsed<7500)return
    }
    this.weather=weather
    this.stamp=frame.when
    this.revision=frame.epoch
    this.detail=detail
    this.clear=!!uniforms.uClear.value
    this.last=now
    const old=renderer.getRenderTarget()
    try{
      uniforms.uReflection.value=true
      shader.uniformsNeedUpdate=true
      renderer.setRenderTarget(this.target)
      renderer.render(screen,camera)
      renderer.setRenderTarget(this.lighting)
      renderer.render(this.filter,camera)
    }finally{
      renderer.setRenderTarget(old)
      uniforms.uReflection.value=false
      shader.uniformsNeedUpdate=true
    }
  }
}
