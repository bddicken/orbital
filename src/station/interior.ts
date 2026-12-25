import {
  CubeCamera, DoubleSide, Group, Material,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, Scene,
  SRGBColorSpace, Texture, TextureLoader, Vector3, WebGLCubeRenderTarget, type Camera, type WebGLRenderer,
} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {modules, type Room, type RoomId, type XYZ} from './layout'
import type {OrbitFrame} from '../orbit'
import {ShutterControls} from './shutter-controls'
import {Quarters} from './quarters'
import {pressurePivot,dogPivot} from './quest'
import {Sightlines} from './sightlines'
import type {Hull} from '../flight/collision'
import type {ConsoleLocation,Workstations} from './workstations'
import {cabinMaterial,cabinMaterials,type CabinMaterials} from '../render/cabin-material'
import {CabinReflections,instrumentGlass,siliconeOil} from '../render/cabin-reflections'
import {DisplayGlass} from '../render/display-glass'
import {CabinLightmaps} from '../render/cabin-lightmaps'
import {OccupiedRooms} from '../render/probe-volume'
import {OccupantLight} from '../render/occupant-light'
import type {CrewRig} from '../crew/rig'
import type {Profile} from '../flight/profile'
import {cabinIrradiance} from '../render/cabin-irradiance'
import {braidedSteel} from '../render/braided-steel'
import {plantMaterial} from '../render/plants'
import {machined} from '../render/machined'
import {coatedOptics} from '../render/coated-optics'
import {windowsOf} from './window-layout'
import {CabinDepth} from '../render/cabin-depth'
import {TextureFiltering} from '../render/graphics'
import {cabinSections} from '../render/cabin-sections'

import {lightCompartment} from './compartment-light'
import {cableCarrier} from './cable-carrier'
import {CabinMechanisms} from './mechanisms'
import {CabinFittings,type Finish} from './fittings'
import {CabinLighting} from './lighting'

