import {screenRatio} from './display-size'
import {
  ClampToEdgeWrapping, DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat, Matrix3, Mesh, PerspectiveCamera,
  PlaneGeometry, RepeatWrapping, Scene, ShaderMaterial,
  TextureLoader, Vector2, Vector3, WebGLRenderer,
} from 'three'
import type { OrbitFrame } from '../orbit'
import {Aurora} from './aurora'
import {Earthshine} from './earthshine'
import {SkyCache} from './sky-cache'
import {limbCorrection,stationSun} from './solar'
import {solarHalo} from './sun-glare'
import {aerosolAlbedo,boundaryScale,loadAir,loftedFraction,loftedScale,rayleigh,ozone,pathScale,
  sulfateDepth,sulfatePeak,sulfateWidth} from './air'
import {raster} from '../raster'
import {loadRelief,modelHeight} from './relief'
import reliefSource from './relief.glsl?raw'
import weatherSource from './weather.glsl?raw'
import beam from './air-beam.glsl?raw'
import atmosphereSource from './atmosphere.glsl?raw'
import {Celestial} from './celestial'
import {CloudField} from './cloud-field'
import seaSource from './sea.glsl?raw'
import airglowSource from './airglow.glsl?raw'
import {Lightning} from './lightning'
import volume from './cloud-volume.glsl?raw'
import cloudSource from './clouds.glsl?raw'
import {opticalDepth,Weather} from '../weather/weather'
import { Terrain } from './terrain'
import {Regional} from './regional'
import {sightPoint} from '../earth'
import vertex from './background.vert?raw'
import fragment from './background.frag?raw'
import reproject from './reproject.frag?raw'

// Keep the line-of-sight integral, the scattering table and the Sun
// illuminating the hardware on the same optical model.
const atmosphere=`
const vec3 bRay=vec3(${rayleigh});
const vec3 bOzone=vec3(${ozone});
const float pathScale=${pathScale}.;
const float sulfateDepth=${sulfateDepth};
const float sulfatePeak=${sulfatePeak}.;
const float sulfateWidth=${sulfateWidth}.;
const float boundaryScale=${boundaryScale};
const float loftedScale=${loftedScale};
const float loftedFraction=${loftedFraction};
const float aerosolAlbedo=${aerosolAlbedo};
${weatherSource}
${beam}
${atmosphereSource}`

// Everything the planet's shader reads that changes from frame to frame.
const held=['uRegion','uScenePlace','uPosition','uSun','uMoon','uMoonRadius','uWorldToEarth','uWorldToStars','uClock',
  'uClear','uWind','uDetailed','uMonitor','uSunRadius','uAppSun','uBeam','uExposure','uStarGain']

const loadTexture=async (name:string,limited=false) => {
  const tex=await new TextureLoader().loadAsync('./earth/'+(limited?'small/':'')+name)
  if(name==='night.jpg')tex.format=RedFormat
  tex.flipY=false
  tex.wrapS=RepeatWrapping
  tex.wrapT=ClampToEdgeWrapping
  return tex
}
async function lightField(limited:boolean){
  try{
    const width=limited?3600:7200
    const bytes=await raster((limited?'small/':'')+'light-field')
    if(bytes.length!==width*width/2)throw Error('Night light field is incomplete')
    const map=new DataTexture(bytes,width,width/2,RedFormat)
    map.wrapS=RepeatWrapping
    map.generateMipmaps=true
    map.minFilter=LinearMipmapLinearFilter
    map.magFilter=LinearFilter
    map.needsUpdate=true
    return {map,gain:1}
  }catch{
    return {map:await loadTexture('night.jpg',limited),gain:.71}
  }
}
async function turbulence(limited:boolean){
  const size=limited?512:1024
  const bytes=await raster((limited?'small/':'')+'turbulence')
  if(bytes.length!==size*size*4)throw Error('Turbulence field is incomplete')
  const map=new DataTexture(bytes,size,size)
  map.wrapS=map.wrapT=RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=LinearMipmapLinearFilter
  map.magFilter=LinearFilter
  map.needsUpdate=true
  return map
}

