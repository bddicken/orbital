import {screenSize} from './display-size'
import {
  AdditiveBlending,BufferAttribute,BufferGeometry,Color,DataTexture,DataUtils,DoubleSide,HalfFloatType,
  LinearFilter,LinearMipmapLinearFilter,MathUtils,Mesh,RepeatWrapping,RGBAFormat,RGFormat,Scene,
  ShaderMaterial,UnsignedByteType,Vector2,WebGLRenderTarget,type PerspectiveCamera,type Texture,type WebGLRenderer,
} from 'three'
import type {OrbitFrame} from '../orbit'
import {bins,bundledForecast,charts,columns,oval,parseAurora,rows,service,type Forecast} from '../weather/aurora'
import vertex from './aurora.vert?raw'
import fragment from './aurora.frag?raw'

function arcs(limited:boolean){
  const geometry=new BufferGeometry()
  const n=limited?720:1536
  const points=[],indices=[]
  // Independent vertical ribbons let bright folds overlap, even when
  // looking down the length of an oval from a few hundred km away.
  const bands=limited?3:4
  for(let id=-bands;id<=bands;id++)for(let j=0;j<=n;j++){
    const p=points.length/3
    for(const h of [0,.49,1])points.push(j/n,id,h)
    if(j===n)continue
    for(let i=p;i<=p+1;i++)indices.push(i,i+3,i+1,i+1,i+3,i+4)
  }
  geometry.setAttribute('position',new BufferAttribute(new Float32Array(points),3))
  geometry.setIndex(indices)
  return geometry
}

function chart(forecast:Forecast){
  const paths=charts.map(chart=>Uint16Array.from(oval(forecast.values,chart),x=>DataUtils.toHalfFloat(x)))
  return {forecast,paths}
}
type Field=ReturnType<typeof chart>

export class Aurora {
  private local!:Field
  private latest?:Field
  private previous?:Field
  private active?:Field
  private request?:AbortController
  private next=0
  private changed=0
  private pole=-1
  readonly sky=new Scene()
  private target:WebGLRenderTarget
  private material:ShaderMaterial
  private colors=new Uint8Array(2*columns*rows)
  private shape=new Uint16Array(8*bins)
  private oval=new DataTexture(this.shape,bins,2,RGBAFormat,HalfFloatType)
  private activity=new DataTexture(this.colors,columns,rows,RGFormat)
  private clear=new Color()
  private screen=new Vector2()
  private online=true
  get forecast(){return (this.online&&this.latest?this.latest:this.local)?.forecast}
  get texture(){return this.target.texture}
  set enabled(value:boolean){
    this.online=value
    if(!value&&this.request){
      this.request.abort()
      this.next=0
    }
  }
  constructor(private renderer:WebGLRenderer,private limited:boolean){
    const g=renderer.getContext()
    this.target=new WebGLRenderTarget(1,1,{
      type:g.getExtension('EXT_color_buffer_float')?HalfFloatType:UnsignedByteType,
      depthBuffer:false,generateMipmaps:true,minFilter:LinearMipmapLinearFilter,
    })
    renderer.domElement.addEventListener('webglcontextlost',()=>this.target.dispose())
    for(const t of [this.oval,this.activity]){
      t.wrapS=RepeatWrapping
      t.minFilter=t.magFilter=LinearFilter
      t.needsUpdate=true
    }
    this.material=new ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,
      side:DoubleSide,transparent:true,depthWrite:false,depthTest:false,
      blending:AdditiveBlending,forceSinglePass:true,uniforms:{
        uPole:{value:charts[0]},uEye:{value:null},uEarth:{value:null},uSun:{value:null},
        uClock:{value:0},uNoise:{value:null},uShape:{value:this.oval},uMap:{value:this.activity},uMix:{value:1},
      }})
    const sheets=new Mesh(arcs(limited),this.material)
    sheets.frustumCulled=false
    this.sky.add(sheets)
  }
  async init(noise:Texture){
    this.material.uniforms.uNoise.value=noise
    const res=await fetch('./data/aurora.bin')
    this.local=chart(bundledForecast(await res.arrayBuffer()))
  }
  private async refresh(){
    this.next=Date.now()+10*60_000
    const controller=this.request=new AbortController()
    const timeout=setTimeout(()=>controller.abort(),22_000)
    try{
      const res=await fetch(service,{signal:controller.signal})
      if(!res.ok||Number(res.headers.get('content-length'))>2_000_000)return
      const forecast=parseAurora(await res.json())
      if(!controller.signal.aborted&&forecast.observation>this.forecast.observation)
        this.latest=chart(forecast)
    }catch{/* Keep the last verified forecast. */}
    finally{clearTimeout(timeout);this.request=undefined}
  }
  private bind(pole:number,now:number){
    const current=this.online&&this.latest?this.latest:this.local
    if(this.active===current&&pole===this.pole)return
    if(this.active!==current){
      this.previous=this.active??current
      this.changed=this.active?now:now-12_000
      this.active=current
      const a=this.previous.forecast.values,b=current.forecast.values
      for(let i=0;i<a.length;i++){
        this.colors[i*2]=a[i]
        this.colors[i*2+1]=b[i]
      }
      this.activity.needsUpdate=true
    }
    this.shape.set(this.previous!.paths[pole])
    this.shape.set(current.paths[pole],4*bins)
    this.oval.needsUpdate=true
    this.pole=pole
  }
  // Forecast polling and interpolation must continue when the sky image
  // is reused, including when the simulation clock has been paused.
  update(frame:OrbitFrame,now:number){
    if(this.online&&!this.request&&Date.now()>=this.next)void this.refresh()
    if(Math.abs(frame.lat)<4||frame.sun.y>.49)return
    const pole=frame.lat>=0?0:1
    this.bind(pole,now)
    const u=this.material.uniforms
    u.uMix.value=MathUtils.smoothstep(now-this.changed,0,10_000)
    u.uPole.value=charts[pole]
    u.uEye.value=frame.position
    u.uSun.value=frame.sun
    u.uEarth.value=frame.worldToEarth
    u.uClock.value=(frame.when/4096000)%1
    return u.uMix.value as number
  }
  render(frame:OrbitFrame,camera:PerspectiveCamera){
    if(Math.abs(frame.lat)<4||frame.sun.y>.49)return 0
    const renderer=this.renderer
    const old=renderer.getRenderTarget()
    const {x:w,y:h}=old?this.screen.set(old.width,old.height):screenSize(renderer,this.screen)
    const ratio=Math.min(this.limited?.53:.77,Math.sqrt(1152000/(w*h)))
    const alpha=renderer.getClearAlpha()
    renderer.getClearColor(this.clear)
    this.target.setSize(Math.ceil(w*ratio),Math.ceil(h*ratio))
    renderer.setRenderTarget(this.target)
    renderer.setClearColor(0,0)
    renderer.clear()
    renderer.render(this.sky,camera)
    renderer.setRenderTarget(old)
    renderer.setClearColor(this.clear,alpha)
    return MathUtils.smoothstep(Math.abs(frame.lat),4,13)*(1-MathUtils.smoothstep(frame.sun.y,.22,.49))
  }
}
