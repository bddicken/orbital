import {
  AmbientLight, Color, Group, HemisphereLight, MathUtils, Mesh, PointLight, SpotLight, Vector3, type Vector4, type Camera, type MeshBasicMaterial, type Scene,
} from 'three'
import type {OrbitFrame} from '../orbit'
import {CabinResponse} from '../render/cabin-response'
import {CabinPanels,panel} from '../render/cabin-panels'
import {fixtureRange} from '../render/cabin-irradiance'
import {SunMask,sunDistance,sunMaskLayer} from '../render/sun-mask'
import type {WindowShadows} from '../render/window-shadows'
import {incidentSun,kiboAxis,kiboGlass,sunWhite} from './window-layout'
import {ScreenField,type ScreenLight} from '../render/screen-meter'
import type {ConsoleLocation} from './workstations'
import type {Profile} from '../flight/profile'
import {stationSun} from '../render/solar'
import {deckWindows,modules,poiskPorts,type Room,type RoomId,type XYZ} from './layout'
import {questMouth} from './quest'
import {domeGlass,domeStep,openingArc,shutterIndices,type Shutters} from './cupola'
import {poiskGlass} from './poisk'

import {WindowFields} from './daylight'
import {fixtureOptics} from '../render/fixture-optics'
import {PanelClock} from './panel-clock'
import {cabinPrograms,LuminaireControls,screenLevel,type LampControls} from './ssla'
export {cabinPrograms,lightLabel,programs,type Program} from './ssla'

interface Source {
  at:Vector3
  rgb:Color
  power:number
  independent:boolean
  screen:boolean
  display?:{lamp:ScreenLight;normal:Vector3}
  distance:number
  rank:number
  extended:boolean
}

const neutral=new Color(1,1,1)
const lock={id:'crewlock' as const,origin:questMouth,normal:new Vector3(0,-1,0),bounce:1.38,cone:.064,dome:false}
const poisk=poiskPorts.map(({center,normal},pane)=>({id:'poisk' as const,origin:center,normal,
  bounce:3.71*Math.PI*poiskGlass.radius**2,cone:.086,dome:false,pane}))
// Both Kibo windows fit on one projection centred between the bores.
const kiboRim=(side:number)=>modules.kibo.world(kiboAxis(side),kiboGlass.height,modules.kibo.length/2-kiboGlass.lip)
const kibo={id:'kibo' as const,origin:kiboRim(0),
  normal:modules.kibo.axis,cone:.078,dome:false}
const portals=[
  {id:'cupola' as const,origin:modules.cupola.world(0,0,.428),normal:modules.cupola.axis,bounce:1.99,cone:.102,dome:true},
  ...[-1,1].map((s,pane)=>({id:'kibo' as const,origin:kiboRim(s),pane,
    normal:modules.kibo.axis,bounce:3.71*Math.PI*kiboGlass.radius**2,cone:.113,dome:false})),
  ...poisk,
  ...(['destiny','zvezda','nauka'] as const).map(id=>{
    const room=modules[id],deck=deckWindows[id]!
    return {id,origin:room.world(0,-(deck.height??room.radius)+.025,deck.offset),
      normal:room.up.clone().negate(),bounce:.762,cone:.073,dome:false}
  })
]
type Portal=typeof portals[number]|typeof lock
function sunPortal(id:RoomId,sun:Vector3,near:Portal){
  if(id==='kibo')return kibo
  if(id==='poisk')return poisk[sun.dot(poisk[0].normal)>0?0:1]
  return id===near.id?near:portals.find(p=>p.id===id)??near
}
const {smoothstep}=MathUtils
const tint=new Color()
const ambient=new Color(0xf1f5ff),sky=new Color(0xe0eaff),ground=new Color(0xffefdc)
// Projected collecting area. The side panes see a smaller fraction
// of the Earth disc, with the rest opening to black sky.
const nadirArea=Math.PI*domeGlass.radius**2
const sideArea=domeGlass.sideHeight*(domeGlass.lowerWidth+domeGlass.upperWidth)*.5*.61
const apertureArea=nadirArea+6*sideArea
const rim=shutterIndices.map(i=>{
  const a=i*domeStep
  return modules.cupola.world(.626*Math.cos(a),.626*Math.sin(a),.289)
})

