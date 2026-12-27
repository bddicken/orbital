import {cabinTexture} from './cabin-texture'
import {
  Color,CubeCamera,DoubleSide,HalfFloatType,LinearMipmapLinearFilter,Mesh,ShaderMaterial,type Texture,
  UnsignedByteType,WebGLCoordinateSystem,WebGLCubeRenderTarget,
  type Camera,type WebGLRenderer,
} from 'three'
import {modules,type RoomId} from '../station/layout'
import {Sightlines} from '../station/sightlines'
import {openingArc,shutterIndices,type Shutters} from '../station/cupola'
import type {Interior} from '../station/interior'
import type {OrbitFrame} from '../orbit'
import {stationSun} from './solar'
import fragmentShader from './panes.frag?raw'

const vertexShader=`
  varying vec3 vPanePosition;
  varying vec3 vFacing;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    vPanePosition=p.xyz;
    vFacing=normalize(mat3(modelMatrix)*normal);
    gl_Position=projectionMatrix*viewMatrix*p;
  }
`
const clear=new Color()

/** Only the local cabin is reflected. The weather, terrain and station
 * outside the windows are rendered once, through the actual apertures. */
export class Panes {
  private probe:WebGLCubeRenderTarget
  private cube:CubeCamera
  private faces:ReadonlySet<RoomId>[]
  private surface:Mesh
  private plain:Mesh['material']
  private gain={value:1}
  private light={value:new Color()}
  private solar={value:new Color()}
  private gaps=new Float32Array(7)
  private last=Number.NEGATIVE_INFINITY
  private face=0
  private burst=0
  private priorLamp=-10
  private priorSun=-10
  private priorAngle=-10
  readonly optics:Mesh
  constructor(renderer:WebGLRenderer,private interior:Interior,private limited:boolean){
    const dome=interior.cabins.get('cupola')!
    const skin=dome.children[0].children.find(child=>child instanceof Mesh&&child.material.transparent) as Mesh
    this.surface=skin
    this.plain=skin.material
    this.probe=new WebGLCubeRenderTarget(limited?176:336,{
      type:renderer.extensions.has('EXT_color_buffer_float')?HalfFloatType:UnsignedByteType,
      generateMipmaps:true,minFilter:LinearMipmapLinearFilter,
    })
    this.probe.texture.name='Cupola reflections'
    this.cube=new CubeCamera(.035,6,this.probe)
    this.cube.coordinateSystem=WebGLCoordinateSystem
    this.cube.updateCoordinateSystem()
    this.cube.position.copy(modules.cupola.world(0,0,-.112))
    this.cube.updateMatrixWorld(true)
    // The probe is fixed to the dome. Calculate which hatches each face
    // can see once, independently of where the player is looking.
    const sight=new Sightlines()
    this.faces=this.cube.children.map(eye=>new Set(sight.update(modules.cupola,eye as Camera)))
    const film={value:null as Texture|null}
    void cabinTexture('./interior/pane.webp',true).then(texture=>{
      texture.anisotropy=limited?2:6
      film.value=texture
    }).catch(()=>{})
    const material=new ShaderMaterial({
      name:'Cupola optics',vertexShader,fragmentShader,
      uniforms:{
        uOrigin:{value:modules.cupola.center},
        uSun:this.solar,uLight:this.light,uCabinLux:this.gain,
        uInside:{value:this.probe.texture},uTransmission:{value:this.gaps},uFilm:film,
      },
      transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
    })
    // The glass may arrive before the cabin behind it. Compile it with
    // the Cupola and keep the clear surface until the first probe is ready.
    this.optics=new Mesh(skin.geometry,material)
  }
  reset(){this.last=-Infinity}
  cover(){
    this.surface.material=this.plain
    this.reset()
  }
  update(renderer:WebGLRenderer,frame:OrbitFrame,shutters:Shutters,now:number,moving:boolean,force:boolean){
    const sun=stationSun(frame)
    this.solar.value.setRGB(sun.direction.x,sun.direction.y,sun.direction.z)
    this.light.value.copy(sun.color)
    this.gain.value=.031+this.interior.lighting.output
    const direct=this.interior.lighting.paneSun
    let angle=0
    for(const i of shutterIndices){
      const aperture=1-Math.max(0,Math.cos(shutters.open[i]*openingArc))
      // The moving cover and station can keep the glass itself out of
      // direct sunlight even when the lid is completely open.
      this.gaps[i]=direct?direct[i]:aperture
      angle+=aperture*(1+i*.01)
    }
    const elapsed=now-this.last
    if(Math.abs(this.gain.value-this.priorLamp)>.063||Math.abs(angle-this.priorAngle)>.39||
      Math.abs(frame.sun.y-this.priorSun)>.085){
      this.burst=6
      this.priorLamp=this.gain.value
      this.priorSun=frame.sun.y
      this.priorAngle=angle
    }
    if(!force&&elapsed<(this.limited?1.9:1)*(moving?56:this.burst>0?44:568))return
    const old=renderer.getRenderTarget()
    const face=renderer.getActiveCubeFace()
    const level=renderer.getActiveMipmapLevel()
    const alpha=renderer.getClearAlpha()
    renderer.getClearColor(clear)
    const count=this.last===-Infinity||force||elapsed>5900?6:1
    this.last=now
    this.burst=Math.max(0,this.burst-count)
    try{
      this.surface.visible=false
      renderer.setClearColor(0,0)
      for(let i=0;i<count;i++){
        this.probe.texture.generateMipmaps=i===count-1
        renderer.setRenderTarget(this.probe,this.face)
        renderer.clear()
        this.interior.showCabins(this.faces[this.face])
        renderer.render(this.interior.scene,this.cube.children[this.face] as Camera)
        this.face=(this.face+1)%6
      }
      this.surface.material=this.optics.material
    }finally{
      this.surface.visible=true
      this.interior.showCabins(this.interior.sightlines.visible)
      this.probe.texture.generateMipmaps=true
      renderer.setRenderTarget(old,face,level)
      renderer.setClearColor(clear,alpha)
    }
  }
}
