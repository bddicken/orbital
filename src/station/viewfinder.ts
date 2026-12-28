import type {Exposure} from './camera-photo'
import {FeedTarget} from '../render/feed-target'
import {
  CanvasTexture, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, SRGBColorSpace,
  Vector3, type WebGLRenderer,
} from 'three'
import {recorded} from '../render/screen-meter'
import type {OrbitFrame} from '../orbit'
import type {Space} from '../render/space'
import type {Exterior} from './exterior'

// Full-frame sensor at the wide end of the 80–400 mm zoom. Live-view
// magnification crops the sensor view without extending the barrel.
const magnifications=[1,2,5,10]
export const verticalAngle=2*Math.atan(23.9/(2*80))*180/Math.PI
const axis=new Vector3()

// The display origin is 20 mm below the finder axis and just behind the
// focal plane. Put the viewpoint behind the front ring, inside the bore.
export function alignViewfinder(camera:PerspectiveCamera,panel:Mesh){
  panel.getWorldQuaternion(camera.quaternion)
  panel.getWorldPosition(camera.position)
  camera.position.addScaledVector(axis.set(0,1,0).applyQuaternion(camera.quaternion),.02)
  camera.position.addScaledVector(axis.set(0,0,-1).applyQuaternion(camera.quaternion),.254)
  camera.updateMatrixWorld()
}

function readout(){
  const canvas=document.createElement('canvas')
  const w=canvas.width=576,h=canvas.height=384
  const ctx=canvas.getContext('2d')!
  const texture=new CanvasTexture(canvas)
  texture.colorSpace=SRGBColorSpace
  const blackout=()=>{
    ctx.fillStyle='#020405'
    ctx.fillRect(0,0,w,h)
    texture.needsUpdate=true
  }
  const review=(when:number)=>{
    ctx.clearRect(0,0,w,h)
    ctx.fillStyle='rgba(4,7,12,.82)'
    ctx.fillRect(0,h-43,w,43)
    ctx.font='22px monospace'
    ctx.fillStyle='#e0e7e3'
    ctx.fillText(new Date(when).toISOString().slice(11,19)+' UTC',12,h-13)
    ctx.font='bold 22px Arial, sans-serif'
    ctx.fillStyle='#ffce68'
    ctx.fillText('SAVE PHOTO',w-157,h-13)
    texture.needsUpdate=true
  }
  const draw=(scale:number)=>{
    ctx.clearRect(0,0,w,h)
    ctx.fillStyle='rgba(8,12,14,.73)'
    ctx.fillRect(0,0,w,37)
    ctx.fillStyle='#e0e7e3'
    ctx.font='bold 23px Arial, sans-serif'
    ctx.fillText('M',14,27)
    ctx.font='21px monospace'
    ctx.fillText('80 mm',62,26)
    ctx.fillText('FX',w-51,26)
    ctx.fillStyle=scale>1?'#f5c966':'#e0e7e3'
    ctx.fillText(scale+'×',w-129,26)
    ctx.strokeStyle='rgba(0,0,0,.62)'
    ctx.lineWidth=4
    ctx.strokeRect(257,171,62,42)
    ctx.strokeStyle='#a9ed83'
    ctx.lineWidth=2
    ctx.strokeRect(257,171,62,42)
    texture.needsUpdate=true
  }
  return {draw,blackout,review,texture}
}


