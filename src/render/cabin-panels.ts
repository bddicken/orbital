import {
  Color,LinearFilter,MathUtils,Matrix4,Quaternion,RectAreaLight,RGFormat,Vector2,Vector3,Vector4,type Scene,type Texture,
} from 'three'
import type {Room,RoomId,XYZ} from '../station/layout'
import {lightFile} from '../station/cabin-assets'
import {ShaderVariant} from './shader-variant'
import {discard} from './cabin-texture'
import {lightChannels,type LightTexture} from './cabin-lightmaps'
import {stageTexture} from './staged-upload'

export interface Panel {
  room:RoomId
  at:Vector3
  rotation:Quaternion
  normal:Vector3
  color:Color
  width:number
  height:number
  intensity:number
  range:number
  facing:number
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
  return {room:room.id,at,rotation,normal,color:new Color(...rgb),width,height,
    intensity:power/(width*height),range:Infinity,facing:0}
}

let initializing:Promise<void>|undefined
const delta=new Vector3()

// A fixed layout lets different cabins share the same shader. Kibo has
// the most sources, with sixteen luminaires and twelve displays. Store
// world centre and two half axes, with radiance in the spare components.
export const maxPanels=32
export const panelBands=16
export const panelPixels=256
// A local search covers the lights above a rack and the ones opposite
// it. On Ultra allow a longer view down the aisle at grazing angles.
const local={lamp:3.18,screen:1.36,axial:2.5}
const wide={lamp:4.6,screen:2,axial:1.5}
export class PanelField {
  readonly uniforms={
    uPanelFrame:{value:new Float32Array(maxPanels*12)},
    uPanelBands:{value:new Int32Array(panelBands*4)},
    uPanelAxis:{value:new Vector4()},
    uPanelRange:{value:new Vector3()},
    uBandsPerMetre:{value:0},
    uPanelDepth:{value:null as Texture|null},
    // Reciprocal row count and the contribution of the streamed data.
    uPanelAtlas:{value:new Vector2()},
  }
  private panels:Panel[]=[]
  private range?:typeof local
  private loading?:Promise<void>
  private started=0
  private retry=0
  private generation=0
  constructor(private room:Room,readonly fine:ShaderVariant){
    const {axis,start,length}=room
    this.uniforms.uPanelAxis.value.set(axis.x,axis.y,axis.z,-axis.dot(start))
    this.uniforms.uBandsPerMetre.value=panelBands/length
  }
  add(p:Panel){
    if(this.panels.length>=maxPanels)throw Error('Too many extended lights in '+p.room)
    if(this.loading)this.release()
    this.panels.push(p)
    this.range=undefined
  }
  // One small hemisphere per source. A missing or outdated image leaves
  // the ordinary lightmap-based estimate in place.
  prepare(load:(file:string)=>Promise<LightTexture>=file=>lightChannels(file,2),immediate=false){
    if(!this.panels.length||this.loading||this.retry>performance.now())return this.loading
    const generation=this.generation,rows=Math.ceil(this.panels.length/4)
    // The red channel is compatible with older tabs. A fresh URL keeps
    // their cached single-channel map out of the two-channel decoder.
    const file=lightFile(this.room.id,'.lamps.webp')
    this.loading=load(file+(file.includes('?')?'&':'?')+'coverage=1').then(async map=>{
      const {width,height}=map.image
      if(generation!==this.generation||width!==4*panelPixels||height!==rows*panelPixels){
        discard(map)
        return
      }
      map.format=RGFormat
      map.magFilter=map.minFilter=LinearFilter
      map.generateMipmaps=false
      map.needsUpdate=true
      await stageTexture(map)
      if(generation!==this.generation){
        discard(map)
        return
      }
      this.uniforms.uPanelDepth.value=map
      this.started=performance.now()
      this.uniforms.uPanelAtlas.value.set(1/rows,immediate?1:0)
    }).catch(()=>{
      if(generation!==this.generation)return
      this.loading=undefined
      this.retry=performance.now()+15000
    })
    return this.loading
  }
  release(){
    this.generation++
    this.loading=undefined
    this.retry=0
    const {uPanelDepth,uPanelAtlas}=this.uniforms
    if(uPanelDepth.value)discard(uPanelDepth.value)
    uPanelDepth.value=null
    uPanelAtlas.value.set(0,0)
  }
  // Cull by distance down the aisle before shading. Each band includes
  // every lamp and LCD in range at either end. Only zero-weight lights
  // can enter or leave the list as a surface crosses a band boundary.
  private index(range:typeof local){
    const {uPanelBands:bands,uPanelAxis:{value:axis},uBandsPerMetre:scale}=this.uniforms
    this.uniforms.uPanelRange.value.set(range.lamp**2,range.screen**2,range.axial**2-1)
    const z=({at}:Panel)=>axis.x*at.x+axis.y*at.y+axis.z*at.z+axis.w
    this.panels.sort((a,b)=>Number(!!a.display)-Number(!!b.display)||z(a)-z(b))
    const data=this.uniforms.uPanelFrame.value
    bands.value.fill(0)
    for(const [i,lamp] of this.panels.entries()){
      lamp.at.toArray(data,i*12)
      delta.set(lamp.width*.5,0,0).applyQuaternion(lamp.rotation).toArray(data,i*12+4)
      delta.set(0,lamp.height*.5,0).applyQuaternion(lamp.rotation).toArray(data,i*12+8)
      const reach=(lamp.display?range.screen:range.lamp)/range.axial
      const first=Math.max(0,Math.floor((z(lamp)-reach)*scale.value))
      const last=Math.min(panelBands-1,Math.floor((z(lamp)+reach)*scale.value))
      for(let j=first;j<=last;j++){
        const k=j*4+(lamp.display?2:0)
        if(!bands.value[k+1])bands.value[k]=i
        bands.value[k+1]=i+1
      }
    }
    this.range=range
  }
  update(tint:Color,brightness:number){
    const range=this.fine.on?wide:local
    if(this.range!==range)this.index(range)
    const atlas=this.uniforms.uPanelAtlas.value
    if(atlas.x&&atlas.y<1)atlas.y=MathUtils.smoothstep(performance.now()-this.started,0,194)
    const data=this.uniforms.uPanelFrame.value
    for(let i=0;i<this.panels.length;i++){
      const {intensity,color,display}=this.panels[i]
      const k=i*12
      data[k+3]=intensity*(display?display.x:color.r*tint.r*brightness)
      data[k+7]=intensity*(display?display.y:color.g*tint.g*brightness)
      data[k+11]=intensity*(display?display.z:color.b*tint.b*brightness)
    }
  }
}

