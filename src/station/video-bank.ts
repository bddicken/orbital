import {FeedTarget} from '../render/feed-target'
import {
  CanvasTexture,Mesh,MeshBasicMaterial,PerspectiveCamera,PlaneGeometry,SRGBColorSpace,Vector3,
  type Group,type WebGLRenderer,
} from 'three'
import {recorded} from '../render/screen-meter'
import type {OrbitFrame} from '../orbit'
import type {Space} from '../render/space'
import type {Exterior} from './exterior'
import type {XYZ} from './layout'

// Representative lines of sight around the same visible station as
// the cabin windows. These are simulated views, not a NASA video stream.
const points:[name:string,eye:XYZ,aim:XYZ,fov:number][]=[
  ['Truss',[14.65,6.74,13.7],[1,-3,1],57],
  ['Kibo',[19.8,-.2,-16.55],[10.3,-5.6,-12.15],51],
  ['Quest',[-2.1,-8.34,10.6],[-4.22,-4.84,6.2],58],
  ['Arrays',[14.3,8.4,-23.67],[0,0,-35],51],
  ['Cupola',[-8.31,-11.87,-10.8],[-4.4,-7.14,-6.62],52],
  ['Harmony',[20.08,1.56,4],[10.28,-4.94,-.22],52],
  ['Poisk',[-20.38,1.12,3.46],[-23.69,-1.131,0],55],
  ['Nauka',[-20.31,-8.26,-7.8],[-23.46,-13,0],62],
  ['Columbus',[14.67,-9.064,12.59],[10.96,-4.85,6.8],48],
  ['Zvezda',[-38.3,2.7,9.3],[-27,-4.16,0],53],
]
export interface VideoControl{
  at:XYZ
  normal:XYZ
  up:XYZ
  width:number
  height:number
  mode:'camera'|'monitor'|'zoom'
  key:number
}
const zooms=[1,1.5,2.5,4]
const up=new Vector3(0,1,0)
const black=0x22262c,green=0x72fa8f
type Button=Pick<VideoControl,'mode'|'key'>

// Pure routing state. Magnification belongs to a monitor. Routing a
// new camera to it restores the wide field of view.
export class VideoRouter{
  selected=1
  feeds=[2,0,1]
  magnification=[0,0,0]
  isLit({mode,key}:Button){
    return mode==='camera'?key===this.feeds[this.selected]:
      mode==='monitor'?this.selected===key:this.magnification[this.selected]>0
  }
  zoom(i:number){return zooms[this.magnification[i]]}
  press({mode,key}:Button){
    if(mode==='monitor'){
      this.selected=key
      return 'Monitor '+(key+1)
    }
    const i=this.selected
    if(mode==='camera'){
      this.feeds[i]=key
      this.magnification[i]=0
      return points[key][0]
    }
    this.magnification[i]=(this.magnification[i]+1)%zooms.length
    return 'Zoom '+this.zoom(i)+'×'
  }
  cycle(i:number){
    this.selected=i
    return this.press({mode:'camera',key:(this.feeds[i]+1)%points.length})
  }
}