// The clear blue edge of a window still casts light when the fixtures
// are dark. Use a narrow cone with constant irradiance to approximate
// parallel sunlight and keep the shadow texels at window scale.
class WindowLight {
  private bounce=new PointLight(0x95cafb,1,3.75,1.55)
  outside?:WindowShadows
  private beam=new SpotLight(0xffffff,0,0,.1,.3,0)
  private mask=new SunMask()
  private covers?:Shutters
  private direction=new Vector3()
  private selected?:Portal|typeof kibo
  private changed=-1
  private occupied=false
  private exit=-1
  private travel=0
  private lids?:Group
  private lidsChanged=false
  private revision=-1
  private kiboRevision=-1
  private throughput=1
  private centroid=portals[0].origin.clone()
  private get poisk(){return this.daylight.poisk}
  constructor(private scene:Scene,private daylight:WindowFields){
    scene.add(this.bounce,this.beam,this.beam.target,this.mask)
    this.beam.castShadow=true
    const {shadow}=this.beam
    shadow.mapSize.set(1024,1024)
    shadow.autoUpdate=false
    shadow.camera.near=sunDistance-4
    shadow.camera.far=sunDistance+40
    shadow.camera.layers.enable(sunMaskLayer)
    shadow.normalBias=.0019
    shadow.bias=-.000021
    shadow.radius=1.33
  }
  lowPower(){
    this.beam.castShadow=false
    this.beam.map=null
    this.outside?.kiboLids.removeFromParent()
    this.outside=undefined
  }
  project(shadow:WindowShadows){
    this.outside?.kiboLids.removeFromParent()
    this.outside=shadow
    this.scene.add(shadow.kiboLids)
    this.beam.map=shadow.map
    this.selected=undefined
  }
  shutters(shutters:Shutters){
    if(this.revision===shutters.revision)return
    if(!this.lids&&this.beam.castShadow&&shutters.lids.children.length){
      // Cabin and exterior render in separate depth buffers. Reuse the
      // actual moving geometry only in the interior shadow camera.
      this.lids=shutters.lids.clone()
      this.lids.traverse(node=>{
        if(node instanceof Mesh){
          node.layers.set(sunMaskLayer)
          node.castShadow=true
        }
      })
      this.scene.add(this.lids)
    }
    this.covers=shutters
    this.revision=shutters.revision
    this.centroid.set(0,0,0)
    let area=0
    for(const i of shutterIndices){
      const angle=shutters.open[i]*openingArc
      const fraction=shutters.transmission(i)
      const weight=(i===6?nadirArea:sideArea)*fraction
      area+=weight
      this.centroid.addScaledVector(i===6?portals[0].origin:rim[i],weight)
      if(this.lids)this.lids.children[i].children[0].rotation.y=angle
    }
    if(area>1e-5)this.centroid.divideScalar(area)
    else this.centroid.copy(portals[0].origin)
    this.throughput=area/apertureArea
    this.lidsChanged=true
    if(this.selected?.dome)this.beam.shadow.needsUpdate=true
  }
  // The cabin shadow camera sees a moving drawer or handwheel. The
  // exterior silhouette stays valid and the lids have their own revision.
  cabinMoved(){this.beam.shadow.needsUpdate=true}
  invalidate(){
    this.selected=undefined
    this.cabinMoved()
  }
  occupant(profile:Profile){
    if(!this.occupied&&this.beam.intensity>0&&this.mask.reaches(profile)){
      this.occupied=true
      this.beam.shadow.needsUpdate=true
    }
  }
  update(position:Vector3,frame:OrbitFrame,now:number,aperture:number,active?:RoomId){
    // Poses can change even while orbital time stands still. Also clear
    // the previous silhouette once after switching to first person.
    if(this.occupied){
      this.beam.shadow.needsUpdate=true
      this.occupied=false
    }
    let nearest:Portal=lock,best=aperture>0?position.distanceToSquared(lock.origin):Infinity
    for(const portal of portals){
      const d=portal.origin.distanceToSquared(position)
      if(d<best){nearest=portal;best=d}
    }
    const strength=(1-smoothstep(best,3.7,10.56))*(nearest===lock?aperture:1)
    const earth=smoothstep(frame.sun.y,-.246,.38)
    this.bounce.position.copy(nearest.dome?this.centroid:nearest.origin)
    if(nearest.dome)this.bounce.position.addScaledVector(nearest.normal,.165)
    const pane='pane' in nearest?nearest.pane:0
    const bounced=nearest.dome?this.throughput:this.daylight.covers(nearest.id)?.transmission(pane)??1
    const fill=nearest.id==='poisk'&&nearest.pane===this.poisk.pane?
      MathUtils.lerp(nearest.bounce*bounced,lock.bounce,this.poisk.clear):nearest.bounce*bounced
    this.bounce.intensity=strength*fill*(.012+.87*earth+(nearest.dome?.17:.07)*frame.illumination)
    // The small fill follows the nearby pane. A shaft of sunlight can
    // reach the other end of the module, independent of eye position.
    // Poisk's windows face opposite directions, so follow the lit one.
    const light=stationSun(frame)
    const source=sunPortal(active??nearest.id,light.direction,nearest)
    const {origin,normal,dome,cone}=source
    const incidence=light.direction.dot(normal)
    const sun=smoothstep(incidence,dome?-.42:.12,dome?-.016:.44)
    const admitted=source.id==='poisk'?this.poisk.transmission(source.pane)>0:!dome||this.throughput>0
    this.beam.intensity=this.beam.castShadow&&light.mean>.001&&admitted?(active?1:strength)*sun*incidentSun:0
    if(this.lids)this.lids.visible=dome&&this.beam.intensity>0
    if(!this.beam.intensity){
      if(this.outside)this.outside.kiboLids.visible=false
      return
    }
    this.beam.color.copy(sunWhite).multiply(light.color)
    const travel=this.direction.distanceToSquared(light.direction)
    const exit=source.id==='poisk'?this.poisk.pane:-1
    const recast=source!==this.selected||this.exit!==exit||travel>.000025||
      now-this.changed>57&&(travel>.0000005||this.outside?.moved===true)
    if(recast){
      this.selected=source
      this.exit=exit
      this.direction.copy(light.direction)
      this.beam.position.copy(origin).addScaledVector(light.direction,sunDistance)
      this.beam.target.position.copy(origin)
      this.beam.angle=Math.atan(25*cone/sunDistance)
      this.changed=now
    }
    const jem=source.id==='kibo',shutters=this.daylight.kibo
    const changed=recast||dome&&this.lidsChanged||jem&&shutters.revision!==this.kiboRevision
    if(changed){
      if(recast||dome)this.mask.align(source.id,origin,this.direction,dome?this.covers?.open:undefined,exit)
      if(recast)this.outside?.update(source.id,this.mask,this.beam,light,exit)
      if(dome&&this.covers)this.outside?.shutters(this.covers,recast)
      if(jem){
        this.outside?.kibo(shutters.open,recast)
        this.kiboRevision=shutters.revision
      }
      this.lidsChanged=false
    }
    // Keep the zero transmission for the reflected sunlight table, but
    // skip the cabin shadow pass while solid hardware covers every bore.
    const {apertures}=this.mask,shade=this.outside?.transmission
    if(!apertures.length||apertures.every(({pane})=>shade?.[pane]===0||
      jem&&shutters.open[pane]===0)){
      this.beam.intensity=0
      if(this.lids)this.lids.visible=false
    }else if(changed||source===lock||this.travel!==this.poisk.travel)this.beam.shadow.needsUpdate=true
    if(this.outside)this.outside.kiboLids.visible=jem&&this.outside.includesLids&&this.beam.intensity>0
    this.travel=this.poisk.travel
    return this.outside
  }
}