export class Viewfinder {
  readonly screen:Mesh<PlaneGeometry,MeshBasicMaterial>
  readonly release=new Mesh()
  private shot?:Exposure
  private black=false
  exposing=false
  private source:MeshBasicMaterial
  private camera=new PerspectiveCamera(verticalAngle,1.5,.009,187)
  private image:FeedTarget
  private hud=readout()
  private step=0
  private lastTime=-Infinity
  private lastDraw=-Infinity
  private shutter=-1
  private pending=true
  constructor(private limited:boolean,samples:number){
    const w=limited?288:576
    this.image=new FeedTarget(w,w*2/3,samples)
    const source=this.source=new MeshBasicMaterial({map:this.image.texture})
    source.customProgramCacheKey=()=>'camera LCD'
    source.onBeforeCompile=shader=>{
      shader.uniforms.cameraMarks={value:this.hud.texture}
      shader.fragmentShader='uniform sampler2D cameraMarks;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec4 marks=texture2D(cameraMarks,vMapUv);
        vec2 q=vMapUv-.5;
        vec3 sensor=diffuseColor.rgb;
        sensor*=vec3(.95,.98,1.)*(1.-.39*dot(q,q));
        sensor=sensor*1.11/(1.+.31*sensor)+.003*diffuse;
        diffuseColor.rgb=mix(sensor,marks.rgb*diffuse,marks.a);
      `)
    }
    this.screen=new Mesh(new PlaneGeometry(),source)
    this.hud.draw(1)
  }
  set brightness(value:number){this.source.color.setScalar(value)}
  get busy(){return this.exposing||this.black}
  get reviewing(){return !!this.shot&&!this.black}
  shoot(){
    if(this.busy)return
    this.exposing=true
    this.hud.blackout()
    this.black=true
  }
  advance(now:number){
    if(!this.shot||this.exposing)return
    const elapsed=now-this.shot.start
    if(elapsed>=5100)this.dismiss()
    else if(this.black&&elapsed>=143){
      this.black=false
      this.hud.review(this.shot.when)
    }
  }
  dismiss(){
    if(!this.shot&&!this.busy)return
    this.exposing=this.black=false
    this.live()?.target.dispose()
  }
  take(){
    if(!this.busy)return this.live()
  }
  private live(){
    const shot=this.shot
    this.shot=undefined
    this.source.map=this.screen.material.map=this.image.texture
    this.hud.draw(magnifications[this.step])
    this.pending=true
    return shot
  }
  next(){
    this.step=(this.step+1)%magnifications.length
    this.camera.zoom=magnifications[this.step]
    this.camera.updateProjectionMatrix()
    this.hud.draw(this.camera.zoom)
    this.pending=true
    return 'Magnification '+this.camera.zoom+'×'
  }
  // Live view shares the rendering budget of the robotics monitors.
  // Changes in magnification or shutter position can refresh even when paused.
  due(exterior:Exterior,frame:OrbitFrame,now:number,fast:boolean){
    if(this.exposing)return -Infinity
    if(this.shot)return Infinity
    if(this.pending)return -Infinity
    const changed=exterior.shutters.open[4]!==this.shutter
    const interval=changed?84:this.limited||fast?940:195
    if(now-this.lastDraw<interval||!changed&&Math.abs(frame.when-this.lastTime)<115)return Infinity
    return this.lastDraw
  }
  update(renderer:WebGLRenderer,exterior:Exterior,sky:Space,frame:OrbitFrame,now:number){
    const opening=exterior.shutters.open[4]
    alignViewfinder(this.camera,this.screen)
    // Live-view magnification is a focus aid. Expose the full sensor
    // on the next draw and keep it on the GPU during image review.
    if(this.exposing){
      const w=this.limited?960:1536
      const target=this.shot?.target??new FeedTarget(w,w*2/3,0)
      this.shot={target,when:frame.when,start:now}
      this.camera.zoom=1
      this.camera.updateProjectionMatrix()
    }
    const old=renderer.getRenderTarget()
    try{
      renderer.setRenderTarget(this.shot?.target??this.image)
      renderer.clear()
      exterior.light(frame,now)
      sky.render(frame,this.camera,now,true)
      renderer.render(exterior.scene,this.camera)
    }finally{
      renderer.setRenderTarget(old)
    }
    if(this.shot){
      this.source.map=this.screen.material.map=this.shot.target.texture
      this.camera.zoom=magnifications[this.step]
      this.camera.updateProjectionMatrix()
      this.exposing=false
    }
    recorded(this.source,frame)
    this.shutter=opening
    this.lastTime=frame.when
    this.lastDraw=now
    this.pending=false
  }
}

