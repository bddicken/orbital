import {
  CanvasTexture,Color,DoubleSide,Group,LatheGeometry,Mesh,MeshBasicMaterial,OrthographicCamera,
  PlaneGeometry,Scene,ShaderMaterial,SphereGeometry,SRGBColorSpace,Vector2,Vector3,
  WebGLRenderTarget,type WebGLRenderer,
} from 'three'
import type {LabFeed} from './lab-feed'

// Approximate properties of molten Al₂O₃ near the melting point.
// The l=2 Rayleigh–Lamb mode of a free drop, in SI units. A short
// resonant drive ends 45 ms into the replay, leaving a free decay.
const radius=.001,rho=2930,surfaceTension=.632,viscosity=.030
const omegaSquared=8*surfaceTension/(rho*radius**3)
export const damping=rho*radius**2/(5*viscosity)
const omega=Math.sqrt(omegaSquared-1/damping**2)
export const frequency=omega/(2*Math.PI)
const period=.15,drive=.045,slowness=100
export function drop(seconds:number){
  const t=(seconds/slowness)%period
  const envelope=t<drive?1-Math.exp(-t/damping):
    (1-Math.exp(-drive/damping))*Math.exp(-(t-drive)/damping)
  const elongation=.11*envelope*Math.sin(omega*t)
  // An axisymmetric ellipsoid is a convenient small-deformation
  // approximation. Enforce constant volume throughout the pulse.
  const vertical=1+elongation,lateral=1/Math.sqrt(vertical)
  return {t,envelope,vertical,lateral}
}

const electrodeVertex=`
  varying vec3 p;
  varying vec3 n;
  varying vec2 machine;
  void main(){
    p=(modelMatrix*vec4(position,1.)).xyz;
    n=mat3(modelMatrix)*normal;
    machine=vec2(position.y,length(position.xz));
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`
const electrodeFragment=`
  varying vec3 p;
  varying vec3 n;
  varying vec2 machine;
  void main(){
    vec3 normal=normalize(n);
    vec3 outwards=normalize(p);
    vec3 eye=normalize(cameraPosition-p);
    if(dot(eye,normal)<0.)normal=-normal;
    float level=max(0.,-dot(normal,outwards));
    float falloff=25./dot(p,p);
    float hot=pow(max(0.,dot(reflect(outwards,normal),eye)),12.);
    float lathe=1.+.055*sin(72.*(machine.y+machine.x));
    vec3 metal=mix(vec3(.091,.025,.018),vec3(.718,.224,.121),level);
    vec3 tint=metal*falloff*lathe+vec3(1.,.56,.31)*hot*falloff;
    tint+=vec3(.069,.031,.024)*pow(1.-abs(dot(normal,eye)),2.);
    gl_FragColor=vec4(tint,1.);
    #include <colorspace_fragment>
  }`
function electrodes(){
  const fixture=new Group()
  const profile=[
    [0,5.77],[1.06,5.77],[1.173,5.51],[1.173,5.18],[1.34,5.03],[3.026,5.03],
    [3.26,5.18],[3.26,5.436],[3.11,5.46],[3.11,5.62],[3.28,5.67],
    [3.28,6.32],[2.99,6.56],[2.41,6.7],[2.2,6.71],[2.2,9.36],[2.53,9.4],[2.53,9.95],
  ].map(([x,y])=>new Vector2(x,y))
  const geo=new LatheGeometry(profile,42)
  const mat=new ShaderMaterial({vertexShader:electrodeVertex,fragmentShader:electrodeFragment,side:DoubleSide})
  for(let i=0;i<3;i++)for(const s of [-1,1]){
    const axis=new Vector3().setComponent(i,s)
    const pole=new Mesh(geo,mat)
    pole.quaternion.setFromUnitVectors(new Vector3(0,1,0),axis)
    fixture.add(pole)
  }
  return fixture
}

const modes=['Chamber','Pyrometer','Ultraviolet']
const aspect=1.66
function instrument(){
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=462
  const g=canvas.getContext('2d')!
  const map=new CanvasTexture(canvas)
  map.colorSpace=SRGBColorSpace
  let previous=-1
  function stamp(index:number){
    if(index===previous)return
    previous=index
    g.clearRect(0,0,768,462)
    g.font='bold 21px "IBM Plex Mono", monospace'
    g.fillStyle='rgba(7,11,18,.84)'
    g.fillRect(0,0,768,43)
    g.fillRect(0,400,768,62)
    g.fillStyle='#e3e6de'
    g.fillText('ELF   /   '+modes[index].toUpperCase(),23,29)
    g.fillText('REPLAY  1 / 100',557,29)
    g.fillStyle='#8ed7ef'
    g.fillText('Al₂O₃',22,438)
    g.fillStyle='#eeeade'
    g.fillText(index===1?'2327 K':index===2?'2.0 mm':Math.round(frequency)+' Hz',129,438)
    g.lineWidth=1
    g.strokeStyle='rgba(176,212,242,.27)'
    g.beginPath()
    for(let i=0;i<=15;i++){
      const x=259+30*i
      g.moveTo(x,408);g.lineTo(x,452)
    }
    g.moveTo(259,430);g.lineTo(709,430);g.stroke()
    g.font='14px "IBM Plex Mono", monospace'
    g.fillText('ms',724,435)
    g.strokeStyle='#87d8c6'
    g.lineWidth=1.75
    g.beginPath()
    for(let i=0;i<=900;i++){
      const d=drop(15*i/900)
      g.lineTo(259+.5*i,430-(d.vertical-1)*210)
    }
    g.stroke()
    if(index===1){
      g.beginPath()
      g.roundRect(366,214,36,34,6)
      g.strokeStyle='#1c120c';g.lineWidth=4;g.stroke()
    }
    map.needsUpdate=true
  }
  return {map,stamp}
}

