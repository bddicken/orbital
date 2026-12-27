import {
  LinearMipmapLinearFilter, Mesh, OrthographicCamera,PlaneGeometry,RepeatWrapping,
  Scene,ShaderMaterial,TextureLoader,Vector2,Vector4,WebGLRenderTarget,
  type Texture,type WebGLRenderer,
} from 'three'
import type {OrbitFrame} from '../orbit'
import type {Weather} from '../weather/weather'
import {origin,longitudeDelta} from '../weather/projection'
import profile from './cloud-profile.frag?raw'

const vertex=`varying vec2 coords;
void main(){coords=position.xy;gl_Position=vec4(coords,0.,1.);}`

class Band {
  readonly target:WebGLRenderTarget
  readonly transform:Vector4
  readonly reference=new Vector2()
  valid=false
  constructor(public width:number,public height:number,x:number,y:number){
    this.target=new WebGLRenderTarget(width,height,{
      minFilter:LinearMipmapLinearFilter,generateMipmaps:true,depthBuffer:false,
    })
    this.transform=new Vector4(0,0,x,y)
  }
  locate(observer:Vector2){
    const s=this.transform
    const x=origin(observer.x,s.z,8),y=origin(observer.y,s.w,8)
    if(!this.valid||x!==this.reference.x||y!==this.reference.y){
      this.reference.set(x,y)
      this.valid=true
      return true
    }
    return false
  }
  align(observer:Vector2){
    const {x,y}=this.reference,t=this.transform
    t.x=.5+t.z*longitudeDelta(observer.x,x)
    t.y=.5+t.w*(observer.y-y)
  }
}

// Weather is static in Earth coordinates between observations. Amortize
// the expensive cloud analysis over many frames. The view pass can then
// integrate a volume using one filtered texture read per sample.
export class CloudField {
  private scene=new Scene()
  private cam=new OrthographicCamera(-1,1,1,-1,0,2)
  private uniforms={
    uRelief:{value:null as Texture|null},
    uCloud:{value:null as Texture|null},uLayers:{value:null as Texture|null},
    uConvection:{value:null as Texture|null},
    uBillows:{value:null as Texture|null},uNoise:{value:null as Texture|null},
    uOrigin:{value:new Vector4()},uSampling:{value:new Vector2()},
  }
  private field=new ShaderMaterial({vertexShader:vertex,fragmentShader:profile,uniforms:this.uniforms,depthTest:false,depthWrite:false})
  private bands:Band[]
  private eye=new Vector2()
  private revision=-1
  constructor(private renderer:WebGLRenderer,private limited:boolean){
    const n=limited?1024:2048
    this.bands=[new Band(n,n,40,20),new Band(n,n,12,6),new Band(n,n*3/4,4,8/3)]
    const quad=new Mesh(new PlaneGeometry(2,2),this.field)
    quad.frustumCulled=false
    this.scene.add(quad)
    renderer.domElement.addEventListener('webglcontextrestored',()=>{this.revision=-1})
  }
  async init(noise:Texture){
    const t=await new TextureLoader().loadAsync('./earth/'+(this.limited?'small/':'')+'billows.webp')
    t.wrapS=t.wrapT=RepeatWrapping
    t.flipY=false
    this.uniforms.uBillows.value=t
    this.uniforms.uNoise.value=noise
  }
  set relief(texture:Texture){this.uniforms.uRelief.value=texture}
  bind(material:ShaderMaterial){
    const u=material.uniforms
    this.bands.forEach((band,i)=>{
      u['uBand'+i]={value:band.target.texture}
      u['uProject'+i]={value:band.transform}
    })
    u.uObserver={value:this.eye}
    u.uTexelKm={value:40075/(this.bands[0].width*40)}
  }
  update(frame:OrbitFrame,weather:Weather){
    const eye=this.eye.set(.5+frame.lon/360,.5-frame.lat/180)
    const {renderer,uniforms}=this
    if(this.revision!==weather.time){
      this.revision=weather.time
      for(const band of this.bands)band.valid=false
      uniforms.uCloud.value=weather.current.ir
      uniforms.uLayers.value=weather.current.layers
      uniforms.uConvection.value=weather.current.convection
    }
    const old=renderer.getRenderTarget()
    let moved=false
    for(const band of this.bands){
      if(band.locate(eye)){
        moved=true
        const {x,y}=band.reference
        const {z:sx,w:sy}=band.transform
        uniforms.uOrigin.value.set(x,y,.5/sx,.5/sy)
        const km=40075/(sx*band.width)
        uniforms.uSampling.value.set(km,Math.log2(km*(this.limited?.5:1)))
        renderer.setRenderTarget(band.target)
        renderer.render(this.scene,this.cam)
      }
      band.align(eye)
    }
    if(moved)renderer.setRenderTarget(old)
  }
}

