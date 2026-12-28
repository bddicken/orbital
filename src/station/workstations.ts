import {FeedTarget} from '../render/feed-target'
import {ScreenView} from './screen-view'
import {
  CanvasTexture, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry,
  Raycaster, Vector3, type Group, type Object3D, type WebGLRenderer, type WebGLRenderTarget,
} from 'three'
import type {WindowGlints} from '../render/window-glints'
import type {DisplayGlass} from '../render/display-glass'
import {recorded,ScreenMeter,type ScreenField} from '../render/screen-meter'
import {feed as lab,type LabFeed,type InstrumentView} from './lab-feed'
import {Furnace} from './furnace'
import {placeRelease,releaseHit,shootingPosition} from './camera-photo'
import {Viewfinder} from './viewfinder'
import {Rendezvous} from './rendezvous'
import {WorkLight} from './work-light'
import {Ryutai} from './ryutai/monitor'
import {PlantCamera} from './plant-camera'
import {BenchCamera} from './bench-camera'
import {Treadmill} from './treadmill'
import {TreadmillDrive} from './treadmill-drive'
import {Habitat} from './aquarium/habitat'
import type {TankAnchor} from './aquarium/tank'
import {recentVideo,VideoBank,type VideoControl} from './video-bank'
import { FlightDisplays, displayNames } from './flight-displays'
import type {Orbit,OrbitFrame} from '../orbit'
import type {Track} from '../ui/track'
import type {Space} from '../render/space'
import type {Exterior} from './exterior'
import type {Hull} from '../flight/collision'
import type {Room,RoomId,XYZ} from './layout'

export interface ConsoleLocation {
  at:XYZ
  normal:XYZ
  up:XYZ
  width:number
  height:number
  channel:number
  monitor?:number
  work?:{power:number;white:XYZ}
}

const feedSize=[492,257] as const
const coord=new Vector3(),eye=new Vector3()
const ray=new Raycaster()
const channels=displayNames.map((_,idx)=>{
  const g=new PlaneGeometry()
  const uv=g.getAttribute('uv')
  for(let i=0;i<uv.count;i++){
    uv.setXY(i,(idx%2)*.5+(.004+.492*uv.getX(i)),(idx>>1)*.5+.006+.488*(1-uv.getY(i)))
  }
  return g
})

function displayMaterial(map:CanvasTexture,target:WebGLRenderTarget){
  const material=new MeshBasicMaterial({map})
  material.color.multiplyScalar(1.07)
  material.onBeforeCompile=shader=>{
    shader.uniforms.uCam={value:target.texture}
    shader.fragmentShader='uniform sampler2D uCam;\n'+shader.fragmentShader.replace('#include <map_fragment>',
      `#include <map_fragment>
      vec2 video=(vMapUv*vec2(1024.,640.)-vec2(10.,354.))/vec2(492.,257.);
      if(min(video.x,video.y)>0.&&max(video.x,video.y)<1.){
        vec3 cameraColor=texture2D(uCam,vec2(video.x,1.-video.y)).rgb;
        diffuseColor.rgb=mix(vec3(.009,.017,.026),cameraColor,.90)*diffuse;
      }`)
  }
  return material
}

