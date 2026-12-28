import {FeedTarget} from '../render/feed-target'
import {fittingScale,screenHeight} from '../render/display-size'
import {PortOptics} from '../render/port-glass'
import {
  DataTexture, MeshDepthMaterial, FrontSide, DirectionalLight, EquirectangularReflectionMapping, FloatType, Group,
  HemisphereLight, MathUtils, Mesh, MeshStandardMaterial, Object3D, PMREMGenerator, RGBAFormat,
  Scene, Vector3, Vector4, WebGLRenderer, InstancedMesh, DoubleSide, AmbientLight, SpotLight, Sphere, TextureLoader, SRGBColorSpace,type Texture,type Camera,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import type { OrbitFrame } from '../orbit'
import {exteriorLight,type ApparentDisc} from '../render/solar'
import {Hardware,blanketDepth} from '../render/hardware'
import {stationModel} from '../render/cabin-model'
import {MobileMaps,mobileFile} from '../render/mobile-maps'
import {TextureFiltering} from '../render/graphics'
import {LocalShadow} from '../render/local-shadow'
import type {Earthshine} from '../render/earthshine'
import {lightUp} from '../render/shadow-view'
import {castSections,ExteriorLevels,stationProjection} from '../render/levels'
import {PayloadDetail} from '../render/payload-detail'
import {InstanceView} from '../render/instances'
import {mastView} from '../render/mast'
import {movePoiskSkin} from './poisk-door'
import {worf} from './worf'
import {jemPorts} from './kibo-shutters'
import {positionShield,type LabWindow} from './lab-window'
import {blanketPivot,blanketTravel,hatchWeights} from './quest'
import type {JointAngles} from './angles'
import {installCoolers} from './pvr'
import {Radiators} from './thermal'
import {ArrayDrive} from './arrays'
import {BlanketGuides} from './blanket-guides'
import {domePower,Shutters} from './cupola'
import type {CabinLighting} from './lighting'
import {Canadarm} from './canadarm'
import {RailProfiles} from './rail-profile'
import {ShieldHardware,shields} from './shield-hardware'
import {reflectors} from './reflectors'
import {PortShadow} from './port-shadow'
import {ArmShadow} from './arm-shadow'
import {fabricSurface} from '../render/surfaces'

export function model(path:string,revision?:number) {
  const url='./models/'+path+'.glb'+(revision?'?rev='+revision:'')
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url)
}
// Fallback environment, also used by the interior. Exterior materials
// with live lighting sample the current Earth and station instead.
function environment(renderer:WebGLRenderer) {
  const width=256,height=128,pixels=new Float32Array(width*height*4)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const a=(y/height-.5)*Math.PI
    const earth=1-MathUtils.smoothstep(a,-.41,-.3)
    const limb=Math.exp(-((a+.38)**2)*320)
    const cloud=.5+.18*Math.cos(x*.12+y*.25)+.12*Math.sin(x*.036+y*.45)
    const l=earth*cloud
    pixels.set([.035+l*.75+.22*limb,.041+l*.98+.54*limb,.06+l*1.4+.88*limb,1],4*(y*width+x))
  }
  const texture=new DataTexture(pixels,width,height,RGBAFormat,FloatType)
  texture.mapping=EquirectangularReflectionMapping
  texture.needsUpdate=true
  const pmrem=new PMREMGenerator(renderer)
  const result=pmrem.fromEquirectangular(texture)
  pmrem.dispose()
  texture.dispose()
  return result.texture
}

// A seated shield fills the view through a lab window. Keep the same
// light set and materials for the isolated draw at the closed stop.
const liningLayer=3
function labWindow(spec:LabWindow,pane=0){
  return {spec,pane,optics:undefined as PortOptics|undefined,cover:new Group(),solids:[] as Mesh[],closed:0}
}

