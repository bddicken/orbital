import {
  Color,CustomBlending,MathUtils,Mesh,OneFactor,OneMinusDstColorFactor,PlaneGeometry,ShaderMaterial,Vector2,Vector3,
  type PerspectiveCamera,type Texture,type WebGLRenderer,
} from 'three'
import type {Hull} from '../flight/collision'
import type {Profile} from '../flight/profile'
import type {OrbitFrame} from '../orbit'
import type {RoomId} from '../station/layout'
import {receivesSun,stationWindows,type Aperture} from '../station/window-layout'
import {discAxes,stationSun} from './solar'
import {outerRayBias,windowBlockers,windowCut} from './window-clip'

// The same angular falloff at a window and out on the truss. Cover the
// small bright core and the much fainter scatter over the field of view.
export const solarHalo=`
  vec3 solarHalo(vec3 ray,vec3 sun,vec3 beam){
    float r=length(ray-sun);
    float glare=.000208/(.000014+r*r)+.0091*exp(-r*8.);
    return beam*vec3(1.,.965,.922)*glare;
  }
`

// Sample the resolved foreground alpha across the angular disc. Do the
// integral at the four quad vertices, not once per screen pixel. This
// also catches thin objects like the handrail, fingers and safety line.
const vertexShader=`
  uniform sampler2D uCoverage;
  uniform vec3 uSun,uDiscX,uDiscY;
  uniform vec2 uFov;
  uniform float uVisible;
  varying vec3 vRay;
  varying float vVisible;
  void main(){
    vVisible=uVisible;
    if(uVisible<0.){
      float total=0.,open=0.;
      for(int i=0;i<48;i++){
        float u=(float(i)+.5)/48.;
        float phi=2.39996323*float(i);
        vec3 beam=uSun+sqrt(u)*(uDiscX*cos(phi)+uDiscY*sin(phi));
        vec2 at=.5-.5*beam.xy/(beam.z*uFov);
        float weight=.483+.517*sqrt(1.-u);
        open+=weight*(1.-textureLod(uCoverage,at,0.).a);
        total+=weight;
      }
      vVisible=-uVisible*clamp(open/total,0.,1.);
    }
    vRay=vec3(position.xy*uFov,-1.);
    gl_Position=vec4(position.xy,0.,1.);
  }`
const fragmentShader=`
  uniform vec3 uSun,uBeam;
  varying vec3 vRay;
  varying float vVisible;
  ${solarHalo}
  void main(){
    if(vVisible<.0003)discard;
    vec3 c=solarHalo(normalize(vRay),uSun,uBeam)*vVisible;
    c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);
    c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));
    gl_FragColor=vec4(c,1.);
  }`

const ray=new Vector3(),x=new Vector3(),y=new Vector3()
const offset=new Vector3(),outside=new Vector3()

interface Port {
  id:RoomId
  shutters?:readonly number[]
}
interface Foreground {
  actor?:Profile
  port?:Port
  cabin?:Hull
}
function within(p:Aperture,x:number,y:number){
  if(p.round)return x*x+y*y<=.25*p.height*p.height
  const width=(p.bottom+p.top)*.5+(p.top-p.bottom)*y/p.height
  return Math.abs(y)<=.5*p.height&&Math.abs(x)<=.5*width
}

// The exterior has a continuous pressure shell. The window draw cuts
// that shell away, so start testing the station at the outer seal. The
// ray must first clear both ends of the same bore.
function windowDistance(eye:Vector3,dir:Vector3,port:Port){
  const panes=stationWindows(port.id)
  for(let i=0;i<panes.length;i++){
    if(port.shutters&&port.shutters[i]<=0)continue
    const p=panes[i],cosine=dir.dot(p.outward)
    if(cosine<=.001)continue
    offset.subVectors(eye,p.center)
    const t=-offset.dot(p.outward)/cosine
    if(t<=0)continue
    const u=offset.dot(p.right),v=offset.dot(p.up)
    const du=dir.dot(p.right),dv=dir.dot(p.up)
    const near=Math.max(0,t-p.depth/cosine)
    if(!within(p,u+t*du,v+t*dv)||!within(p,u+near*du,v+near*dv))continue
    const cut=windowCut(port.id)[0]
    return cut?Math.max(t,-cut.distanceToPoint(eye)/dir.dot(cut.normal)):t
  }
  return 0
}

