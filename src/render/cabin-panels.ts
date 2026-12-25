import {
  Color,MathUtils,Matrix4,Quaternion,RectAreaLight,Vector3,type Scene,
} from 'three'
import type {Room,XYZ} from '../station/layout'

export interface Panel {
  at:Vector3
  rotation:Quaternion
  normal:Vector3
  color:Color
  width:number
  height:number
  intensity:number
  range:number
  display?:Vector3
}

// The offline solver emits along u × v. Three's rectangle faces local
// negative Z, so reverse v when constructing its world basis.
export function panel(at:Vector3,room:Room,u:XYZ,v:XYZ,power:number,rgb:XYZ):Panel{
  const right=new Vector3(...u).applyQuaternion(room.rotation)
  const up=new Vector3(...v).applyQuaternion(room.rotation)
  const width=2*right.length(),height=2*up.length()
  if(!(width>0&&height>0))throw Error('Missing cabin lamp dimensions')
  right.normalize()
  up.normalize()
  const normal=right.clone().cross(up).normalize()
  const rotation=new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(right,up.negate(),normal.clone().negate()))
  return {at,rotation,normal,color:new Color(...rgb),width,height,
    intensity:power/(width*height),range:Infinity}
}

let initializing:Promise<void>|undefined
const delta=new Vector3()

// Keep the number of GLSL lights constant across cabins. On high settings
// evaluate the extended specular reflection using Three's LTC tables.
// More distant fixtures remain visible in the prefiltered cabin probe.
export class CabinPanels {
  private sources:Panel[]=[]
  private pool:RectAreaLight[]=[]
  private using=false
  get active(){return this.using}
  add(source:Panel){this.sources.push(source)}
  async initialize(scene:Scene){
    try{
      initializing??=import('three/addons/lights/RectAreaLightUniformsLib.js')
        .then(({RectAreaLightUniformsLib})=>RectAreaLightUniformsLib.init())
      await initializing
    }catch{
      initializing=undefined
      return
    }
    if(this.pool.length)return
    this.pool=Array.from({length:6},()=>new RectAreaLight(0xffffff,0,.1,.4))
    scene.add(...this.pool)
    this.using=true
  }
  enable(on:boolean){
    if(!this.pool.length||this.using===on)return
    this.using=on
    for(const light of this.pool)light.visible=on
  }
  update(position:Vector3,tint:Color,brightness:number){
    if(!this.using)return
    for(const p of this.sources){
      delta.subVectors(position,p.at)
      const distance=delta.lengthSq()
      // LCDs produce a local highlight. Let brighter ceiling fixtures win
      // at longer distances, then free the slots when they dim.
      const rank=p.display?distance*(1.22+brightness*1.7)+.19*brightness:distance/Math.max(.001,brightness)
      p.range=delta.dot(p.normal)>.006?rank:Infinity
    }
    this.sources.sort((a,b)=>a.range-b.range)
    const limit=Math.min(18,this.sources[this.pool.length]?.range??18)
    for(let i=0;i<this.pool.length;i++){
      const light=this.pool[i],p=this.sources[i]
      if(!p||p.range>=limit||!p.display&&brightness<.00001){light.intensity=0;continue}
      const weight=1-MathUtils.smoothstep(p.range,limit*.57,limit)
      light.position.copy(p.at)
      light.quaternion.copy(p.rotation)
      if(p.display)light.color.setRGB(p.display.x,p.display.y,p.display.z)
      else light.color.copy(p.color).multiply(tint)
      light.width=p.width
      light.height=p.height
      light.intensity=p.intensity*(p.display?1:brightness)*weight*.887
    }
  }
}
