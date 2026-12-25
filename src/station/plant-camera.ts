import {Box3,CanvasTexture,Color,DirectionalLight,DoubleSide,Group,HemisphereLight,
  Matrix4,Mesh,MeshBasicMaterial,MeshStandardMaterial,PerspectiveCamera,PlaneGeometry,
  Scene,SRGBColorSpace,Vector3,WebGLRenderTarget,type WebGLRenderer} from 'three'
import {plantMaterial} from '../render/plants'
import {instrumentCopy,instrumentShade} from './instrument-scene'
import {chamberView} from './chamber-view'
import type {LabFeed} from './lab-feed'

const modes=['Overhead','Side','Infrared']
const eye=new Vector3(),aim=new Vector3(),axis=new Vector3()

function overlay(){
  const canvas=document.createElement('canvas')
  canvas.width=720;canvas.height=540
  const ctx=canvas.getContext('2d')!
  const texture=new CanvasTexture(canvas)
  texture.colorSpace=SRGBColorSpace
  let prior=''
  function update(time:number,i:number){
    const utc=new Date(time).toISOString().slice(11,19)
    const title='PH-04   '+['TOP   RGB','SIDE   RGB','SIDE   NIR'][i]
    if(prior===utc+title)return
    prior=utc+title
    ctx.clearRect(0,0,720,540)
    ctx.font='bold 22px "IBM Plex Mono", monospace'
    ctx.lineWidth=4
    ctx.fillStyle='#f7f7f3'
    ctx.strokeStyle='#0b100ebd'
    for(const [x,text] of [[23,title],[520,utc+' UTC']] as const){
      ctx.strokeText(text,x,42)
      ctx.fillText(text,x,42)
    }
    ctx.lineWidth=2
    ctx.strokeStyle='#ffffffbc'
    ctx.beginPath()
    for(const x of [-1,1])for(const y of [-1,1]){
      const u=360+x*334,v=278+y*234
      ctx.moveTo(u-19*x,v)
      ctx.lineTo(u,v)
      ctx.lineTo(u,v-16*y)
    }
    ctx.stroke()
    texture.needsUpdate=true
  }
  return {texture,update}
}