// The direct-to-screen renderer has no resolved foreground texture. A
// small bundle of rays against the existing collision trees keeps the
// same occultations on phones without a depth readback or extra target.
export function visibleDisc(eye:Vector3,direction:Vector3,radius:number,hull:Hull,
  {actor,port,cabin}:Foreground={},height=radius){
  discAxes(direction,x,y)
  const near=port&&windowCut(port.id).length?outerRayBias:undefined
  const count=17
  let clear=0,total=0,exterior:ReturnType<typeof windowBlockers>|undefined
  for(let i=0;i<count;i++){
    const r=Math.sqrt(i/(count-.5))
    const angle=i*2.39996323
    ray.copy(direction).addScaledVector(x,Math.cos(angle)*r*radius).addScaledVector(y,Math.sin(angle)*r*height).normalize()
    const weight=.483+.517*Math.sqrt(1-r*r)
    total+=weight
    let origin=eye
    if(port){
      const distance=windowDistance(eye,ray,port)
      if(!distance)continue
      // Only update moving arrays and shutters when a ray actually
      // reaches a pane. The exterior draw has set their world matrices.
      if(!exterior){
        hull.update()
        exterior=windowBlockers(hull,port.id,eye,direction,.62)
      }
      origin=outside.copy(eye).addScaledVector(ray,distance)
    }
    if(!actor?.blocksLight(eye,ray)&&!cabin?.blocksLight(eye,ray)&&!hull.blocksLight(origin,ray,exterior,near))clear+=weight
  }
  return clear/total
}

export class SunGlare {
  private uniforms={
    uCoverage:{value:null as Texture|null},uVisible:{value:0},
    uDiscX:{value:new Vector3()},uDiscY:{value:new Vector3()},
    uSun:{value:new Vector3()},uFov:{value:new Vector2()},uBeam:{value:new Color()},
  }
  private quad=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
    vertexShader,fragmentShader,uniforms:this.uniforms,transparent:true,depthTest:false,depthWrite:false,
    blending:CustomBlending,blendSrc:OneMinusDstColorFactor,blendDst:OneFactor,
  }))
  constructor(){this.quad.frustumCulled=false}
  /** For linking before the Sun first clears the station. */
  get mesh(){return this.quad}

  draw(renderer:WebGLRenderer,camera:PerspectiveCamera,frame:OrbitFrame,gain:number,hull:Hull,
       {coverage,actor,port,cabin}:Foreground&{coverage?:Texture}){
    if(port&&!receivesSun(port.id))return
    const light=stationSun(frame)
    if(light.mean<.0001)return
    const u=this.uniforms
    const s=u.uSun.value.copy(light.direction).transformDirection(camera.matrixWorldInverse)
    if(s.z>=-.001)return
    const fov=u.uFov.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5])
    const edge=Math.max(Math.abs(s.x)/fov.x,Math.abs(s.y)/fov.y)/-s.z
    if(edge>=1.096)return
    const amount=1-MathUtils.smoothstep(edge,1,1.096)
    // At a window the target holds the near room only. The station
    // behind the glass was drawn straight to the canvas.
    const clear=coverage&&!port?1:visibleDisc(camera.position,light.direction,light.radiusX,hull,
      {actor,port,cabin:coverage?undefined:cabin},light.radiusY)
    if(clear===0)return
    u.uVisible.value=coverage?-clear:clear
    if(coverage){
      const a=u.uDiscX.value,b=u.uDiscY.value
      discAxes(light.direction,a,b)
      a.transformDirection(camera.matrixWorldInverse).multiplyScalar(light.radiusX)
      b.transformDirection(camera.matrixWorldInverse).multiplyScalar(light.radiusY)
    }
    u.uCoverage.value=coverage??null
    u.uBeam.value.copy(light.color).multiplyScalar(amount*gain*(.94+light.night*1.65))
    renderer.render(this.quad,camera)
  }
}