function overlay(){
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=360
  const ctx=canvas.getContext('2d')!
  const texture=new CanvasTexture(canvas)
  texture.colorSpace=SRGBColorSpace
  // The routed camera, field angle and time all describe the actual
  // rendered frame. Freeze the timecode when the simulation is paused.
  function paint(index:number,mag:number,selected:boolean,when:number){
    ctx.clearRect(0,0,512,360)
    const [name,eye,aim,fov]=points[index]
    const angle=2*Math.atan(Math.tan(fov*Math.PI/360)/mag)*180/Math.PI
    const delta=new Vector3(...aim).sub(new Vector3(...eye))
    const rad=Math.hypot(delta.x,delta.z)
    const tilt=Math.atan2(delta.y,rad)*180/Math.PI
    const pan=Math.atan2(delta.z,delta.x)*180/Math.PI
    const digits=(x:number)=>(x>=0?'+':'')+x.toFixed(1)
    const green='#90e172',blue='#72e7d8',amber='#f8ae57'
    function block(x:number,y:number,label:string,ink=green){
      const width=Math.ceil(ctx.measureText(label).width)
      ctx.fillStyle='rgba(3,13,14,.88)'
      ctx.fillRect(x,y,width+5,14)
      ctx.fillStyle=ink
      ctx.fillText(label,x+2,y+11)
    }
    ctx.font='bold 14px "IBM Plex Mono", monospace'
    block(6,5,'CAM '+index)
    block(60,5,name.toUpperCase(),blue)
    if(selected)block(211,5,'CONTROL',amber)
    const stamp=Number.isFinite(when)?new Date(when).toISOString().slice(11,19):'--:--:--'
    block(401,5,stamp+' UTC')
    block(6,44,'VIEW')
    block(6,60,'PAN')
    block(46,60,digits(pan),blue)
    block(6,76,'TILT')
    block(46,76,digits(tilt),blue)
    block(6,107,'FOV')
    block(46,107,angle.toFixed(1),blue)
    block(413,60,'MAG')
    block(455,60,mag.toFixed(1)+'X',mag>1?amber:blue)
    block(413,76,'FEED')
    block(455,76,'EXT',blue)
    // Low-gain centering pips stay clear of the middle of the picture.
    ctx.fillStyle='rgba(198,240,203,.69)'
    for(const d of [-1,1]){
      ctx.fillRect(252+16*d,180,9,1)
      ctx.fillRect(256,176+16*d,1,9)
    }
    texture.needsUpdate=true
  }
  return {texture,paint}
}