// The images share the carrier's meshes, baked light data and timestamp.
// The camera stays on the enclosure while the tray moves toward the crew.
// Near-infrared brightness is illustrative, not a calibrated reflectance.
export class PlantCamera implements LabFeed{
  readonly monitor:Mesh<PlaneGeometry,MeshBasicMaterial>
  readonly label='Change camera'
  private caption=overlay()
  private scene=new Scene()
  private housing?:Group
  private camera=new PerspectiveCamera(91,4/3,.002,.984)
  private image:WebGLRenderTarget
  private optics=new Matrix4()
  private position
  private crop
  private clock={value:0}
  private selection=0
  private last=-Infinity
  private ir={value:0}
  constructor(private group:Group,private limited:boolean){
    const carrier=group.getObjectByName('PH-04 carrier')
    if(!carrier)throw Error('Plant carrier missing')
    this.position=carrier
    carrier.updateWorldMatrix(true,false)
    this.optics.copy(carrier.matrixWorld).multiply(new Matrix4().makeRotationY(Math.PI/2))
    const crop=this.crop=instrumentCopy(carrier)
    crop.matrixAutoUpdate=false
    crop.traverse(mesh=>{
      if(!(mesh instanceof Mesh))return
      const source=mesh.material as MeshStandardMaterial
      const plant=source.name==='leaf'||source.name==='fruit'
      const mat=plant?plantMaterial(source.name==='leaf',this.clock,limited):
        new MeshStandardMaterial({vertexColors:true,side:DoubleSide,map:source.map,roughness:.65})
      const setup=mat.onBeforeCompile.bind(mat)
      const key=mat.customProgramCacheKey()
      const factor=source.name==='leaf'?3.74:source.name==='fruit'?1.38:1
      mat.customProgramCacheKey=()=>key+' plant monitor '+factor
      mat.onBeforeCompile=(shader,renderer)=>{
        setup(shader,renderer)
        shader.uniforms.infrared=this.ir
        shader.fragmentShader='uniform float infrared;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
          float response=dot(outgoingLight,vec3(.31,.57,.12))*${factor.toFixed(3)};
          outgoingLight=mix(outgoingLight,vec3(response),infrared);
          #include <opaque_fragment>
        `)
      }
      if(mesh.geometry.hasAttribute('_irradiance'))instrumentShade(mat)
      mesh.material=mat
    })
    const lamp=new DirectionalLight(0xfffafa,5.87)
    lamp.position.set(.16,.92,-.285).transformDirection(this.optics)
    const fill=new HemisphereLight(0xfff1fa,0xf3f3ee,4.97)
    fill.position.set(0,1,0).transformDirection(this.optics)
    this.scene.add(crop,lamp,fill)
    this.image=new WebGLRenderTarget(limited?352:720,limited?264:540,{samples:limited?0:2})
    const mat=new MeshBasicMaterial({map:this.image.texture})
    mat.customProgramCacheKey=()=>'APH video'
    mat.onBeforeCompile=shader=>{
      shader.uniforms.stamp={value:this.caption.texture}
      shader.uniforms.monochrome=this.ir
      shader.fragmentShader='uniform sampler2D stamp; uniform float monochrome;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 pos=vMapUv-.5;
        float radius=dot(pos,pos);
        vec2 lens=.5+pos*(.921+.16*radius);
        vec3 view=texture2D(map,lens).rgb*(1.-.77*radius)+.008;
        view=mix(view,vec3(dot(view,vec3(.32,.58,.1))),monochrome);
        vec4 legend=texture2D(stamp,vMapUv);
        diffuseColor.rgb=mix(view,legend.rgb,legend.a)*diffuse;
      `)
    }
    this.monitor=new Mesh(new PlaneGeometry(),mat)
    this.monitor.name='Plant Habitat'
  }
  next(){
    this.selection=(this.selection+1)%modes.length
    this.last=-Infinity
    return modes[this.selection]
  }
  private enclosure(){
    if(!this.housing?.parent&&this.group.children[0].userData.id){
      this.housing=chamberView(this.group.children[0],this.optics,
        new Box3(new Vector3(-.264,-.083,-.267),new Vector3(.264,.471,.262)))
      this.scene.add(this.housing)
    }
  }
  get views(){
    this.enclosure()
    return [{scene:this.scene,target:this.image}]
  }
  update(renderer:WebGLRenderer,_eye:Vector3,visible:boolean,time:number,now:number,fast:boolean){
    if(!visible||now-this.last<(this.limited||fast?364:139))return
    this.last=now
    this.clock.value=now*.001
    const {selection,camera}=this
    this.ir.value=Number(selection===2)
    this.scene.background=selection===0?background:back
    this.enclosure()
    this.caption.update(time,selection)
    this.crop.matrix.copy(this.position.matrixWorld)
    this.crop.matrixWorldNeedsUpdate=true
    if(selection===0){
      eye.set(0,.428,0)
      aim.set(0,.146,0)
      axis.set(0,0,-1)
      camera.fov=89
    }else{
      eye.set(0,selection===2?.202:.28,-.206)
      aim.set(0,.166,.041)
      axis.set(0,1,0)
      camera.fov=111
    }
    camera.position.copy(eye.applyMatrix4(this.optics))
    camera.up.copy(axis.transformDirection(this.optics))
    camera.lookAt(aim.applyMatrix4(this.optics))
    camera.updateProjectionMatrix()
    const old=renderer.getRenderTarget()
    try{
      renderer.setRenderTarget(this.image)
      renderer.clear()
      renderer.render(this.scene,camera)
    }finally{
      renderer.setRenderTarget(old)
    }
  }
}
const background=new Color(0x585958),back=new Color(0x323232)
