import {
  Color,CustomBlending,MathUtils,Mesh,OneFactor,OneMinusDstColorFactor,PlaneGeometry,ShaderMaterial,Vector2,Vector3,
  type PerspectiveCamera,type Texture,type WebGLRenderer,
} from 'three'
import type {Hull} from '../flight/collision'
import type {Profile} from '../flight/profile'
import type {OrbitFrame} from '../orbit'
import {stationSun} from './solar'

// Sample the resolved foreground alpha across the angular disc. Do the
// integral at the four quad vertices, not once per screen pixel. This
// also catches thin objects like the handrail, fingers and safety line.
const vertexShader=`
  uniform sampler2D uCoverage;
  uniform vec3 uSun;
  uniform vec2 uFov;
  uniform float uRadius,uVisible;
  varying vec3 vRay;
  varying float vVisible;
  void main(){
    vVisible=uVisible;
    if(uVisible<0.){
      vec3 s=normalize(cross(vec3(0.,1.,0.),uSun))*uRadius;
      vec3 t=cross(s,uSun);
      float total=0.,open=0.;
      for(int i=0;i<48;i++){
        float u=(float(i)+.5)/48.;
        float phi=2.39996323*float(i);
        vec3 beam=uSun+sqrt(u)*(s*cos(phi)+t*sin(phi));
        vec2 at=.5-.5*beam.xy/(beam.z*uFov);
        float weight=.483+.517*sqrt(1.-u);
        open+=weight*(1.-textureLod(uCoverage,at,0.).a);
        total+=weight;
      }
      vVisible=clamp(open/total,0.,1.);
    }
    vRay=vec3(position.xy*uFov,-1.);
    gl_Position=vec4(position.xy,0.,1.);
  }`
const fragmentShader=`
  uniform vec3 uSun,uBeam;
  varying vec3 vRay;
  varying float vVisible;
  void main(){
    if(vVisible<.0003)discard;
    float r=length(normalize(vRay)-uSun);
    float glare=.000147/(.000031+r*r)+.0063*exp(-r*7.);
    vec3 c=uBeam*vec3(1.,.951,.841)*(glare*vVisible);
    c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);
    c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));
    gl_FragColor=vec4(c,1.);
  }`

const ray=new Vector3(),x=new Vector3(),y=new Vector3()

// The direct-to-screen renderer has no resolved foreground texture. A
// small bundle of rays against the existing collision trees keeps the
// same occultations on phones without a depth readback or extra target.
export function visibleDisc(eye:Vector3,direction:Vector3,radius:number,hull:Hull,actor?:Profile){
  if(Math.abs(direction.z)>.96)x.set(0,1,0)
  else x.set(0,0,1)
  x.cross(direction).normalize()
  y.crossVectors(x,direction)
  const count=17
  let clear=0
  for(let i=0;i<count;i++){
    const r=radius*Math.sqrt(i/(count-.5))
    const angle=i*2.39996323
    ray.copy(direction).addScaledVector(x,Math.cos(angle)*r).addScaledVector(y,Math.sin(angle)*r).normalize()
    if(actor?.blocksLight(eye,ray)||hull.blocksLight(eye,ray))continue
    clear++
  }
  return clear/count
}

export class SunGlare {
  private uniforms={
    uCoverage:{value:null as Texture|null},uVisible:{value:0},uRadius:{value:0},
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
       coverage?:Texture,actor?:Profile){
    const light=stationSun(frame)
    if(light.mean<.0001)return
    const u=this.uniforms
    const s=u.uSun.value.copy(light.direction).transformDirection(camera.matrixWorldInverse)
    if(s.z>=-.001)return
    const fov=u.uFov.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5])
    const edge=Math.max(Math.abs(s.x)/fov.x,Math.abs(s.y)/fov.y)/-s.z
    if(edge>=1.096)return
    const amount=1-MathUtils.smoothstep(edge,1,1.096)
    u.uVisible.value=coverage?-1:visibleDisc(camera.position,light.direction,frame.sunRadius,hull,actor)
    if(u.uVisible.value===0)return
    u.uRadius.value=frame.sunRadius
    u.uCoverage.value=coverage??null
    u.uBeam.value.copy(light.color).multiplyScalar(amount*gain*(.94+light.night*1.65))
    renderer.render(this.quad,camera)
  }
}
