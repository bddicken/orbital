import {instrumentCopy,instrumentShade} from './instrument-scene'
import {
  CanvasTexture,Color,DirectionalLight,DoubleSide,HemisphereLight,Mesh,MeshBasicMaterial,MeshLambertMaterial,
  MeshStandardMaterial,OrthographicCamera,PerspectiveCamera,PlaneGeometry,Scene,SRGBColorSpace,Vector3,
  WebGLRenderTarget,type Group,type WebGLRenderer,
} from 'three'
import type {LabFeed} from './lab-feed'
import type {XYZ} from './layout'

type Shot={name:string;eye:XYZ;at:XYZ;span:number;aperture:number;bar:number}
const presets:Shot[]=[
  {name:'Overview',eye:[.014,.02,.106],at:[0,-.005,0],span:.092,aperture:.0015,bar:10},
  {name:'Blossom',eye:[-.0043,.014,.034],at:[.00012,.00052,.00061],span:.0094,aperture:.00099,bar:1},
  {name:'Canopy',eye:[-.059,.048,.046],at:[-.01,-.001,-.003],span:.055,aperture:.0017,bar:5},
]
const ratio=.268/.183
const point=new Vector3()

function reticle(){
  const canvas=document.createElement('canvas')
  canvas.width=880;canvas.height=600
  const g=canvas.getContext('2d')!
  const texture=new CanvasTexture(canvas)
  texture.colorSpace=SRGBColorSpace
  function paint({bar,span}:Shot){
    const w=canvas.width*.001*bar/span
    g.clearRect(0,0,880,600)
    g.lineCap='round'
    g.font='bold 24px "IBM Plex Mono", monospace'
    g.beginPath()
    g.moveTo(48,539);g.lineTo(48,554);g.lineTo(48+w,554);g.lineTo(48+w,539)
    g.strokeStyle='rgba(0,0,0,.69)'
    g.lineWidth=8;g.stroke()
    g.lineWidth=4;g.strokeStyle='#f0f0ec';g.stroke()
    g.fillStyle='#f0f0ec';g.textBaseline='middle'
    g.strokeStyle='rgba(0,0,0,.71)';g.lineWidth=5
    g.strokeText(bar+' mm',w+62,547);g.fillText(bar+' mm',w+62,547)
    texture.needsUpdate=true
  }
  return {texture,paint}
}

// The render uses the drawer's geometry buffers and its baked vertex
// colours, including the small flowers visible through the glazing.
// A separate, fixed light rig stands in for the microscope illuminator.
function optics(group:Group){
  const drawer=group.getObjectByName('Clean bench')
  if(!drawer)throw Error('Missing clean bench')
  const duplicate=instrumentCopy(drawer)
  duplicate.position.set(0,0,0)
  duplicate.rotation.set(0,Math.PI/2,0)
  const scene=new Scene()
  const fill=new HemisphereLight(0xf9fafb,0xe6cdaf,4.41)
  const key=new DirectionalLight(0xfff9ee,9.312)
  key.position.set(-.117,.173,.158)
  scene.add(duplicate,fill,key)
  scene.background=new Color(0x272c2a)
  duplicate.traverse(o=>{
    if(!(o instanceof Mesh))return
    const source=o.material as MeshStandardMaterial
    o.material=new MeshLambertMaterial({
      vertexColors:true,side:DoubleSide,map:source.map,transparent:source.transparent,
      opacity:source.opacity,depthWrite:source.depthWrite,
    })
    if(o.geometry.hasAttribute('_irradiance'))instrumentShade(o.material)
  })
  return {drawer,scene}
}

// Accumulate a few rays across a finite lens, one per visible frame.
// Off-axis subfrusta leave the measured plane sharp while the rest of
// the view falls out of focus. No camera work once the image settles.
export class BenchCamera implements LabFeed{
  get views(){return [{scene:this.scene,target:this.lens},{scene:this.develop,target:this.image}]}
  private sample=new PerspectiveCamera(35,ratio,.0011,.36)
  private stamp=reticle()
  private scene:Scene
  private slide
  private frame=new OrthographicCamera(-1,1,1,-1,0,2)
  private lens:WebGLRenderTarget
  private image:WebGLRenderTarget
  private develop:Mesh<PlaneGeometry,MeshBasicMaterial>
  private selection=0
  private count=0
  private position=Infinity
  readonly monitor:Mesh<PlaneGeometry,MeshBasicMaterial>
  readonly label='Change lens'
  constructor(group:Group,private limited:boolean){
    const {scene,drawer}=optics(group)
    this.scene=scene
    this.slide=drawer
    const h=limited?261:536,w=Math.round(h*ratio)
    this.lens=new WebGLRenderTarget(w,h,{samples:limited?0:2})
    this.image=new WebGLRenderTarget(w,h,{depthBuffer:false})
    this.develop=new Mesh(new PlaneGeometry(2,2),
      new MeshBasicMaterial({map:this.lens.texture,transparent:true,depthWrite:false,depthTest:false}))
    this.frame.position.z=1
    const mat=new MeshBasicMaterial({map:this.image.texture})
    mat.customProgramCacheKey=()=>'clean bench camera'
    mat.onBeforeCompile=shader=>{
      shader.uniforms.reticle={value:this.stamp.texture}
      shader.fragmentShader='uniform sampler2D reticle;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 q=vMapUv-.5;
        vec3 view=texture2D(map,vMapUv).rgb*(1.-.77*dot(q,q))+.006;
        vec4 overlay=texture2D(reticle,vMapUv);
        diffuseColor.rgb=mix(view,overlay.rgb,overlay.a)*diffuse;`)
    }
    this.monitor=new Mesh(new PlaneGeometry(),mat)
    this.monitor.name='Clean Bench'
  }
  next(){
    this.selection=(this.selection+1)%presets.length
    this.count=0
    return presets[this.selection].name
  }
  update(renderer:WebGLRenderer,_eye:Vector3,visible:boolean,_time:number,_now:number,fast:boolean){
    if(!visible)return
    const max=fast||this.limited?4:25
    if(this.position!==this.slide.position.x){
      this.position=this.slide.position.x
      this.count=0
    }
    if(this.count>=max)return
    const shot=presets[this.selection]
    const {span}=shot,camera=this.sample
    if(!this.count)this.stamp.paint(shot)
    const h=span/ratio,d=camera.position.fromArray(shot.eye).distanceTo(point.fromArray(shot.at))
    camera.lookAt(point)
    const turn=this.count*2.39996323
    const r=shot.aperture*Math.sqrt(this.count/(max-1))
    const x=r*Math.cos(turn),y=r*Math.sin(turn)
    camera.translateX(x);camera.translateY(y)
    camera.fov=Math.atan(h*.5/d)*360/Math.PI
    camera.setViewOffset(span,h,-x,y,span,h)
    const was=renderer.getRenderTarget(),clear=renderer.autoClear
    try{
      renderer.autoClear=true
      renderer.setRenderTarget(this.lens)
      renderer.render(this.scene,camera)
      renderer.setRenderTarget(this.image)
      renderer.autoClear=false
      this.develop.material.opacity=1/(this.count+1)
      renderer.render(this.develop,this.frame)
      this.count++
    }finally{
      renderer.autoClear=clear
      renderer.setRenderTarget(was)
    }
  }
}