export class Exterior {
  readonly scene=new Scene()
  readonly body=new Group()
  readonly nearby:LocalShadow
  readonly station=new Group()
  readonly levels:ExteriorLevels
  readonly filtering=new TextureFiltering()
  private readonly hardware:Hardware
  private readonly suitMaterials=new WeakSet<MeshStandardMaterial>()
  private railProfiles=new RailProfiles()
  private sockets=new ShieldHardware()
  private guides=new BlanketGuides()
  readonly earthshine:Texture
  readonly cover=new Group()
  readonly arm=new Canadarm()
  readonly shutters=new Shutters()
  cabin?:CabinLighting
  private readonly hatchLight=new Vector4(0,0,0,0)
  private readonly cabinPower=new Vector4()
  private shutterState=-1
  markings!:Texture
  readonly sun=new DirectionalLight(0xfff6ea,3.15)
  private portShadow=new PortShadow(this.sun)
  private armShadow=new ArmShadow(this.sun,this.arm)
  readonly fill=new HemisphereLight(0xbdceef,0xbbdcff,1)
  readonly ambient=new AmbientLight(0xd5dffc,.05)
  readonly lamp=new SpotLight(0xfff6ed,0,38,Math.PI*.305,.48,2)
  readonly meshes:Mesh[]=[]
  readonly arrays=new ArrayDrive(this.station)
  readonly radiators=new Radiators(this.station)
  private lastArray=0
  private lastGamma={P1:0,S1:0}
  private lastSun=new Vector3()
  private source?:ApparentDisc
  private lastCover=NaN
  // The IGOAL shell and the pane inserts are separate primitives and
  // can share a material name after compression. Suppress both from inside.
  private poisk:Mesh[]=[]
  private openPoisk=0
  readonly poiskSkins=[new Group(),new Group()]
  private readonly worf=labWindow(worf)
  private readonly kibo=jemPorts.map(labWindow)
  private readonly ports=[this.worf,...this.kibo]
  private hidePoisk=false
  private cupola?:Object3D
  private hideCupola=false
  readonly mobileMaps?:MobileMaps
  private limited:boolean
  exposure=1
  constructor(private renderer:WebGLRenderer,limited:boolean,earthshine:Earthshine){
    this.limited=limited
    if(limited)this.mobileMaps=new MobileMaps(renderer)
    this.earthshine=earthshine.texture
    this.hardware=new Hardware(this.earthshine)
    // The disc measures blockers with this projection.
    const shadow=this.sun.shadow
    Object.assign(shadow.camera,{near:20,far:205,left:-68,right:68,bottom:-68,top:68})
    shadow.camera.updateProjectionMatrix()
    this.nearby=new LocalShadow(renderer,this.scene,this.body,this.lamp,limited,earthshine.light,this.sun)
    // Three draws the sun map inside the colour pass. Copy its blockers
    // between those two draws, so the penumbra uses the matching depths
    // on the refresh frame as well as on every cached frame.
    const install=()=>{
      const {shadowMap}=renderer,draw=shadowMap.render
      shadowMap.render=(...args)=>{
        const active=shadowMap.enabled&&(shadowMap.autoUpdate||shadowMap.needsUpdate)
        draw.apply(shadowMap,args)
        if(active&&args[1]===this.scene&&!this.scene.overrideMaterial&&this.source)
          this.nearby.disc.update(renderer,this.source)
      }
    }
    install()
    renderer.domElement.addEventListener('webglcontextrestored',install)
    this.scene.add(this.body,this.sun,this.sun.target,this.fill,this.ambient,this.lamp,this.lamp.target)
    for(const light of [this.sun,this.fill,this.ambient,this.lamp])light.layers.enable(liningLayer)
    this.body.add(this.station)
    this.sun.castShadow=true
    shadow.camera.layers.enable(castSections)
    const size=Math.min(renderer.capabilities.maxTextureSize,limited?2048:4096)
    shadow.mapSize.set(size,size)
    this.levels=new ExteriorLevels(this.station,(shadow.camera.top-shadow.camera.bottom)/size)
    // The filtered receiver computes bias in the actual triangle plane.
    shadow.normalBias=0
    shadow.autoUpdate=false
    shadow.needsUpdate=true
    this.scene.environment=environment(renderer)
  }
  // Hooks and the two halves of the fallback glove rig share materials.
  // Install the finish once, before wrapping it in the suit shadow pass.
  suitSurface=(m:MeshStandardMaterial)=>{
    if(this.suitMaterials.has(m))return
    this.suitMaterials.add(m)
    if(!this.limited&&(/^(emu|glove|exterior)-(paint|metal)$/.test(m.name)||m.name==='glove-rubber'))this.hardware.rigid(m)
    this.nearby.receive(m,'suit')
  }
  async load(){
    const finish=this.hardware
    const payloads=new PayloadDetail(this.limited)
    const mobile=this.mobileMaps
    const load=(url:string)=>mobile?mobile.load(url):new TextureLoader().loadAsync(url)
    const [gltf,vehicles,hardware,outboard,markings,fabric,truss,cooling,pvr,service,dome,worksites]=await Promise.all([
      mobile?stationModel(mobileFile('station.glb')):model('station',39),model('visitors',7),load('./models/hardware.webp?rev=7'),
      model('hardware',4),load('./models/markings.webp?rev=4'),
      new TextureLoader().loadAsync('./interior/fabrics.png'),model('truss',7),model('cooling',2),model('pvr'),model('service',2),model('cupola',2),
      mobile?stationModel(mobileFile('worksites.glb')):model('worksites',22),
      finish.load(this.filtering,this.limited,mobile),this.levels.load(mobile?mobileFile('exterior-levels.bin'):undefined),
      this.nearby.bounced.load(this.limited),this.nearby.work.load(),
    ])
    hardware.flipY=false
    hardware.colorSpace=SRGBColorSpace
    this.markings=markings
    markings.flipY=false
    markings.colorSpace=SRGBColorSpace
    await mobile?.prepare([gltf,worksites])
    const anisotropy=this.limited?2:8
    const transparent=new MeshDepthMaterial({depthWrite:false,colorWrite:false})
    const optics=new Map<MeshStandardMaterial,PortOptics>()
    const prepare=(o:Object3D,solid=true)=>{
      if(!(o instanceof Mesh))return
      if(solid)this.meshes.push(o)
      o.castShadow=o.receiveShadow=true
      const mat=o.material as MeshStandardMaterial
      // Draw the solid pressure shells before the dense truss and fittings
      // behind them. A fixed order also keeps coplanar details stable as
      // the camera passes between modules.
      if(shields.has(mat.name))o.renderOrder=-1
      const glazing=mat.name==='exterior-glazing'
      if(glazing){
        o.castShadow=false
        this.nearby.cast(o,transparent)
      }
      // The interior supplies its own glazing. The real hatch bores let
      // us keep Poisk's exterior equipment in view through both panes.
      if(o.userData.worksite==='Poisk viewports'){
        o.userData.windowShell='poisk'
        this.poisk.push(o)
      }
      if(!mat.userData.prepared){
        mat.userData.prepared=true
        if(['craft-print','craft-cells','craft-fan','craft-wing'].includes(mat.name))mat.map=hardware
        if(mat.name==='exterior-print'||mat.name==='exterior-stencil')mat.map=markings
        if(mat.name==='exterior-soft'||mat.name==='exterior-print')fabricSurface(mat,fabric)
        if(!this.limited&&['exterior-metal','exterior-paint'].includes(mat.name))
          finish.rigid(mat)
        if(mat.map)this.filtering.add(mat.map,anisotropy)
        mat.side=glazing?FrontSide:DoubleSide
        mat.transparent=false
        mat.depthWrite=true
        finish.finish(mat,optics.get(mat))
        if(o.geometry.attributes._visibility)finish.visibility(mat)
        if(o.geometry.attributes._hatch&&this.cabin)finish.hatch(mat,this.hatchLight,this.cabin.transport)
        if(o.geometry.attributes._cabin)finish.cabin(mat,this.cabinPower)
        payloads.add(mat)
        this.nearby.receive(mat)
        if(mat.name==='Lettering_1'){mat.polygonOffset=true;mat.polygonOffsetFactor=-1}
      }
    }
    worksites.scene.updateMatrixWorld(true)
    // The glass and lining at each opening share uniforms. Clone before
    // prepare installs renderer hooks on the main fittings material.
    for(const port of this.ports){
      let finish:MeshStandardMaterial|undefined
      for(const part of worksites.scene.children){
        if(!(part instanceof Mesh)||part.userData.layer!=='solid')continue
        const site=part.userData.worksite
        if(site!==port.spec.port&&site!==port.spec.lid)continue
        finish??=(part.material as MeshStandardMaterial).clone()
        part.material=finish
        port.solids.push(part)
      }
      if(finish&&this.cabin){
        port.optics=new PortOptics(this.cabin,port.spec,port===this.worf?'destiny':'kibo',port.pane)
        optics.set(finish,port.optics)
      }
    }
    worksites.scene.traverse(part=>{
      if(!(part instanceof Mesh))return
      // Older clients group all exported shutterCover nodes with WORF.
      // Resolve the separate Kibo hinges here, before collision setup.
      if(part.userData.jemPane!==undefined)part.userData.shutterCover=true
      const solid=part.userData.layer==='solid'
      prepare(part,solid)
      if(solid)return
      // Printed labels and the hardware above baked shadows stay visible
      // through every zoom level. The latter uses spatial reductions.
      // Neither needs to cast into the full-station depth map.
      part.castShadow=false
      if(part.userData.layer==='lettering')this.nearby.cast(part,transparent)
    })
    // The inscriptions, quilt and window surround are separate draws.
    // Keep their decoded coordinates in the same frame as the grips.
    for(const item of [...worksites.scene.children]){
      const side=item.userData.poiskSide
      if(side)this.poiskSkins[side>0?1:0].add(item)
      else if(item.userData.shutterCover){
        const pane=item.userData.jemPane
        const port=pane===undefined?this.worf:this.kibo[pane]
        port.cover.add(item)
      }
    }
    for(const skin of this.poiskSkins){
      skin.matrixAutoUpdate=false
      worksites.scene.add(skin)
    }
    for(const port of this.ports)worksites.scene.add(port.cover)
    this.station.add(worksites.scene)
    gltf.scene.traverse(prepare)
    vehicles.scene.traverse(prepare)
    outboard.scene.traverse(prepare)
    this.arm.install(outboard.scene)
    this.station.add(vehicles.scene,outboard.scene)
    const cover=outboard.scene.children.find(o=>o.userData.part==='Thermal cover')!
    this.cover.position.copy(blanketPivot)
    cover.position.sub(blanketPivot)
    this.cover.add(cover)
    outboard.scene.add(this.cover)
    for(const child of [...gltf.scene.children]){
      const name=child.userData.joint as string
      if(this.arrays.attach(child))continue
      const radiator=this.radiators.attach(child,cooling.scene)
      if(radiator)radiator.traverse(prepare)
      else{
        if(name==='Cupola'){
          this.cupola=child
          child.traverse(o=>{o.userData.windowShell='cupola'})
        }
        this.station.add(child)
      }
    }
    this.radiators.attachFittings(worksites.scene)
    this.shutters.install(this.station,dome.scene,prepare)
    this.arrays.service.install(service.scene,prepare)
    this.arrays.coolers=installCoolers(this.arrays.banks,pvr.scene,prepare)
    this.arrays.fitMasts(truss.scene,prepare,mastView(truss.scene,this.sun.position,this.nearby))
    const shaft=finish.handhold()
    finish.fasteners(this.railProfiles.fittings)
    finish.fasteners(this.sockets.material)
    this.nearby.receive(shaft)
    this.nearby.receive(this.railProfiles.fittings)
    const instances=new InstanceView()
    this.railProfiles.install(this.station,shaft)
    this.nearby.receive(this.sockets.material)
    this.sockets.install(this.station,finish.nodePlates)
    this.nearby.receive(this.guides.material)
    this.station.traverse(part=>{
      if(!(part instanceof InstancedMesh))return
      const material=part.material
      if(material===shaft||material===this.railProfiles.fittings||material===this.sockets.material)instances.add(part)
    })
    this.guides.install(this.arrays)
    const lenses=reflectors()
    this.nearby.receive(lenses.material)
    this.station.add(lenses)
    this.levels.install(this.station,(mesh,sections,runs)=>this.railProfiles.split(mesh,sections,runs))
    this.nearby.follow([
      ...this.arrays.banks.values(),...this.arrays.betas.map(b=>b.group),
      ...this.arrays.service.wings.values(),...this.radiators.pivots,
    ])
    this.nearby.follow([...this.arm.links,this.arm.plate],true)
    // Register after follow() so the local pass restores the material
    // with the shadow coordinates of this particular moving wing.
    const pinDepth=blanketDepth()
    for(const mesh of this.meshes)if(!Array.isArray(mesh.material)&&mesh.material.name==='Silicon blanket')
      this.nearby.cast(mesh,pinDepth)
    this.armShadow.install()
    this.station.updateMatrixWorld(true)
    // World matrices are current here, including the robot arm. The first
    // render can be a visor face, a depth pass or a camera on the station.
    this.scene.onBeforeRender=(renderer,scene,camera)=>{
      this.nearby.monitor.value=renderer.getRenderTarget() instanceof FeedTarget
      if(camera.layers.mask===1<<liningLayer)return
      if(this.station.visible){
        const projection=stationProjection(renderer,camera)
        if(this.closeups&&!this.nearby.monitor.value&&!scene.overrideMaterial)
          payloads.view(renderer,camera,performance.now(),projection)
        this.levels.view(renderer,camera,!!scene.overrideMaterial,projection)
        instances.view(camera,!!scene.overrideMaterial,projection)
      }
      const {shadowMap}=renderer
      if(shadowMap.enabled&&(shadowMap.autoUpdate||shadowMap.needsUpdate)&&!scene.overrideMaterial){
        this.portShadow.view(camera.position,performance.now())
        const partial=this.armShadow.view(this.portShadow.complete)
        if(this.sun.shadow.needsUpdate)this.nearby.disc.invalidate()
        this.nearby.track(camera,this.sun.shadow.needsUpdate,partial,this.portShadow.complete)
      }
      renderer.setOpaqueSort(this.levels.order)
    }
    this.scene.onAfterRender=renderer=>renderer.setOpaqueSort(null)
  }
  private closeups=true
  // Keep resident textures while a hatch sweeps past. Let the actual
  // window bounds select close-up imagery when the view settles.
  sealed(id:string){
    if(!this.cabin)return false
    const {daylight}=this.cabin
    if(id==='destiny')return daylight.worf.closed===1&&this.worf.cover.children.length>0
    return id==='kibo'&&this.kibo.every(({cover},i)=>daylight.kibo.open[i]===0&&cover.children.length>0)
  }
  releasePorts(){
    for(const port of this.ports)port.optics?.release()
  }
  lining(renderer:WebGLRenderer,camera:Camera,id:string){
    const ports=id==='kibo'?this.kibo:[this.worf]
    const {shadowMap}=renderer
    const {autoUpdate,needsUpdate}=shadowMap,mask=camera.layers.mask
    // Use the original solids even if the previous view culled them.
    // Leave pending shadow refreshes for the next exterior view.
    for(const port of ports)for(const mesh of port.solids)mesh.layers.enable(liningLayer)
    camera.layers.set(liningLayer)
    shadowMap.autoUpdate=shadowMap.needsUpdate=false
    try{renderer.render(this.scene,camera)}
    finally{
      shadowMap.autoUpdate=autoUpdate
      shadowMap.needsUpdate=needsUpdate
      camera.layers.mask=mask
      for(const port of ports)for(const mesh of port.solids)mesh.layers.disable(liningLayer)
    }
  }
  window(renderer:WebGLRenderer,camera:Camera,stream:boolean,port?:Sphere){
    this.portShadow.port=port
    this.closeups=stream
    this.details(camera,false)
    try{renderer.render(this.scene,camera)}
    finally{
      this.portShadow.port=undefined
      this.closeups=true
    }
  }
  details(camera:Camera,outside=true){
    const scale=fittingScale(this.renderer,camera)
    if(outside){
      const height=screenHeight(this.renderer)
      for(const port of this.ports)port.optics?.update(camera,height,this.cabinPower,port.closed)
    }
    this.railProfiles.update(camera.position,scale)
    this.sockets.update(camera.position,scale)
    this.guides.update(camera.position,scale)
  }
  point(frame:OrbitFrame,sample?:JointAngles){
    this.arrays.point(frame.sun,sample,frame.when)
    this.radiators.point(frame,sample)
  }
  poiskHatch(side:number,pressure:number){
    this.openPoisk=pressure>0?side:0
    movePoiskSkin(this.poiskSkins[side>0?1:0],side,pressure)
  }
  hatch(pressure:number,cover:number){
    this.cover.rotation.x=-blanketTravel*cover
    hatchWeights(this.hatchLight,pressure,cover)
  }
  // In the enhanced path the cabin shadow map renders before the view
  // through the glass. A moving lid needs its new transform in both.
  positionShields(){
    if(!this.cabin)return
    const {daylight}=this.cabin
    for(const [i,port] of this.ports.entries()){
      const closed=i===0?daylight.worf.closed:1-daylight.kibo.open[i-1]
      if(port.closed===closed)continue
      port.closed=closed
      positionShield(port.cover,port.spec,closed)
      this.sun.shadow.needsUpdate=true
    }
  }
  light(frame:OrbitFrame,now:number,insideCupola=false,insidePoisk=false){
    for(const piece of this.poisk)piece.visible=!insidePoisk&&piece.userData.poiskSide!==this.openPoisk
    if(this.cupola)this.cupola.visible=!insideCupola
    this.shutters.base.visible=!insideCupola
    const {source,color,intensity,work,adaptation,shadows}=exteriorLight(frame)
    domePower(this.cabinPower,this.cabin,adaptation,this.exposure)
    this.positionShields()
    if(this.cabin)for(const port of this.ports){
      if(port.optics)this.cabin.windowReturn(port.optics.power,port.closed)
    }
    const key=source.direction
    lightUp(key,this.sun.shadow.camera.up)
    this.sun.position.copy(key).multiplyScalar(110)
    this.sun.color.copy(color)
    this.sun.intensity=intensity*this.exposure
    this.nearby.bounced.point(key)
    // The helmet floodlights become more prominent after sunset.
    this.lamp.color.set(0xfff6ed).multiplyScalar((.28+.72*adaptation)*this.exposure)
    this.source=source
    this.nearby.begin(now,frame.when)
    this.nearby.work.set(work*this.exposure)
    this.nearby.shadows.value=shadows
    // The extended disc changes the shape of a shadow at Ultra. It
    // supplies the same energy as the directional model on every preset.
    this.nearby.earthGain.value=(1.54+.59*adaptation)*this.exposure
    this.fill.intensity=(.086+.072*adaptation)*this.exposure
    this.fill.color.set(0xadb7c9).multiplyScalar(.48)
    this.fill.groundColor.set(0x95b8e5)
    this.ambient.intensity=(.025+.021*adaptation)*this.exposure
    this.scene.environmentIntensity=(.17+.08*adaptation)*this.exposure
    if(this.sun.intensity>0 && (this.lastSun.distanceToSquared(key)>.00065**2 ||
       this.arrays.shadowTravel-this.lastArray>.00065||Math.abs(this.radiators.angles.P1-this.lastGamma.P1)>.0007||
       Math.abs(this.radiators.angles.S1-this.lastGamma.S1)>.0007||this.hideCupola!==insideCupola||
       this.hidePoisk!==insidePoisk||this.shutterState!==this.shutters.revision||
       this.lastCover!==this.cover.rotation.x)){
      this.sun.shadow.needsUpdate=true
      Object.assign(this.lastGamma,this.radiators.angles)
      this.lastArray=this.arrays.shadowTravel
      this.lastSun.copy(key)
      this.lastCover=this.cover.rotation.x
      this.shutterState=this.shutters.revision
      this.hideCupola=insideCupola
      this.hidePoisk=insidePoisk
    }
  }
}