export class Space {
  private noGlare=new Vector3()
  readonly scene=new Scene()
  readonly terrain:Terrain
  readonly regional=new Regional()
  readonly earthshine:Earthshine
  readonly screen:Mesh
  private look=new Vector3()
  readonly material:ShaderMaterial
  readonly celestial=new Celestial()
  private readonly lightning=new Lightning()
  clockRate=1
  private readonly renderer:WebGLRenderer
  readonly clouds:Weather
  private column=(lat:number,lon:number)=>{
    const tau=opticalDepth(this.clouds.current.wind.image.data!,lat,lon)
    const h=modelHeight(this.material.uniforms.uRelief.value,lat,lon)
    const above=(1-loftedFraction)*Math.exp(-h/boundaryScale)+loftedFraction*Math.exp(-h/loftedScale)
    return Math.max(0,tau-sulfateDepth)/Math.max(.04,above)
  }
  // Seed the shared per-frame sunlight before the cabin or exterior
  // requests it. The glare, shadow and background passes reuse it.
  sunlight(frame:OrbitFrame){return stationSun(frame,this.column)}
  readonly aurora:Aurora
  private field:CloudField
  get weather(){return this.clouds.enabled}
  set weather(value:boolean){this.clouds.active=value;this.aurora.enabled=value}
  get cloudTime(){return this.clouds.time}
  private cameraMatrix=new Matrix3()
  private angle=new Vector2()
  private center=new Vector2()
  private sky:SkyCache
  gain=1
  exposure=1
  private detailed=true
  get detail(){return this.detailed}
  set detail(value:boolean){
    if(this.detailed===value)return
    this.detailed=value
    if(!value){
      this.terrain.release()
      this.regional.release()
    }
    this.bindTerrain()
  }
  private bindTerrain(){
    // Even an unused sampler allocates its texture. Reuse the global
    // maps until regional imagery is enabled (about 49 MiB on phones).
    const u=this.material.uniforms
    u.uAtlas.value=this.detail?this.terrain.atlas:u.uMap.value
    u.uHeights.value=this.detail?this.terrain.heights:u.uRelief.value
    u.uRegion.value=this.regional.texture??u.uMap.value
  }
  clear=false
  constructor(renderer:WebGLRenderer,private limited:boolean){
    this.renderer=renderer
    this.sky=new SkyCache(renderer,new ShaderMaterial({
      vertexShader:vertex,fragmentShader:reproject,depthTest:false,depthWrite:false,
      uniforms:SkyCache.uniforms(this.cameraMatrix,this.angle),
    }))
    this.terrain=new Terrain(renderer,limited)
    this.earthshine=new Earthshine(limited)
    this.clouds=new Weather(limited)
    this.aurora=new Aurora(renderer,limited)
    this.field=new CloudField(renderer,limited)
    this.material=new ShaderMaterial({
      vertexShader:vertex,fragmentShader:fragment.replace('// ATMOSPHERE',atmosphere+solarHalo).replace('// CLOUDS',volume+cloudSource).replace('// SEA',seaSource).replace('// AIRGLOW',airglowSource).replace('// RELIEF',reliefSource),
      depthWrite:false,depthTest:false,
      defines:limited?{...limbCorrection,LOW:1}:limbCorrection,
      uniforms:Object.fromEntries(('uCurtain uAurora uAir uCamera uAngle uPosition uSun uMoon uSunRadius uAppSun uBeam uWorldToEarth uWorldToStars uLunarAxes uMap uNight uSky uWind uNoise uLunar uRegion uScenePlace uPages uAtlas uRelief uHeights uSize uMoonRadius uClock uExposure uStarGain uDetailed uMonitor uClear uReflection').split(' ').map(k=>[k,{value:null}])),
    })
    this.field.bind(this.material)
    this.field.bind(this.lightning.mesh.material)
    this.scene.add(this.lightning.mesh)
    this.material.uniforms.uShift={value:this.center}
    this.material.uniforms.uCurtain.value=this.aurora.texture
    const quad=this.screen=new Mesh(new PlaneGeometry(2,2),this.material)
    quad.frustumCulled=false
    quad.renderOrder=-20
  }
  /** Everything this class draws to the canvas, for linking in advance. */
  get parts(){return [this.screen,this.scene,this.sky.mesh]}
  async init(){
    const uniforms=this.material.uniforms
    const detail=turbulence(this.limited),airTable=loadAir()
    const [map,night,sky,noise,moon,air,relief]=await Promise.all([
      loadTexture('day.webp',this.limited),lightField(this.limited),loadTexture('sky.webp',this.limited),
      detail,loadTexture('moon.webp'),airTable,loadRelief(this.limited),this.celestial.init(this.scene),
      this.clouds.init(),detail.then(t=>this.field.init(t)),this.aurora.init(detail,airTable),
    ])
    uniforms.uAir.value=air
    uniforms.uRelief.value=relief
    this.field.relief=relief
    this.lightning.prepare(this.clouds.current.convection,relief)
    uniforms.uLunarAxes.value=this.celestial.axes
    uniforms.uMap.value=map
    uniforms.uNight.value=night.map
    uniforms.uNightGain={value:night.gain}
    uniforms.uSky.value=sky
    uniforms.uNoise.value=noise
    uniforms.uLunar.value=moon
    uniforms.uSize.value=this.terrain.size
    uniforms.uPages.value=this.terrain.table
    this.bindTerrain()
  }
  render(frame:OrbitFrame,camera:PerspectiveCamera,now:number,monitor=false,view?:'live'|'photo'|'window',stream=true){
    this.clouds.refresh()
    const a=Math.tan(camera.fov*Math.PI/360)/camera.zoom
    const u=this.material.uniforms
    if(this.detail&&!monitor&&stream){
      const focus=sightPoint(frame,camera.getWorldDirection(this.look))
      this.terrain.update(focus??frame,now,frame.sun.y<.27)
      this.regional.update(focus,now,a)
    }
    u.uRegion.value=this.regional.texture??u.uMap.value
    u.uScenePlace.value=this.regional.placement
    u.uCamera.value=this.cameraMatrix.setFromMatrix4(camera.matrixWorld)
    u.uAngle.value=this.angle.set(a*camera.aspect,a)
    u.uPosition.value=frame.position
    u.uSun.value=frame.sun
    u.uMoon.value=frame.moon
    u.uMoonRadius.value=frame.moonRadius
    u.uWorldToEarth.value=frame.worldToEarth
    u.uWorldToStars.value=frame.worldToStars
    u.uClock.value=(frame.when*.001)%1000
    u.uClear.value=this.clear
    if(!this.clear)this.field.update(frame,this.clouds)
    u.uWind.value=this.clouds.current.wind
    u.uDetailed.value=this.detail
    u.uMonitor.value=monitor
    const lighting=this.sunlight(frame)
    const night=lighting.night
    u.uSunRadius.value=frame.sunRadius
    u.uAppSun.value=lighting.direction
    // Only the remote video feeds lack a foreground glare pass.
    u.uBeam.value=monitor?lighting.color:this.noGlare
    u.uExposure.value=(.94+night*1.65)*this.exposure
    u.uStarGain.value=(.27+night*2.32)*this.gain
    this.celestial.update(frame,(.41+night*.82)*this.gain,screenRatio(this.renderer))
    const blend=this.aurora.update(frame,now)
    const detail=this.detail?this.terrain.table.version+.5*this.regional.placement.z:0
    if(!monitor)this.earthshine.update(this.renderer,this.screen,camera,frame,now,this.clouds.time,
      detail,view==='photo')
    const paint=(lens:PerspectiveCamera,shift=this.center)=>{
      u.uShift.value=shift
      u.uAurora.value=this.aurora.render(frame,lens,blend)
      this.renderer.render(this.screen,lens)
    }
    if((view==='live'||view==='window')&&!monitor){
      const key=[view,this.detail,this.clear,this.gain,this.exposure,this.weather,this.cloudTime,
        this.aurora.forecast.observation,this.regional.texture?.id].join('/')
      const fade=[this.terrain.table.version,this.regional.placement.z,blend].join('/')
      // A cached image painted over several frames must not mix their
      // lighting. Keep this frame's values and put the current ones back
      // after each band.
      const hold=()=>{
        const layer=Symbol()
        const kept=held.map(name=>u[name].value)
        kept[held.indexOf('uScenePlace')]=this.regional.placement.clone()
        return (lens:PerspectiveCamera,shift:Vector2,angle:Vector2,pose:Matrix3)=>{
          const live=held.map(name=>u[name].value)
          const {uShift,uAngle,uCamera,uAurora}=u
          const current=[uShift.value,uAngle.value,uCamera.value,uAurora.value]
          held.forEach((name,i)=>{u[name].value=kept[i]})
          uShift.value=shift
          uAngle.value=angle
          uCamera.value=pose
          try{
            uAurora.value=this.aurora.render(frame,lens,blend,layer)
            this.material.uniformsNeedUpdate=true
            this.renderer.render(this.screen,lens)
          }finally{
            held.forEach((name,i)=>{u[name].value=live[i]})
            ;[uShift.value,uAngle.value,uCamera.value,uAurora.value]=current
            this.material.uniformsNeedUpdate=true
          }
        }
      }
      this.sky.draw(frame,camera,this.cameraMatrix,this.angle,{key,fade,now},paint,hold)
    }else paint(camera)
    // A cached globe can take several frames to repaint. Project short
    // emissions into the current view, with the same cloud volume.
    this.lightning.update(frame,camera,this.clouds.current.convection,u.uRelief.value,
      this.clear||Math.abs(this.clockRate)>1,monitor,u.uExposure.value)
    this.renderer.render(this.scene,camera)
  }
}
