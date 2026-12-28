import type {WebGPUContext} from './render/webgpu/context'
import {develop,type Exposure} from './station/camera-photo'
import {DisplaySize,screenHeight} from './render/display-size'
import {ACESFilmicToneMapping,Color,MathUtils,PCFShadowMap,PerspectiveCamera,Vector3,Vector4,WebGLRenderer,type ColorSpace,type Material,type Mesh,type Object3D,type Scene} from 'three'
import {Orbit,FlightTime,type OrbitFrame} from './orbit'
import {startUpdates} from './data'
import {Space} from './render/space'
import {orbitNear} from './render/orbit-depth'
import {SunGlare} from './render/sun-glare'
import {Optics} from './render/optics'
import {ViewDepth} from './render/view-depth'
import {FramePacing} from './render/frame-pacing'
import {recallPlaces,storePlaces,type Places} from './render/pacing-memory'
import {GpuClock} from './render/gpu-clock'
import {cacheUniformArrays} from './render/uniform-cache'
import {hurryUploads,installUploads,pendingMaps,stageTexture} from './render/staged-upload'
import {noCut,windowCut,WindowClip} from './render/window-clip'
import {WindowShadows} from './render/window-shadows'
import {CabinRefresh} from './render/cabin-refresh'
import {CabinRegion} from './render/cabin-region'
import {CabinPrograms} from './render/cabin-programs'
import {CabinPipelines,type GraphicsTarget} from './render/cabin-pipelines'
import {Graphics,cabinDetail,type GraphicsSettings,type Quality} from './render/graphics'
import {expectFittings,fittingsInRange} from './station/fittings'
import {sectionDetail} from './render/cabin-sections'
import {Downlink} from './station/downlink'
import {Exterior} from './station/exterior'
import {Interior} from './station/interior'
import {windows,type WindowId,type Viewpoint} from './station/viewpoints'
import {locate,modules,type RoomId} from './station/layout'
import {Controls,type Mode} from './flight/controls'
import {Overview} from './flight/overview'
import {inspectEquipment,type Equipment} from './flight/inspection'
import {Site} from './flight/site'
import {Pilot,sorties,type Sortie} from './flight/pilot'
import {arrivalView,cabinFov,frameWindow} from './flight/cabin-arrival'
import {CabinStream} from './station/cabin-stream'
import {findAurora,clearView} from './flight/skywatch'
import {Passage} from './flight/airlock'
import {PoiskPassage,poiskApproach} from './flight/poisk-passage'
import {questMouth} from './station/quest'
import {Visor,type MainView} from './render/visor'
import {Avatar} from './flight/avatar'
import {StationCrew} from './crew/station-crew'
import type {Occupant} from './render/occupant-light'
import {Suit} from './flight/suit'
import {ArmRide} from './flight/robotics'
import {Observation,type Pass} from './flight/observation'
import {Panes} from './render/panes'
import {Ambience} from './audio'
import {offsetForShip,shipCenter,type Ship} from './station/visitors'
import {Geography} from './ui/geography'
import {Track} from './ui/track'
import {Workstations} from './station/workstations'
import {Discovery,type Sight} from './discovery/discovery'

