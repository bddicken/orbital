import {
  MathUtils,Mesh,OrthographicCamera,Scene,Vector3,WebGLRenderTarget,type MeshBasicMaterial,type Object3D,type WebGLRenderer,
} from 'three'
import type {OrbitFrame} from '../orbit'
import {feed as lab} from '../station/lab-feed'
import type {RoomId} from '../station/layout'
import type {ConsoleLocation} from '../station/workstations'

// Initial linear RGB for a ground track, plot, camera, attitude indicator
// and the dedicated instruments. Also used on mobile to avoid GPU readbacks.
const colors=[
  [.026,.048,.074],[.023,.035,.039],[.094,.117,.146],[.021,.036,.046],
  [.058,.134,.123],[.128,.058,.026],[.262,.277,.269],[.046,.081,.114],[.234,.091,.155],
  [.063,.091,.125],[0,0,0],[.047,.056,.067],[.033,.041,.054],[.053,.092,.102],
]

// Associate each meter reading with the light at capture, including
// shared video feeds. A camera outside the player's view can otherwise
// continue to illuminate a cabin with a daytime image all night.
type Sky=Pick<OrbitFrame,'sun'|'solarElevation'>
const images=new WeakMap<MeshBasicMaterial,Sky>()
export function recorded(material:MeshBasicMaterial,frame:Sky){
  images.set(material,{sun:frame.sun.clone(),solarElevation:frame.solarElevation})
}
function daylight(frame:Sky){
  const level=frame.solarElevation
  return .7*MathUtils.smoothstep(level,-1.3,2.3)+.3*MathUtils.smoothstep(level,-3,32)
}
const estimate=new Vector3(),black=new Vector3(.017,.024,.028)

export class ScreenLight {
  readonly target=new Vector3()
  readonly average=new Vector3()
  readonly emitted=new Vector3()
  private index=-1
  private image?:Sky
  get channel(){return this.index}
  private setting=0
  constructor(channel:number,private work?:ConsoleLocation['work']){
    this.preset(channel)
    if(work){
      this.setting=work.power
      this.output()
      this.emitted.copy(this.target)
    }
    this.average.copy(this.target)
  }
  private output(){
    // White radiance per square metre of the small portable diffuser.
    this.target.fromArray(this.work!.white).multiplyScalar([0,8.48,39.3][this.setting])
  }
  cycle(){
    if(!this.work)throw Error('Expected a work lamp')
    this.setting=(this.setting+1)%3
    this.output()
    return ['Off','Low','High'][this.setting]
  }
  preset(channel:number){
    if(this.index===channel)return
    this.index=channel
    this.image=undefined
    this.target.fromArray(colors[channel]??colors[2])
  }
  measure(channel:number,color:Vector3,image?:Sky){
    if(this.index!==channel)return
    this.image=image
    this.target.copy(color)
  }
  adjust(dt:number,level:number,frame?:Sky){
    let source=this.target
    if(frame&&(this.index===2||this.index===lab.viewfinder)){
      const current=daylight(frame)
      const previous=this.image
      const trust=previous?(1-MathUtils.smoothstep(frame.sun.distanceToSquared(previous.sun),.007,.22))*
        (1-MathUtils.smoothstep(Math.abs(current-daylight(previous)),.02,.57)):0
      if(trust<1)source=estimate.fromArray(colors[this.index]).lerp(black,1-current).lerp(this.target,trust)
    }
    this.average.lerp(source,1-Math.exp(-.011*dt))
    this.emitted.copy(this.average).multiplyScalar(this.work?1:level)
  }
}

export class ScreenField {
  readonly sources:ScreenLight[]
  readonly values:Vector3[]
  readonly sparse:boolean
  readonly work:number
  private gain=1.5
  adjust(dt:number,adapted:number,level:number,sky:number,reset:boolean,frame?:Sky){
    // Local adaptation lifts reflected detail as the view darkens. An
    // open window looking onto sunlit Earth restrains that compensation.
    const ambient=this.id==='cupola'?.24:0
    const night=ambient+(1-ambient)*adapted
    // Keep LCD white comparable to the SSLA radiometric scale. The
    // common exposure curve already lifts the darkest reflected tones.
    const target=2.35*level*(1+10*night*night/(1+12*sky))
    this.gain+=(target-this.gain)*(reset?1:1-Math.exp(-dt*(target<this.gain?.009:.003)))
    for(const source of this.sources)source.adjust(reset?1200:dt,this.gain,frame)
  }
  constructor(readonly id:RoomId,positions:ConsoleLocation[]){
    this.sources=positions.map(p=>new ScreenLight(p.monitor===undefined?p.channel:2,p.work))
    this.sparse=positions.length>4
    this.work=positions.findIndex(p=>!!p.work)
    if(this.work!==-1&&this.work!==positions.length-1)throw Error('Expected the portable light last')
    if(positions.length>16)throw Error('Too many displays in '+id)
    this.values=Array.from({length:this.sparse?16:4},(_,i)=>this.sources[i]?.emitted??new Vector3())
  }
}