export class CabinLighting extends LuminaireControls {
  private clock=new PanelClock()
  private sources:Source[]=[]
  readonly panels=new CabinPanels()
  readonly daylight=new WindowFields()
  paneSun?:Float32Array
  readonly response=new CabinResponse()
  readonly screens=new Map<RoomId,ScreenField>()
  private ray=new Vector3()
  private pool=Array.from({length:6},()=>new PointLight(0xffffff,0,4,2))
  private glow=new AmbientLight(ambient,1.18)
  private sky=new HemisphereLight(sky,ground,1.18)
  // Chromatic adaptation also applies to the room in a reflection.
  readonly balance=new Color()
  readonly transport=new Color()
  private window:WindowLight
  private current=new Color()
  private last=0
  private adapted=0
  readonly emitter=new Vector3()
  readonly lamps=new Color(2.3,2.3,2.3)
  aperture=0
  brightness=1
  // Leave headroom for the image of a lamp above a white rack. Only the
  // switchable cabin circuit uses this exposure, including its reflections.
  get output(){return this.response.exposure*this.brightness}
  windowTint(material:MeshBasicMaterial){
    material.color.setHex(0x88b8cf).multiply(this.current).multiplyScalar(this.output)
  }
  windowReturn(out:Vector4,closed:number){
    const {r,g,b}=this.current,k=.135*this.output
    out.set(r*k,g*k,b*k,closed)
  }
  screen=1
  constructor(private scene:Scene){
    super()
    this.window=new WindowLight(scene,this.daylight)
    scene.add(...this.pool,this.glow,this.sky)
  }
  fixture(room:Room,lamp:{at:XYZ;rgb:XYZ;power:number;independent?:boolean;u?:XYZ;v?:XYZ;controls?:LampControls}){
    if(lamp.controls)this.mount(room,lamp.controls)
    const {power,rgb,independent,u,v}=lamp
    const at=room.world(...lamp.at)
    const extended=!!(u&&v&&!independent&&rgb[1]>=.24)
    if(extended&&u&&v)this.panels.add(panel(at,room,u,v,power,rgb))
    this.add(at,power,rgb,false,independent,extended)
    return at
  }
  monitors(room:Room,consoles:ConsoleLocation[]){
    const field=new ScreenField(room.id,consoles)
    this.screens.set(room.id,field)
    consoles.forEach(({at,width,height,normal,up},i)=>{
      const vertical=new Vector3(...up)
      const horizontal=vertical.clone().cross(new Vector3(...normal))
      const screen=panel(room.world(...at),room,horizontal.multiplyScalar(width/2).toArray(),
        vertical.multiplyScalar(height/2).toArray(),width*height*.86,[1,1,1])
      screen.display=field.sources[i].emitted
      this.panels.add(screen)
      const axis=screen.normal
      const pos=room.world(...at).addScaledVector(axis,.106)
      this.sources.push({at:pos,power:width*height*1.92,rgb:new Color(),screen:true,
        independent:true,extended:true,distance:Infinity,rank:Infinity,
        display:{lamp:field.sources[i],normal:axis}})
    })
    return field
  }
  add(at:Vector3,power:number,rgb:XYZ,screen=false,independent=false,extended=false){
    this.sources.push({at,power,rgb:new Color(...rgb),distance:Infinity,rank:Infinity,screen,extended,
      independent:independent||screen||rgb[1]<.24})
  }
  shutters(shutters:Shutters){
    this.window.shutters(shutters)
    this.daylight.shutters=shutters
  }
  reduce(){
    this.window.lowPower()
  }
  project(shadow:WindowShadows){this.window.project(shadow)}
  cabinMoved(){this.window.cabinMoved()}
  changed(){this.window.invalidate()}
  occupant(profile:Profile){this.window.occupant(profile)}
  invalidate(){
    this.changed()
    this.last=0
  }
  fixtures(material:MeshBasicMaterial){
    fixtureOptics(material,this.lamps,this.emitter,this.indicators,this.clock.masks)
  }
  update(position:Vector3,frame:OrbitFrame,now:number,luminance?:number,camera?:Camera){
    this.clock.update(frame.when)
    const {white}=cabinPrograms[this.program]
    const cd=this.cd
    const elapsed=Math.max(now-this.last,0)
    const reset=this.last===0||elapsed>720
    const response=reset?1:1-Math.exp(-.008*elapsed)
    // The eye adjusts more slowly after the cabin goes dark.
    this.adapted+=((cd===0?1:0)-this.adapted)*(reset?1:1-Math.exp(-elapsed*(cd===0?.0012:.008)))
    this.last=now
    this.current.lerp(white,response)
    // Split each doubling between increased light and eye adaptation.
    // The dimmer remains continuous across the overlapping SSLA ranges.
    const target=Math.sqrt(cd/cabinPrograms.general.cd)
    this.brightness+=(target-this.brightness)*response
    this.screen+=(screenLevel(target)-this.screen)*response
    const shadow=this.window.update(position,frame,now,this.aperture,this.daylight.solar?.id)
    this.paneSun=shadow?.includesLids?shadow.transmission:undefined
    this.daylight.update(frame,shadow,now)
    this.response.update(camera?.position??position,this.daylight,this.brightness,elapsed,reset,luminance,camera)
    for(const [id,field] of this.screens){
      field.adjust(elapsed,this.adapted,this.screen,this.daylight.brightness(id),reset,frame)
    }
    this.illuminate(position,this.current,this.output,this.adapted)
  }
  // The two airlocks capture the room once for their suit visors. Use
  // a neutral overhead circuit so a first visit with the lights out
  // can't leave a permanently dark reflection after switching them on.
  reference<T>(eye:Vector3,render:()=>T):T{
    const intensity=this.scene.environmentIntensity
    this.illuminate(eye,neutral,1,0)
    try{return render()}
    finally{
      this.illuminate(eye,this.current,this.output,this.adapted)
      this.scene.environmentIntensity=intensity
    }
  }
  private illuminate(position:Vector3,white:Color,level:number,adapted:number){
    this.panels.update(position,white,level)
    this.lamps.copy(white).multiplyScalar(8.2*level+.012)
    for(const l of this.sources){
      l.distance=l.at.distanceToSquared(position)
      if(l.display){
        const {normal,lamp}=l.display
        const cosine=this.ray.subVectors(position,l.at).normalize().dot(normal)
        l.rgb.setRGB(lamp.emitted.x,lamp.emitted.y,lamp.emitted.z)
        l.rgb.multiplyScalar(smoothstep(cosine,-.26,.7))
      }
      l.rank=l.distance+(l.screen?5.8*level:l.independent?0:3.75*adapted)
    }
    this.sources.sort((a,b)=>a.rank-b.rank)
    // Fade the last source to zero where two candidates exchange rank.
    const cutoff=this.sources[this.pool.length]?.rank??25
    this.emitter.setScalar(0)
    let total=0
    for(let i=0;i<this.pool.length;i++){
      const p=this.pool[i],source=this.sources[i]
      if(!source){p.intensity=0;continue}
      const weight=1-smoothstep(source.rank,cutoff*.587,cutoff+.0001)
      p.distance=source.screen?1.29:source.independent?2.25:fixtureRange
      p.position.copy(source.at)
      p.color.copy(source.rgb)
      if(!source.independent)p.color.multiply(white)
      p.intensity=source.power*.894*Math.max(0,1-source.distance/25)*weight*(source.display?1:source.screen?this.screen:source.independent?1:level)
      const lux=p.intensity*(source.display?p.color.g:1)/(.34+source.distance)
      if(this.panels.active&&source.extended)p.intensity=0
      this.emitter.addScaledVector(p.position,lux*lux)
      total+=lux*lux
    }
    if(total>1e-6)this.emitter.divideScalar(total)
    else this.emitter.copy(position)
    const observatory=1-smoothstep(position.distanceToSquared(modules.cupola.end),1.56,5.12)
    // Leave just enough diffuse light to navigate the unpowered bays.
    // Lit equipment, monitors and windows have their own transport.
    tint.copy(white).multiplyScalar(.991*level+.009+.03*adapted)
    this.glow.color.copy(ambient).multiply(tint)
    this.glow.intensity=1.14-observatory*.679
    this.sky.color.copy(sky).multiply(tint)
    this.sky.groundColor.copy(ground).multiply(tint)
    this.sky.intensity=1.04-observatory*.36
    this.scene.environmentIntensity=.004+.204*level+.003*adapted
    // Partial chromatic adaptation to the prevailing white point.
    // A warm bedtime lamp still looks warm, especially on the diffuser,
    // while the racks stop looking as if shot through an orange gel.
    this.balance.copy(white).lerp(neutral,.45-.216*adapted)
    this.transport.copy(this.balance).multiplyScalar(level+.005+.0085*adapted)
  }
}
