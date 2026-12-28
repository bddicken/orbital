import {
  AdditiveBlending,BufferAttribute,BufferGeometry,DynamicDrawUsage,MathUtils,Matrix3,Mesh,ShaderMaterial,
  Vector3,type DataTexture,type PerspectiveCamera,
} from 'three'
import type {OrbitFrame} from '../orbit'
import {Storms,flashLimit,pulse} from '../weather/lightning'
import {modelHeight} from './relief'
import vertex from './lightning.vert?raw'
import fragment from './lightning.frag?raw'
import volume from './cloud-volume.glsl?raw'

const polar=1.00336409,radius=6378.137,deg=Math.PI/180
const smooth=MathUtils.smoothstep
const calm=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):undefined

export class Lightning {
  private forecasts=new WeakMap<DataTexture,Storms>()
  private eye=new Vector3()
  private sun=new Vector3()
  private local=new Matrix3()
  private view=new Matrix3()
  private center=new Vector3()
  private screen=new Vector3()
  private source=new BufferAttribute(new Float32Array(flashLimit*12),3).setUsage(DynamicDrawUsage)
  private pulse=new BufferAttribute(new Float32Array(flashLimit*16),4).setUsage(DynamicDrawUsage)
  readonly mesh:Mesh<BufferGeometry,ShaderMaterial>
  constructor(){
    const geometry=new BufferGeometry(),indices=[],corners=[]
    for(let i=0;i<flashLimit;i++){
      const j=i*4
      corners.push(-1,-1,0,1,-1,0,1,1,0,-1,1,0)
      indices.push(j,j+1,j+2,j,j+2,j+3)
    }
    geometry.setAttribute('position',new BufferAttribute(new Float32Array(corners),3))
    geometry.setAttribute('source',this.source)
    geometry.setAttribute('pulse',this.pulse)
    geometry.setIndex(indices)
    geometry.setDrawRange(0,0)
    const material=new ShaderMaterial({
      vertexShader:vertex,fragmentShader:fragment.replace('// VOLUME',volume),
      transparent:true,blending:AdditiveBlending,depthWrite:false,depthTest:false,
      uniforms:{uEye:{value:this.eye},uToWorld:{value:this.local},uExposure:{value:1},uMonitor:{value:false}},
    })
    this.mesh=new Mesh(geometry,material)
    this.mesh.frustumCulled=false
  }

  prepare(grid:DataTexture,relief:DataTexture,rows?:number){
    if(calm?.matches||grid.image.width===1)return
    let storms=this.forecasts.get(grid)
    if(!storms){
      storms=new Storms(grid.image.data!,(lat,lon)=>modelHeight(relief,lat,lon)>0)
      this.forecasts.set(grid,storms)
    }
    if(storms.index(rows))return storms
  }

  update(frame:OrbitFrame,camera:PerspectiveCamera,grid:DataTexture,relief:DataTexture,
    disabled:boolean,monitor:boolean,exposure:number){
    this.mesh.visible=false
    const storms=this.prepare(grid,relief,20)
    if(!storms||disabled||frame.sun.y>.38)return
    const {eye,local,sun,screen,center}=this
    eye.copy(frame.position)
    eye.z*=polar
    sun.copy(frame.sun).applyMatrix3(frame.worldToEarth)
    local.copy(frame.worldToEarth).transpose()
    this.view.setFromMatrix4(camera.matrixWorldInverse).multiply(local)
    const half=Math.tan(camera.fov*deg/2)/camera.zoom
    let n=0
    for(const event of storms.at(frame.when)){
      const power=pulse(event,frame.when)
      if(!power)continue
      const a=event.lon*deg,b=Math.atan(Math.tan(event.lat*deg)/polar)
      center.set(Math.cos(a)*Math.cos(b),Math.sin(a)*Math.cos(b),Math.sin(b))
      const night=smooth(-center.dot(sun),.045,.22)
      const height=radius+Math.min(event.top,16)-2.4
      const above=center.dot(eye)-height
      if(!night||above<=0)continue
      center.multiplyScalar(height)
      screen.subVectors(center,eye)
      const distance=screen.length()
      // Fade very oblique paths, and avoid brightening a large fraction
      // of the field in a telephoto view or a narrow portrait window.
      const extent=event.size/(distance*half*Math.min(camera.aspect,1))
      const gain=power*night*smooth(above/distance,.12,.47)*(1-smooth(extent,.083,.213))
      if(!gain)continue
      screen.z/=polar
      screen.applyMatrix3(this.view)
      const bound=event.size*3.9+12
      if(screen.z>=0||Math.abs(screen.x)>bound-screen.z*half*camera.aspect||
        Math.abs(screen.y)>bound-screen.z*half)continue
      const spread=.79+.43*(frame.when-event.start)/event.duration
      for(let i=0;i<4;i++){
        this.source.setXYZ(4*n+i,center.x,center.y,center.z)
        this.pulse.setXYZW(4*n+i,event.size,gain,event.east*spread,event.north*spread)
      }
      n++
    }
    if(!n)return
    const u=this.mesh.material.uniforms
    u.uMonitor.value=monitor
    u.uExposure.value=exposure
    this.source.needsUpdate=this.pulse.needsUpdate=true
    this.mesh.geometry.setDrawRange(0,n*6)
    this.mesh.visible=true
  }
}
