import {
  DoubleSide, FrontSide, Group, Material,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, Scene,
  SRGBColorSpace, Texture, Vector3, type Camera, type Object3D, type WebGLCubeRenderTarget, type WebGLRenderer,
} from 'three'
import {cabinFile} from './cabin-assets'
import {cabinModel} from '../render/cabin-model'
import {geometryBuffers,releaseBuffers,retireGeometry} from '../render/cabin-buffers'
import {modules, type Room, type RoomId, type XYZ} from './layout'
import type {OrbitFrame} from '../orbit'
import {ShutterControls} from './shutter-controls'
import {Quarters} from './quarters'
import {PressureHatch} from './quest'
import {PoiskDoor} from './poisk-door'
import {Sightlines} from './sightlines'
import type {Hull} from '../flight/collision'
import type {ConsoleLocation,Workstations} from './workstations'
import {cargoMesh} from '../render/cargo-mesh'
import {cabinTexture} from '../render/cabin-texture'
import {cabinMaterial,cabinMaterials,type CabinMaterials} from '../render/cabin-material'
import {CabinReflections,helmetProbe,instrumentGlass,siliconeOil} from '../render/cabin-reflections'
import {DisplayGlass} from '../render/display-glass'
import {PortGlass} from '../render/port-glass'
import {CabinLightmaps} from '../render/cabin-lightmaps'
import {KeepsakeLight} from '../render/keepsake-light'
import {OccupiedRooms} from '../render/probe-volume'
import {OccupantLight,type Occupant} from '../render/occupant-light'
import type {Profile} from '../flight/profile'
import {cabinIrradiance} from '../render/cabin-irradiance'
import {braidedSteel} from '../render/braided-steel'
import {plantMaterial} from '../render/plants'
import {machined} from '../render/machined'
import {coatedOptics} from '../render/coated-optics'
import {portFocus,windowsOf} from './window-layout'
import {serviceBacking} from './service-window'
import {mirrorRoom} from '../render/room-mirror'
import type {FineLight} from '../render/fine-light'
import {CabinPass} from '../render/cabin-pass'
import {CabinDepth} from '../render/cabin-depth'
import {TextureFiltering,type Quality} from '../render/graphics'
import {cabinSections} from '../render/cabin-sections'
import {cabinLevels,type CabinLevels} from '../render/cabin-levels'

import {lightSurfaces,openingLight} from './compartment-light'
import {assembleCabin,yieldToView} from './cabin-stream'
import {cableCarrier} from './cable-carrier'
import {hoseLoop} from './hose-loop'
import {CabinMechanisms} from './mechanisms'
import {CabinFittings,type Finish} from './fittings'
import {CabinLighting} from './lighting'