function createMonitor(index:number,limited:boolean,samples:number){
  const h=limited?216:360,w=Math.round(h*1.4136)
  const target=new FeedTarget(w,h,samples)
  const camera=new PerspectiveCamera(52,w/h,.122,190)
  const text=overlay()
  const mat=new MeshBasicMaterial({map:target.texture})
  mat.customProgramCacheKey=()=>'robotics-video'
  mat.onBeforeCompile=s=>{
    s.uniforms.osd={value:text.texture}
    s.fragmentShader='uniform sampler2D osd;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec4 ink=texture2D(osd,vMapUv);
      float gray=dot(diffuseColor.rgb,vec3(.245,.679,.076));
      // Slight green cast, raised blacks and a soft knee on the
      // highlights of the monitor. Preserve colour in the midtones.
      vec3 sensor=mix(diffuseColor.rgb,vec3(gray),.31);
      vec3 video=sensor*vec3(.947,1.038,.925)/(1.+.37*sensor/max(vec3(.01),diffuse));
      vec2 centered=vMapUv-.5;
      float detail=smoothstep(.001,.004,fwidth(vMapUv.y));
      float scan=1.-.064*(1.-detail)*cos(vMapUv.y*2073.);
      video=video*(1.-.414*dot(centered,centered))*scan+vec3(.008,.013,.012)*diffuse;
      diffuseColor.rgb=mix(video,ink.rgb*diffuse,ink.a);`)
  }
  const plane=new Mesh(new PlaneGeometry(),mat)
  plane.userData.monitor=index
  plane.name='Robotics monitor '+(index+1)
  let prior=-1,mag=-1,selected=false
  const record={plane,camera,target,refresh:-Infinity,when:-Infinity,visible:false,
    sweep:undefined as number|undefined,index,select,timecode}
  function timecode(frame:OrbitFrame){
    const {when}=frame
    recorded(mat,frame)
    if(Math.floor(record.when/1000)!==Math.floor(when/1000))text.paint(prior,mag,selected,when)
    record.when=when
  }
  function select(route:VideoRouter){
    const source=route.feeds[index],zoom=route.zoom(index),on=route.selected===index
    if(prior===source&&mag===zoom&&on===selected)return
    text.paint(source,zoom,on,record.when)
    selected=on
    if(prior===source&&mag===zoom)return
    const [,eye,look,fov]=points[source]
    camera.position.set(...eye)
    camera.up.copy(up)
    camera.lookAt(...look)
    camera.fov=fov
    camera.zoom=zoom
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    prior=source
    mag=zoom
    record.refresh=record.when=-Infinity
  }
  return record
}

const statusGeometry=new PlaneGeometry(.0048,.0024)
const hitGeometry=new PlaneGeometry()
const statusMaterials=[black,green].map(color=>new MeshBasicMaterial({color}))
const localX=new Vector3()
const mount=(node:Mesh,at:XYZ,normal:XYZ,up:XYZ)=>{
  node.position.set(...at)
  node.up.set(...up)
  node.lookAt(localX.set(...normal).add(node.position))
}

// A brief glance can use a recent frame. Bound its age on both clocks
// so repeated turns and large changes in orbital time still refresh it.
export function recentVideo(now:number,refresh:number,when:number,recorded:number,sweep?:number){
  return sweep!==undefined&&now-sweep<1300&&now-refresh<10000&&Math.abs(when-recorded)<30000
}

export class VideoBank{
  private route=new VideoRouter()
  private indicators:{control:VideoControl,lens:Mesh}[]=[]
  // Kibo installs channels 1, 2, 0 in that order. A frame can run
  // between those installations while the new room is still hidden.
  private records:(ReturnType<typeof createMonitor>|undefined)[]=[]
  readonly keys:Mesh[]=[]
  constructor(private limited:boolean,private samples=limited?0:2){}
  add(index:number){
    // Both RWS locations can watch one routed feed. Each has a separate
    // physical display, with one render target and overlay per channel.
    const existing=this.records[index]
    if(existing)return existing.plane.clone()
    const record=createMonitor(index,this.limited,this.samples)
    this.records[index]=record
    record.select(this.route)
    return record.plane.clone()
  }
  keypad(group:Group,buttons:VideoControl[]){
    for(const control of buttons){
      const {at,up,normal,width,height}=control
      const key=new Mesh(hitGeometry,statusMaterials[0])
      mount(key,at,normal,up)
      key.scale.set(width,height,1)
      key.visible=false
      key.userData={control,room:group.name}
      this.keys.push(key)
      group.add(key)
      const lens=new Mesh(statusGeometry,statusMaterials[0])
      mount(lens,at,normal,up)
      lens.translateY(height*.301)
      lens.translateZ(.00048)
      lens.name='Console lamp'
      this.indicators.push({control,lens})
      group.add(lens)
    }
    this.select()
  }
  private select(){
    for(const r of this.records)r?.select(this.route)
    for(const {control,lens} of this.indicators)lens.material=statusMaterials[Number(this.route.isLit(control))]
  }
  act(mesh:Mesh){
    const {monitor,control}=mesh.userData
    const message=control?this.route.press(control):this.route.cycle(monitor)
    this.select()
    return message
  }
  brightness(value:number){
    for(const r of this.records)r?.plane.material.color.setScalar(value)
  }
  show(i:number){
    const record=this.records[i]
    if(record)record.visible=true
  }
  // Each selected feed can update with the simulation paused. Stagger
  // the three draws, and drop work for off-camera and distant monitors.
  update(renderer:WebGLRenderer,exterior:Exterior,sky:Space,frame:OrbitFrame,now:number,fast:boolean,oldest=Infinity,turning=false){
    let next:typeof this.records[number]|undefined
    const delay=(this.limited||fast)?2060:668
    for(const m of this.records){
      if(!m)continue
      // Seeing another instrument as we turn does not mean that the
      // operator has been watching this particular feed.
      if(m.visible&&turning)m.sweep??=now
      else m.sweep=undefined
      if(!m.visible)continue
      m.visible=false
      if(now-m.refresh<delay||Math.abs(m.when-frame.when)<280)continue
      if(recentVideo(now,m.refresh,frame.when,m.when,m.sweep))continue
      if(!next||next.refresh>m.refresh)next=m
    }
    if(!next||next.refresh>oldest)return false
    const old=renderer.getRenderTarget()
    try{
      renderer.setRenderTarget(next.target)
      renderer.clear()
      exterior.light(frame,now)
      sky.render(frame,next.camera,now,true)
      renderer.render(exterior.scene,next.camera)
    }finally{renderer.setRenderTarget(old)}
    next.timecode(frame)
    next.refresh=now
    return true
  }
}
