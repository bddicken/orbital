import {screenHeight} from '../../render/display-size'
import {
  AdditiveBlending,BufferGeometry,CanvasTexture,DataTexture,DynamicDrawUsage,Float32BufferAttribute,
  LinearFilter,Mesh,MeshBasicMaterial,OrthographicCamera,PlaneGeometry,Points,RedFormat,Scene,
  ShaderMaterial,SRGBColorSpace,UnsignedByteType,Vector2,WebGLRenderTarget,
  Vector3,type Group,type WebGLRenderer,
} from 'three'
import type {LabFeed} from '../lab-feed'
import {FlowPaths} from './paths'
import {backdropFragment,backdropVertex,particleFragment,particleVertex} from './optics'
import cell from './cell.json'

const views=['Overview','Tracers','Infrared']
const replay=4
const point=new Vector2(),cellSite=new Vector3()

function legend(){
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=576
  const g=canvas.getContext('2d')!
  const texture=new CanvasTexture(canvas)
  texture.colorSpace=SRGBColorSpace
  function paint(index:number,ready:boolean){
    g.clearRect(0,0,768,576)
    g.font='bold 24px "IBM Plex Mono", monospace'
    g.textAlign='left'
    g.lineWidth=4;g.lineJoin='round'
    g.strokeStyle='rgba(0,0,0,.6)';g.fillStyle='#ebefee'
    const text=(s:string,x:number,y:number)=>{
      g.strokeText(s,x,y)
      g.fillText(s,x,y)
    }
    if(index!==2){
      text('FPEF  /  '+(index?'3D-1':'2D'),31,48)
      text(ready?'SIM ×'+replay:'STBY',628,48)
    }else{
      text('IR',31,48)
      g.fillStyle='rgba(195,199,195,.91)'
      g.fillRect(32,493,704,52)
      const scale=g.createLinearGradient(328,508,566,508)
      scale.addColorStop(0,'black');scale.addColorStop(1,'white')
      g.fillStyle=scale;g.fillRect(328,503,238,33)
      g.strokeStyle='#363938';g.lineWidth=2;g.strokeRect(328,503,238,33)
      g.fillStyle='#282c2b'
      g.fillText('ΔT '+cell.temperatureDifference+'.0 K',48,528)
      g.fillText('22.0',248,528)
      g.fillText('28.0 °C',588,528)
      g.beginPath()
      g.moveTo(388,288);g.lineTo(411,288)
      g.moveTo(399.5,276);g.lineTo(399.5,300)
      g.stroke()
    }
    texture.needsUpdate=true
  }
  return {texture,paint}
}

function suspension(index:{value:number},width:number){
  const count=cell.particles
  const geometry=new BufferGeometry()
  const positions=new Float32BufferAttribute(new Float32Array(3*count),3).setUsage(DynamicDrawUsage)
  const seed=new Float32BufferAttribute(new Float32Array(count),1)
  const phase=new Float32Array(count),sine=new Float32Array(count),cosine=new Float32Array(count)
  let state=32014
  const random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296)
  for(let j=0;j<count;j++){
    const angle=2*Math.PI*random()
    sine[j]=Math.sin(angle)
    cosine[j]=Math.cos(angle)
    phase[j]=random()
    seed.setX(j,random()*56)
  }
  geometry.setAttribute('position',positions)
  geometry.setAttribute('seed',seed)
  const material=new ShaderMaterial({uniforms:{mode:index,pixels:{value:width*cell.diameter/cell.discRadius}},
    vertexShader:particleVertex,fragmentShader:particleFragment,
    depthTest:false,depthWrite:false,transparent:true,blending:AdditiveBlending})
  const points=new Points(geometry,material)
  points.frustumCulled=false
  points.visible=false
  // The same positions also appear in the physical bridge under the
  // observation window. Its axial direction is the room's local +Z.
  const suspension=new Points(geometry,new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{height:{value:800}},
    vertexShader:`
      attribute float seed;
      uniform float height;
      varying float sparkle;
      varying float opacity;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        float size=height*projectionMatrix[1][1]*.00009/max(.01,-p.z);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(size*1.87,1.,6.);
        opacity=min(1.,size*size*.85);
        sparkle=.47+.53*cos(seed+46.*position.y+28.2*position.x);
      }`,
    fragmentShader:`
      varying float sparkle;
      varying float opacity;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        gl_FragColor=vec4(mix(vec3(.24,.17,.11),vec3(2.8,2.4,1.8),sparkle),
          opacity*(1.-smoothstep(.12,1.,dot(d,d))));
        #include <colorspace_fragment>
      }`,
  }))
  suspension.name='FPEF tracers'
  suspension.scale.setScalar(cell.discRadius*.001)
  suspension.rotation.y=-Math.PI/2
  suspension.frustumCulled=false
  suspension.renderOrder=2
  suspension.visible=false
  const tick=(data:FlowPaths,time:number)=>{
    for(let j=0;j<count;j++){
      const track=j%data.period.length
      const p=data.point(track,phase[j]+time/data.period[track],point)
      positions.setXYZ(j,p.x,p.y*sine[j],p.y*cosine[j])
    }
    positions.needsUpdate=true
  }
  return {points,suspension,tick}
}