function equipment(key:string,atlas:Texture) : Material {
  const options={vertexColors:true,side:DoubleSide}
  if(key==='netting')return cargoMesh()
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
  if(key==='impeller'){
    // The blades are closed shells. Drawing the underside through the
    // upper face during the fade would reveal the triangle order.
    material.side=FrontSide
    material.transparent=true
    material.depthWrite=false
  }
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
// The carriage survives an unload. Its listener must retain only the
// lighting vectors, without a reference to the room assembly context.
function slidingLamp(position:Vector3,shift:Vector3){
  const base=position.clone()
  return (fraction:number)=>position.copy(base).addScaledVector(shift,fraction)
}
const roomFile=(id:RoomId,returning:boolean)=>cabinModel(cabinFile(id,'rooms'),returning)
const roomLevels=(id:RoomId)=>cabinLevels(cabinFile(id,'rooms'))
interface PreparingCabin {hull?:Hull;model?:Group}
export class Interior {
  scene=new Scene()
  workstations?:Workstations
  fittings?:CabinFittings
  readonly downloads={fittings:true,lightmaps:true}
  prepare?: (group:Group,source:RoomId|Occupant,prop?:boolean)=>Promise<void>
  invalidate?:()=>void
  private changed=(id:RoomId)=>{
    if(this.sightlines.visible.has(id))this.invalidate?.()
  }
  private preparing=new Map<RoomId,PreparingCabin>()
  private pass!:CabinPass
  readonly mechanisms=new CabinMechanisms()
  readonly sightlines=new Sightlines()
  readonly quarters=new Quarters()
  readonly shutterControls=new ShutterControls()
  readonly hatch=new PressureHatch()
  private hatchLights:((t:number)=>void)[]=[]
  readonly inboard=new Group()
  readonly poiskDoors=[new PoiskDoor(-1),new PoiskDoor(1)]
  readonly poiskInboard=new Group()
  private solids=new Map<RoomId,Mesh[]>()
  cabins=new Map<RoomId,Group>()
  /** Set before the first cabin loads, where the device can use it. */
  fine?:FineLight
  private lightmaps=new CabinLightmaps()
  private airflow={value:0}
  readonly depth=new CabinDepth()
  readonly filtering=new TextureFiltering()
  readonly lighting=new CabinLighting(this.scene)
  private occupants=new Map<Occupant,OccupantLight>()
  get rigs(){return this.occupants.keys()}
  private volumes=new OccupiedRooms()
  private field(rig:Occupant){
    let field=this.occupants.get(rig)
    if(!field){
      field=new OccupantLight(rig,this.volumes,this.lighting)
      this.occupants.set(rig,field)
    }
    return field
  }
  async prepareProp(model:Group,id:RoomId){
    try{
      await this.assets
      await this.prepare?.(model,id,true)
    }catch(error){
      // The model is complete. Leave it available for a normal first
      // draw instead of rebuilding its parts after a failed warm-up.
      console.warn('Keepsake upload deferred',error)
    }
  }
  preparePerson(rig:Occupant){
    // OccupantLight installs the final skin, eye and fabric shaders.
    // Compile those versions before we expose the rig through a hatch.
    if(this.occupants.has(rig))return
    this.field(rig)
    return this.prepare?.(rig.model,rig)
  }
  lightPerson(rig:Occupant,profile:Profile,room:RoomId,now:number){
    const field=this.field(rig)
    field.update(profile,room,now)
    this.lighting.occupant(profile)
    return field
  }
  releasePerson(rig:Occupant){
    this.occupants.get(rig)?.dispose()
    this.occupants.delete(rig)
  }
  private reflections?:CabinReflections
  private glass?:DisplayGlass
  private faceplates=new Map<RoomId,MeshStandardMaterial>()
  private glazing?:MeshBasicMaterial
  private ports=new Map<RoomId,PortGlass>()
  private activePort?:PortGlass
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
    if(!group||id==='cupola'||this.preparing.has(id))return false
    // A visor prewarms the other side of each open hatch. The upload
    // queue can still be reading those vertices after the pilot has left.
    for(const room of this.preparing.keys()){
      if(this.needsVisor(room)&&modules[room].openings.some(h=>h.destination.id===id))return false
    }
    if(id==='tranquility')this.workstations?.treadmill.mount()
    if(id==='zvezda')this.mechanisms.blower?.mount()
    this.fittings?.release(id)
    this.lightmaps.release(id)
    this.ports.get(id)?.release()
    this.lighting.panels.release(id)
    const model=group.children[0]
    const fixed=new Set<Mesh>()
    model.traverse(o=>{
      if(!(o instanceof Mesh)||Array.isArray(o.material))return
      fixed.add(o)
      retireGeometry(o.geometry)
    })
    const solids=this.solids.get(id)!.filter(o=>!fixed.has(o))
    model.removeFromParent()
    releaseBuffers(geometryBuffers(model),group)
    group.visible=false
    group.removeFromParent()
    this.resting.set(id,{group,solids})
    this.solids.delete(id)
    this.cabins.delete(id)
    this.storage.delete(id)
    this.waitUntil.delete(id)
    this.changed(id)
    return true
  }
  constructor(environment:Texture,private loadRoom=roomFile,private loadLevels:(id:RoomId)=>Promise<CabinLevels|undefined>=roomLevels){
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
    const [shells,atlas,surfaces]=await Promise.all([
      cabinModel('./interior/cabins.glb?rev=24'),
      cabinTexture('./interior/equipment'+suffix+'?rev=11'),
      cabinMaterials(limited),
      limited?undefined:this.lighting.panels.initialize(this.scene),
      this.lighting.daylight.prepare(),
    ])
    atlas.colorSpace=SRGBColorSpace
    atlas.flipY=false
    atlas.anisotropy=limited?4:8
    this.configure(atlas,surfaces,limited)
    this.installDistant(shells)
  }
  passageSamples(root:Object3D){
    return this.pass.samples(root,root===this.scene)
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
        const key=o.material.name
        o.material=key==='lamp'?this.finish(key):this.pass.distant(key)
      })
      this.distance.set(id,group)
      this.scene.add(group)
      group.updateWorldMatrix(true,true)
    }
  }
  install(geometry:Group,atlas:Texture,surfaces?:CabinMaterials,limited=false){
    this.configure(atlas,surfaces,limited)
    // Already resident geometry can be installed synchronously.
    for(const _ of this.assemble(geometry)){}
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
    this.reflections=new CabinReflections(this.scene,limited,this.lighting.balance)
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
      const panels=room&&baked&&!limited?this.lighting.panels.field(modules[room]):undefined
      // A helmet pair shares its own capture. Give it a distinct finish
      // even on phones without panel fields. Cloning a lit material here
      // would lose the shader hooks for lamp visibility and diffuse light.
      const helmet=key==='visor'&&(room==='quest'||room==='poisk')
      const port=key==='window'&&room&&portFocus[room]
      const variant=baked?key+' lit '+(panels||page||helmet?room:'')+(page?' mapped':'')+(powered?' powered':'')+(sewn?' sewn':'')+
        (day?' daylight '+day.id:'')+(screens?' screen '+screens.id:''):key==='optical'||helmet||port?key+' '+room:key
      if(!materials.has(variant)){
        const scroll=key==='tread'?this.workstations?.treadmill.scroll:undefined
        if(key==='tread')key='anodized'
        const material=(key==='leaf'||key==='fruit')?plantMaterial(key==='leaf',this.airflow,limited):
          key==='machined'||key==='spun'?machined(limited,key==='spun'):equipment(key,atlas)
        if(material instanceof MeshStandardMaterial&&surfaces)cabinMaterial(material,surfaces,key,sewn,scroll)
        if(helmet&&material instanceof MeshStandardMaterial){
          this.reflections!.apply(material,modules[room])
          this.faceplates.set(room,material)
        }
        if(!limited&&material instanceof MeshStandardMaterial&&['metal','anodized','spun','machined','polymer','grip','braid','tracer','fruit','leaf','laminate','instrumentGlass','optical','film','oil'].includes(key)){
          this.reflections!.apply(material)
        }
        if(key==='optical'&&material instanceof MeshStandardMaterial){
          if(!limited&&room&&windowsOf(room).length){
            this.lighting.daylight.register(room).glints?.apply(material,true)
          }
          coatedOptics(material)
        }
        if(key==='lamp')this.lighting.fixtures(material as MeshBasicMaterial)
        if(key==='window'&&material instanceof MeshBasicMaterial){
          this.glazing??=material
          material.color=this.glazing.color
          if(port&&room)this.ports.set(room,new PortGlass(room,material,this.lighting,limited))
        }
        if(baked&&material instanceof MeshStandardMaterial){
          cabinIrradiance(material,this.lighting.transport,this.lighting.response.shadows,
            {page,powered,day,screens,panels})
          this.depth.include(material)
        }
        if(day?.glints&&material instanceof MeshStandardMaterial&&
          ['metal','anodized','spun','machined','polymer','grip','braid','tracer'].includes(key))day.glints.apply(material)
        if(this.fine&&!limited&&material instanceof MeshStandardMaterial&&key!=='visor'&&key!=='oil')mirrorRoom(material,this.fine)
        materials.set(variant,material)
      }
      return materials.get(variant)!
    }
    this.pass=new CabinPass(atlas,this.lighting)
    this.scene.add(this.pass.sample())
    this.finish=finish
    this.fittings=new CabinFittings(finish,limited,this.prepare,this.changed,id=>this.ready(id),()=>this.downloads.fittings)
  }
  private *assemble(geometry:Group,levels?:CabinLevels){
    const {limited,finish}=this
    const moving=geometry.children.filter(o=>o.userData.motion)
    const doors=geometry.children.filter(o=>o.userData.leaf!==undefined)
    const knob=geometry.children.find(o=>o.userData.wheel)
    const hatch=geometry.children.filter(o=>o.userData.hatch)
    const exits=geometry.children.filter(o=>o.userData.poisk)
    const plugs=geometry.children.filter(o=>o.userData.plug)
    const models=geometry.children.filter(({userData:d})=>
      !d.motion&&d.leaf===undefined&&!d.hatch&&!d.poisk&&!d.plug&&!d.wheel)
    // A tab can request its first airlock after a deployment. Validate
    // every root before publishing even the first wall. Otherwise a new
    // kind of moving part can leave a permanent hole in a "ready" cabin.
    for(const {userData:{id}} of models){
      if(!modules[id as RoomId])throw Error('Unknown cabin part')
      if(this.resting.has(id))continue // Moving parts survived eviction.
      if(id==='poisk')for(const {side} of this.poiskDoors){
        for(const part of ['panel','latch']){
          if(!exits.some(({userData:{poisk}})=>poisk.side===side&&poisk.part===part))
            throw Error('Missing Poisk '+part+' on side '+side)
        }
      }
      if(id==='crewlock'&&!hatch.some(o=>o.userData.hatch==='leaf'))throw Error('Missing Quest pressure hatch')
    }
    for(const model of models){
      const room=modules[model.userData.id as RoomId]
      const previous=this.resting.get(room.id)
      const group=previous?.group??new Group()
      const visible=group.visible
      group.visible=false
      group.name=room.id
      group.userData.desk=model.userData.desk
      group.position.copy(room.center)
      group.quaternion.copy(room.rotation)
      group.add(model)
      if(previous){
        group.children.unshift(group.children.pop()!)
        this.resting.delete(room.id)
      }
      if(!previous)for(const part of moving)if(part.userData.owner===room.id){
        const mechanism=this.mechanisms.mount(room.id,group,part,part.userData.motion)
        const pane=mechanism.motion.shade
        if(room.id==='poisk'&&pane!==undefined){
          this.poiskDoors[pane].panel.add(mechanism.mount)
          mechanism.onLight(progress=>this.lighting.daylight.poisk.move(pane,progress))
        }else if(room.id==='destiny'&&pane===0){
          mechanism.onLight(progress=>this.lighting.daylight.worf.move(progress))
        }else if(room.id==='kibo'&&pane!==undefined){
          mechanism.onLight(progress=>this.lighting.daylight.kibo.move(pane,progress))
        }else if(room.id==='zvezda'&&pane===0){
          mechanism.backingLight=serviceBacking
          mechanism.onLight(progress=>this.lighting.daylight.service.move(progress))
        }
        yield
      }
      if(room.id==='cupola'&&knob)this.shutterControls.mount(group,knob)
      if(!previous&&room.id==='harmony')this.quarters.mount(group,doors)
      if(!previous&&room.id==='crewlock'){
        for(const part of hatch){
          this.hatch.mount(part,part.userData.hatch)
          part.traverse(o=>{
            if(!(o instanceof Mesh))return
            const relight=openingLight(o)
            if(relight)this.hatchLights.push(relight)
          })
        }
        group.add(this.hatch.door)
      }
      if(!previous&&room.id==='poisk'){
        for(const node of exits){
          const {part,side}=node.userData.poisk
          const door=this.poiskDoors[side>0?1:0]
          door.mount(node,part)
          node.traverse(o=>{
            if(!(o instanceof Mesh))return
            const update=openingLight(o)
            if(update)door.lights.push({part,update})
          })
        }
        for(const door of this.poiskDoors)group.add(door.panel,door.latch)
      }
      const plug=room.id==='crewlock'?this.inboard:room.id==='poisk'?this.poiskInboard:undefined
      if(!previous&&plug){
        for(const child of plugs)if(child.userData.plug===room.id)plug.add(child)
        plug.visible=false
        group.add(plug)
      }
      if(model.userData.probe)this.reflections!.register(room.id)
      if(model.userData.signals)this.lightmaps.register(room.id,true)
      const names:string[]=model.userData.shutters??[]
      const parts=this.mechanisms.rooms.get(room.id)??[]
      const covers=names.map(name=>parts.find(part=>part.motion.name===name)!)
      yield* lightSurfaces(model,covers,group)
      const solids:Mesh[]=previous?.solids??[]
      if(!previous)for(const lamp of model.userData.lamps as (Parameters<CabinLighting['fixture']>[1]&{slide?:{name:string;shift:XYZ}})[]){
        const at=this.lighting.fixture(room,lamp)
        if(lamp.slide){
          const {name,shift}=lamp.slide
          const carriage=parts.find(part=>part.motion.name===name)
          if(!carriage)throw Error('Missing moving light carrier '+name)
          carriage.onLight(slidingLamp(at,new Vector3(...shift).applyQuaternion(room.rotation)))
        }
      }
      const consoles:ConsoleLocation[]=[...model.userData.displays??[],...model.userData.work??[]]
      const field=!previous&&consoles.length?this.lighting.monitors(room,consoles):undefined
      const hidden=new Set<Mesh>()
      plug?.traverse(o=>{if(o instanceof Mesh)hidden.add(o)})
      const fresh=previous?model:group
      fresh.traverse(o=>{
        if(!(o instanceof Mesh))return
        const key=o.material.name
        if(key==='impeller'){
          // The guard and hub enclose the blades even when fully stopped.
          o.material=finish(key,room.id,o.geometry)
          o.receiveShadow=!limited
          this.mechanisms.blower?.mount(o)
          return
        }
        // The backing deck is the fixed contact surface. All the slats
        // and their rivets move together in one draw over it.
        if(key==='tread')this.workstations?.treadmill.mount(o)
        else if(!hidden.has(o)&&!['lamp','growLight','screen','print'].includes(key))solids.push(o)
        if(!limited&&key!=='netting'&&key!=='window'&&key!=='instrumentGlass'&&key!=='optical'&&key!=='film'&&key!=='oil'&&key!=='lamp'&&key!=='growLight'&&key!=='print')o.castShadow=true
        o.receiveShadow=!limited
        o.material=finish(key,room.id,o.geometry)
      })
      let bytes=0
      model.traverse(o=>{
        if(!(o instanceof Mesh))return
        const g=o.geometry
        if(g.index){
          // Indirect triangle order plus a share of each BVH leaf and branch.
          bytes+=g.index.count/3*9
        }
      })
      // Fittings retain this callback between visits. Keep the room buffers out of its scope.
      const throughHatch=this.sightlines.section.bind(this.sightlines,room.id)
      cabinSections(fresh,throughHatch,levels)
      // Counted after the sections are set up: their reduced triangle
      // lists are index buffers of this room too.
      for(const buffer of geometryBuffers(model))bytes+=buffer.byteLength
      group.updateWorldMatrix(true,true)
      if(!previous){
        yield
        for(const part of parts){
          const {carrier,behind}=part.motion
          if(part.motion.hoses){
            const hoses=hoseLoop(part,part.motion.hoses,new KeepsakeLight(this.volumes,this.lighting),this.airflow)
            hoses.castShadow=hoses.receiveShadow=!limited
            this.mechanisms.attach(part,hoses)
            solids.push(hoses)
            group.add(hoses)
          }
          if(carrier)cableCarrier(group,part,carrier,parts.find(p=>p.motion.name===behind))
        }
        if(this.workstations)yield* this.workstations.assemble(group,consoles,model.userData.buttons,
          model.userData.tanks,field,this.glass,this.lighting.daylight.reflections(room.id))
        group.updateWorldMatrix(true,true)
        if(model.userData.hasDetail)this.fittings!.register(room.id,group,covers,throughHatch)
      }
      // Publish together. No camera or crossing can see a half-built room.
      group.visible=visible
      this.storage.set(room.id,bytes)
      this.cabins.set(room.id,group)
      this.solids.set(room.id,solids)
      this.scene.add(group)
    }
    this.lighting.changed()
  }
  isolate(pressure:number,cover:number,lever:number,active:boolean,side=0){
    if(side){
      this.poiskInboard.visible=active
      const index=side>0?1:0,door=this.poiskDoors[index]
      door.set(lever,pressure)
      this.ports.get('poisk')?.move(index,door.panel.matrix,pressure)
      this.lighting.daylight.poisk.exit(side,pressure)
    }else{
      this.inboard.visible=active
      this.hatch.set(lever,pressure)
      for(const light of this.hatchLights)light(pressure)
      this.lighting.aperture=pressure*cover
    }
    if(active){
      const room=side?'poisk':'crewlock'
      this.lighting.daylight.select(room,!!side&&!this.limited)
      for(const {model} of this.preparing.values())if(model)model.visible=false
      for(const cabin of this.distance.values())cabin.visible=false
      for(const [id,cabin] of this.cabins)cabin.visible=id===room
    }
  }
  async ensure(id:RoomId){
    if(this.solids.has(id))return
    const pending=this.requesting.get(id)
    if(pending)return pending
    this.fittings?.expect(id)
    const task=Promise.all([this.loadRoom(id,this.resting.has(id)),this.assets,this.loadLevels(id)]).then(async([geometry,,levels])=>{
      if(!geometry.children.some(o=>o.userData.id===id))throw Error('Expected module '+id)
      // Decode, attach hardware, and queue shaders in separate tasks.
      if(this.prepare)await yieldToView()
      await assembleCabin(this.assemble(geometry,levels))
    })
    this.requesting.set(id,task)
    try{await task}
    finally{this.requesting.delete(id)}
  }
  async indexCabin(id:RoomId,collider:Hull){
    await this.ensure(id)
    const entry:PreparingCabin={}
    this.preparing.set(id,entry)
    try{
      if(this.prepare)await yieldToView()
      await Promise.all([this.prepare?.(this.cabins.get(id)!,id),
        collider.prepare(this.solids.get(id)!).then(()=>{entry.hull=collider})])
    }finally{
      entry.model?.removeFromParent()
      this.preparing.delete(id)
      // A crossing has already exposed the full geometry. Never go
      // back to a distant silhouette just to wait for the fittings.
      if(!entry.model)this.waitUntil.set(id,performance.now()+4000)
      this.changed(id)
    }
  }
  // A distant silhouette is too coarse inside the hatch. Only make
  // a temporary view for a real crossing, after all surfaces are solid.
  crossing(id:RoomId){
    const entry=this.preparing.get(id)
    if(!entry?.hull)return
    if(!entry.model){
      entry.model=this.pass.build(this.cabins.get(id)!,id)
      this.scene.add(entry.model)
      this.changed(id)
    }
    return entry.hull
  }
  ready(id:RoomId){return this.cabins.has(id)&&!this.preparing.has(id)}
  private home?:RoomId
  private waitUntil=new Map<RoomId,number>()
  // The room beyond a hatch changes once, from its distant shell to the
  // furnished cabin. Shown as soon as its walls could draw, it changed
  // twice: the racks followed a moment later. Wait for them a few seconds
  // at most, and never in the room the visitor is in.
  private presentable(id:RoomId){
    if(!this.ready(id))return false
    const until=this.waitUntil.get(id)
    if(until===undefined)return true
    if(id!==this.home&&performance.now()<until&&this.fittings?.awaited(id))return false
    // Once shown, stay on the real model until eviction, even if the
    // quality, connection speed or available memory changes.
    this.waitUntil.delete(id)
    return true
  }
  /** What a room shows at rest beyond its walls: the racks and loose
   * equipment, and the fine light on its surfaces. Wait for these before
   * an arrival is revealed, and nothing appears after the visitor has. */
  furnish(id:RoomId,detail:Quality,lighting:number,now:number,renderer:WebGLRenderer){
    return Promise.all([this.fittings?.require(id,detail,now),this.lightmaps.require(id,now,lighting>0),
      this.reflections?.prepare(id,renderer),this.ports.get(id)?.prepare(),
      lighting>=2?this.lighting.panels.prepare(id,true):undefined])
  }
  needsVisor(id:RoomId){return this.faceplates.has(id)&&!this.probes.has(id)}
  // Each pair of visors shares a reflection capture of its own airlock.
  // The textured cubemap is only allocated when entering that room.
  reflect(renderer:WebGLRenderer,frame:OrbitFrame,room:Room,detailed=true,panels=detailed){
    this.lighting.panels.enable(panels)
    if(panels&&this.downloads.lightmaps)void this.lighting.panels.prepare(room.id)
    this.lighting.daylight.select(room.id,detailed)
    this.reflections?.select(renderer,room,performance.now())
    const port=this.ports.get(room.id)
    if(this.activePort!==port){
      this.activePort?.release()
      this.activePort=port
    }
    if(this.downloads.lightmaps)void port?.prepare()
    // Keep the resident map in use until the shader transition ends.
    if(!detailed||this.downloads.lightmaps)this.lightmaps.update(room.id,performance.now(),detailed)
    const material=this.faceplates.get(room.id)
    // A crossing can start before the final surfaces are linked. Never
    // bake the temporary transit view into the visor's permanent reflection.
    if(!material||!this.reflections||this.probes.has(room.id)||!this.ready(room.id))return
    const eye=helmetProbe(room).applyMatrix4(room.transform)
    this.update(eye,frame,performance.now())
    const target=this.lighting.reference(eye,()=>this.reflections!.airlock(renderer,eye))
    this.probes.set(room.id,target)
    material.envMap=target.texture
    material.envMapIntensity=room.id==='poisk'?.72:.89
    material.roughness=.08
    material.metalness=.98
    material.needsUpdate=true
  }
  resetGraphics(){
    this.lightmaps.resetTextures()
    this.lighting.panels.resetTextures()
    for(const field of this.occupants.values())field.dispose()
    this.lighting.invalidate()
    this.reflections?.reset()
    for(const probe of this.probes.values())probe.dispose()
    this.probes.clear()
    for(const mat of this.faceplates.values())mat.envMap=null
  }
  visibleFrom(room:Room,camera:Camera){
    this.home=room.id
    this.showCabins(this.sightlines.update(room,camera,this.lighting.daylight.poisk.pane))
    return this.sightlines.window
  }
  showCabins(visible:ReadonlySet<RoomId>){
    // Keep the distant shell in the hatch until its replacement can draw.
    for(const [id,model] of this.cabins){
      const seen=visible.has(id)
      model.visible=seen&&this.presentable(id)
      this.fittings?.hold(id,seen&&!model.visible&&this.ready(id))
    }
    for(const [id,entry] of this.preparing)if(entry.model)entry.model.visible=visible.has(id)
    // Reuse the same decision even if a deadline passes during this draw.
    for(const [id,model] of this.distance)
      model.visible=visible.has(id)&&!this.cabins.get(id)?.visible&&!this.preparing.get(id)?.model
  }
  update(position:Vector3,frame:OrbitFrame,now:number,camera?:Camera){
    this.airflow.value=now*.001
    this.lighting.update(position,frame,now,this.reflections?.luminance,camera)
    this.reflections?.adjust(now,this.lighting.output)
    // The faint reflected tint is light from the cabin. A constant
    // unlit colour leaves a luminous ring even with the lamps switched off.
    if(this.glazing)this.lighting.windowTint(this.glazing)
    if(this.workstations)this.workstations.brightness=this.lighting.screen
    for(const [id,mat] of this.faceplates)
      mat.envMapIntensity=(id==='poisk'?.72:.89)*(.04+.96*this.lighting.output)
  }
}