export type Destination='orbit'|'aurora'|RoomId|'eva'|`eva/${Sortie|'arm'}`|`window/${WindowId}`
export type {Quality} from './render/graphics'
type Stop={pilot:ReturnType<Pilot['park']>,camera?:ReturnType<Avatar['camera']['framing']>}
const direction=new Vector3(),point=new Vector3()
const {clamp}=MathUtils
// Basic and Balanced share programs, as do both strengths of the effects.
function samePrograms(a:GraphicsSettings,b:GraphicsSettings){
  return a.aa===b.aa&&!!a.effects===!!b.effects&&
    (a.lighting===b.lighting||a.lighting<2&&b.lighting<2)
}
export class Simulation {
  readonly renderer:WebGLRenderer
  readonly camera=new PerspectiveCamera(40,1,.021,800)
  readonly time=new FlightTime()
  readonly orbit=new Orbit()
  readonly downlink=new Downlink()
  get measured(){return this.time.live?this.downlink.sample:undefined}
  readonly overview=new Overview()
  readonly pilot=new Pilot()
  readonly controls:Controls
  readonly space:Space
  readonly optics:Optics
  private depth:ViewDepth
  readonly exterior:Exterior
  readonly interior:Interior
  readonly avatar=new Avatar()
  private crew=new StationCrew()
  private panes?:Panes
  private windowSeat?:Vector3
  private windowSetup?:Promise<void>
  private windowsReady=false
  private shade=new Color()
  private priorClear=new Color()
  private windowSize=new Vector4()
  private display=new DisplaySize()
  private windowRect=new Vector4()
  private priorScissor=new Vector4()
  private readonly emu:Suit
  private orlan?:Suit
  suit:Suit
  readonly discovery:Discovery
  private reflection?:Visor
  private sunGlare=new SunGlare()
  readonly armRide:ArmRide
  readonly audio=new Ambience(this.pilot)
  readonly geography=new Geography()
  readonly track=new Track(this.orbit,this.geography)
  readonly limited:boolean
  frame:OrbitFrame
  mode:Mode='orbit'
  sortie:Sortie|'arm'|'site'='truss'
  private landing?:Site
  readonly graphics:Graphics
  get quality(){return this.graphics.preset}
  set quality(preset:Quality){
    this.graphics.select(preset)
    this.changeGraphics(true)
  }
  tuneGraphics(changes:unknown){
    this.graphics.tune(changes)
    this.changeGraphics(!!changes&&typeof changes==='object'&&'resolution' in changes)
  }
  // Preferences and the controls reflect the last selection immediately.
  // Keep drawing the last complete settings until its replacement is ready.
  private shown:GraphicsSettings
  private graphicsReady=false
  private changingGraphics?:GraphicsSettings
  private otherView?:{inside:boolean,settings:GraphicsSettings,ready:Promise<void>}
  private cabinArrivals?:Set<Object3D>
  onGraphicsBusy:(busy:boolean)=>void=()=>{}
  private changeGraphics(resize:boolean){
    const {values}=this.graphics
    // Stop speculative downloads as soon as Low is requested.
    this.interior.downloads.fittings=values.detail>0
    this.interior.downloads.lightmaps=values.lighting>0
    if(this.graphicsLost)return
    const applicable=samePrograms(values,this.shown)
    // Resolution, filtering and model detail can share an in-flight link.
    // The final commit reads the latest values, including custom settings.
    if(this.changingGraphics&&!applicable&&samePrograms(values,this.changingGraphics))return
    if(!this.graphicsReady||!this.changingGraphics&&!resize&&applicable){
      this.applyGraphics(resize)
      return
    }
    if(!this.changingGraphics)this.onGraphicsBusy(true)
    const next=this.changingGraphics={...values}
    void this.switchGraphics(next)
  }
  private async switchGraphics(next:GraphicsSettings){
    const current=()=>this.changingGraphics===next
    try{
      // Let the browser paint the selection and coalesce rapid changes
      // before asking the driver to do any work.
      await new Promise<void>(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))
      if(!current())return
      try{await this.prepareGraphics(next,current)}
      catch(error){
        if(current())console.warn('Graphics preparation deferred',error)
      }
      if(!current())return
      const previous=this.last
      this.applyGraphics(true)
      // The frame pacer can skip a refresh. Wait for a real frame and
      // its GPU work, including allocations deferred until the first draw.
      while(current()&&this.last===previous)await new Promise(requestAnimationFrame)
      if(current())await this.pipelines.submitted()
    }finally{
      if(current()){
        this.changingGraphics=undefined
        this.onGraphicsBusy(false)
      }
    }
  }
  private async reduceViewport(current:()=>boolean){
    const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight)
    const {scale}=this.graphics.size(w,h,devicePixelRatio,this.automaticScale)
    if(scale>=this.renderScale)return
    // A WebGL canvas resize can block on every frame in flight. Start
    // drawing fewer pixels in the current buffer straight away, leaving
    // room on the GPU for the new programs. Retire the old frames and
    // the smaller ones queued behind them before shrinking the canvas.
    this.refresh.wake()
    this.renderScale=scale
    this.display.resize(this.renderer,w,h,scale,this.renderer.getPixelRatio())
    await this.pipelines.submitted()
    if(current())await this.pipelines.submitted()
  }
  private applyGraphics(resize:boolean){
    this.refresh.wake()
    this.shown={...this.graphics.values}
    const {aa,effects,filtering,lighting,windows,detail}=this.shown
    const {panels}=this.interior.lighting
    if(lighting<2)panels.releaseMaps()
    if(windows){
      this.windowSeat=undefined
      if(this.cabinSetup)void this.setupWindows()
    }
    const finest=lighting===3
    this.optics.configure(aa,effects,finest)
    this.exterior.nearby.disc.enable(finest)
    panels.fine.enable(finest)
    panels.enable(lighting>=2)
    this.interior.filtering.apply(filtering,this.renderer)
    this.exterior.filtering.apply(filtering,this.renderer)
    this.exterior.mobileMaps?.select(detail===0)
    if(this.limited)this.space.detail=detail>0
    if(resize)this.resize()
    else{
      this.keepPacing()
      this.pacing.restart()
    }
  }
  // A switch can finish its second scene after the first has gone live.
  private preparing(next:GraphicsSettings){
    return this.changingGraphics===next||this.otherView?.settings===next
  }
  private async prepareSurface(root:Object3D,scene:Scene,target:GraphicsTarget,next:GraphicsSettings,resampling:boolean){
    const {programs,pipelines,exterior,interior}=this
    const {panels}=interior.lighting,{disc}=exterior.nearby,{mirror}=this.optics.fine
    const {lighting}=next,finest=lighting===3
    if(!this.preparing(next))return
    // Both compileAsync and the tiny pipeline draws select their programs
    // synchronously. Restore the live lighting before yielding to the loop.
    const select=(run:()=>Promise<void>)=>{
      if(scene===exterior.scene){
        const solar=disc.variant.on
        disc.variant.enable(finest)
        try{return run()}finally{disc.variant.enable(solar)}
      }
      if(scene!==interior.scene)return run()
      const extended=panels.active,lamps=panels.fine.on,reflected=mirror.on
      try{
        panels.enable(lighting>=2)
        panels.fine.enable(finest)
        mirror.enable(finest&&next.effects>0)
        return run()
      }finally{
        mirror.enable(reflected)
        panels.fine.enable(lamps)
        panels.enable(extended)
      }
    }
    const draw=async(batch:Object3D)=>{
      // WebGL compiles on the graphics queue. Submit one material
      // at a time so ordinary frames can pass between them.
      for(const part of this.backend?[batch]:programs.batches(batch,1)){
        if(!this.preparing(next))break
        await select(()=>pipelines.variants(part,scene,target))
      }
    }
    const compiling:Promise<void>[]=[]
    const parallel=this.backend||this.renderer.getContext().getExtension('KHR_parallel_shader_compile')
    for(const batch of programs.batches(root,parallel?8:1)){
      // Keep the graphics queue available to a new selection. A flight
      // to this view takes priority and must never wait on that selection.
      while(this.otherView?.settings===next&&this.changingGraphics&&!this.waiting)
        await new Promise(resolve=>setTimeout(resolve,32))
      if(!this.preparing(next))break
      const before=this.renderer.info.programs?.length
      const ready=select(()=>programs.prepare(batch,scene,target!=='canvas'&&target!=='feed'))
      const added=before!==this.renderer.info.programs?.length
      await ready
      // Changing MSAA can require a new pipeline for an existing
      // linear program. WebGPU also specializes every vertex layout.
      if(!this.backend&&!added&&!resampling)continue
      // Overlap the next link with the previous draw. Bound concurrent
      // WebGPU pipeline creation so the compositor can keep up.
      if(compiling.length>=(this.backend?4:1))await compiling.shift()
      compiling.push(draw(batch).catch(error=>console.warn('Graphics pipeline preparation deferred',error)))
    }
    await Promise.all(compiling)
  }
  private async prepareGraphics(next:GraphicsSettings,current:()=>boolean){
    // Finish any resize wait before taking a snapshot of the loaded rooms.
    if(!this.backend){
      await this.reduceViewport(current)
      if(!current())return
    }
    const {programs,optics,exterior,interior}=this
    const {panels}=interior.lighting,{disc}=exterior.nearby
    const {aa,effects,lighting}=next
    const enhanced=optics.needed(aa,effects),output=enhanced?(aa>1?aa:0):'canvas'
    const finest=lighting===3,fine=finest&&effects>0
    const targetChanged=output!==(optics.active?optics.sampleCount:'canvas')
    const resampling=targetChanged&&enhanced&&optics.active
    const crewShadows=enhanced&&!optics.active
    const discChanged=finest!==disc.variant.on
    const mirrorsChanged=fine!==optics.fine.on
    const filters=targetChanged||mirrorsChanged||!!effects!==!!this.shown.effects||aa!==this.shown.aa
    if(enhanced&&filters)await optics.prepare(programs,aa,effects,fine,this.backend)
    if(!current())return
    if(discChanged&&finest)await programs.prepare(disc.part,undefined,true)

    const warm=(root:Object3D,scene:Scene,target:GraphicsTarget)=>this.prepareSurface(root,scene,target,next,resampling)
    const station=targetChanged||discChanged
    const cabin=station||mirrorsChanged||panels.active!==(lighting>=2)
    const displays=discChanged||this.otherView?.inside
    const prepare=async(inside:boolean)=>{
      if(!inside){
        if(station)await warm(exterior.scene,exterior.scene,output)
        return
      }
      if(!cabin||!this.cabinSetup)return
      // Windows and live monitors use display shaders even with HDR on.
      if(displays){
        if(enhanced||discChanged)await warm(exterior.scene,exterior.scene,'canvas')
        if(this.backend)await warm(exterior.scene,exterior.scene,'feed')
      }
      await warm(interior.depth.parts,interior.scene,output)
      if(!this.preparing(next))return
      // The first traversal is a snapshot. A rack or person can finish
      // streaming during a link. A Set iterator visits those arrivals too.
      const rooms=this.cabinArrivals=new Set<Object3D>([interior.scene])
      try{
        for(const room of rooms){
          await warm(room,interior.scene,output)
          // Crewmembers loaded on Low have no lamp-shadow pipelines yet.
          if(crewShadows)for(const rig of interior.rigs){
            if(room!==interior.scene&&room!==rig.model)continue
            const lamps=optics.shadowScene(rig)
            await warm(lamps,lamps,'linear')
          }
          // Only the dome and uncaptured visors need linear cube faces.
          if(!enhanced&&(this.panes||[...interior.cabins.keys()].some(id=>interior.needsVisor(id))))
            await warm(room,interior.scene,'linear')
        }
      }finally{if(this.cabinArrivals===rooms)this.cabinArrivals=undefined}
    }
    const inside=this.mode==='inside'
    await prepare(inside)
    if(!current()||!(inside?station:cabin&&this.cabinSetup))return
    // During an airlock crossing or a change of view both scenes can
    // appear together. Otherwise show the requested preset as soon as
    // the active scene is ready, then finish the other one in the background.
    if(this.passage||this.waiting||inside!==(this.mode==='inside'))return prepare(!inside)
    this.otherView={
      inside:!inside,settings:next,
      ready:new Promise(requestAnimationFrame).then(()=>prepare(!inside))
        .catch(error=>console.warn('View preparation deferred',error))
        .finally(()=>{if(this.otherView?.settings===next)this.otherView=undefined}),
    }
  }
  capture=false
  lastRoom:RoomId='destiny'
  inspected?:Ship
  announcements:(message:string)=>void=()=>{}
  updated:(now:number,drawn:boolean)=>void=()=>{}
  onEnter:()=>void=()=>{}
  onInspect:(sight:Sight)=>void=()=>{}
  onResize:()=>void=()=>{}
  private snap=true
  private last=0
  private graphicsLost=false
  private evaReady=new Map<Suit,Promise<void>>()
  private ahead=new Vector3()
  private cabinStream:CabinStream
  private programs:CabinPrograms
  private pipelines:CabinPipelines
  private cabinSetup?:Promise<void>
  private awaited?:RoomId
  private awaitedAt=0
  private pending=0
  passage?:Passage|PoiskPassage
  private renderScale=1
  private automaticScale=1
  /** The deviation a reduced cabin section may show, as a share of a
   * pixel. Zero draws every triangle, to compare against the reductions. */
  reductions=.6
  private automaticLimit=1
  private pacing=new FramePacing()
  private gpuClock:Pick<GpuClock,'read'|'begin'|'end'|'mark'|'finished'>
  private loopCost=0
  private refresh=new CabinRefresh()
  private cabinRegion=new CabinRegion()
  get resting(){return this.mode==='inside'&&!this.passage&&this.refresh.resting}
  private canvas:HTMLCanvasElement
  private oldClockRate=1
  private entering?:Mode
  private revealingCabin=false
  private cameraRequest?:boolean
  private cameraChange=0
  private parked:Partial<Record<'inside'|'eva',Stop>>={}
  private lastShip?:Ship
  constructor(canvas:HTMLCanvasElement,private backend?:WebGPUContext) {
    this.canvas=canvas
    const coarse=matchMedia('(pointer:coarse)').matches
    // On macOS Chromium, retaining the multisampled canvas between
    // presents is faster at large sizes. We still clear every frame.
    // Keep the default on mobile and other browsers to conserve memory.
    const preserveDrawingBuffer=!coarse&&/Macintosh.*Chrome\//.test(navigator.userAgent)
    canvas.dataset.renderer=backend?'webgpu':'webgl'
    const renderer=this.renderer=new WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer,
      powerPreference:'high-performance',context:backend as unknown as WebGL2RenderingContext|undefined})
    this.limited=renderer.capabilities.maxTextureSize<8192||coarse||
      /swiftshader|llvmpipe/i.test(this.deviceName())
    renderer.toneMapping=ACESFilmicToneMapping
    renderer.toneMappingExposure=1.05
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=PCFShadowMap
    renderer.autoClear=false
    renderer.info.autoReset=false
    this.frame=this.orbit.frame(this.time.read())
    startUpdates(this.orbit)
    this.controls=new Controls(canvas)
    this.controls.enabled=false
    this.controls.onTap=(x,y)=>this.tap(x,y)
    if(!backend)cacheUniformArrays(renderer.getContext() as WebGL2RenderingContext)
    this.gpuClock=backend?.clock??new GpuClock(renderer.getContext() as WebGL2RenderingContext)
    installUploads(renderer)
    this.space=new Space(renderer,this.limited)
    this.depth=new ViewDepth(renderer,this.camera)
    this.optics=new Optics(renderer,this.limited,this.depth)
    this.graphics=new Graphics({limited:this.limited,available:this.optics.available,
      samples:this.optics.samples,canvasSamples:this.optics.canvasSamples,
      anisotropy:renderer.capabilities.getMaxAnisotropy()})
    this.exterior=new Exterior(renderer,this.limited,this.space.earthshine)
    this.armRide=new ArmRide(this.exterior.arm)
    this.interior=new Interior(this.exterior.scene.environment!)
    this.exterior.cabin=this.interior.lighting
    if(!this.limited)this.interior.lighting.project(new WindowShadows(this.exterior.station,this.pilot.hull,this.exterior))
    if(this.graphics.finest)this.interior.fine=this.optics.fine
    this.programs=new CabinPrograms(renderer,this.camera)
    this.pipelines=new CabinPipelines(renderer,this.camera,()=>this.waiting,this.optics,backend)
    this.interior.prepare=(group,source,prop)=>this.prepareCabin(group,source,prop)
    this.interior.invalidate=()=>this.refresh.invalidate()
    this.pilot.quarters=this.interior.quarters
    this.exterior.shutters.onTravel=(i,from,to)=>this.audio.equipment?.shutter(i,from,to)
    this.interior.quarters.onTravel=(door,from)=>this.audio.equipment?.door(door,from)
    this.interior.mechanisms.onTravel=(part,from)=>this.audio.equipment?.rack(part,from)
    this.cabinStream=new CabinStream(this.interior,this.pilot.fixtures,text=>this.announcements(text),
      (this.limited?43:105)*1048576)
    this.pilot.waitForCabin=id=>{
      this.awaited=id
      this.awaitedAt=performance.now()
      this.cabinStream.waiting(id)
    }
    this.suit=this.emu=new Suit(this.exterior)
    this.discovery=new Discovery(this)
    // Begin where most hardware holds every frame and climb from there.
    // Starting at the top made the first seconds of every visit drop
    // frames until the resolution had come down.
    this.automaticScale=this.limited?.94:1.2
    this.shown={...this.graphics.values}
    this.pacing.adaptive=!this.graphics.values.resolution
    this.resize()
    window.addEventListener('resize',this.resize)
    window.addEventListener('pagehide',()=>{
      this.downlink.disconnect()
      this.keepPacing()
    })
    document.addEventListener('visibilitychange',()=>{
      // A phone rarely reports that a page is going away. This it does.
      if(document.hidden)this.keepPacing()
      this.last=0
      this.audio.mix()
    })
    canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault()
      this.graphicsLost=true
      this.changingGraphics=undefined
      this.otherView=undefined
      this.cabinArrivals=undefined
      this.onGraphicsBusy(false)
      this.programs.reset()
      this.pipelines.reset(this.interior.scene)
      this.cabinSetup=undefined
      this.windowSetup=undefined
      this.windowsReady=false
      // These reflection targets belong to the lost context. Releasing
      // them after restoration would delete old handles on the new one.
      this.interior.resetGraphics()
      this.exterior.mobileMaps?.reset()
      this.announcements('Restoring the view…')
    })
    canvas.addEventListener('webglcontextrestored',()=>{
      this.graphicsLost=false
      this.last=0
      this.exterior.sun.shadow.needsUpdate=true
      this.exterior.nearby.reset()
      this.space.earthshine.reset()
      this.reflection?.reset()
      this.panes?.reset()
      // A change of level may have been waiting for the lost programs.
      this.applyGraphics(true)
      if(this.mode==='inside'){
        void this.setupCabin().catch(error=>console.warn('Cabin reload deferred',error))
        if(this.graphics.values.windows||this.windowSeat||this.pilot.tracking)void this.setupWindows()
      }
    })
  }
  get graphicsAPI(){return this.backend?'WebGPU':'WebGL 2'}
  private deviceName(){
    const context=this.renderer.getContext()
    const ext=context.getExtension('WEBGL_debug_renderer_info')
    return ext?context.getParameter(ext.UNMASKED_RENDERER_WEBGL):''
  }
  get waiting(){return this.entering!==undefined}
  async init(progress:(label:string,percent:number)=>void){
    let value=6
    const signal=(label:string,amount:number)=>progress(label,value+=amount)
    progress('Preparing view',value)
    await Promise.all([
      this.geography.load().catch(()=>{}).then(()=>signal('Plotting ground track',8)),
      this.space.init().then(()=>signal('Mapping Earth and sky',31)),
      this.exterior.load().then(()=>signal('Assembling station',42)),
    ])
    this.frame=this.orbit.frame(this.time.read())
    this.space.sunlight(this.frame)
    this.overview.home(this.frame)
    this.pilot.handrails.load(this.exterior.station)
    this.exterior.point(this.frame,this.measured)
    this.exterior.light(this.frame,performance.now())
    this.exterior.station.updateMatrixWorld(true)
    signal('Adjusting light',9)
    // Link the opening view in the driver's own threads, so the progress
    // bar keeps moving, then draw it twice behind the loading screen and
    // let the GPU finish each time. The first frame creates the buffers
    // and pipelines. Revealing the view before the second would show
    // the station frozen for a second or two.
    const {scene}=this.exterior
    await Promise.all([
      this.programs.prepare(scene,undefined,this.optics.active),
      ...[...this.space.parts,this.sunGlare.mesh].map(part=>this.programs.prepare(part,undefined,false)),
      ...(this.optics.fine.on?this.optics.fine.parts:[]).map(part=>this.programs.prepare(part,undefined,true)),
      this.warmShadows(scene),
    ])
    for(let i=0;i<2;i++){
      // Only skip disposable main-camera draws in the first warm-up.
      // The shadows and other cached views must still be populated.
      if(this.backend&&!i)await this.backend.prepare(()=>this.step(performance.now()),true)
      else this.step(performance.now())
      this.backend?.present()
      // Never let a driver that fails to report completion hold the door.
      await Promise.race([this.pipelines.idle(),new Promise(resolve=>setTimeout(resolve,5000))])
    }
    this.last=0
    this.snap=true
    this.controls.enabled=true
    this.graphicsReady=true
    this.renderer.setAnimationLoop(this.loop)
    this.pilot.hull.prepare(this.exterior.meshes).then(()=>{
      // A fast entry can precede the last collision tree. Recast even
      // when time was already paused at the window.
      this.interior.lighting.changed()
      if(this.mode==='inside')this.refresh.invalidate()
    }).catch(()=>{})
    void this.warmExterior()
  }
  // Handrail fittings, close-up hardware, the gloves and the suit are only
  // drawn near the station, so the opening view never links their programs
  // or sends their maps. Do both in the background, a little at a time,
  // before a zoom or the first step outside would stop to do it.
  private async warmExterior(root?:Object3D){
    const {scene}=this.exterior
    // The speculative pass over the whole station yields to a view that is
    // loading: a program the visitor is waiting for links first. A pass
    // for the suit is that view, and never waits behind the other.
    const idle=root?undefined:async()=>{
      while(this.waiting||this.mode==='inside'&&this.cabinStream.active)
        await new Promise(resolve=>setTimeout(resolve,150))
    }
    root??=scene
    try{
      await this.programs.stream(root,scene,this.optics.active,undefined,idle)
      await this.warmShadows(root)
      const seen=new Set<unknown>()
      const materials:Material[]=[]
      root.traverse(o=>{
        const material=(o as Mesh).material
        for(const m of Array.isArray(material)?material:material?[material]:[])
          if(!seen.has(m)){seen.add(m);materials.push(m)}
      })
      for(const material of materials){
        for(const map of pendingMaps(material,this.renderer)){
          if(this.graphicsLost)return
          await idle?.()
          await stageTexture(map,this.renderer)
        }
      }
    }catch(error){
      console.warn('Exterior preparation deferred',error)
    }
  }
  // The two shadow passes draw the same parts with depth-only programs,
  // one set with the sun's shadow map in use and one without.
  private warmShadows(root:Object3D){
    const {scene,nearby}=this.exterior,{shadowMap}=this.renderer
    const enabled=shadowMap.enabled
    let local:Promise<void>
    try{
      shadowMap.enabled=false
      // The programs are chosen before this call returns.
      local=this.programs.prepare(nearby.proxies(root),scene,true)
    }finally{shadowMap.enabled=enabled}
    return Promise.all([local,this.programs.prepare(nearby.proxies(root,true),scene,true)])
  }
  private prepareEva(suit:Suit){
    let ready=this.evaReady.get(suit)
    if(!ready){
      ready=Promise.all([
        this.pilot.hull.prepare(this.exterior.meshes),suit.init(),
      ]).then(()=>this.prepareSuit(suit)).catch(error=>{
        this.evaReady.delete(suit)
        throw error
      })
      this.evaReady.set(suit,ready)
    }
    return ready
  }
  // The gloves share a model with the whole suit, so the third-person
  // figure is already here. Give it its mirror now, link its programs and
  // send each of its materials once through a target like the main view.
  // Linking alone leaves the GPU's own pipelines to the first frame that
  // shows the figure, which then held the picture for over a second.
  private async prepareSuit(suit:Suit){
    const {scene,nearby}=this.exterior
    const walker=await suit.pressure().catch(()=>undefined)
    if(walker?.visor){
      this.reflection??=new Visor(this.exterior,this.renderer,this.limited,this.mainView)
      this.reflection.prepare(walker)
    }
    await this.warmExterior(nearby.crew)
    await this.pipelines.prepare(nearby.crew,scene,this.optics.active?this.optics.sampleCount:'canvas',false)
  }
  // The gold visor mirrors the station through a small target like the
  // one the main view is drawn into: the canvas with effects off, an HDR
  // target otherwise. Its programs and GPU pipelines are then the ones the
  // main view already uses, and nothing waits for the first reflection.
  private get mainView():MainView{
    return this.optics.active?{samples:this.optics.sampleCount}:
      {samples:this.optics.canvasSamples,display:this.renderer.outputColorSpace as ColorSpace}
  }
  // A preset change can still be linking when the visitor clicks Inside.
  // Continue downloading and assembling the cabin. Only its GPU work
  // needs the chosen output. Follow a newer selection or cancellation.
  private async cabinOutput(){
    while(this.mode==='orbit'&&this.entering==='inside'&&this.changingGraphics&&
      (!samePrograms(this.shown,this.graphics.values)||this.shown.detail!==this.graphics.values.detail))
      await new Promise(requestAnimationFrame)
  }
  private async prepareCabin(root:Object3D=this.interior.scene,source?:RoomId|Occupant,prop=false):Promise<void>{
    if(this.changingGraphics)await this.cabinOutput()
    // A large buffer or character texture can flush the GPU queue even
    // during background loading. Give a turn first use of the queue. Bound
    // the total pause for each asset, and never hold up a requested trip.
    const cabin=typeof source==='string'&&root===this.interior.cabins.get(source)
    // Cached draws can often finish before the pilot reaches the hatch.
    // Hold off longer if recent uploads have blocked multiple frames.
    let held=0
    // A room the pilot is not about to enter can wait a few seconds
    // longer. Its first submissions create GPU pipelines, and each one
    // stops the picture for a moment that only shows while the view moves.
    // Most looks around a new room end before that, and the work then
    // runs unseen.
    const wanted=()=>{
      if(typeof source!=='string')return true
      const {pilot}=this
      if(pilot.traveling===source||pilot.room.id===source)return true
      if(this.awaited===source&&performance.now()-this.awaitedAt<1500)return true
      return pilot.room.openings.some(door=>door.destination.id===source&&door.center.distanceToSquared(pilot.position)<2.6**2)
    }
    const yieldToTurn=async()=>{
      let start=performance.now()
      // Start the requested room's asynchronous pipelines during the
      // glide. Background rooms still yield while the pilot is turning.
      const delay=cabin&&this.backend?0:prop||cabin&&!this.pipelines.busy?860:7600
      while(held<(wanted()?delay:Math.max(delay,5200))&&this.mode==='inside'&&!this.waiting&&(this.pilot.traveling||this.refresh.turning(this.last))){
        await new Promise(resolve=>setTimeout(resolve,32))
        const now=performance.now()
        held+=now-start
        start=now
      }
      // Submissions that follow one another keep the GPU busy with a room
      // nobody is heading for. While the view still moves, leave the frames
      // on screen twice as long as the last submission took.
      if(!wanted()&&this.mode==='inside'&&!this.waiting&&(this.pilot.traveling||this.refresh.turning(this.last)||this.controls.down.size))
        await new Promise(resolve=>setTimeout(resolve,Math.min(160,2*this.pipelines.last)))
    }
    // Small discoveries can link while turning. Their uploads still
    // wait for a quiet moment, like the room they belong to.
    if(source&&!cabin&&!prop)await yieldToTurn()
    const shown=this.shown
    this.interior.lighting.panels.enable(shown.lighting>=2)
    const visor=typeof source==='string'&&this.interior.needsVisor(source)
    const reflected=visor||!!this.windowSetup&&(source==='cupola'||source==='tranquility')
    const output=this.optics.active?this.optics.sampleCount:'canvas'
    const scene=this.interior.scene
    // Start linking while the camera is turning. Only the GPU uploads
    // have to wait. Rooms with a second, reflected view need both sets
    // of programs before we can submit their buffers.
    // Native pipelines can compile concurrently once the materials are
    // linked. A per-link upload here would serialize them in tiny groups.
    const warm=cabin&&!this.waiting&&!reflected&&!this.backend?
      (batch:Object3D)=>this.pipelines.prepare(batch,scene,output,false,yieldToTurn):undefined
    const views=this.interior.workstations?.views(root)??[]
    const displays=cabin&&!this.waiting?views:undefined
    const program=(offscreen:boolean,upload?:typeof warm,screens?:typeof views)=>source&&!this.waiting?
      this.programs.stream(root,scene,offscreen,upload,undefined,screens):
      this.programs.prepare(root,scene,offscreen)
    const tasks=[program(this.optics.active,warm,displays)]
    // Shells are visible on the first turn. During a glide the collision
    // hull can open the passage before the final room materials are ready.
    if(this.backend&&(!source||cabin&&!this.waiting)){
      const samples=this.interior.passageSamples(root)
      tasks.push(this.pipelines.prepare(samples,scene,output,false))
    }
    // The dome glass and airlock visors render linear cubemap faces even
    // on Low, where the main view goes straight to the canvas.
    if(!this.optics.active&&(!source||reflected))tasks.push(program(true))
    // A visor sees the room behind the pilot, including the other end of
    // an open hatch. Prepare those meshes for a single-sample HDR draw.
    if(cabin&&visor&&(output!==0||this.backend)){
      for(const {destination} of modules[source].openings){
        const neighbor=this.interior.cabins.get(destination.id)
        if(neighbor)tasks.push(this.programs.stream(neighbor,scene,true,
          batch=>this.pipelines.prepare(batch,scene,'linear',false,yieldToTurn)))
      }
    }
    const rig=typeof source==='object'?source:undefined
    const sun=rig&&'limbs' in rig&&!this.limited?this.programs.prepareSunShadows(rig.meshes,scene):undefined
    const lamps=rig&&this.optics.active?this.optics.shadowScene(rig):undefined
    if(lamps)tasks.push(this.programs.prepare(lamps,undefined,true))
    const dome=this.windowSetup&&root===this.interior.cabins.get('cupola')
    if(dome)this.panes??=new Panes(this.renderer,this.interior,this.limited)
    const glass=dome?this.panes?.optics:undefined
    if(glass)tasks.push(this.programs.prepare(glass,scene,this.optics.active))
    if(!displays)for(const view of views)tasks.push(this.programs.prepare(view.scene,undefined,true))
    const [casters]=await Promise.all([sun,...tasks])
    if(source){
      if(!warm)await this.pipelines.prepare(root,this.interior.scene,output,reflected,yieldToTurn)
      // Sunlight uses the cabin lights' PCF variant. Lamp shadows
      // render single-sample, half-float depth moments in their own scene.
      if(this.backend&&casters)await this.pipelines.prepare(casters,scene,'sun',false,yieldToTurn)
      if(this.backend&&lamps)await this.pipelines.prepare(lamps,lamps,'linear',false,yieldToTurn)
      if(this.backend&&glass)await this.pipelines.prepare(glass,scene,output,false,yieldToTurn)
      if(views.length)await this.pipelines.instruments(views,yieldToTurn)
      // If the switch already committed, the old target is no longer
      // usable. Finish the new pipelines before exposing the model.
      if(!this.graphicsLost&&!samePrograms(shown,this.shown))return this.prepareCabin(root,source,prop)
      this.cabinArrivals?.add(root)
    }
  }
  private setupCabin(){
    if(this.cabinSetup)return this.cabinSetup
    const assets=this.interior.load(this.limited)
    // Station cameras and windows both use the display programs.
    // The camera feeds can be active even with the windows shaded.
    return this.cabinSetup=Promise.all([
      assets.then(()=>this.prepareCabin()),
      assets.then(()=>this.interior.filtering.upload(this.renderer)
        .catch(error=>console.warn('Cabin texture upload deferred',error))),
      // Start the requested cabin download before queuing the station.
      Promise.resolve().then(()=>Promise.all([
        this.prepareStationDisplays(),
        this.programs.prepare(this.space.scene,undefined,false),
        this.programs.prepare(this.space.aurora.sky,undefined,true),
      ])),
    ]).then(()=>{}).catch(error=>{
      this.cabinSetup=undefined
      throw error
    })
  }
  private async prepareStationDisplays(){
    const {station,scene}=this.exterior
    if(this.changingGraphics)await this.cabinOutput()
    if(!this.optics.active&&!this.backend)return this.programs.prepare(station,scene,false)
    // In WebGPU the wide shot starts compilation for every visible layout
    // in one batch. Waiting for each material in turn serialized this work.
    if(this.backend)await this.programs.prepare(station,scene,false)
    else await this.programs.stream(station,scene,false,async(batch,added)=>{
      if(added)await this.pipelines.prepare(batch,scene,'canvas',false)
    })
    await this.pipelines.station(scene,[this.space.screen,this.space.scene])
  }
  private setupWindows(){
    if(this.windowSetup)return this.windowSetup
    // Enabling windows in an occupied cabin must not expose the new
    // graphics programs to the live draw until they have finished linking.
    const dome=['cupola','tranquility'] as const
    const ready=Promise.resolve().then(async()=>{
      // Include mounted cabins that were still preparing their main
      // view while the pilot switched the windows back on.
      await Promise.all(dome.map(id=>{
        const room=this.interior.cabins.get(id)
        if(room)return this.prepareCabin(room,id)
      }))
    }).then(()=>{
      if(this.windowSetup!==ready)return
      this.windowsReady=true
      this.refresh.invalidate()
    })
    return this.windowSetup=ready
  }
  private async prepareInterior(id:RoomId,view?:Viewpoint,stop?:Stop):Promise<void>{
    const {interior,discovery,frame,pending}=this
    interior.workstations??=new Workstations(this.orbit,this.track,this.limited,this.optics.canvasSamples)
    const setup=this.setupCabin()
    const {detail,lighting,windows}=this.graphics.values
    const quality=cabinDetail[detail]
    const arrival=this.mode==='orbit'?arrivalView(id,this.camera.aspect,view,stop?.pilot,this.limited):undefined
    const prepare=(room:RoomId)=>{
      const racks=room===id||arrival&&fittingsInRange(room,arrival.eye,quality,this.limited)
      if(racks&&interior.downloads.fittings&&!interior.fittings?.furnished(room))expectFittings(room,true)
      const props=discovery.keepsakes.prefetch(room,frame.when)
      // The desks and rack mounts exist once assembly completes. Start
      // their own work while the room's shaders and collision tree finish.
      const ready=this.cabinStream.require(room)
      const details=interior.ensure(room).then(()=>{
        if(pending!==this.pending)return
        const now=performance.now(),{detail,lighting}=this.graphics.values
        const equipment=room===id?interior.furnish(room,cabinDetail[detail],lighting,now,this.renderer):
          racks?interior.fittings?.require(room,cabinDetail[detail],now):undefined
        const crew=this.crew.prepare(room,interior,this.pilot,this.limited,now)
        const occupied=crew||room===id&&(this.cameraRequest??this.avatar.enabled)
        return Promise.all([equipment,crew,occupied?interior.lightVolumes.prepare(room,now):undefined])
      })
      return Promise.all([ready,details,props])
    }
    // The connection estimate is for speculative streaming only. A chosen
    // destination waits for its actual equipment, even on a slow link.
    const cabin=prepare(id)
    const windowSetup=windows||view?this.setupWindows():undefined
    await Promise.all([setup,cabin,windowSetup,...(arrival?.neighbours??[]).map(room=>prepare(room)
      .catch(error=>console.warn('Neighbouring cabin unavailable',room,error)))])
    // A cached room can skip the upload path entirely. Check the output
    // here too, and join any extra work selected while the room loaded.
    if(this.mode!=='orbit'||pending!==this.pending)return
    if(this.changingGraphics)await this.cabinOutput()
    const current=this.graphics.values
    if(pending===this.pending&&(detail!==current.detail||lighting!==current.lighting||windows!==current.windows))
      return this.prepareInterior(id,view,stop)
  }
  resize=()=>{
    this.keepPacing()
    this.pacing.restart()
    this.applySize()
  }
  // What each place could hold is kept between visits as a number of
  // pixels, under the settings it was learned with. A returning visitor
  // then enters a heavy room at the size it held, before any late frame.
  private pacingKey=''
  private viewArea=1
  private keepPacing(){
    if(!this.pacingKey)return
    const places:Places={}
    for(const [place,scale] of Object.entries(this.pacing.remembered()))places[place]=Math.round(scale*scale*this.viewArea)
    storePlaces(this.pacingKey,places)
    this.pacingKey=''
  }
  private recallPacing(){
    this.pacingKey=(this.backend?'WebGPU ':'')+this.quality+' '+JSON.stringify(this.graphics.values)
    const places:Places={}
    for(const [place,pixels] of Object.entries(recallPlaces(this.pacingKey))){
      const scale=Math.round(Math.sqrt(pixels/this.viewArea)*100)/100
      if(scale<this.automaticLimit-.015)places[place]=scale
    }
    this.pacing.recall(places)
  }
  private applySize(){
    // Automatic resolution changes also invalidate the cached cabin.
    this.refresh.wake()
    const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight)
    const {scale,automaticLimit}=this.graphics.size(w,h,devicePixelRatio,this.automaticScale)
    this.automaticLimit=automaticLimit
    this.viewArea=w*h
    this.renderScale=scale
    this.display.resize(this.renderer,w,h,scale,this.graphics.values.resolution?scale:automaticLimit)
    this.camera.aspect=w/h
    this.camera.updateProjectionMatrix()
    this.onResize()
  }
  private adapt(dt:number){
    const gpu=this.gpuClock.read()
    const pacing=this.pacing
    pacing.adaptive=!this.graphics.values.resolution
    if(this.snap||!this.last||this.waiting||this.capture||this.changingGraphics){pacing.reset();return}
    // A quiet cabin draws only now and then. Keep what the last movement
    // showed: short bursts of motion would otherwise never fill a sample.
    if(this.resting)return
    if(!this.pacingKey)this.recallPacing()
    const resident=this.mode==='inside'?this.cabinStream.bytes+(this.interior.fittings?.bytes??0):0
    // The cost of a frame belongs to the place it shows.
    // Both worlds are drawn through the open hatch of an airlock passage.
    const place=this.passage?'airlock':this.mode==='inside'?this.pilot.room.id:this.mode
    const scale=pacing.sample(dt,this.renderScale,pacing.adaptive?this.automaticLimit:this.renderScale,resident,gpu,
      this.loopCost,this.avatar.active?place+' with crew':place)
    if(scale===undefined)return
    this.automaticScale=scale
    this.applySize()
  }
  // Top-level views resume in place. A map destination, airlock crossing,
  // or explicit reset always starts at the requested location instead.
  switchTo(mode:Mode){
    if(this.mode===mode&&this.waiting){
      this.pending++
      this.entering=undefined
      this.cameraRequest=undefined
      this.loadingView()
      return
    }
    return this.travel(mode==='inside'?this.lastRoom:mode,1,false,this.mode!==mode)
  }
  go(place:Destination|Pass|Site,side=1,through=false) {
    return this.travel(place,side,through,false)
  }
  private loadingView(message?:string){
    const status=document.getElementById('loading-status')
    if(status)status.textContent=message??''
    document.body.classList.toggle('loading-view',!!message)
  }
  private async travel(place:Destination|Pass|Site,side:number,through:boolean,resume:boolean) {
    const site=place instanceof Site?place:
      place==='eva'&&this.sortie==='site'?this.landing:undefined
    const pass=typeof place==='string'||place instanceof Site?undefined:place
    const destination:Destination=typeof place==='string'?place:site?'eva':'window/nadir'
    const token=++this.pending
    const mode:Mode=destination==='orbit'?'orbit':destination==='aurora'||destination.startsWith('eva')?'eva':'inside'
    const view=destination.startsWith('window/')?windows[destination.slice(7) as WindowId]:undefined
    const room=view?.room??destination as RoomId
    const stop=resume&&mode!=='orbit'?this.parked[mode]:undefined
    const fromOrbit=this.mode==='orbit'&&mode==='inside'
    const poisk=destination==='poisk'||destination==='eva/poisk'
    // A named airlock chooses the pressure suit. Keep wearing it while
    // flying to a handrail or resuming an excursion. Prepare it offstage
    // so a superseded trip cannot change the live hands or camera.
    let suit=this.suit
    if(mode==='eva'&&!stop){
      if(poisk)suit=this.orlan??=this.emu.forPoisk()
      else if(destination==='eva/quest'||this.mode!=='eva'&&(destination!=='eva'||site))suit=this.emu
    }
    const crossing=through&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&
      (!poisk||mode==='eva'||poiskApproach(this.pilot.position,side,this.pilot.hull))
    this.revealingCabin=false
    this.entering=mode
    this.cameraChange++
    if(view&&!pass)this.cameraRequest=false
    this.controls.clear()
    if(document.pointerLockElement&&mode==='orbit')document.exitPointerLock()
    const loading=fromOrbit?undefined:setTimeout(()=>{
      if(this.pending===token)this.loadingView('Loading view')
    },230)
    try{
      if(fromOrbit){
        this.loadingView('Loading '+modules[room].name)
        // Give the browser a paint before starting work that can occupy
        // the main thread. A background tab can suspend animation frames.
        await new Promise<void>(resolve=>{
          const timer=setTimeout(resolve,100)
          requestAnimationFrame(()=>{clearTimeout(timer);setTimeout(resolve,0)})
        })
        if(this.pending!==token)return
      }
      if(mode==='inside')await this.prepareInterior(room,view,stop)
      if(mode==='eva')await this.prepareEva(suit)
      if(crossing)await suit.prepareHatch(this.interior,poisk?'poisk':'crewlock')
      if(this.otherView?.inside===(mode==='inside'))await this.otherView.ready
      if(this.pending!==token)return
      if((this.cameraRequest??this.avatar.enabled)&&mode!=='orbit'){
        try{await this.prepareBody(mode,suit)}
        catch(error){
          if(this.pending!==token)return
          this.cameraRequest=false
          console.warn(error)
          this.announcements('Third person unavailable')
        }
      }
      if(this.pending!==token)return
      const aurora=destination==='aurora'?findAurora(this.orbit,this.frame.when,this.space.aurora.forecast):undefined
      if(destination==='aurora'&&!aurora){
        this.announcements('No visible aurora in the next day')
        return
      }
      if(aurora){
        this.time.seek(aurora.when,this.time.rate===0?0:1)
        this.frame=this.orbit.frame(aurora.when)
        this.space.sunlight(this.frame)
      }
      if(mode==='eva'){
        this.exterior.point(this.frame,this.measured)
        this.exterior.light(this.frame,performance.now())
        this.exterior.station.updateMatrixWorld(true)
        this.pilot.hull.update()
      }
      const arrival=stop?undefined:site?.choose(this.pilot)
      if(site&&!stop&&!arrival){
        this.announcements('No open space here')
        return
      }
      if(this.mode==='orbit')this.lastShip=this.inspected
      else if(!this.passage&&this.mode!==mode){
        this.parked[this.mode]={
          pilot:this.pilot.park(),
          camera:this.avatar.active?this.avatar.camera.framing():undefined,
        }
      }
      if(this.mode==='inside'){
        if(!this.passage)this.lastRoom=this.pilot.room.id
        // Outside the cabin there is no instrument refresh to retire a still.
        this.interior.workstations?.dismissPhoto()
      }
      this.pilot.stop()
      this.windowSeat=undefined
      if(mode!=='orbit'&&this.cameraRequest!==undefined)this.avatar.enabled=this.cameraRequest
      this.avatar.reset()
      this.reflection?.reset()
      this.inspected=mode==='orbit'&&resume?this.lastShip:undefined
      if(this.passage)this.endPassage()
      if(this.suit!==suit){
        this.suit.hide()
        this.suit=suit
      }
      if(mode==='eva')this.avatar.outside=suit.walker
      const opened=this.pilot.openPoisk
      if(opened){
        this.pilot.openPoisk=0
        if(!crossing||!poisk||side!==opened)this.resetLock(opened)
      }
      // Resume a parked suit with its existing time. Boarding the arm
      // and moving between exterior sites only reset the pose.
      if(mode==='eva'&&!stop&&this.mode!=='eva')this.suit.startClock()
      if(crossing){
        const {position,attitude,zoom}=this.pilot
        this.passage=poisk?new PoiskPassage(mode==='eva',side,position,attitude,zoom,opened===side):
          new Passage(mode==='eva',position,attitude,zoom)
        // The crew lock is already isolated as the crank turns.
        // Keep the helmet mix until the hatch is secured on return.
        this.audio.enter('eva',this.suit.orlan)
        this.suit.resetPose()
        this.lastRoom=this.passage.room
        document.body.classList.add('crossing')
        this.canvas.focus({preventScroll:true})
        return
      }
      if(mode==='inside')this.exterior.releasePorts()
      this.mode=this.controls.mode=mode
      this.snap=true
      this.controls.clear()
      if(mode==='orbit'){
        if(!resume||this.overview.watchingSun)this.overview.home(this.frame)
      }else if(stop){
        this.pilot.resume(stop.pilot)
        if(stop.camera)this.avatar.camera.restore(stop.camera,this.pilot.inside)
        if(this.avatar.enabled)this.pilot.zoom=this.pilot.zoomTarget=1
        if(mode==='eva')this.suit.resetPose()
      }else if(mode==='inside'){
        this.lastRoom=room
        if(view){
          this.pilot.observe(frameWindow(view,this.camera.aspect))
          // Explicit window destinations stay useful with shades enabled.
          // Return to the saved choice as soon as the visitor moves away.
          if(!this.graphics.values.windows)this.windowSeat=this.pilot.position.clone()
          if(room==='cupola'){
            const shutters=this.exterior.shutters
            if(view===windows.dome)shutters.all(1,true)
            else shutters.view(view===windows.limb?0:view===windows.aft?4:6)
          }else if(view===windows.hatch||view===windows.worf||view===windows.service||view===windows.lab){
            const pane=view===windows.hatch?1:0
            const shade=this.interior.mechanisms.rooms.get(room)?.find(m=>m.motion.shade===pane)
            if(shade?.parkShade()){
              this.pilot.fixtures.get(room)?.update()
              this.interior.lighting.cabinMoved()
            }
          }
        }
        else this.pilot.enter(room)
        if(pass){
          const follow=new Observation(pass)
          const paused=this.time.rate===0||matchMedia('(prefers-reduced-motion: reduce)').matches
          const lead=paused?0:24_000
          const at=this.orbit.frame(Math.max(pass.from,pass.when-lead))
          if(follow.aim(this.pilot,at)){
            this.time.seek(at.when,paused?0:1)
            this.frame=at
            this.pilot.tracking=follow
            this.pilot.zoom=this.pilot.zoomTarget=clamp(2.5*pass.range/490,2.34,4.17)
          }else this.announcements('Orbit updated · Choose a new pass')
        }
      }else{
        if(site&&arrival){
          this.landing=site
          this.sortie='site'
          site.arrive(this.pilot,arrival)
        }else{
          this.sortie=aurora?clearView(aurora.direction,this.pilot.hull):(destination.split('/')[1]||this.sortie) as Sortie|'arm'
          if(this.sortie==='arm')this.boardArm()
          else this.pilot.exit(this.sortie,side)
        }
        if(aurora)this.pilot.aimSky(aurora.direction,Math.min(1.69,1.04+.4*this.camera.aspect))
        this.suit.resetPose()
      }
      this.audio.enter(mode,this.suit.orlan)
      document.body.dataset.mode=mode
      this.onEnter()
      this.canvas.focus({preventScroll:true})
      this.revealingCabin=fromOrbit
    }catch(e){
      if(this.pending!==token)return
      console.error(e)
      this.announcements('This view could not load')
    }finally{
      clearTimeout(loading)
      if(token===this.pending){
        this.entering=undefined
        this.cameraRequest=undefined
        if(!this.revealingCabin)this.loadingView()
      }
    }
  }
  private async prepareBody(mode:Mode,suit=this.suit){
    if(mode==='eva'){
      await suit.pressure()
      return this.prepareSuit(suit)
    }
    await this.avatar.prepare(this.interior.scene)
    await this.interior.preparePerson(this.avatar.cabin!.rig)
  }
  async perspective(){
    if(this.passage||(this.entering??this.mode)==='orbit')return
    const avatar=this.avatar
    const third=!(this.cameraRequest??(!this.pilot.tracking&&avatar.enabled))
    const revision=++this.cameraChange
    this.cameraRequest=third
    // A quick 3, 4 on a cold connection selects a suited astronaut even
    // while the first-person gloves and the collision mesh are loading.
    if(this.waiting)return
    if(this.pilot.tracking)this.pilot.stop()
    const indicator=setTimeout(()=>{
      if(revision===this.cameraChange)this.loadingView('Loading view')
    },250)
    try{
      if(third)await this.prepareBody(this.mode)
      if(revision!==this.cameraChange||this.passage)return
      avatar.enabled=third
      avatar.reset()
      if(this.mode==='eva')avatar.outside=this.suit.walker
      this.refresh.wake()
      if(third)this.pilot.zoom=this.pilot.zoomTarget=1
    }catch(e){
      if(revision!==this.cameraChange)return
      console.error(e)
      this.announcements('Third person unavailable')
    }finally{
      clearTimeout(indicator)
      if(revision===this.cameraChange){
        this.cameraRequest=undefined
        this.loadingView()
      }
    }
  }
  private resetLock(side:number){
    if(side)this.exterior.poiskHatch(side,0)
    else this.exterior.hatch(0,0)
    this.exterior.sun.shadow.needsUpdate=true
    this.exterior.station.updateMatrixWorld(true)
    this.pilot.hull.update()
    this.interior.isolate(0,0,0,false,side)
    this.interior.scene.updateMatrixWorld(true)
    this.pilot.fixtures.get(side?'poisk':'crewlock')?.update()
  }
  private endPassage(){
    const pose=this.passage!
    this.passage=undefined
    if(this.suit.hatchHand)this.suit.hatchHand.model.visible=false
    this.audio.enter(this.mode,this.suit.orlan)
    this.controls.clear()
    // Quest has a separate thermal cover. At Poisk the insulated plug
    // itself stays in the bay until the astronaut comes back through.
    if(pose.side&&pose.outbound&&pose.finished)this.pilot.openPoisk=pose.side
    else this.resetLock(pose.side)
    document.body.classList.remove('crossing')
  }
  skipPassage(){
    if(!this.passage)return
    // The last part of an exit turns the eye back toward the station.
    // A skip jumps straight there. Start the body and line at that pose
    // so the old shoulder doesn't swing through the helmet camera.
    if(this.passage.outbound){
      this.pilot.evaMotion.reset()
      this.suit.resetPose()
    }
    this.passage.elapsed=this.passage.duration
  }
  private crossLock(frame:OrbitFrame,now:number,dt:number){
    this.space.clear=false
    const {pilot,interior,exterior,controls,renderer,camera,passage}=this
    const {elapsed,lever,pressure,cover,grip,pull}=passage!
    const pose=passage!.sample(elapsed+dt)
    this.audio.hatch(pose,{lever,pressure,cover,grip,pull})
    if(pose.side){
      exterior.poiskHatch(pose.side,pose.pressure)
      if(pose.pressure!==pressure)exterior.sun.shadow.needsUpdate=true
    }else exterior.hatch(pose.pressure,pose.cover)
    exterior.light(frame,now,false,!!pose.side)
    exterior.station.updateMatrixWorld(true)
    pilot.hull.update()
    interior.isolate(pose.pressure,pose.cover,pose.lever,true,pose.side)
    if(pose.room==='poisk')interior.poiskInboard.visible=pose.isolated
    if(pressure!==pose.pressure||lever!==pose.lever){
      // Glare rays and the first free EVA frame use the same moving
      // surfaces as the renderer, including a skipped passage.
      interior.cabins.get(pose.room)?.updateWorldMatrix(true,true)
      pilot.fixtures.get(pose.room)?.update()
    }
    pilot.position.copy(pose.position)
    pilot.target.copy(pose.attitude)
    pilot.attitude.copy(pose.attitude)
    pilot.zoomTarget=pilot.zoom=pose.zoom
    if(pose.outside===pilot.inside){
      if(pose.outside){
        this.sortie=pose.side?'poisk':'quest'
        pilot.tether.attachNear(pilot.position,pose.room==='poisk'?pose.clip:new Vector3(...sorties.quest.clip))
        if(!pose.finished)this.audio.clip(pilot.distance)
      }
      pilot.inside=!pose.outside
      this.mode=controls.mode=pose.outside?'eva':'inside'
      delete this.parked[this.mode]
      document.body.dataset.mode=this.mode
      this.onEnter()
    }
    if(pose.outside)pilot.tether.constrain(pose.position,pilot.velocity)
    this.project(76-3*pose.field+Math.max(0,1-camera.aspect)*21,pose.zoom)
    camera.position.copy(pilot.position)
    camera.quaternion.copy(pilot.attitude)
    camera.updateMatrixWorld()
    this.snap=false
    controls.afterFrame()
    this.suit.update(pose.outside&&pose.hands>0,camera,pilot,now,dt,pose.hands)
    this.suit.hatchHand?.update(pose,this.suit.showHands)
    exterior.details(camera)
    exterior.nearby.update(camera,exterior.sun,true,
      pose.hands>.5&&this.suit.showHands&&!this.suit.focus,false,this.suit.focus,this.shown.lighting>0)
    // In the opening both worlds share the same depth buffer. The near
    // lip, the far lip, and the flaps occlude one another from either side.
    const enhanced=this.optics.active
    renderer.info.reset()
    this.depth.clear(()=>renderer.clear())
    this.space.render(frame,camera,now)
    interior.update(pilot.position,frame,now,camera)
    const rig=this.suit.hatchHand
    const light=rig?.model.visible?interior.lightPerson(rig,rig.profile,pose.room,now):undefined
    if(enhanced){
      const cabin=interior.lighting.response.shadows.value
      this.optics.begin(camera,pose.field<.5,cabin+(exterior.nearby.shadows.value-cabin)*pose.field,
        undefined,rig&&light?{rig,profile:rig.profile,light}:undefined)
    }
    renderer.render(exterior.scene,camera)
    if(!pose.side||!pose.outside||interior.sightlines.fromPoisk(camera,pose.side))
      renderer.render(interior.scene,camera)
    if(enhanced)this.optics.end()
    this.glare(frame)
    if(pose.finished)this.endPassage()
  }
  async showEquipment(key:Equipment){
    const token=this.pending
    const {hull}=this.pilot
    const {station,meshes,arrays,radiators}=this.exterior
    await hull.prepare(meshes)
    if(token!==this.pending)return
    station.updateMatrixWorld(true)
    hull.update()
    const view=inspectEquipment(key,hull,arrays,radiators,this.camera.aspect)
    if(!view){
      this.announcements('Hidden by other equipment right now')
      return
    }
    await this.go('orbit')
    if(this.pending!==token+1)return
    this.overview.followEquipment(view)
    this.snap=true
  }
  async inspect(ship:Ship){
    await this.go('orbit')
    this.inspected=ship
    const at=new Vector3(...ship.origin).addScaledVector(new Vector3(...ship.axis),shipCenter(ship))
    const model=this.exterior.station.getObjectByName(ship.id)
    this.overview.inspect(at,new Vector3(...offsetForShip(ship,this.frame.sun.x)),model)
    this.snap=true
  }
  /** Bring something small that floats near the station into view. */
  approach(at:Vector3,range:number){
    this.inspected=undefined
    this.overview.inspect(at,point.subVectors(this.camera.position,at).setLength(range))
  }
  private visitShip(ship:Ship){
    const axis=new Vector3(...ship.axis)
    const eye=this.camera.position
    const base=new Vector3(...ship.origin)
    const look=axis.clone()
    for(const at of [3.5,1.7,4.85,2.33,5.7]){
      const point=base.clone().addScaledVector(axis,at)
      for(const position of [eye,point.clone().add(new Vector3(...offsetForShip(ship,this.frame.sun.x)))]){
        const hit=this.pilot.hull.contact(position,look.subVectors(point,position).normalize())
        if(!hit)continue
        const site=new Site(hit,position)
        if(site.component.ship===ship){void this.go(site.from(this.camera));return}
      }
    }
    this.announcements('Select a point on the spacecraft')
  }
  reset(){
    this.inspected=undefined
    if(this.mode==='orbit'){this.overview.home(this.frame);return}
    if(this.mode==='inside')void this.go(this.pilot.room.id)
    else void this.go('eva')
  }
  private boardArm(){
    this.sortie='arm'
    this.armRide.board(this.pilot,matchMedia('(prefers-reduced-motion: reduce)').matches)
    this.suit.resetPose()
  }
  private focused(){
    if(this.passage)return {label:'Skip passage',perform:()=>this.skipPassage()}
    if(this.waiting)return
    const p=this.pilot
    if(this.mode==='orbit'){
      const site=this.overview.site,ship=this.inspected
      if(site||ship)return {label:'Spacewalk here',perform:()=>{
        if(site)void this.go(site.from(this.camera))
        else if(ship)this.visitShip(ship)
      }}
      return
    }
    if(p.tracking)return {label:'Stop tracking',perform:()=>p.stop()}
    if(p.traveling)return {label:'Stop glide',perform:()=>p.stop()}
    if(p.ride)return {label:'Release boots',perform:()=>p.stop()}
    if(p.grip)return {label:'Push off',perform:()=>p.pushOff()}
    if(this.avatar.active){
      const center=this.camera.getWorldDirection(direction)
      const selected=this.target(center,true)
      if(selected)return selected
      // As the follow camera pulls back, the pilot's own body can hide
      // a handhold directly in front of them. Keep it within easy reach.
      if(center.dot(p.forward)<.25)return
    }
    const target=this.target(p.forward,false)
    if(target)return target
    if(this.mode==='inside'&&p.room.id==='crewlock')
      return {label:'Begin spacewalk',perform:()=>this.go('eva/quest',1,true)}
    if(this.mode==='eva'){
      const id=p.returnRoom
      if(id)return {label:id==='poisk'?'Enter Poisk':'Enter Quest',perform:()=>this.go(id,id==='poisk'?p.poiskSide:1,true)}
    }
  }

  get action(){return this.focused()?.label??''}

  interact(){
    if(this.waiting)return
    this.refresh.wake()
    const action=this.focused()
    if(action)void action.perform()
    else if(this.mode==='inside')this.announcements('Look toward an open hatch')
    else if(this.mode==='eva')this.announcements('Reach for a handrail')
  }

  private hatch(ray:Vector3,onScreen:boolean){
    const p=this.pilot
    const door=p.openingAt(ray,onScreen?this.camera.position:p.position)
    // Halfway through a hatch, the room ahead is already the current one.
    if(door&&door.destination!==p.room)return {label:'Enter '+door.destination.name,perform:()=>p.cross(door)}
  }

  /** The cursor, the center prompt, and F resolve the same hardware.
   * Only a hatch can be chosen at a distance. Reach is measured from
   * the pilot even when the camera is on the other side of a turn. */
  private target(ray:Vector3,onScreen:boolean){
    const {pilot:p,camera}=this
    const aim=onScreen?this.avatar.sight(camera.position,ray,p):ray
    const prop=p.ride?undefined:this.discovery.within(p.position,aim)
    if(prop)return prop
    if(this.mode==='inside'){
      const id=p.room.id,hull=p.fixtures.get(id)
      // Hatches keep working while the final control surfaces arrive.
      if(!this.interior.ready(id))return this.hatch(ray,onScreen)
      const displays=this.interior.workstations
      const panel=displays?.resolve(p.position,aim,id,hull)
      if(panel)return {label:displays!.label(panel),perform:()=>{
        this.audio.equipment?.control(panel,displays!.control(panel))
        const photo=displays!.picture(panel)
        if(photo)void this.saveExposure(photo)
        else this.announcements(displays!.next(panel))
      }}
      const lighting=this.interior.lighting
      const key=lighting.resolve(id,p.position,aim,hull)
      if(key)return {label:lighting.label(key),perform:()=>{
        this.audio.equipment?.button(aim)
        this.announcements(lighting.press(key))
      }}
      const knob=id==='cupola'?this.interior.shutterControls.resolve(p.position,aim,hull):undefined
      if(knob!==undefined){
        const shutters=this.exterior.shutters
        const label=(shutters.goals[knob]>.5?'Close':'Open')+' W'+(knob+1)
        return {label,perform:()=>shutters.toggle(knob)}
      }
      const part=this.interior.mechanisms.resolve(id,p.position,aim,hull)
      if(part)return {label:part.label,perform:()=>{
        if(!part.toggle(p.position))this.announcements(part.blocker??'Float back')
      }}
      const berth=id==='harmony'?p.quarters?.resolve(p.position,aim,hull):undefined
      if(berth)return {label:berth.label,perform:()=>{
        if(berth.kind==='switch'){
          if(!berth.door.toggle(p.position))this.announcements('Float clear of the doors')
        }else p.useBerth(berth.door,berth.kind==='enter')
      }}
      const hatch=this.hatch(ray,onScreen)
      if(hatch)return hatch
      const side=p.poiskExit(aim)
      if(side)return {label:'Begin spacewalk',perform:()=>this.go('eva/poisk',side,true)}
      if(p.questExit(aim))return {label:'Begin spacewalk',perform:()=>this.go('eva/quest',1,true)}
      return
    }
    if(this.mode!=='eva'||p.ride)return
    if(p.grip){
      const grip=p.grip,at=grip.point.clone().sub(p.position)
      if(at.dot(aim)>0&&at.addScaledVector(aim,-at.dot(aim)).lengthSq()<.238**2)
        return {label:'Push off',perform:()=>p.pushOff()}
      return
    }
    if(this.armRide.canBoard(p,aim))return {label:'Ride Canadarm2',perform:()=>this.boardArm()}
    const rail=p.handrailAt(aim)
    if(rail)return {label:'Grab handrail',perform:()=>p.holdRail(rail)}
    const id=p.returnRoom
    if(id){
      const point=p.hull.raycast(p.position,aim,6.45)
      if(point&&id==='crewlock'&&point.distanceTo(questMouth)<.612)
        return {label:'Enter Quest',perform:()=>this.go('crewlock',1,true)}
      if(id==='poisk'){
        const side=p.poiskEntry(aim,point)
        if(side)return {label:'Enter Poisk',perform:()=>this.go('poisk',side,true)}
      }
    }
  }
  sightline(x:number,y:number){
    return direction.set(2*x/innerWidth-1,1-2*y/innerHeight,.5).unproject(this.camera).sub(this.camera.position).normalize()
  }
  private hover(){
    const {pilot,controls}=this
    let interactive=false
    if(controls.hovering&&controls.enabled&&!pilot.tracking&&!pilot.traveling&&!this.waiting&&!this.passage){
      const look=this.sightline(controls.cursor.x,controls.cursor.y)
      interactive=this.mode==='orbit'?!!pilot.hull.contact(this.camera.position,look):!!this.target(look,true)
      interactive||=!!this.discovery.sight
    }
    this.canvas.classList.toggle('interactive',interactive)
  }
  private tap(x:number,y:number){
    if(this.waiting||this.passage)return
    this.refresh.wake()
    const {camera,pilot}=this
    const look=this.sightline(x,y)
    const sight=this.discovery.resolve(look)
    if(sight?.keepsake&&this.mode!=='inside'){this.discovery.touch(sight.keepsake);return}
    if(this.mode==='orbit'){
      this.inspected=undefined
      const hit=pilot.hull.contact(camera.position,look)
      if(hit){
        const site=new Site(hit,camera.position,new Vector3(0,1,0).applyQuaternion(camera.quaternion))
        this.overview.focus(site,camera)
      }
      else if(!this.overview.following)this.overview.home(this.frame)
    }else if(!pilot.tracking&&!pilot.traveling){
      const target=this.target(look,true)
      if(target)void target.perform()
      else if(sight)this.onInspect(sight)
    }
  }
  attach(){
    if(this.mode!=='eva'||this.passage)return
    if(this.pilot.ride){
      this.armRide.paused=!this.armRide.paused
      return
    }
    const {pilot,camera}=this
    let clipped=false
    if(this.avatar.active){
      const aim=camera.getWorldDirection(direction)
      const point=pilot.hull.raycast(camera.position,aim,25+camera.position.distanceTo(pilot.position))
      if(point)clipped=pilot.clip(aim.subVectors(point,pilot.position).normalize(),point)
    }else clipped=pilot.clip()
    if(clipped)this.audio.clip(pilot.distance)
    this.announcements(clipped?'Tether secured':pilot.grip?'No clear spot for the hook':'No surface within 25 m')
  }
  pause(){
    if(this.time.rate>0){this.oldClockRate=this.time.rate;this.time.setRate(0)}
    else this.time.setRate(this.oldClockRate)
  }
  get label(){
    if(this.mode==='inside')return this.pilot.tracking?.pass.target.name??this.pilot.room.name
    if(this.mode==='orbit')return this.inspected?.name??this.overview.site?.component.name??'Station overview'
    if(this.sortie==='site')return this.landing!.component.name
    return this.sortie==='arm'?'Canadarm2':sorties[this.sortie].name
  }
  private project(fov:number,zoom:number,near=.021){
    if(this.camera.fov===fov&&this.camera.zoom===zoom&&this.camera.near===near)return
    this.camera.near=near
    this.camera.fov=fov
    this.camera.zoom=zoom
    this.camera.updateProjectionMatrix()
  }
  private clearCabin(shaded:boolean){
    const {renderer}=this
    if(!shaded){this.depth.clear(()=>renderer.clear());return}
    // A matte blue-grey shade follows orbital daylight without sampling
    // Earth, the exterior station or the glass reflection cameras.
    const light=.32+.68*this.frame.illumination
    this.shade.setRGB(.022*light,.042*light,.068*light)
    renderer.getClearColor(this.priorClear)
    const alpha=renderer.getClearAlpha()
    renderer.setClearColor(this.shade,1)
    this.depth.clear(()=>renderer.clear())
    renderer.setClearColor(this.priorClear,alpha)
  }
  private windowClip=new WindowClip()
  private glare(frame:OrbitFrame,view?:RoomId){
    const {camera,renderer,pilot,optics}=this
    this.sunGlare.draw(renderer,camera,frame,this.space.exposure,pilot.hull,{
      coverage:optics.active?optics.coverage:undefined,
      actor:this.mode==='eva'?this.suit.outline:undefined,
      port:view?{id:view,shutters:view==='cupola'?this.exterior.shutters.open:
        view==='kibo'?this.interior.lighting.daylight.kibo.open:undefined}:undefined,
      cabin:view?pilot.fixtures.get(view):this.passage?pilot.fixtures.get(this.passage.room):
        pilot.openPoisk?pilot.fixtures.get('poisk'):undefined,
    })
  }
  private covered(view:RoomId){
    if(view==='zvezda')return this.interior.lighting.daylight.service.closed===1
    return this.exterior.sealed(view)
  }
  private throughWindow(view:RoomId,frame:OrbitFrame,now:number){
    // The inboard lid draws with the cabin. Once seated, even the
    // outer hull is hidden. External covers still need their lining pass.
    if(view==='zvezda'&&this.covered(view))return
    const {renderer,camera,exterior,interior}=this
    const {z:w,w:h}=renderer.getViewport(this.windowSize)
    const area=interior.sightlines.windowRect(w,h,this.windowRect)
    if(!area)return
    const clipped=area<1,priorTest=renderer.getScissorTest()
    const planes=renderer.clippingPlanes
    let oblique=false
    if(clipped){
      renderer.getScissor(this.priorScissor)
      renderer.setScissor(this.windowRect)
      renderer.setScissorTest(true)
    }
    try{
      // A small port costs less to shade directly than to refresh a padded
      // full-screen sky. Keep the original lens and an uncached photo path.
      // Keep the sky and station live through a distant hatch. A sliver
      // of a neighbouring window does not need new close-up maps on Low.
      const nearby=this.shown.detail!==0||view===this.pilot.room.id||area>=.01
      const moving=!!this.pilot.traveling||this.pilot.velocity.lengthSq()>.01
      // The closed shield spans the full cone through the deep bore.
      // Its cabin-facing blanket still needs a draw and current lighting.
      const sealed=this.covered(view)
      const stream=!sealed&&(this.capture||!!this.pilot.tracking||nearby&&this.refresh.stream(now,camera,moving))
      if(!sealed){
        this.space.render(frame,camera,now,false,!this.capture&&area>.2?'window':undefined,stream)
        // At high playback speeds the ground changes faster than the meter.
        if(!this.limited&&this.shown.lighting>=2&&this.time.rate<=5)void this.space.earthshine.measure(renderer,now)
      }
      exterior.light(frame,now,view==='cupola',view==='poisk')
      const cuts=windowCut(view)
      oblique=!!cuts.length&&this.windowClip.clip(camera,cuts[0])
      renderer.clippingPlanes=oblique?noCut:cuts
      const port=!this.capture&&!this.pilot.tracking&&area<.08?interior.sightlines.singlePort:undefined
      if(sealed)exterior.lining(renderer,camera,view)
      else exterior.window(renderer,camera,stream&&!this.pilot.traveling&&interior.ready(view),port)
    }finally{
      if(oblique)this.windowClip.restore(camera)
      renderer.clippingPlanes=planes
      if(clipped){
        renderer.setScissor(this.priorScissor)
        renderer.setScissorTest(priorTest)
      }
    }
  }
  // Time each drawn frame. A skipped tick can check the previous frame
  // for completion without waiting on the GPU or submitting any work.
  private loop=(now:number)=>{
    if(document.hidden||this.graphicsLost||this.backend?.lost)return
    if(!this.pacing.gate(now,this.gpuClock.finished())&&!this.snap&&this.last&&!this.capture)return
    hurryUploads(this.waiting)
    const start=performance.now()
    // adapt() discards idle samples. Avoid sending empty timer queries
    // to the GPU on every tick while the room is resting.
    if(!this.resting)this.gpuClock.begin()
    try{
      this.step(now)
      this.backend?.present()
      if(this.revealingCabin){
        this.revealingCabin=false
        this.loadingView()
      }
    }
    catch(error){if(!this.backend?.recover(error))throw error}
    finally{
      this.gpuClock.end()
      if(this.pacing.checkCompletion&&!this.resting&&!this.waiting&&!this.capture)this.gpuClock.mark()
      this.loopCost=performance.now()-start
    }
  }
  private step(now:number){
    if(this.snap||!this.last)this.refresh.wake()
    const elapsed=this.last?(now-this.last)*.001:1/60
    this.adapt(elapsed)
    this.last=now
    const dt=this.snap?1/60:clamp(elapsed,.0001,.065)
    const {camera,renderer,controls,pilot,exterior,mode}=this
    // Retain the last orbit image during entry. Redrawing the planet
    // competes with cabin uploads and can block the loading indicator.
    if(mode==='orbit'&&this.entering==='inside'&&!this.capture){
      renderer.info.reset()
      this.updated(now,false)
      return
    }
    const frame=this.frame=this.orbit.frame(this.time.read())
    this.space.sunlight(frame)
    exterior.shutters.tick(dt)
    if(this.interior.shutterControls.update(exterior.shutters)){
      this.refresh.wake()
      this.interior.lighting.shutters(exterior.shutters)
      pilot.fixtures.get('cupola')?.update()
    }
    exterior.point(frame,this.measured)
    // The suit is already in use at the first turn of the crank.
    // Tick once per simulation step, even when the body is out of view.
    if(this.passage||mode==='eva')this.suit.advanceClock(dt)
    if(this.passage){
      this.crossLock(frame,now,dt)
      if(this.capture)this.savePhoto()
      this.updated(now,true)
      return
    }
    const inside=mode==='inside',eva=mode==='eva'
    const belt=this.interior.workstations?.treadmill
    const driving=belt?.active
    if(driving)belt.advance(now)
    this.avatar.control(mode,controls,pilot,dt)
    if(!inside){
      exterior.light(frame,now)
      exterior.station.updateMatrixWorld(true)
      pilot.hull.update()
    }
    if(mode==='orbit'){
      this.project(40,1,camera.near)
      this.overview.tick(camera,controls,frame,dt,this.snap)
      this.project(camera.fov,camera.zoom,orbitNear(camera,pilot.hull,exterior.meshes.length))
    }else{
      const watch=pilot.tracking
      if(inside&&this.interior.mechanisms.update(pilot.room.id,dt,pilot.position,pilot.fixtures.get(pilot.room.id))){
        this.refresh.wake()
        this.interior.lighting.cabinMoved()
      }
      if(inside)exterior.positionShields()
      if(inside)this.crew.advance(this.interior,pilot,now,this.limited,
        !this.capture&&!this.waiting&&this.refresh.betweenDraws(now))
      pilot.tick(controls,dt,frame,now)
      if(inside){
        const equipment=this.audio.equipment
        if(driving)equipment?.treadmill(belt.fraction)
        equipment?.operator(pilot.crew.has(pilot.room.id)?this.crew.task(pilot.room.id):undefined,now)
      }
      if(watch&&!pilot.tracking&&frame.when>watch.pass.until&&frame.when-watch.pass.until<4000)
        this.announcements('End of pass')
      this.project(inside?cabinFov(camera.aspect):(this.avatar.active?65.7:73)+Math.max(0,1-camera.aspect)*21,pilot.zoom,eva?.046:.021)
      camera.position.copy(pilot.tracking?.lens??pilot.position)
      camera.quaternion.copy(pilot.attitude)
      this.avatar.update(camera,pilot,dt,frame.when)
    }
    this.snap=false
    controls.afterFrame()
    camera.updateMatrixWorld()
    this.hover()
    this.discovery.update(now)
    const spinning=inside&&this.interior.mechanisms.blower?.advance(now)
    if(inside)this.audio.listen(this.interior.mechanisms)
    const walker=eva&&this.avatar.active?this.avatar.outside:undefined
    this.suit.update(eva,camera,pilot,now,dt,1,walker)
    if(eva)this.audio.walk(dt,this.suit.squeeze(0),this.suit.squeeze(1))
    if(!inside)exterior.details(camera)
    // Distant sections of a cabin draw fewer triangles. The choice is made
    // once for this eye and holds in every pass of the frame.
    sectionDetail(inside||pilot.openPoisk?camera.position:undefined,this.reductions*2/(screenHeight(renderer)*camera.projectionMatrix.elements[5]))
    const {lighting,detail}=this.shown
    exterior.nearby.update(camera,exterior.sun,eva||
      mode==='orbit'&&!this.overview.following&&camera.position.length()<70,
      eva&&!walker&&this.suit.showHands&&!this.suit.focus,eva&&!!pilot.ride,this.suit.focus,lighting>0)
    this.space.clockRate=this.time.rate
    this.space.clear=!!pilot.tracking?.pass.clear
    const room=inside?pilot.room:modules.unity
    // A new neighbour can enter the view before the fittings update.
    // Decide whether to wait for its racks with this frame's budget.
    if(inside)this.interior.fittings?.setQuality(cabinDetail[detail])
    if(inside&&!this.waiting){
      const ahead=this.limited?this.ahead.copy(pilot.position).addScaledVector(pilot.velocity,1.8):undefined
      this.cabinStream.update(room,pilot.position,pilot.traveling,now,ahead)
    }
    const observer=inside&&this.avatar.active?locate(camera.position):room
    const opening=inside?this.interior.visibleFrom(observer,camera):undefined
    if(this.windowSeat&&this.windowSeat.distanceToSquared(pilot.position)>.16)this.windowSeat=undefined
    const view=this.windowsReady&&(this.shown.windows||this.windowSeat||pilot.tracking)?opening:undefined
    const shaded=!!opening&&!view
    if(shaded&&opening==='cupola')this.panes?.cover()
    const enhanced=this.optics.active
    let reuse=false
    let region:Vector4|undefined
    if(inside){
      const props=this.discovery.keepsakes.motion(camera,now)
      const beltMoving=driving&&this.interior.sightlines.visible.has('tranquility')
      const fanMoving=spinning&&this.interior.sightlines.visible.has('zvezda')
      const moving=beltMoving||fanMoving||props==='lively'||this.capture||!!pilot.traveling||!!pilot.tracking||this.time.rate>1||
        this.interior.quarters.doors.some(door=>door.moving)
      const outside=view&&!this.covered(view)&&this.time.rate>0&&this.interior.sightlines.windowFraction>.01
      const working=this.crew.frame(this.interior,pilot,camera)
      const screens=this.interior.workstations
      const settled=!this.avatar.active&&!screens?.animated&&(enhanced||!outside)
      // A phone drawing directly to the canvas can skip identical poses.
      // It still needs a full draw whenever the person or the view moves.
      const actor=settled?this.crew.singleProfile:undefined
      const drift=settled&&!working&&props==='drifting'
      const feeds=view||screens?.videoVisible||frame.illumination>0&&frame.illumination<1
      const clock=screens?.visible||this.interior.sightlines.visible.has('zvezda')
      const activity=drift?'drift':actor?'crew':this.avatar.active||screens?.animated||working||props?'animated':outside?enhanced?'window':'animated':
        feeds?'instruments':clock?'telemetry':'quiet'
      let draw=this.refresh.draw(now,camera,this.time.revision,this.interior.lighting.cd,moving,activity,renderer.toneMappingExposure)
      if(!this.resting||!actor&&!drift)this.cabinRegion.reset()
      else if(draw!=='skip'){
        const {x:w,y:h}=this.display.size
        const area=this.cabinRegion.update(actor,this.discovery.keepsakes.drifting,camera,now,w,h,draw!=='full')
        if(area==='unchanged')draw=outside?'window':'skip'
        else if(enhanced)region=area
      }
      if(draw==='skip'){
        renderer.info.reset()
        this.updated(now,false)
        return
      }
      reuse=this.resting&&activity==='window'
      if(draw==='window'&&view){
        renderer.info.reset()
        this.depth.clear(()=>renderer.clear())
        this.throughWindow(view,frame,now)
        this.optics.composite(reuse)
        this.glare(frame,view)
        this.updated(now,true)
        return
      }
    }
    const dome=view==='cupola'
    // Include offscreen instrument cameras in the frame's GPU counters.
    renderer.info.reset()
    if(inside&&!region){
      this.interior.fittings?.update(observer.id,camera.position,now,cabinDetail[detail],
        !pilot.traveling&&!controls.down.size&&!this.refresh.turning(now))
      this.interior.workstations?.update(renderer,exterior,this.space,camera,frame,now,
        observer,pilot.fixtures.get(observer.id),detail===0,this.refresh.turning(now))
    }
    // Keep all canvas draws together. The HDR cabin and its filters use
    // offscreen targets and can finish before drawing the view outside.
    if(!inside)this.depth.clear(()=>renderer.clear())
    else if(!enhanced)this.clearCabin(shaded)
    if(!inside){
      this.space.render(frame,camera,now,false,this.capture?'photo':'live')
      if(walker?.visor&&this.reflection){
        this.reflection.match(renderer,this.mainView)
        this.reflection.update(walker,renderer,camera,now,lighting===0,this.capture)
      }
      if(eva&&this.suit.walker&&this.reflection)
        this.reflection.wrists.update(this.suit.walker,renderer,camera,this.mainView,now,lighting,this.capture)
      if(enhanced)this.optics.begin(camera,false,exterior.nearby.shadows.value)
      renderer.render(exterior.scene,camera)
      if(pilot.openPoisk&&this.interior.sightlines.fromPoisk(camera,pilot.openPoisk)){
        this.interior.update(camera.position,frame,now,camera)
        renderer.render(this.interior.scene,camera)
      }
      if(enhanced)this.optics.end()
      this.glare(frame)
    }else{
      if(view&&!enhanced)this.throughWindow(view,frame,now)
      if(!region){
        this.interior.reflect(renderer,frame,observer,lighting>0,lighting>=2)
        this.interior.lighting.daylight.planet=lighting>=2?this.space.earthshine.sample:undefined
        this.interior.update(pilot.position,frame,now,camera)
      }
      const occupant=this.avatar.active?this.avatar.cabin?.rig:undefined
      const fine=detail>0&&this.optics.available&&!this.limited
      const worker=this.crew.illuminate(this.interior,camera,now,frame.when,fine)
      if(occupant?.model.visible)occupant.detail(camera,fine)
      const field=occupant?.model.visible?this.interior.lightPerson(occupant,this.avatar.profile,room.id,now):undefined
      if(dome&&this.interior.ready('cupola')&&this.interior.ready('tranquility')){
        this.panes?.update(renderer,frame,exterior.shutters,now,this.avatar.active,this.capture)
      }
      if(enhanced){
        const caster=occupant&&field?{profile:this.avatar.profile,rig:occupant,light:field}:
          worker?.person&&worker.field?{profile:worker.person.profile,rig:worker.person.rig,light:worker.field}:undefined
        this.optics.begin(camera,true,this.interior.lighting.response.shadows.value,region,caster)
      }else this.depth.clear(()=>renderer.clearDepth())
      if(region)this.interior.sightlines.scissor(region,this.display.size.x,this.display.size.y)
      // On a phone at Basic detail, FXAA and Off can use a separate
      // render target. Neither needs a second pass over all the racks.
      // Filling depth first means each pixel of the racks is shaded once.
      // Measured on an integrated desktop GPU it also pays for itself on
      // Low, in a long view by a sixth of the frame, although the scene is
      // submitted twice. Phones at Basic detail are left as they were.
      const prepass=lighting>=2||!this.limited||enhanced&&detail>0
      this.interior.depth.draw(renderer,this.interior.scene,camera,prepass,!!this.backend)
      if(enhanced)this.optics.end(()=>{
        this.clearCabin(shaded)
        if(view)this.throughWindow(view,frame,now)
      },reuse)
      if(view)this.glare(frame,view)
    }
    if(this.capture)this.savePhoto()
    this.updated(now,true)
  }
  get resolution(){return this.display.size.clone()}
  private async saveExposure(photo:Exposure){
    try{
      const canvas=await develop(this.renderer,photo)
      this.downloadPhoto(canvas,'Cupola',photo.when)
    }catch{this.announcements('Photo failed')}
    finally{photo.target.dispose()}
  }
  private savePhoto(){
    this.capture=false
    this.backend?.present()
    const photo=this.display.photo(this.canvas)
    if(!photo){this.announcements('Photo failed');return}
    this.downloadPhoto(photo,this.label,this.frame.when)
  }
  private downloadPhoto(photo:HTMLCanvasElement,label:string,when:number){
    const name='Orbital-'+label.replaceAll(' ','-')+'-'+new Date(when).toISOString().replaceAll(':','-').slice(0,19)+'Z.png'
    photo.toBlob(blob=>{
      if(!blob){this.announcements('Photo failed');return}
      const link=document.createElement('a')
      link.href=URL.createObjectURL(blob)
      link.download=name
      link.click()
      window.setTimeout(()=>URL.revokeObjectURL(link.href),8000)
      this.announcements('Photo saved')
    })
  }
}