const w=36,h=24,columns=4,rows=4
const width=w*columns,height=h*rows
type Entry={panel:Mesh;light:ScreenLight;feed:MeshBasicMaterial}

// Evaluate the same materials as the LCDs, including camera and overlay
// shaders. Read one tiny strip asynchronously a few times per second.
// The main view never has to finish rendering before the CPU can move on.
export class ScreenMeter {
  private camera=new OrthographicCamera(0,columns,rows,0,.1,5)
  private scene=new Scene()
  private proxy:Mesh[]=[]
  private pixels=new Uint8Array(width*height*4)
  private target=new WebGLRenderTarget(width,height,{depthBuffer:false})
  private busy=false
  private next=0
  private distance=new Vector3()
  private failed=false
  private panels:Entry[]=[]
  constructor(){
    this.camera.position.z=1
  }
  changed(panel:Mesh,channel:number){
    this.panels.find(entry=>entry.panel===panel)?.light.preset(channel)
    this.next=0
  }
  add(panel:Mesh,light:ScreenLight){
    this.panels.push({panel,light,feed:panel.material as MeshBasicMaterial})
  }
  // The meter samples the original video material, before the display
  // glass is added. Prepare it with the same unlit scene as the readback.
  sources(room:Object3D){
    const scene=new Scene()
    for(const {panel,feed} of this.panels)if(panel.parent===room)scene.add(new Mesh(panel.geometry,feed))
    if(scene.children.length)return {scene,target:this.target}
  }
  update(renderer:WebGLRenderer,eye:Vector3,now:number,showing:Set<Mesh>){
    if(this.busy||this.failed||now<this.next)return
    this.next=now+382
    const viewers=this.panels.filter(({panel})=>showing.has(panel)&&
      this.distance.setFromMatrixPosition(panel.matrixWorld).distanceToSquared(eye)<12.25)
    if(viewers.length)void this.sample(renderer,viewers.slice(0,rows*columns))
  }
  private async sample(renderer:WebGLRenderer,selected:Entry[]){
    this.busy=true
    const previous=renderer.getRenderTarget()
    const captures:{gain:number;channel:number;image?:Sky}[]=[]
    try{
      for(let i=0;i<selected.length;i++){
        const {panel,feed,light}=selected[i]
        const proxy=this.proxy[i]??=new Mesh(panel.geometry,feed)
        if(!proxy.parent){
          proxy.position.set(i%columns+.5,Math.floor(i/columns)+.5,0)
          this.scene.add(proxy)
        }
        proxy.geometry=panel.geometry
        proxy.material=feed
        proxy.visible=true
        // The cabin light controller reapplies screen dimming each frame.
        // Remove the gain used when this particular capture was made.
        captures.push({gain:Math.max(.15,feed.color.r),channel:light.channel,image:images.get(feed)})
      }
      for(let i=selected.length;i<this.proxy.length;i++)this.proxy[i].visible=false
      const used=h*Math.ceil(selected.length/columns)
      try{
        renderer.setRenderTarget(this.target)
        renderer.clear()
        renderer.render(this.scene,this.camera)
      }finally{
        renderer.setRenderTarget(previous)
      }
      await renderer.readRenderTargetPixelsAsync(this.target,0,0,width,used,this.pixels)
      for(let i=0;i<selected.length;i++){
        const {light}=selected[i]
        let r=0,g=0,b=0
        for(let y=0;y<h;y++){
          let j=4*((y+Math.floor(i/columns)*h)*width+i%columns*w)
          for(let x=0;x<w;x++,j+=4){
            r+=this.pixels[j];g+=this.pixels[j+1];b+=this.pixels[j+2]
          }
        }
        // A video texture may not have received its first frame yet.
        const {channel,gain,image}=captures[i]
        if(r+g+b>0)light.measure(channel,estimate.set(r,g,b).multiplyScalar(1/(255*w*h*gain)),image)
      }
    }catch{
      // When async GPU readback is unavailable keep the feed presets.
      this.failed=true
    }finally{
      this.busy=false
    }
  }
}
