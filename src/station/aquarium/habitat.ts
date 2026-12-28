import {
  CanvasTexture,Mesh,MeshBasicMaterial,PlaneGeometry,SRGBColorSpace,Vector3,WebGLRenderTarget,
  type Group,type WebGLRenderer,
} from 'three'
import type {LabFeed} from '../lab-feed'
import {sensor,Tank,type TankAnchor} from './tank'

const point=new Vector3()
function stamp(){
  const canvas=document.createElement('canvas')
  canvas.width=sensor.width;canvas.height=sensor.height
  const ctx=canvas.getContext('2d')!
  const texture=new CanvasTexture(canvas)
  texture.colorSpace=SRGBColorSpace
  let minute=-Infinity,channel=-1
  function paint(time:number,id:number){
    const tick=Math.floor(time/60000)
    if(tick===minute&&channel===id)return
    minute=tick
    channel=id
    const date=new Date(time).toISOString()
    const now=date.slice(5,7)+date.slice(8,10)+date.slice(11,13)+date.slice(14,16)
    const label=now+'  AQUARIUM'+(id+1)
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.lineWidth=4.1;ctx.strokeStyle='rgba(7,10,13,.83)'
    ctx.fillStyle='#f8fbf5';ctx.font='bold 31px "IBM Plex Mono", monospace'
    ctx.strokeText(label,67,67);ctx.fillText(label,67,67)
    ctx.lineWidth=3;ctx.strokeStyle='#f8fbf5'
    ctx.beginPath()
    // 10 mm in the focal plane at the tank centre.
    const end=53+sensor.scale
    ctx.moveTo(53,426);ctx.lineTo(53,434);ctx.lineTo(end,434);ctx.lineTo(end,426)
    ctx.stroke()
    ctx.font='bold 15px "IBM Plex Mono", monospace'
    ctx.fillText('10 mm',end+11,435)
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
    const scale=limited?.5:1
    const target=this.target=new WebGLRenderTarget(sensor.width*scale,sensor.height*scale,{samples:limited?0:2})
    const mat=new MeshBasicMaterial({map:target.texture})
    mat.customProgramCacheKey=()=>'aqh-camera'
    mat.onBeforeCompile=shader=>{
      shader.uniforms.screenRatio={value:this.monitor.scale.x/this.monitor.scale.y*sensor.height/sensor.width}
      shader.uniforms.stamp={value:this.osd.texture}
      shader.fragmentShader='uniform sampler2D stamp;\nuniform float screenRatio;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        // Keep circles round on the wider workbench screen. Apply
        // lens falloff and barrel distortion before the camera stamp.
        vec2 uv=(vMapUv-.5)*vec2(screenRatio,1.);
        float f=dot(uv,uv);
        float scan=1.-.041*(1.-smoothstep(.001,.005,fwidth(uv.y)))*cos(uv.y*1508.);
        vec2 sampleAt=uv*(1.+.17*f*(1.-3.5*f))+.5;
        vec3 video=texture2D(map,sampleAt).rgb;
        float corners=smoothstep(.295,.441,f);
        float area=1.-smoothstep(.497,.501,max(abs(uv.x),abs(uv.y)));
        float flare=exp(-.13*abs(uv.x*29.+4.)-.27*abs(uv.y*30.-14.));
        video=(video*vec3(.95,.94,.89)+vec3(.0014,.0015,.0017)+.059*flare)*(1.-.97*f)*scan;
        vec4 label=texture2D(stamp,uv+.5);
        diffuseColor.rgb=mix(vec3(.0018),mix(video,label.rgb,label.a),area*(1.-corners))*diffuse;`)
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