// A moving object can cross a hatch. Keep the nearby Three lights for
// those objects and for the broad reflections on Full.
export class CabinPanels {
  private sources:Panel[]=[]
  private rooms=new Map<RoomId,PanelField>()
  private pool:RectAreaLight[]=[]
  private using=false
  readonly fine=new ShaderVariant()
  get active(){return this.using}
  prepare(id:RoomId,immediate=false){return this.rooms.get(id)?.prepare(undefined,immediate)}
  release(id:RoomId){this.rooms.get(id)?.release()}
  // Compiling another view can briefly hide the light pool. Only a
  // lasting change of quality should evict the maps of every room.
  releaseMaps(){
    for(const field of this.rooms.values())field.release()
  }
  resetTextures(){
    for(const field of this.rooms.values())field.uniforms.uPanelDepth.value?.dispose()
  }
  field(room:Room){
    let field=this.rooms.get(room.id)
    if(!field){
      field=new PanelField(room,this.fine)
      for(const p of this.sources)if(p.room===room.id)field.add(p)
      this.rooms.set(room.id,field)
    }
    return field
  }
  add(source:Panel){
    this.sources.push(source)
    this.rooms.get(source.room)?.add(source)
  }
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
    for(const field of this.rooms.values())field.update(tint,brightness)
    for(const p of this.sources){
      delta.subVectors(position,p.at)
      // Prefer lamps that show a large projected area. A diffuse panel
      // also lights nearby objects when viewed edge-on. Fade its light
      // first, then release the slot gradually as the eye moves behind it
      // so the next lamp doesn't switch on all at once.
      const distance=delta.lengthSq()+.034
      p.facing=delta.dot(p.normal)
      const cosine=Math.max(0,p.facing/Math.sqrt(distance))
      const rank=p.display?distance*(1.22+brightness*1.7)+.19*brightness:distance/Math.max(.001,brightness)
      p.range=rank/(.35+.65*cosine)+18*(1-MathUtils.smoothstep(p.facing,-.48,0))
    }
    this.sources.sort((a,b)=>a.range-b.range)
    const limit=Math.min(18,this.sources[this.pool.length]?.range??18)
    for(let i=0;i<this.pool.length;i++){
      const light=this.pool[i],p=this.sources[i]
      if(!p||p.range>=limit||!p.display&&brightness<.00001){light.intensity=0;continue}
      const weight=(1-MathUtils.smoothstep(p.range,limit*.57,limit))*MathUtils.smoothstep(p.facing,0,.19)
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
