import {
  CanvasTexture,Group,MathUtils,Mesh,MeshStandardMaterial,PerspectiveCamera,type Texture,
  SRGBColorSpace,TextureLoader,Vector3,
} from 'three'
import {SafetyLine} from './safety-line'
import {ExteriorLevels} from '../render/levels'
import {fabricSurface,sleeveDepth} from '../render/surfaces'
import {model,type Exterior} from '../station/exterior'
import {Pilot} from './pilot'
import {Spacewalker} from '../crew/emu'
import {Gauntlet,gloveProfile} from '../crew/gauntlet'
import {Gesture} from './gesture'
import {HatchGlove} from './hatch-glove'
import type {Interior} from '../station/interior'

const next=new Vector3()
// The two views share one body from this revision onward. In older
// cached files the helmet could not be hidden independently.
const pressureSuit=(orlan:boolean)=>orlan?model('crew/orlan',1):model('crew/emu',4)

function wristTag(side:number) {
  const canvas=document.createElement('canvas')
  canvas.width=144
  canvas.height=240
  const c=canvas.getContext('2d')!
  c.fillStyle='#dfd7bf'
  c.fillRect(0,0,144,240)
  c.lineWidth=2
  for(let i=1;i<144;i+=4){
    c.fillStyle=i%12===1?'#cdc6b3':'#d5ceb8'
    c.fillRect(i,0,1.7,240)
  }
  c.strokeStyle='#958975'
  c.setLineDash([5,4])
  c.strokeRect(9,8,126,214)
  c.fillStyle='#242224'
  c.textAlign='center'
  c.font='bold 59px sans-serif'
  c.fillText('OFF',72,95,120)
  const tex=new CanvasTexture(canvas)
  if(side<0){tex.repeat.x=-1;tex.offset.x=1}
  tex.colorSpace=SRGBColorSpace
  tex.anisotropy=4
  return new MeshStandardMaterial({map:tex,roughness:.88,vertexColors:true})
}

function glove(grip:Group,side:number) {
  const arm=new Group()
  arm.add(grip)
  arm.scale.x=side
  const omit:Mesh[]=[]
  arm.traverse(m=>{
    if(!(m instanceof Mesh))return
    if(side<0&&m.material.userData.rightHand)omit.push(m)
    m.receiveShadow=true
    if(m.material.name==='glove-print')m.material=wristTag(side)
  })
  for(const m of omit)m.removeFromParent()
  return arm
}

// The models have their own skin, glove morphs and hatch hand. The
// physical tether, elapsed time and fabric texture follow the pilot.
class Equipment {
  readonly line=new SafetyLine()
  elapsed=0
  showHands=true
  private loading?:Promise<Texture>
  constructor(private exterior:Exterior){
    exterior.nearby.crew.add(this.line.object)
    this.line.object.visible=false
    this.line.object.traverse(o=>{
      if(o instanceof Mesh)exterior.nearby.receive(o.material,'suit')
    })
  }
  load(){
    return this.loading??=this.install().catch(error=>{
      this.loading=undefined
      throw error
    })
  }
  private async install(){
    const [texture,hardware]=await Promise.all([
      new TextureLoader().loadAsync('./interior/fabrics.png'),model('tether'),
    ])
    this.line.fabric.value=texture
    this.line.fittings.install(hardware.scene)
    this.line.fittings.object.traverse(o=>{
      if(!(o instanceof Mesh))return
      o.receiveShadow=true
      if(o.material.name==='exterior-print')o.material.map=this.exterior.markings
      this.exterior.suitSurface(o.material)
    })
    return texture
  }
}

