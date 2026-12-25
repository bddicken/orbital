import {
  CanvasTexture,Mesh,MeshBasicMaterial,PlaneGeometry,SRGBColorSpace,Vector3,WebGLRenderTarget,
  type Group,type WebGLRenderer,
} from 'three'
import type {LabFeed} from '../lab-feed'
import {Tank,type TankAnchor} from './tank'

const point=new Vector3()
function stamp(){
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=462
  const ctx=canvas.getContext('2d')!
  const texture=new CanvasTexture(canvas)
  texture.colorSpace=SRGBColorSpace
  let prior=''
  function paint(time:number,id:number){
    const now=new Date(time).toISOString().slice(11,19).replaceAll(':','')
    const label=now+'   AQUARIUM'+(id+1)
    if(prior===label)return
    prior=label
    ctx.clearRect(0,0,768,462)
    ctx.lineWidth=4.2;ctx.strokeStyle='rgba(7,10,13,.83)'
    ctx.fillStyle='#f8fbf5';ctx.font='bold 26px "IBM Plex Mono", monospace'
    ctx.strokeText(label,32,44);ctx.fillText(label,32,44)
    ctx.lineWidth=3;ctx.strokeStyle='#f8fbf5'
    ctx.beginPath()
    // 10 mm in the focal plane at the tank centre.
    ctx.moveTo(35,423);ctx.lineTo(35,431);ctx.lineTo(87,431);ctx.lineTo(87,423)
    ctx.stroke()
    ctx.font='bold 15px "IBM Plex Mono", monospace'
    ctx.fillText('10 mm',98,432)
    texture.needsUpdate=true
  }
  return {texture,paint}
}

export class Habitat implements LabFeed{
  get views(){return this.tanks.map(tank=>({scene:tank.root,target:this.target}))}
  readonly label='Switch tank'
  readonly tanks:Tank[]
  private osd=stamp()
  private last=-Infinity
  private refresh=-Infinity
  private channel=0
  private target:WebGLRenderTarget
  readonly monitor:Mesh<PlaneGeometry,MeshBasicMaterial>
  constructor(private group:Group,anchors:TankAnchor[],private limited:boolean){
    this.tanks=anchors.map((a,i)=>new Tank(group,a,i))
    const target=this.target=new WebGLRenderTarget(limited?384:768,limited?231:462,{samples:limited?0:2})
    const mat=new MeshBasicMaterial({map:target.texture})
    mat.customProgramCacheKey=()=>'aqh-camera'
    mat.onBeforeCompile=shader=>{
      shader.uniforms.stamp={value:this.osd.texture}
      shader.fragmentShader='uniform sampler2D stamp;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 uv=vMapUv-.5;
        float f=dot(uv,uv);
        float scan=1.-.037*(1.-smoothstep(.001,.005,fwidth(uv.y)))*cos(uv.y*1445.);
        vec3 video=texture2D(map,uv*(1.+.072*f)+.5).rgb;
        video=(video*vec3(.895,.91,.917)+vec3(.003,.006,.008))*(1.-.96*f)*scan;
        vec4 label=texture2D(stamp,vMapUv);
        diffuseColor.rgb=mix(video,label.rgb,label.a)*diffuse;`)
    }
    const plane=this.monitor=new Mesh(new PlaneGeometry(),mat)
    plane.name='Aquatic Habitat'
  }
  next(){
    this.channel=(this.channel+1)%this.tanks.length
    this.refresh=-Infinity
    return 'Tank '+(this.channel+1)
  }
  update(renderer:WebGLRenderer,eye:Vector3,visible:boolean,time:number,now:number,fast:boolean){
    if(!this.group.visible)return
    if(!visible&&point.setFromMatrixPosition(this.tanks[0].root.matrixWorld).distanceToSquared(eye)>10)return
    const dt=Number.isFinite(this.last)?(now-this.last)/1000:0
    for(const tank of this.tanks)tank.school.tick(dt)
    this.last=now
    if(!visible||now-this.refresh<(fast||this.limited?103:37))return
    const tank=this.tanks[this.channel]
    const old=renderer.getRenderTarget()
    try{
      this.osd.paint(time,this.channel)
      renderer.setRenderTarget(this.target)
      renderer.clear()
      renderer.render(tank.root,tank.aim())
      this.refresh=now
    }finally{renderer.setRenderTarget(old)}
  }
}