export class Workstations {
  meshes:Mesh[]=[]
  private meter=new ScreenMeter()
  private lights=new Map<Mesh,WorkLight>()
  private feed:FeedTarget
  private camera=new PerspectiveCamera(58,feedSize[0]/feedSize[1],.15,190)
  private panels:FlightDisplays
  private material:MeshBasicMaterial
  readonly video:VideoBank
  private viewfinder?:Viewfinder
  private experiments=new Map<Mesh,LabFeed>()
  private view=new ScreenView()
  private showing=new Set<Mesh>()
  readonly treadmill=new TreadmillDrive()
  animated=false
  videoVisible=false
  get visible(){return this.showing.size>0}
  private sweep?:number
  private lastTime=-Infinity
  private lastRefresh=-Infinity
  constructor(orbit:Orbit,track:Track,private limited:boolean,private samples:number){
    setTimeout(Rendezvous.prepareFont,0)
    this.video=new VideoBank(limited,samples)
    this.feed=new FeedTarget(...feedSize,samples)
    this.panels=new FlightDisplays(orbit,track)
    this.material=displayMaterial(this.panels.texture,this.feed)
    this.camera.position.set(14.65,6.74,13.7)
    this.camera.lookAt(1,-3,1)
    this.camera.updateMatrixWorld()
  }
  set brightness(value:number){
    this.material.color.setScalar(value*1.07)
    this.video.brightness(value*.95)
    if(this.viewfinder)this.viewfinder.brightness=value*.91
    for(const feed of this.experiments.values())feed.monitor.material.color.setScalar(value)
  }
  *assemble(group:Group,positions:ConsoleLocation[],buttons:VideoControl[]=[],tanks:TankAnchor[]=[],field?:ScreenField,glass?:DisplayGlass,sky?:WindowGlints){
    let index=0
    for(const site of positions){
      const {at,width,height,normal,up,channel,monitor}=site
      if(site.work){
        if(field){
          const lamp=new WorkLight(site,field.sources[index++])
          lamp.face.userData.room=group.name
          this.lights.set(lamp.face,lamp)
          group.add(lamp.housing)
        }
        continue
      }
      const experiment=channel===lab.habitat?new Habitat(group,tanks,this.limited):
        channel===lab.treadmill?new Treadmill(this.treadmill,this.limited):
        channel===lab.furnace?new Furnace(this.limited):
        channel===lab.bench?new BenchCamera(group,this.limited):
        channel===lab.plant?new PlantCamera(group,this.limited):
        channel===lab.simvol||channel===lab.klest?new Rendezvous(channel===lab.klest):
        channel===lab.ryutai?new Ryutai(group,this.limited):undefined
      const finder=channel===lab.viewfinder?(this.viewfinder??=new Viewfinder(this.limited,this.samples)):undefined
      const panel=finder?.screen??experiment?.monitor??(monitor===undefined?new Mesh(channels[channel],this.material):this.video.add(monitor))
      if(experiment)this.experiments.set(panel,experiment)
      const vertical=new Vector3(...up),axis=new Vector3(...normal)
      const horizontal=vertical.clone().cross(axis)
      panel.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(horizontal,vertical,axis))
      panel.position.fromArray(at)
      panel.scale.set(width,height,1)
      panel.userData={channel,room:group.name,monitor}
      if(field)this.meter.add(panel,field.sources[index++])
      if(glass){
        const display:Mesh=panel
        display.material=glass.finish(panel.material,sky)
        display.receiveShadow=true
      }
      group.add(panel)
      if(finder){
        placeRelease(finder.release,panel)
        group.add(finder.release)
      }
      this.meshes.push(panel)
      yield
    }
    if(buttons.length)this.video.keypad(group,buttons)
  }
  views(room:Object3D){
    const views:InstrumentView[]=[]
    for(const [panel,feed] of this.experiments){
      if(panel.parent===room)views.push(...feed.views??[])
    }
    if(!this.limited){
      const meter=this.meter.sources(room)
      if(meter)views.push(meter)
    }
    return views
  }
  resolve(pos:Vector3,direction:Vector3,room:RoomId,hull?:Hull){
    ray.set(pos,direction)
    const finder=this.viewfinder
    if(finder&&finder.screen.userData.room===room&&!finder.busy&&releaseHit(finder.release,ray,hull))
      return finder.release
    ray.far=1.46
    for(const key of this.video.keys){
      if(key.userData.room!==room)continue
      const contact=ray.intersectObject(key,false)[0]
      if(!contact||hull?.raycast(pos,direction,contact.distance-.012))continue
      return key
    }
    for(const [panel,lamp] of this.lights)if(panel.userData.room===room&&lamp.hit(ray,hull))return panel
    ray.far=2.12
    for(const panel of this.meshes){
      if(panel.userData.room!==room||finder?.busy&&panel===finder.screen)continue
      const contact=ray.intersectObject(panel,false)[0]
      if(!contact)continue
      if(hull?.raycast(pos,direction,contact.distance-.019))continue
      return panel
    }
  }
  label(panel:Mesh){
    if(this.lights.has(panel))return 'Work light'
    if(panel===this.viewfinder?.release)return 'Take photo'
    if(panel===this.viewfinder?.screen)return this.viewfinder.reviewing?'Save photo':'Magnify'
    const experiment=this.experiments.get(panel)
    if(experiment)return experiment.label
    const {control,monitor}=panel.userData
    if(control?.mode==='monitor')return 'Monitor '+(control.key+1)
    if(control?.mode==='camera')return 'Camera '+control.key
    if(control?.mode==='zoom')return 'Zoom'
    return monitor===undefined?'Change display':'Change camera'
  }
  // The user can select a screen directly. Put the action at the
  // physical controls for its instrument, even on an indirect camera view.
  control(panel:Mesh){
    if(this.lights.has(panel))return 'rocker'
    if(panel===this.viewfinder?.release)return 'curtain'
    if(panel===this.viewfinder?.screen)return this.viewfinder.reviewing?'membrane':'selector'
    const {control,monitor}=panel.userData
    if(control||monitor!==undefined)return 'membrane'
    const feed=this.experiments.get(panel)
    if(feed instanceof Treadmill)return this.treadmill.coasting?undefined:'relay'
    if(feed instanceof BenchCamera)return 'selector'
    return feed?'membrane':'keyboard'
  }
  cameraView(aspect:number){
    if(this.viewfinder)return shootingPosition(this.viewfinder.screen,aspect)
  }
  dismissPhoto(){this.viewfinder?.dismiss()}
  picture(panel:Mesh){
    if(panel===this.viewfinder?.screen)return this.viewfinder.take()
  }
  next(panel:Mesh){
    if(panel===this.viewfinder?.release){
      this.viewfinder.shoot()
      return 'Photo taken · Select the camera screen to save'
    }
    const light=this.lights.get(panel)
    if(light)return light.toggle()
    if(this.viewfinder&&panel===this.viewfinder.screen)return this.viewfinder.next()
    const experiment=this.experiments.get(panel)
    if(experiment)return experiment.next()
    if(panel.userData.control||panel.userData.monitor!==undefined)return this.video.act(panel)
    const id=panel.userData.channel=(panel.userData.channel+1)%channels.length
    if(id===2)this.lastRefresh=this.lastTime=-Infinity
    panel.geometry=channels[id]
    this.meter.changed(panel,id)
    return displayNames[id]
  }
  update(renderer:WebGLRenderer,exterior:Exterior,sky:Space,camera:PerspectiveCamera,frame:OrbitFrame,now:number,
    observer:Room,hull:Hull|undefined,fast=false,turning=false){
    let active=false,live=false
    this.animated=this.videoVisible=false
    this.showing.clear()
    this.view.update(camera)
    for(const lamp of this.lights.values())if(lamp.housing.parent?.visible)lamp.update(now)
    for(const panel of this.meshes){
      if(!panel.parent?.visible)continue
      coord.setFromMatrixPosition(panel.matrixWorld)
      eye.subVectors(camera.position,coord)
      if(eye.lengthSq()>44||eye.dot(coord.set(0,0,1).transformDirection(panel.matrixWorld))<0)continue
      const room=panel.userData.room
      const hatch=room===observer.id?undefined:observer.openings.find(o=>o.destination.id===room)?.connection
      if(!this.view.visible(panel,camera.position,hull,now,hatch))continue
      this.showing.add(panel)
      if(panel.userData.monitor!==undefined){
        this.videoVisible=true
        this.video.show(panel.userData.monitor)
        continue
      }
      if(this.experiments.has(panel)||panel===this.viewfinder?.screen){
        this.videoVisible=true
        // A distant display can remain legible at instrument cadence.
        // Switch to live motion when it occupies ~10% of the screen height.
        const height=panel.scale.y*camera.projectionMatrix.elements[5]*.5
        if(height*height>.1**2*eye.lengthSq())this.animated=true
        continue
      }
      active=true
      if(panel.userData.channel===2)this.videoVisible=live=true
    }
    for(const [monitor,feed] of this.experiments){
      feed.update(renderer,camera.position,this.showing.has(monitor),frame.when,now,fast,frame)
    }
    // Render at most one exterior feed per refresh. At idle three robotics
    // monitors could otherwise consume every slot and starve the viewfinder
    // or the laptop. A turn can reuse recent video until the view settles.
    const slow=fast||turning
    // A small monitor can trigger a full station shadow pass. If a
    // camera image is already available, keep it during a quick sweep.
    // New feeds, a change of source or zoom and the viewfinder stay live.
    if(turning&&live)this.sweep??=now
    else this.sweep=undefined
    const fresh=recentVideo(now,this.lastRefresh,frame.when,this.lastTime,this.sweep)
    const feed=live&&!fresh&&now-this.lastRefresh>=(this.limited||slow?2100:575)&&
      Math.abs(frame.when-this.lastTime)>=480?this.lastRefresh:Infinity
    const finder=this.viewfinder
    finder?.advance(now)
    if(finder?.busy)this.animated=true
    const cameraDue=finder&&(finder.exposing||this.showing.has(finder.screen))?finder.due(exterior,frame,now,slow):Infinity
    const video=this.video.update(renderer,exterior,sky,frame,now,slow,Math.min(feed,cameraDue),turning)
    const capture=!video&&finder&&cameraDue<Infinity&&cameraDue<=feed
    if(capture)finder.update(renderer,exterior,sky,frame,now)
    if(active)this.panels.update(frame,now)
    if(!this.limited&&!fast)this.meter.update(renderer,camera.position,now,this.showing)
    if(video||capture||feed===Infinity)return
    const old=renderer.getRenderTarget()
    try{
      renderer.setRenderTarget(this.feed)
      renderer.clear()
      exterior.light(frame,now)
      sky.render(frame,this.camera,now,true)
      renderer.render(exterior.scene,this.camera)
    }finally{renderer.setRenderTarget(old)}
    this.lastRefresh=now;this.lastTime=frame.when
    recorded(this.material,frame)
  }
}