export class Suit {
  hatchHand?:HatchGlove
  private preparingHatch?:Promise<void>
  private hands:Group[]=[]
  private aperture:number[]=[]
  private cloth!:Texture
  private astronaut?:Spacewalker
  private loading?:Promise<Spacewalker>
  get focus(){return this.astronaut?.model.visible?this.astronaut.chest:undefined}
  get outline(){return this.astronaut?.model.visible?this.astronaut.outline:undefined}
  private flex:Mesh[][]=[]
  private gestures=[new Gesture(-1),new Gesture(1)]
  squeeze(hand:0|1){
    return (this.astronaut?.arms??this.gestures)[hand].contact.squeeze
  }
  private rig=new Group()
  private waking=true
  private levels:ExteriorLevels
  get showHands(){return this.equipment.showHands}
  set showHands(value:boolean){this.equipment.showHands=value}
  get elapsed(){return this.equipment.elapsed}
  get walker(){return this.astronaut}
  private get line(){return this.equipment.line}
  constructor(private exterior:Exterior,readonly orlan=false,private equipment=new Equipment(exterior)){
    this.levels=orlan?new ExteriorLevels():exterior.levels
    exterior.nearby.crew.add(this.rig)
    this.rig.visible=false
  }
  forPoisk(){
    return new Suit(this.exterior,true,this.equipment)
  }
  async init(){
    const [gloveModel,texture,body]=await Promise.all([
      this.orlan?model('orlan-glove',2):model('eva-glove',5),this.equipment.load(),
      pressureSuit(this.orlan).catch(()=>undefined),
      this.orlan?this.levels.load('./models/orlan-levels.bin?rev=1'):undefined,
    ])
    this.cloth=texture
    const hand=gloveModel.scene
    hand.traverse(o=>{
      if(o instanceof Mesh)(o.material as MeshStandardMaterial).color.setScalar(1.093)
    })
    this.hands=[glove(hand.clone(),-1),glove(hand,1)]
    if(body?.scene.getObjectByName('HelmetAndPack')){
      this.install(body.scene)
      return
    }
    // Partial downloads and clients with an older cached EMU can still
    // fly with the lightweight independent glove rig.
    this.aperture=gloveProfile(hand).aperture
    this.flex=this.hands.map((arm,i)=>{
      const meshes:Mesh[]=[]
      arm.updateMatrixWorld(true)
      arm.traverse(o=>{
        if(!(o instanceof Mesh)||!o.morphTargetInfluences)return
        meshes.push(o)
        if(o.material.name==='glove-soft'){
          o.material=o.material.clone()
          const pivot=o.worldToLocal(new Vector3(0,-.003,.212))
          const scale=o.matrixWorld.getMaxScaleOnAxis()
          const sleeve={rotation:this.gestures[i].elbow,pivot,scale}
          fabricSurface(o.material,texture,sleeve)
          this.exterior.nearby.cast(o,sleeveDepth(sleeve))
        }
        this.exterior.suitSurface(o.material)
      })
      return meshes
    })
    this.rig.add(...this.hands)
    this.levels.install(this.rig)
  }
  private install(scene:Group){
    const gloves=this.hands.map(hand=>new Gauntlet(hand,this.cloth,this.exterior.suitSurface))
    const body=new Spacewalker(scene,gloves,this.orlan)
    body.prepare(this.exterior,this.cloth,this.levels)
    return this.astronaut=body
  }
  prepareHatch(interior:Interior,room:'crewlock'|'poisk'){
    if(!this.showHands||!this.hands.length)return
    if(!this.hatchHand){
      this.hatchHand=new HatchGlove(this.hands[1],this.cloth)
      interior.scene.add(this.hatchHand.model)
      this.preparingHatch=interior.preparePerson(this.hatchHand)?.catch(error=>{
        // Shader preloading is optional. Keep the assembled hand for
        // the first draw and allow subsequent crossings to proceed.
        console.warn('Hatch glove upload deferred',error)
      })
    }
    return Promise.all([this.preparingHatch,interior.lightVolumes.prepare(room,performance.now())])
  }
  async pressure(){
    if(this.astronaut)return this.astronaut
    return this.loading??=pressureSuit(this.orlan).then(({scene})=>{
      if(!scene.getObjectByName('HelmetAndPack'))throw Error('Outdated suit model')
      return this.install(scene)
    }).catch(error=>{
      this.loading=undefined
      throw error
    })
  }
  startClock(){
    this.equipment.elapsed=0
  }
  advanceClock(dt:number){
    this.equipment.elapsed+=dt
    this.astronaut?.display.update(this.elapsed)
  }
  hide(){
    if(this.astronaut)this.astronaut.model.visible=false
    if(this.hatchHand)this.hatchHand.model.visible=false
    this.rig.visible=false
    this.line.object.visible=false
  }
  resetPose(){
    this.astronaut?.reset()
    this.line.reset()
    for(const gesture of this.gestures)gesture.reset()
    this.waking=true
  }
  update(enabled:boolean,camera:PerspectiveCamera,pilot:Pilot,now:number,dt:number,reveal=1,body?:Spacewalker){
    const lamp=this.exterior.lamp
    const walker=this.astronaut
    const work=this.exterior.nearby.work
    this.rig.visible=enabled&&!walker&&this.showHands&&reveal>0
    if(!this.rig.visible)this.waking=true
    const seated=pilot.ride?.arm
    if(walker&&!body)walker.model.visible=enabled&&this.showHands&&reveal>0
    this.line.object.visible=enabled
    this.line.orlan.value=this.orlan?1:0
    this.exterior.nearby.helmet.floods=walker?.floods
    lamp.intensity=enabled&&pilot.lamp?2*reveal:0
    if(!enabled||!walker)work.shadow()
    if(!enabled)return
    if(walker){
      walker.helmetView(!body)
      if(!body)walker.update(pilot,dt,reveal)
      work.shadow(this.outline)
      this.line.update(camera,pilot,now/1000,walker)
      // The lamps move with the helmet shell. Looking around inside it
      // or orbiting the suit with the chase camera cannot move the beam.
      lamp.position.copy(walker.lamp)
      lamp.up.set(0,1,0).applyQuaternion(walker.model.quaternion)
      lamp.target.position.copy(walker.lamp).addScaledVector(walker.beam,6)
      this.exterior.nearby.helmet.range(pilot.hull,!!pilot.grip,now,dt)
      return
    }
    this.rig.position.copy(camera.position)
    this.rig.quaternion.copy(camera.quaternion)
    const motion=pilot.evaMotion
    motion.sample(pilot.position,pilot.attitude,pilot.velocity,dt)
    if(seated){
      this.rig.position.lerp(next.set(0,1.582,-.114).applyMatrix4(seated.platform),.48)
      this.rig.quaternion.copy(seated.orientation)
      this.rig.rotateX(-.512)
    }
    this.exterior.nearby.posture.copy(this.rig.quaternion)
    const t=now/1000
    const {lag,turn,effort}=motion
    const loose=seated?0:1
    if(this.showHands)this.hands.forEach((hand,i)=>{
      const side=i===0?-1:1
      const a=t*.83+i*2.6
      const reach=.011*Math.sin(a)+.013*effort-.15*(1-reveal)
      const x=MathUtils.clamp(camera.aspect*.229,.199,.354)
      const relaxed=.386+.066*Math.sin(a*1.12)+effort*.14
      // Angular lag is proportional to the lever arm of each wrist.
      // Linear acceleration displaces both hands in the same direction.
      hand.position.set(side*(x+.012*Math.sin(a*.61))+loose*(lag.x+.039*turn.y-.021*turn.z),
        -.291+.01*Math.cos(a*1.19)+reach*.25-(i===1?.021:0)-.327*(1-reveal)
          +loose*(lag.y-.034*turn.x-.029*side*turn.z),
        -.451-reach+loose*(lag.z+.022*side*turn.y+.016*turn.x))
      hand.rotation.set(.183+reach*.74-loose*(.062*turn.x+.74*lag.y),
        side*.317+.034*Math.sin(a)-loose*(.064*turn.y-.63*lag.x),
        side*(-.56+Math.sin(a*.71)*.089)-loose*.071*turn.z,'YXZ')
      const curl=seated?relaxed:this.gestures[i].pose(hand,camera,pilot,dt,relaxed,this.waking)
      const contact=this.gestures[i].contact
      contact.press(this.aperture,this.rig.quaternion,hand.quaternion)
      for(const part of this.flex[i])contact.morph(part.morphTargetInfluences!,curl)
    })
    if(this.rig.visible)this.waking=false
    this.line.update(camera,pilot,t,undefined,this.rig.quaternion)
    this.headlamp(camera)
    this.exterior.nearby.helmet.range(pilot.hull,!!pilot.grip,now,dt)
  }
  private headlamp(camera:PerspectiveCamera){
    const lamp=this.exterior.lamp
    lamp.up.set(0,1,0).applyQuaternion(camera.quaternion)
    lamp.position.set(0,.137,-.075).applyMatrix4(camera.matrixWorld)
    lamp.target.position.set(0,0,-6).applyMatrix4(camera.matrixWorld)
  }
}
