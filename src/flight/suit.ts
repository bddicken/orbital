import {
  CanvasTexture,Group,MathUtils,Mesh,MeshStandardMaterial,PerspectiveCamera,
  SRGBColorSpace,TextureLoader,Vector3,
} from 'three'
import {SafetyLine} from './safety-line'
import {cabinSurface,sleeveDepth} from '../render/surfaces'
import {model,type Exterior} from '../station/exterior'
import {Pilot} from './pilot'
import {Spacewalker} from '../crew/emu'
import {Gauntlet,gloveAperture} from '../crew/gauntlet'
import {Gesture} from './gesture'

const next=new Vector3()
// The two views share one body from this revision onward. In older
// cached files the helmet could not be hidden independently.
const pressureSuit=()=>model('crew/emu',2)

function wristTag(side:number) {
  const canvas=document.createElement('canvas')
  canvas.width=512
  canvas.height=128
  const c=canvas.getContext('2d')!
  c.fillStyle='#e7e3d8'
  c.fillRect(0,0,512,128)
  c.strokeStyle='#676c70'
  c.setLineDash([6,6])
  c.lineWidth=3
  c.strokeRect(4,4,504,120)
  c.fillStyle='#302e2b'
  c.font='bold 34px monospace'
  c.fillText('EV1  •  LOCK',17,47)
  for(let x=21;x<303;x+=7)c.fillRect(x,65,2+Math.sin(x/2)*2,44)
  c.fillStyle='#992a23'
  c.fillRect(347,48,135,22)
  c.beginPath()
  c.moveTo(338,59);c.lineTo(394,21);c.lineTo(394,97);c.fill()
  const tex=new CanvasTexture(canvas)
  tex.flipY=false
  if(side<0){tex.repeat.x=-1;tex.offset.x=1}
  tex.colorSpace=SRGBColorSpace
  tex.anisotropy=4
  return new MeshStandardMaterial({map:tex,roughness:.85})
}

function glove(grip:Group,side:number) {
  const arm=new Group()
  arm.add(grip)
  arm.scale.x=side
  arm.traverse(m=>{
    if(!(m instanceof Mesh))return
    m.receiveShadow=true
    if(m.material.name==='glove-print')m.material=wristTag(side)
  })
  return arm
}
export class Suit {
  private line=new SafetyLine()
  private hands:Group[]=[]
  private aperture:number[]=[]
  private cloth!:Awaited<ReturnType<TextureLoader['loadAsync']>>
  private astronaut?:Spacewalker
  private loading?:Promise<Spacewalker>
  get focus(){return this.astronaut?.model.visible?this.astronaut.chest:undefined}
  get outline(){return this.astronaut?.model.visible?this.astronaut.outline:undefined}
  private flex:Mesh[][]=[]
  private gestures=[new Gesture(-1),new Gesture(1)]
  private rig=new Group()
  private exterior:Exterior
  private waking=true
  showHands=true
  constructor(exterior:Exterior) {
    this.exterior=exterior
    exterior.nearby.crew.add(this.rig,this.line.object)
    this.line.object.traverse(o=>{
      if(o instanceof Mesh)exterior.nearby.receive(o.material,'suit')
    })
    this.rig.visible=this.line.object.visible=false
  }
  async init(){
    const [gloveModel,texture,hardware,body]=await Promise.all([
      model('eva-glove',3),new TextureLoader().loadAsync('./interior/fabrics.png'),model('tether'),
      pressureSuit().catch(()=>undefined),
    ])
    this.cloth=texture
    this.line.fabric.value=texture
    this.line.fittings.install(hardware.scene)
    this.line.fittings.object.traverse(o=>{
      if(!(o instanceof Mesh))return
      o.receiveShadow=true
      if(o.material.name==='exterior-print')o.material.map=this.exterior.markings
      this.exterior.nearby.receive(o.material,'suit')
    })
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
    this.aperture=gloveAperture(hand)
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
          cabinSurface(o.material,texture,true,sleeve)
          this.exterior.nearby.cast(o,sleeveDepth(sleeve))
        }
        this.exterior.nearby.receive(o.material,'suit')
      })
      return meshes
    })
    this.rig.add(...this.hands)
    this.exterior.levels.install(this.rig)
  }
  private install(scene:Group){
    const gloves=this.hands.map(hand=>new Gauntlet(hand,this.cloth,this.exterior.nearby))
    const body=new Spacewalker(scene,gloves)
    body.prepare(this.exterior,this.cloth)
    return this.astronaut=body
  }
  async pressure(){
    if(this.astronaut)return this.astronaut
    return this.loading??=pressureSuit().then(({scene})=>{
      if(!scene.getObjectByName('HelmetAndPack'))throw Error('Outdated suit model')
      return this.install(scene)
    }).catch(error=>{
      this.loading=undefined
      throw error
    })
  }
  reset(){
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