const process=`
  // Look down the emissive chamber, through the pyrometer, or at
  // the UV backlit contour. The paths share the same moving mesh.
  vec2 lens=vMapUv-.5;
  vec2 xy=lens*vec2(1.66,1.);
  float d=length(xy);
  vec3 sampleColor=texture2D(map,vMapUv).rgb;
  vec3 instrumentColor;
  if(mode==0){
    float ghost=exp(-120.*abs(d-.438));
    float crossLight=exp(-abs(xy.y+.266*xy.x)*32.);
    float transmission=1.+.06*sin((xy.y-.22*xy.x)*510.);
    instrumentColor=(sampleColor*vec3(.89,.71,.775)+vec3(.036,.009,.021))*transmission;
    instrumentColor+=vec3(1.,.636,.531)*(.81*exp(-max(0.,d-.062)*23.)+.115*exp(-d*4.)+.039*crossLight);
    instrumentColor+=vec3(.274,.129,.119)*ghost*.451;
  }else if(mode==1){
    vec3 glow=vec3(1.,.321,.032);
    instrumentColor=vec3(.009,.006,.003)+glow*(1.991*exp(-max(d-.252,0.)*14.)+.22*exp(-d*4.3));
    instrumentColor+=sampleColor*.988;
  }else{
    float edge=1.-smoothstep(.281,.637,d);
    instrumentColor=mix(vec3(.004,.008,.012),vec3(.846,.877,.936)*edge,sampleColor.r);
    instrumentColor+=vec3(.057,.063,.066)*pow(clamp(.47+xy.y,0.,1.),3.);
  }
  float vignette=1.-smoothstep(.371,.826,d);
  float grain=fract(52.982*fract(dot(floor(vMapUv*vec2(768.,462.)),vec2(.06711,.00583))+progress));
  instrumentColor*=vignette*(.968+.061*grain);
  vec4 overlay=texture2D(readout,vMapUv);
  instrumentColor=mix(instrumentColor,overlay.rgb,overlay.a);
  vec2 cursor=abs(vMapUv*vec2(768.,462.)-vec2(259.+450.*progress,31.));
  if(cursor.x<1.8&&cursor.y<23.)instrumentColor=vec3(1.,.72,.33);
  diffuseColor.rgb=instrumentColor*diffuse;
`

export class Furnace implements LabFeed{
  get views(){return [{scene:this.scene,target:this.target}]}
  private scene=new Scene()
  private chamber=electrodes()
  private bead=new Mesh(new SphereGeometry(1,66,42),new MeshBasicMaterial())
  private camera=new OrthographicCamera(-aspect,aspect,1,-1,.5,85)
  private mode={value:0}
  private progress={value:0}
  private target:WebGLRenderTarget
  private refresh=-Infinity
  private instrument=instrument()
  readonly monitor:Mesh<PlaneGeometry,MeshBasicMaterial>
  readonly label='Change view'
  constructor(private limited:boolean){
    const target=this.target=new WebGLRenderTarget(limited?384:768,limited?231:462,{samples:limited?0:2})
    const mat=new MeshBasicMaterial({map:target.texture})
    mat.customProgramCacheKey=()=>'levitation-furnace'
    mat.onBeforeCompile=shader=>{
      shader.uniforms.readout={value:this.instrument.map}
      shader.uniforms.mode=this.mode
      shader.uniforms.progress=this.progress
      shader.fragmentShader=`uniform int mode;
        uniform float progress;
        uniform sampler2D readout;
      `+shader.fragmentShader.replace('#include <map_fragment>',process)
    }
    this.monitor=new Mesh(new PlaneGeometry(),mat)
    this.monitor.name='Electrostatic furnace'
    this.scene.add(this.chamber,this.bead)
    this.select(0)
  }
  private select(index:number){
    this.mode.value=index
    this.instrument.stamp(index)
    this.scene.background=new Color(index===2?0xffffff:0x10090b)
    this.bead.material.color.setHex(index===2?0x06080b:0xfffcf5)
    this.chamber.visible=index===0
    const camera=this.camera
    if(!index)camera.position.set(22,20,22)
    else camera.position.set(0,0,40)
    camera.zoom=1/[7.7,1.683,1.767][index]
    camera.lookAt(0,0,0)
    camera.updateProjectionMatrix()
    this.refresh=-Infinity
  }
  next(){
    this.select((this.mode.value+1)%3)
    return modes[this.mode.value]
  }
  update(renderer:WebGLRenderer,_eye:Vector3,visible:boolean,_time:number,now:number,fast:boolean){
    if(!visible||now-this.refresh<(fast||this.limited?94:38))return
    const motion=drop(now*.001)
    this.progress.value=motion.t/period
    this.bead.scale.set(motion.lateral,motion.vertical,motion.lateral)
    const old=renderer.getRenderTarget()
    const clear=renderer.autoClear
    try{
      renderer.autoClear=true
      renderer.setRenderTarget(this.target)
      renderer.render(this.scene,this.camera)
      this.refresh=now
    }finally{
      renderer.setRenderTarget(old)
      renderer.autoClear=clear
    }
  }
}
