import {
  IcosahedronGeometry,Mesh,RepeatWrapping,ShaderMaterial,Sphere,Vector3,Vector4,type Texture,type Object3D,
} from 'three'
import type {Room} from '../station/layout'
import {eyeTone} from './eye-response'
import {cabinTexture} from './cabin-texture'
import type {CabinLighting} from '../station/lighting'

const vertexShader=`
  uniform vec4 uWave;
  uniform vec3 uKick;
  uniform float uRadius;
  varying vec3 vPoint,vNormalW,vCentre;
  // The first shape modes of a free drop: a slow stretch and two faster
  // ripples. Amplitudes decay at runtime.
  float swell(vec3 n){
    float a=dot(n,uKick);
    float b=n.x*n.y*uWave.y+(n.z*n.z-n.x*n.x)*uWave.z;
    return uWave.x*(1.5*a*a-.5)+b+uWave.w*a*(2.5*a*a-1.5);
  }
  vec3 shape(vec3 n){return n*uRadius*(1.+swell(n));}
  void main(){
    vec3 n=normalize(position);
    vec3 t=normalize(cross(n,abs(n.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),b=cross(n,t);
    vec3 p=shape(n);
    vec3 normalL=normalize(cross(shape(normalize(n+.01*t))-p,shape(normalize(n+.01*b))-p));
    vec4 world=modelMatrix*vec4(p,1.);
    vPoint=world.xyz;
    vCentre=modelMatrix[3].xyz;
    vNormalW=normalize(mat3(modelMatrix)*normalL);
    gl_Position=projectionMatrix*viewMatrix*world;
  }
`
const fragmentShader=`
  uniform sampler2D uRoom;
  uniform mat4 uLocal;
  uniform float uLevel,uRadius,uEyeShadows;
  uniform vec3 uProbeWhite;
  varying vec3 vPoint,vNormalW,vCentre;
  // The HDR map is traced from the centre of the floating drop
  // when the room is built. Invert its cube root encoding after filtering.
  vec3 room(vec3 d){
    vec3 v=normalize(mat3(uLocal)*d);
    vec2 uv=vec2(atan(v.z,v.x)*.15915494,asin(clamp(v.y,-1.,1.))*.31830989)+.5;
    // Keep longitude derivatives continuous across the wrap seam.
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    dx.x-=round(dx.x);
    dy.x-=round(dy.x);
    vec3 rgb=textureGrad(uRoom,uv,dx,dy).rgb*2.5;
    return rgb*rgb*rgb*uLevel;
  }
  void main(){
    vec3 v=normalize(vPoint-cameraPosition),n=normalize(vNormalW);
    if(dot(v,n)>0.)n=-n;
    float c=clamp(-dot(v,n),0.,1.);
    float fresnel=.02+.98*pow(1.-c,5.);
    // Follow the ray in, across the ball and out of the far side. This is
    // what turns the room upside down behind a drop of water.
    vec3 inner=refract(v,n,1./1.333);
    vec3 at=vPoint-vCentre;
    float path=max(0.,-2.*dot(at,inner));
    vec3 exitN=-normalize(at+inner*path);
    vec3 outer=refract(inner,exitN,1.333);
    float lost=step(dot(outer,outer),.01);
    vec3 through=room(mix(outer,reflect(inner,exitN),lost));
    through*=exp(-vec3(1.9,.42,.2)*path*1.6);
    gl_FragColor=vec4(uProbeWhite*mix(through,room(reflect(v,n)),fresnel),1.);
    ${eyeTone}
    #include <colorspace_fragment>
  }
`

export class WaterBall {
  readonly mesh:Mesh
  private material:ShaderMaterial
  private wave=new Vector4(0,0,0,0)
  private energy=0
  private phase=0
  static async load(radius:number,lamps:CabinLighting,room:Room){
    const map=await cabinTexture('./interior/light/water.webp?rev=1')
    map.wrapS=RepeatWrapping
    return new WaterBall(radius,lamps,room,map)
  }
  private constructor(readonly radius:number,private lamps:CabinLighting,room:Room,private map:Texture){
    this.material=new ShaderMaterial({vertexShader,fragmentShader,uniforms:{
      uRoom:{value:map},uLevel:{value:this.level},uProbeWhite:{value:lamps.balance},uRadius:{value:radius},
      uLocal:{value:room.inverse},
      uWave:{value:this.wave},uKick:{value:new Vector3(1,0,0)},uEyeShadows:lamps.response.shadows,
    }})
    this.mesh=new Mesh(new IcosahedronGeometry(1,24),this.material)
    // Bound the shader's displacement, including a fully excited drop.
    this.mesh.geometry.boundingSphere=new Sphere(new Vector3(),radius*1.5)
    this.mesh.name='water'
  }
  private get level(){return .02+.82*this.lamps.output}
  poke(direction:Vector3,amount=1){
    this.material.uniforms.uKick.value.copy(direction).normalize()
    this.energy=Math.min(1.3,this.energy+amount)
    this.phase=0
  }
  update(dt:number){
    this.energy*=Math.exp(-.62*dt)
    this.phase+=dt
    const t=this.phase,e=.035+this.energy
    // Rayleigh frequencies scale as sqrt(n(n-1)(n+2)) for each mode.
    const w=5.2*Math.sqrt(.045/this.radius)
    this.wave.set(.115*e*Math.sin(w*t),.1*e*Math.sin(w*1.03*t+1.3),.075*e*Math.cos(w*.97*t),.05*e*Math.sin(w*1.936*t+.4))
    this.material.uniforms.uLevel.value=this.level
  }
  dispose(parent?:Object3D){
    parent?.remove(this.mesh)
    this.mesh.geometry.dispose()
    this.material.dispose()
    this.map.dispose()
    if(typeof ImageBitmap!=='undefined'&&this.map.image instanceof ImageBitmap)this.map.image.close()
  }
}
