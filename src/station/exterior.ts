import {FeedTarget} from '../render/feed-target'
import {fittingScale} from '../render/display-size'
import {
  DataTexture, MeshDepthMaterial, FrontSide, DirectionalLight, EquirectangularReflectionMapping, FloatType, Group,
  HemisphereLight, MathUtils, Mesh, MeshStandardMaterial, Object3D, PMREMGenerator, RGBAFormat,
  Scene, Vector3, WebGLRenderer, InstancedMesh, DoubleSide, AmbientLight, SpotLight, Sphere, TextureLoader, SRGBColorSpace,type Texture,type Camera,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import type { OrbitFrame } from '../orbit'
import {stationSun} from '../render/solar'
import {Hardware,blanketDepth} from '../render/hardware'
import {MobileMaps} from '../render/mobile-maps'
import {TextureFiltering} from '../render/graphics'
import {LocalShadow} from '../render/local-shadow'
import type {Earthshine} from '../render/earthshine'
import {lightUp} from '../render/shadow-view'
import {castSections,ExteriorLevels,stationProjection} from '../render/levels'
import {PayloadDetail} from '../render/payload-detail'
import {InstanceView} from '../render/instances'
import {mastView} from '../render/mast'
import {blanketPivot} from './quest'
import type {JointAngles} from './angles'
import {installCoolers} from './pvr'
import {Radiators} from './thermal'
import {ArrayDrive} from './arrays'
import {BlanketGuides} from './blanket-guides'
import {Shutters} from './cupola'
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
  private shutterState=-1
  markings!:Texture
  readonly sun=new DirectionalLight(0xfff6ea,3.15)
  private portShadow=new PortShadow(this.sun)
  private armShadow=new ArmShadow(this.sun,this.arm)
  readonly fill=new HemisphereLight(0xbdceef,0xbbdcff,1)
  readonly ambient=new AmbientLight(0xd5dffc,.05)
  readonly lamp=new SpotLight(0xfff6ed,0,38,Math.PI*.305,.84,2)
  readonly meshes:Mesh[]=[]
  readonly arrays=new ArrayDrive(this.station)
  readonly radiators=new Radiators(this.station)
  private lastGamma={P1:0,S1:0}
  private lastSun=new Vector3()
  private lastCover=NaN
  // The IGOAL shell and the pane inserts are separate primitives and
  // can share a material name after compression. Suppress both from inside.
  private poisk:Mesh[]=[]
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
    this.scene.add(this.body,this.sun,this.sun.target,this.fill,this.ambient,this.lamp,this.lamp.target)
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
    const [gltf,vehicles,hardware,outboard,markings,fabric,truss,cooling,pvr,service,dome,worksites]=await Promise.all([
      model('station',31),model('visitors',4),new TextureLoader().loadAsync('./models/hardware.webp?rev=4'),
      model('hardware',3),new TextureLoader().loadAsync('./models/markings.webp?rev=4'),
      new TextureLoader().loadAsync('./interior/fabrics.png'),model('truss',7),model('cooling',2),model('pvr'),model('service',2),model('cupola'),model('worksites',15),
      finish.load(this.filtering,this.limited),this.levels.load(),this.nearby.bounced.load(),this.nearby.work.load(),
    ])
    hardware.flipY=false
    hardware.colorSpace=SRGBColorSpace
    this.markings=markings
    markings.flipY=false
    markings.colorSpace=SRGBColorSpace
    await this.mobileMaps?.prepare([gltf,worksites],[hardware,markings])
    const anisotropy=this.limited?2:8
    const transparent=new MeshDepthMaterial({depthWrite:false,colorWrite:false})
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
      if(o.userData.worksite==='Poisk viewports')this.poisk.push(o)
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
        finish.finish(mat)
        if(o.geometry.attributes._visibility)finish.visibility(mat)
        payloads.add(mat)
        this.nearby.receive(mat)
        if(mat.name==='Lettering_1'){mat.polygonOffset=true;mat.polygonOffsetFactor=-1}
      }
    }
    worksites.scene.updateMatrixWorld(true)
    worksites.scene.traverse(part=>{
      if(!(part instanceof Mesh))return
      const solid=part.userData.layer==='solid'
      prepare(part,solid)
      if(solid)return
      // Printed labels and the hardware above baked shadows stay visible
      // through every zoom level. The latter uses spatial reductions.
      // Neither needs to cast into the full-station depth map.
      part.castShadow=false
      if(part.userData.layer==='lettering')this.nearby.cast(part,transparent)
    })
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
        if(name==='Cupola')this.cupola=child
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
      if(this.station.visible){
        const projection=stationProjection(renderer,camera)
        if(this.closeups&&!this.nearby.monitor.value&&!scene.overrideMaterial)
          payloads.view(renderer,camera,performance.now(),projection)
        this.levels.view(renderer,camera,!!scene.overrideMaterial,projection)
        instances.view(camera,!!scene.overrideMaterial,projection)
      }
      if(renderer.shadowMap.enabled&&!scene.overrideMaterial){
        this.portShadow.view(camera.position,performance.now())
        const partial=this.armShadow.view(this.portShadow.complete)
        if(this.sun.shadow.needsUpdate)this.nearby.disc.invalidate()
        this.nearby.track(camera,this.sun.shadow.needsUpdate,partial)
      }
      renderer.setOpaqueSort(this.levels.order)
    }
    this.scene.onAfterRender=renderer=>renderer.setOpaqueSort(null)
  }
  private closeups=true
  // Keep resident textures while a hatch sweeps past. Let the actual
  // window bounds select close-up imagery when the view settles.
  window(renderer:WebGLRenderer,camera:Camera,stream:boolean,port?:Sphere){
    this.portShadow.port=port
    this.closeups=stream
    this.details(camera)
    try{renderer.render(this.scene,camera)}
    finally{
      this.portShadow.port=undefined
      this.closeups=true
    }
  }
  details(camera:Camera){
    const scale=fittingScale(this.renderer,camera)
    this.railProfiles.update(camera.position,scale)
    this.sockets.update(camera.position,scale)
    this.guides.update(camera.position,scale)
  }
  point(frame:OrbitFrame,sample?:JointAngles){
    this.arrays.point(frame.sun,sample,frame.when)
    this.radiators.point(frame,sample)
  }
  light(frame:OrbitFrame,_now:number,insideCupola=false,insidePoisk=false){
    for(const piece of this.poisk)piece.visible=!insidePoisk
    if(this.cupola)this.cupola.visible=!insideCupola
    this.shutters.base.visible=!insideCupola
    const {disc}=this.nearby
    disc.update(this.renderer)
    const direction=frame.sun
    const light=stationSun(frame)
    const solar=1-light.night
    // In eclipse the eye adapts to a much fainter environment. Reuse the
    // shadow map for lunar illumination when the Moon clears the limb.
    const moonVisible=MathUtils.smoothstep(frame.moon.y,-.35,-.324)
    const phase=(1-direction.dot(frame.moon))*.5
    const moonLight=(1-MathUtils.smoothstep(frame.solarElevation,-1.72,-.58))*moonVisible*Math.pow(phase,1.69)
    // Switch the shadow caster only when the outgoing beam is very faint.
    const day=light.mean>.0049
    const key=day?light.direction:frame.moon
    lightUp(key,this.sun.shadow.camera.up)
    this.sun.position.copy(key).multiplyScalar(110)
    if(day){
      this.sun.color.set(0xfff7ec).multiply(light.color)
      this.sun.intensity=4.35*this.exposure*(disc.variant.on?1.4:1)
    }else{
      this.sun.color.set(0xc3d8ff)
      this.sun.intensity=1.58*moonLight*this.exposure
    }
    this.nearby.work.set(light.night*this.exposure)
    // The filtered planet supplies the broad light from below. Keep a
    // weaker cool fill for unresolved station bounce and night adaptation.
    this.nearby.earthGain.value=(1.47+.42*(1-solar))*this.exposure
    // With the disc come traced reflections between nearby parts. They
    // replace much of the constant light that stood in for them.
    const traced=disc.variant.on
    this.fill.intensity=(.323+.112*(1-solar))*this.exposure*(traced?.4:1)
    this.fill.color.set(0xadb7c9).multiplyScalar(.48)
    this.fill.groundColor.set(0x95b8e5)
    this.ambient.intensity=(.166-.059*solar)*this.exposure*(traced?.25:1)
    this.scene.environmentIntensity=(.21+.26*(1-solar))*this.exposure
    if(this.sun.intensity>0 && (this.lastSun.distanceToSquared(key)>.00065**2 ||
       this.arrays.shadowTravel>.00065||Math.abs(this.radiators.angles.P1-this.lastGamma.P1)>.0007||
       Math.abs(this.radiators.angles.S1-this.lastGamma.S1)>.0007||this.hideCupola!==insideCupola||
       this.hidePoisk!==insidePoisk||this.shutterState!==this.shutters.revision||
       this.lastCover!==this.cover.rotation.x)){
      this.sun.shadow.needsUpdate=true
      Object.assign(this.lastGamma,this.radiators.angles)
      this.arrays.shadowTravel=0
      this.lastSun.copy(key)
      this.lastCover=this.cover.rotation.x
      this.shutterState=this.shutters.revision
      this.hideCupola=insideCupola
      this.hidePoisk=insidePoisk
    }
  }
}