function equipment(key:string,atlas:Texture) : Material {
  const options={vertexColors:true,side:DoubleSide}
  if(key==='oil')return siliconeOil()
  if(key==='optical')return new MeshStandardMaterial({
    metalness:1,roughness:.062,transparent:true,opacity:.048,depthWrite:false,
  })
  if(key==='instrumentGlass'||key==='film')return instrumentGlass(key==='film')
  if(key==='window')return new MeshBasicMaterial({
    ...options,transparent:true,opacity:.037,depthWrite:false,color:0x88b8cf,forceSinglePass:true,
  })
  if(key==='screen'||key==='lamp'||key==='growLight'){
    const material=new MeshBasicMaterial({...options,map:key==='screen'?atlas:null})
    material.name=key
    material.color.multiplyScalar(key==='growLight'?4.17:key==='lamp'?2.3:1.09)
    return material
  }
  const material=new MeshStandardMaterial({...options,
    metalness:key==='metal'?.661:key==='anodized'?.114:key==='visor'?.79:.045,
    roughness:key==='visor'?.15:key==='metal'?.326:key==='anodized'?.38:key==='soft'?.94:.69,
    map:key==='print'||key==='laminate'?atlas:null,
  })
  if(key==='laminate'){
    // A clear overprint on an opaque pouch has one optical interface.
    // Shade the ink and its glossy top surface together.
    material.metalness=0
    material.roughness=.228
  }
  if(key==='braid'||key==='tracer')braidedSteel(material,key==='tracer')
  material.name=key
  return material
}
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
async function roomFile(id:RoomId){
  return (await loader.loadAsync('./interior/rooms/'+id+'.glb')).scene
}
export class Interior {
  scene=new Scene()
  workstations?:Workstations
  fittings?:CabinFittings
  readonly mechanisms=new CabinMechanisms()
  readonly sightlines=new Sightlines()
  readonly quarters=new Quarters()
  readonly shutterControls=new ShutterControls()
  readonly pressureDoor=new Group()
  readonly lever=new Group()
  readonly inboard=new Group()
  private solids=new Map<RoomId,Mesh[]>()
  cabins=new Map<RoomId,Group>()
  private lightmaps=new CabinLightmaps()
  private airflow={value:0}
  readonly depth=new CabinDepth()
  readonly filtering=new TextureFiltering()
  readonly lighting=new CabinLighting(this.scene)
  private occupants=new WeakMap<CrewRig,OccupantLight>()
  private volumes=new OccupiedRooms()
  lightPerson(rig:CrewRig,profile:Profile,room:RoomId,now:number){
    let field=this.occupants.get(rig)
    if(!field){
      field=new OccupantLight(rig,this.volumes,this.lighting)
      this.occupants.set(rig,field)
    }
    field.update(profile,room,now)
    this.lighting.occupant(profile)
    return field
  }
  releasePerson(rig:CrewRig){
    this.occupants.get(rig)?.dispose()
    this.occupants.delete(rig)
  }
  private reflections?:CabinReflections
  private glass?:DisplayGlass
  private faceplates=new Map<RoomId,MeshStandardMaterial>()
  private probes=new Map<RoomId,WebGLCubeRenderTarget>()
  private assets?:Promise<void>
  private finish!:Finish
  private limited=false
  private distance=new Map<RoomId,Group>()
  private requesting=new Map<RoomId,Promise<void>>()
  private resting=new Map<RoomId,{group:Group;solids:Mesh[]}>()
  private storage=new Map<RoomId,number>()
  cost(id:RoomId){return this.storage.get(id)??0}
  get lightVolumes(){return this.volumes}
  // Keep open doors, workstations, lamp registrations and their state.
  // The static surfaces, close-up equipment and collision index are
  // the large resources that can be released between visits.
  release(id:RoomId){
    const group=this.cabins.get(id)
    if(!group||id==='cupola')return false
    this.fittings?.release(id)
    this.lightmaps.release(id)
    const model=group.children[0]
    const fixed=new Set<Mesh>()
    model.traverse(o=>{
      if(!(o instanceof Mesh)||Array.isArray(o.material))return
      fixed.add(o)
      o.geometry.dispose()
    })
    const solids=this.solids.get(id)!.filter(o=>!fixed.has(o))
    model.removeFromParent()
    group.visible=false
    group.removeFromParent()
    this.resting.set(id,{group,solids})
    this.solids.delete(id)
    this.cabins.delete(id)
    this.storage.delete(id)
    return true
  }
  constructor(environment:Texture,private loadRoom=roomFile){
    this.scene.environment=environment
    this.scene.environmentIntensity=.22
  }
  load(limited=false){
    return this.assets??=this.initialize(limited).catch(error=>{
      this.assets=undefined
      throw error
    })
  }
  private async initialize(limited:boolean){
    const suffix=limited?'-small.webp':'.webp'
    const [gltf,atlas,surfaces]=await Promise.all([
      loader.loadAsync('./interior/cabins.glb'),
      new TextureLoader().loadAsync('./interior/equipment'+suffix),
      cabinMaterials(limited),
      limited?undefined:this.lighting.panels.initialize(this.scene),
    ])
    atlas.colorSpace=SRGBColorSpace
    atlas.flipY=false
    atlas.anisotropy=limited?4:8
    this.configure(atlas,surfaces,limited)
    this.installDistant(gltf.scene)
  }
  installDistant(geometry:Group){
    for(const node of [...geometry.children]){
      const id=node.userData.id as RoomId
      const group=new Group()
      group.name=id+' distant'
      group.visible=false
      group.position.copy(modules[id].center)
      group.quaternion.copy(modules[id].rotation)
      group.add(node)
      group.traverse(o=>{
        if(!(o instanceof Mesh))return
        o.material=this.finish(o.material.name)
        o.receiveShadow=!this.limited
      })
      this.distance.set(id,group)
      this.scene.add(group)
      group.updateWorldMatrix(true,true)
    }
  }
  install(geometry:Group,atlas:Texture,surfaces?:CabinMaterials,limited=false){
    this.configure(atlas,surfaces,limited)
    this.mount(geometry)
  }
  configure(atlas:Texture,surfaces?:CabinMaterials,limited=false){
    this.filtering.add(atlas)
    if(surfaces)for(const map of Object.values(surfaces))this.filtering.add(map)
    this.limited=limited
    if(limited){
      this.lighting.reduce()
      this.lighting.daylight.portable=true
      this.lightmaps=CabinLightmaps.portable()
    }
    this.reflections=new CabinReflections(this.scene,limited)
    if(!limited)this.glass=new DisplayGlass(this.reflections,surfaces?.wear)
    const materials=new Map<string,Material>()
    const finish:Finish=(key,room,geometry)=>{
      const baked=geometry?.hasAttribute('_irradiance')
      const page=room&&baked&&geometry?.hasAttribute('uv1')?this.lightmaps.register(room):undefined
      const powered=geometry?.hasAttribute('_powered')
      const sewn=geometry?.hasAttribute('_sewn')
      // The open tunnel shares the seven Cupola daylight coefficients
      // with Tranquility. Its surfaces only receive the diffuse field.
      const day=room&&geometry?.hasAttribute('_sky')?
        room==='tranquility'?{id:room,weights:this.lighting.daylight.register('cupola').weights,
          solar:undefined,glints:undefined}:this.lighting.daylight.register(room):undefined
      const screens=room&&geometry?.hasAttribute('_screens')?this.lighting.screens.get(room):undefined
      const variant=baked?key+' lit '+(page?.id??'')+(powered?' powered':'')+(sewn?' sewn':'')+
        (day?' daylight '+day.id:'')+(screens?' screen '+screens.id:''):key==='optical'?key+' '+room:key
      if(!materials.has(variant)){
        const material=(key==='leaf'||key==='fruit')?plantMaterial(key==='leaf',this.airflow,limited):
          key==='machined'?machined(limited):equipment(key,atlas)
        if(material instanceof MeshStandardMaterial&&surfaces)cabinMaterial(material,surfaces,key,sewn)
        if(!limited&&material instanceof MeshStandardMaterial&&['metal','anodized','machined','polymer','grip','braid','tracer','fruit','leaf','laminate','instrumentGlass','optical','film','oil'].includes(key)){
          this.reflections!.apply(material)
        }
        if(key==='optical'&&material instanceof MeshStandardMaterial){
          if(!limited&&room&&windowsOf(room).length){
            this.lighting.daylight.register(room).glints?.apply(material,true)
          }
          coatedOptics(material)
        }
        if(key==='lamp')this.lighting.fixtures(material as MeshBasicMaterial)
        if(baked&&material instanceof MeshStandardMaterial){
          cabinIrradiance(material,this.lighting.transport,this.lighting.response.shadows,page,powered,day,screens)
          this.depth.include(material)
        }
        if(day?.glints&&material instanceof MeshStandardMaterial&&
          ['metal','anodized','machined','polymer','grip','braid','tracer'].includes(key))day.glints.apply(material)
        materials.set(variant,material)
      }
      return materials.get(variant)!
    }
    this.finish=finish
    this.fittings=new CabinFittings(finish,limited)
  }
  private mount(geometry:Group){
    const {limited,finish}=this
    const moving=geometry.children.filter(o=>o.userData.motion)
    const doors=geometry.children.filter(o=>o.userData.leaf!==undefined)
    const knob=geometry.children.find(o=>o.userData.wheel)
    const pressure=geometry.children.find(o=>o.userData.pressure)
    const handle=geometry.children.find(o=>o.userData.handle)
    const plug=geometry.children.find(o=>o.userData.plug)
    for(const model of [...geometry.children]){
      if(model.userData.motion||model.userData.leaf!==undefined||model.userData.pressure||model===handle||model===plug||model===knob)continue
      const room=modules[model.userData.id as RoomId]
      const previous=this.resting.get(room.id)
      const group=previous?.group??new Group()
      group.name=room.id
      group.userData.desk=model.userData.desk
      group.position.copy(room.center)
      group.quaternion.copy(room.rotation)
      group.add(model)
      if(previous){
        group.children.unshift(group.children.pop()!)
        this.resting.delete(room.id)
      }
      if(!previous)for(const part of moving)if(part.userData.owner===room.id)
        this.mechanisms.mount(room.id,group,part,part.userData.motion)
      if(room.id==='cupola'&&knob)this.shutterControls.mount(group,knob)
      if(!previous&&room.id==='harmony')this.quarters.mount(group,doors)
      if(!previous&&room.id==='crewlock'&&pressure){
        this.pressureDoor.position.copy(pressurePivot)
        pressure.position.sub(pressurePivot)
        this.pressureDoor.add(pressure)
        if(handle){
          this.lever.position.subVectors(dogPivot,pressurePivot)
          handle.position.sub(dogPivot)
          this.lever.add(handle)
          this.pressureDoor.add(this.lever)
        }
        if(plug){
          this.inboard.add(plug)
          this.inboard.visible=false
          group.add(this.inboard)
        }
        group.add(this.pressureDoor)
      }
      this.cabins.set(room.id,group)
      if(model.userData.probe)this.reflections!.register(room.id)
      if(model.userData.signals)this.lightmaps.register(room.id,true)
      const names:string[]=model.userData.shutters??[]
      const parts=this.mechanisms.rooms.get(room.id)??[]
      const covers=names.map(name=>parts.find(part=>part.motion.name===name)!)
      lightCompartment(model,covers)
      if(!previous&&model.userData.hasDetail)this.fittings!.register(room.id,group,covers)
      const solids:Mesh[]=previous?.solids??[]
      this.solids.set(room.id,solids)
      this.scene.add(group)
      if(!previous)for(const lamp of model.userData.lamps as (Parameters<CabinLighting['fixture']>[1]&{slide?:{name:string;shift:XYZ}})[]){
        const at=this.lighting.fixture(room,lamp)
        if(lamp.slide){
          const {name,shift}=lamp.slide
          const carriage=parts.find(part=>part.motion.name===name)
          if(!carriage)throw Error('Missing moving light carrier '+name)
          const base=at.clone(),delta=new Vector3(...shift).applyQuaternion(room.rotation)
          carriage.onLight(t=>at.copy(base).addScaledVector(delta,t))
        }
      }
      const consoles:ConsoleLocation[]=[...model.userData.displays??[],...model.userData.work??[]]
      const field=!previous&&consoles.length?this.lighting.monitors(room,consoles):undefined
      const hidden=new Set<Mesh>()
      if(room.id==='crewlock')this.inboard.traverse(o=>{if(o instanceof Mesh)hidden.add(o)})
      const fresh=previous?model:group
      fresh.traverse(o=>{
        if(!(o instanceof Mesh))return
        const key=o.material.name
        if(!hidden.has(o)&&!['lamp','growLight','screen','print'].includes(key))solids.push(o)
        if(!limited&&key!=='window'&&key!=='instrumentGlass'&&key!=='optical'&&key!=='film'&&key!=='oil'&&key!=='lamp'&&key!=='growLight'&&key!=='print')o.castShadow=true
        o.receiveShadow=!limited
        const material=finish(key,room.id,o.geometry)
        if((room.id==='quest'||room.id==='poisk')&&key==='visor'){
          if(!this.faceplates.has(room.id))this.faceplates.set(room.id,(material as MeshStandardMaterial).clone())
          o.material=this.faceplates.get(room.id)!
        }else o.material=material
      })
      const buffers=new Set<ArrayBufferLike>()
      let bytes=0
      model.traverse(o=>{
        if(!(o instanceof Mesh))return
        const g=o.geometry
        for(const key in g.attributes)buffers.add(g.attributes[key].array.buffer)
        if(g.index){
          buffers.add(g.index.array.buffer)
          // Indirect triangle order plus a share of each BVH leaf and branch.
          bytes+=g.index.count/3*9
        }
      })
      for(const buffer of buffers)bytes+=buffer.byteLength
      this.storage.set(room.id,bytes)
      cabinSections(model)
      group.updateWorldMatrix(true,true)
      if(previous)continue
      for(const part of parts){
        const {carrier,behind}=part.motion
        if(carrier)cableCarrier(group,part,carrier,parts.find(p=>p.motion.name===behind))
      }
      this.workstations?.mount(group,consoles,model.userData.buttons,model.userData.tanks,field,this.glass,
        this.lighting.daylight.reflections(room.id))
      group.updateWorldMatrix(true,true)
    }
    this.lighting.changed()
  }
  isolate(pressure:number,cover:number,lever:number,active:boolean){
    this.inboard.visible=active
    this.pressureDoor.rotation.x=1.657*pressure
    this.lever.rotation.y=1.619*lever
    this.lighting.aperture=pressure*cover
    if(active){
      for(const cabin of this.distance.values())cabin.visible=false
      for(const [id,cabin] of this.cabins)cabin.visible=id==='crewlock'
    }
  }
  async ensure(id:RoomId){
    if(this.solids.has(id))return
    const pending=this.requesting.get(id)
    if(pending)return pending
    const task=Promise.all([this.loadRoom(id),this.assets]).then(([geometry])=>{
      if(!geometry.children.some(o=>o.userData.id===id))throw Error('Expected module '+id)
      this.mount(geometry)
    })
    this.requesting.set(id,task)
    try{await task}
    finally{this.requesting.delete(id)}
  }
  async indexCabin(id:RoomId,collider:Hull){
    await this.ensure(id)
    await collider.prepare(this.solids.get(id)!)
  }
  // Each pair of visors shares a reflection capture of its own airlock.
  // The textured cubemap is only allocated when entering that room.
  reflect(renderer:WebGLRenderer,frame:OrbitFrame,room:Room,detailed=true,panels=detailed){
    this.lighting.panels.enable(panels)
    this.lighting.daylight.select(room.id,detailed)
    this.reflections?.select(renderer,room,performance.now())
    this.lightmaps.update(room.id,performance.now(),detailed)
    const material=this.faceplates.get(room.id)
    if(!material||this.probes.has(room.id))return
    const target=new WebGLCubeRenderTarget(256)
    this.probes.set(room.id,target)
    const eye=new CubeCamera(.025,18,target)
    eye.position.copy(room.id==='quest'?room.world(0,.286,-.62):room.world(0,.25,.486))
    this.update(eye.position,frame,performance.now())
    const clear=renderer.autoClear
    renderer.autoClear=true
    try{ eye.update(renderer,this.scene) }
    finally{ renderer.autoClear=clear }
    material.envMap=target.texture
    material.envMapIntensity=room.id==='poisk'?.72:.89
    material.roughness=.08
    material.metalness=.98
    material.needsUpdate=true
  }
  resetReflections(){
    this.lighting.invalidate()
    this.reflections?.reset()
    for(const probe of this.probes.values())probe.dispose()
    this.probes.clear()
    for(const mat of this.faceplates.values())mat.envMap=null
  }
  visibleFrom(room:Room,camera:Camera){
    const visible=this.sightlines.update(room,camera)
    for(const [id,model] of this.cabins)model.visible=visible.has(id)
    for(const [id,model] of this.distance)model.visible=visible.has(id)&&!this.cabins.has(id)
    return this.sightlines.window
  }
  update(position:Vector3,frame:OrbitFrame,now:number){
    this.airflow.value=now*.001
    this.lighting.update(position,frame,now)
    this.reflections?.adjust(now,this.lighting.brightness)
    if(this.workstations)this.workstations.brightness=this.lighting.screen
    for(const [id,mat] of this.faceplates)
      mat.envMapIntensity=(id==='poisk'?.72:.89)*(.04+.96*this.lighting.brightness)
  }
}