export class Ryutai implements LabFeed{
  get views(){return [{scene:this.scene,target:this.target}]}
  private scene=new Scene()
  private camera=new OrthographicCamera(-1,1,1,-1,0,2)
  private mode={value:0}
  private target:WebGLRenderTarget
  private heat=new Uint8Array(513)
  private profile=new DataTexture(this.heat,this.heat.length,1,RedFormat,UnsignedByteType)
  private tracers:ReturnType<typeof suspension>
  private paths?:FlowPaths
  private stamp=legend()
  private retry=-Infinity
  private refresh=-Infinity
  readonly label='Change view'
  readonly monitor:Mesh<PlaneGeometry,MeshBasicMaterial>
  constructor(group:Group,private limited:boolean){
    this.camera.position.z=1
    const w=limited?448:768,h=w*.75
    this.target=new WebGLRenderTarget(w,h,{depthBuffer:false})
    this.target.texture.colorSpace=SRGBColorSpace
    this.tracers=suspension(this.mode,w)
    group.getObjectByName('Ryutai optical bench')?.add(this.tracers.suspension)
    this.profile.minFilter=this.profile.magFilter=LinearFilter
    this.profile.needsUpdate=true
    const frame=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
      vertexShader:backdropVertex,fragmentShader:backdropFragment,depthTest:false,depthWrite:false,
      uniforms:{mode:this.mode,surfaceTemp:{value:this.profile}},
    }))
    this.scene.add(frame,this.tracers.points)
    const display=new MeshBasicMaterial({map:this.target.texture})
    display.customProgramCacheKey=()=>'fluid-physics'
    display.onBeforeCompile=shader=>{
      shader.uniforms.readout={value:this.stamp.texture}
      shader.fragmentShader='uniform sampler2D readout;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 screenColor=diffuseColor.rgb*.94+vec3(.008,.01,.012);
        vec4 overlay=texture2D(readout,vMapUv);
        diffuseColor.rgb=mix(screenColor,overlay.rgb*diffuse,overlay.a);`)
    }
    this.monitor=new Mesh(new PlaneGeometry(),display)
    this.monitor.name='Ryutai IPU'
    this.stamp.paint(0,false)
  }
  private async load(now:number){
    this.retry=Infinity
    try{
      const response=await fetch('./data/ryutai.bin')
      if(!response.ok)throw Error('IPU data unavailable')
      const data=new FlowPaths(await response.arrayBuffer())
      if(data.temperature.length!==this.profile.image.width)throw Error('Invalid IR profile')
      this.heat.set(Uint8Array.from(data.temperature,value=>Math.round(value/257)))
      this.profile.needsUpdate=true
      this.paths=data
      this.stamp.paint(this.mode.value,true)
      this.refresh=-Infinity
    }catch{
      this.retry=now+20000
    }
  }
  next(){
    this.mode.value=(this.mode.value+1)%views.length
    this.stamp.paint(this.mode.value,!!this.paths)
    this.refresh=-Infinity
    return views[this.mode.value]
  }
  update(renderer:WebGLRenderer,eye:Vector3,visible:boolean,_time:number,now:number,fast:boolean){
    const {suspension}=this.tracers
    const physical=!!suspension.parent?.visible&&!!this.monitor.parent?.visible&&
      cellSite.setFromMatrixPosition(suspension.matrixWorld).distanceToSquared(eye)<1.85
    if(!visible&&!physical)return
    if(now>=this.retry)void this.load(now)
    const animated=this.mode.value!==2&&!!this.paths
    suspension.visible=physical&&!!this.paths
    if(physical)suspension.material.uniforms.height.value=screenHeight(renderer)
    if(this.refresh!==-Infinity&&!(animated||suspension.visible))return
    if(now-this.refresh<(this.limited||fast?96:35))return
    this.tracers.points.visible=animated
    if(this.paths)this.tracers.tick(this.paths,now*.001*replay)
    if(!visible){
      // Keep the next camera frame fresh after looking away.
      if(this.refresh!==-Infinity)this.refresh=now
      return
    }
    const old=renderer.getRenderTarget(),clear=renderer.autoClear
    try{
      renderer.autoClear=true
      renderer.setRenderTarget(this.target)
      renderer.render(this.scene,this.camera)
      this.refresh=now
    }finally{
      renderer.autoClear=clear
      renderer.setRenderTarget(old)
    }
  }
}
