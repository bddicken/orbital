import {
  AdditiveBlending,BufferGeometry,DynamicDrawUsage,InterleavedBuffer,InterleavedBufferAttribute,
  MathUtils,Matrix3,Points,Scene,ShaderMaterial,Vector3,
} from 'three'
import {Body,GeoVector,Illumination,MakeTime,RotationAxis} from 'astronomy-engine'
import type {OrbitFrame} from '../orbit'

const AU=149_597_870.7
const stride=5
const planets=[
  [Body.Mercury,.85],[Body.Venus,.81],[Body.Mars,1.46],[Body.Jupiter,.83],
  [Body.Saturn,1.03],[Body.Uranus,-.08],[Body.Neptune,-.19],
] as const

// Rows are the Moon's prime meridian, 90° east, and north in J2000.
// The IAU rotation W starts at the ascending node of the lunar equator.
export function lunarAxes(when:number,out=new Matrix3()){
  const {north,spin}=RotationAxis(Body.Moon,new Date(when))
  const z=new Vector3(north.x,north.y,north.z)
  const x=new Vector3(-z.y,z.x,0).normalize().applyAxisAngle(z,MathUtils.degToRad(spin%360))
  const y=z.clone().cross(x)
  return out.set(x.x,x.y,x.z,y.x,y.y,y.z,z.x,z.y,z.z)
}

export function planetSample(when:number){
  const time=MakeTime(new Date(when))
  return planets.map(([body,ci])=>{
    const {x,y,z}=GeoVector(body,time,true)
    return {body,ci,mag:Illumination(body,time).mag,p:new Vector3(x,y,z).multiplyScalar(AU)}
  })
}

const vertex=`
attribute float magnitude;
attribute float colorIndex;
uniform mat3 uFromStars,uToEarth;
uniform vec3 uPosition,uMoon,uSun;
uniform float uPixelRatio,uMoonRadius,uGain;
varying vec3 vRadiance;
varying float spread;
// A perceptual approximation in the same display space as the background.
vec3 tint(float bv){
  vec3 c=mix(vec3(.60,.731,1.),vec3(.94,.978,1.),smoothstep(-.38,.36,bv));
  c=mix(c,vec3(1.,.877,.678),smoothstep(.28,1.08,bv));
  return mix(c,vec3(1.,.606,.355),smoothstep(1.,1.94,bv));
}
void main(){
  vec3 dir=uFromStars*position;
  vec3 eye=mat3(viewMatrix)*dir;
  gl_Position=projectionMatrix*vec4(eye,0.);
  gl_Position.z=gl_Position.w;
  const vec3 scale=vec3(1.,1.,1.00336409);
  vec3 ray=normalize((uToEarth*dir)*scale);
  vec3 origin=uPosition*scale;
  float along=min(.0,dot(origin,ray));
  float altitude=length(origin-ray*along)-6378.137;
  float visibility=smoothstep(4.,39.,altitude);
  visibility*=smoothstep(uMoonRadius,uMoonRadius+.0012,length(dir-uMoon));
  visibility*=smoothstep(.005,.094,length(dir-uSun));
  // Compress the visual magnitude scale to cover both naked-eye stars
  // and planets on a standard dynamic range screen.
  float intensity=exp2(-.556*(magnitude-1.8));
  float bright=1.-smoothstep(-.98,5.22,magnitude);
  float luminous=clamp((1.9-magnitude)*.198,.0,1.);
  float width=2.02+1.70*bright+3.32*luminous;
  gl_PointSize=clamp(width*uPixelRatio,1.5,14.);
  spread=1.+luminous;
  float energy=(.036+min(1.85,.74*intensity))*visibility*uGain;
  vRadiance=mix(tint(colorIndex),vec3(1.),.18)*energy;
}`
const fragment=`
varying vec3 vRadiance;
varying float spread;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float r2=dot(p,p);
  float core=exp(-5.95*r2*spread);
  float halo=(spread-.85)*.141*exp(-3.6*r2);
  gl_FragColor=vec4(vRadiance*(core+halo),1.);
}`

function points(data:InterleavedBuffer,material:ShaderMaterial){
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new InterleavedBufferAttribute(data,3,0))
  geometry.setAttribute('magnitude',new InterleavedBufferAttribute(data,1,3))
  geometry.setAttribute('colorIndex',new InterleavedBufferAttribute(data,1,4))
  const stars=new Points(geometry,material)
  stars.frustumCulled=false
  return stars
}

export class Celestial {
  readonly axes=new Matrix3()
  private inverse=new Matrix3()
  private material=new ShaderMaterial({
    vertexShader:vertex,fragmentShader:fragment,transparent:true,
    depthWrite:false,depthTest:false,blending:AdditiveBlending,
    uniforms:{uFromStars:{value:this.inverse},uToEarth:{value:new Matrix3()},
      uPixelRatio:{value:1},uPosition:{value:new Vector3()},uMoon:{value:new Vector3()},
      uSun:{value:new Vector3()},uMoonRadius:{value:0},uGain:{value:1}},
  })
  private moving=new InterleavedBuffer(new Float32Array(planets.length*stride),stride).setUsage(DynamicDrawUsage)
  private start=-Infinity
  private low:ReturnType<typeof planetSample>=[]
  private high:ReturnType<typeof planetSample>=[]
  private observer=new Vector3()
  private temp=new Vector3()
  private t=-Infinity
  async init(scene:Scene){
    const res=await fetch('./data/stars.bin')
    const stars=new InterleavedBuffer(new Float32Array(await res.arrayBuffer()),stride)
    scene.add(points(stars,this.material),points(this.moving,this.material))
  }
  private updateBodies(frame:OrbitFrame){
    const step=300_000,when=frame.when
    const start=Math.floor(when/step)*step
    if(start!==this.start){
      this.low=start===this.start+step?this.high:planetSample(start)
      this.high=planetSample(start+step)
      this.start=start
    }
    const u=(when-start)/step
    this.observer.set(0,frame.position.length(),0).applyMatrix3(frame.worldToStars)
    for(let i=0;i<this.low.length;i++){
      const a=this.low[i],b=this.high[i]
      const p=this.temp.lerpVectors(a.p,b.p,u).sub(this.observer).normalize()
      const data=this.moving.array,j=i*stride
      data[j]=p.x
      data[j+1]=p.y
      data[j+2]=p.z
      data[j+3]=MathUtils.lerp(a.mag,b.mag,u)
      data[j+4]=a.ci
    }
    this.moving.needsUpdate=true
    lunarAxes(when,this.axes)
    this.t=when
  }
  update(frame:OrbitFrame,gain:number,pixelRatio:number){
    if(frame.when!==this.t)this.updateBodies(frame)
    this.inverse.copy(frame.worldToStars).transpose()
    const u=this.material.uniforms
    u.uGain.value=gain
    u.uPixelRatio.value=Math.max(.87,pixelRatio)
    u.uMoon.value=frame.moon
    u.uSun.value=frame.sun
    u.uMoonRadius.value=frame.moonRadius
    u.uToEarth.value=frame.worldToEarth
    u.uPosition.value=frame.position
  }
}
