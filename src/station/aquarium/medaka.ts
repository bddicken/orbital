import {
  BufferGeometry,DoubleSide,DynamicDrawUsage,Euler,Float32BufferAttribute,
  InstancedBufferAttribute,InstancedMesh,Matrix4,ShaderMaterial,
} from 'three'
import {Shoal} from './shoal'

type Point=[number,number,number]
const tau=Math.PI*2

// Longitudinal stations, back, belly and half-thickness, normalized
// by overall length. The high mouth and the posterior dorsal fin help
// distinguish the silhouette from the deeper-bodied aquarium fishes.
const profile=[
  [-.347,.026,-.026,.008],[-.301,.039,-.038,.014],[-.239,.054,-.052,.024],
  [-.158,.063,-.063,.038],[-.042,.078,-.086,.051],[.061,.087,-.105,.059],
  [.139,.087,-.108,.062],[.203,.081,-.097,.061],[.263,.078,-.074,.057],
  [.315,.077,-.059,.053],[.36,.073,-.046,.046],[.394,.069,-.031,.032],
  [.432,.058,-.01,.021],[.458,.052,.019,.012],[.47,.044,.032,.005],
  [.472,.039,.037,.001],
]

function fishGeometry(){
  const geometry=new BufferGeometry()
  const positions:number[]=[],marks:number[]=[],triangles:number[]=[]
  const vert=(p:Point,part:number,u:number,v:number,side=0)=>{
    positions.push(...p)
    marks.push(part,u,v,side)
    return positions.length/3-1
  }
  const grid=(rows:number[][],closed=false)=>{
    for(let j=1;j<rows.length;j++){
      const a=rows[j-1],b=rows[j]
      for(let i=0;i<(closed?a.length:a.length-1);i++){
        const k=(i+1)%a.length
        triangles.push(a[i],a[k],b[k],a[i],b[k],b[i])
      }
    }
  }
  grid(profile.map(([x,hi,lo,r])=>Array.from({length:16},(_,i)=>{
    const a=tau*i/16,y=Math.cos(a),z=Math.sin(a)
    return vert([x,(hi+lo)*.5+y*(hi-lo)*.5,z*r],1,x,y,z)
  })),true)
  // Each eye has a silver rim, a separate dark pupil and a pinpoint
  // corneal reflection. The throat widens into a full rounded belly.
  function lens(p:Point,w:number,h:number,d:number,side:number,kind:number){
    grid(Array.from({length:7},(_,j)=>{
      const t=.003+(Math.PI-.006)*j/6
      return Array.from({length:12},(_,i)=>{
        const a=tau*i/12,x=Math.sin(t)*Math.cos(a),y=Math.sin(t)*Math.sin(a)
        return vert([p[0]+w*x,p[1]+h*y,p[2]-d*Math.cos(t)],kind,x,y,side)
      })
    }),true)
  }
  for(const s of [-1,1]){
    lens([.362,.033,s*.042],.038,.036,.019,s,2)
    lens([.365,.035,s*.057],.023,.023,.0078,s,3)
    lens([.37,.045,s*.064],.0067,.006,.0026,s,6)
    grid([-.0026,.0026].map(offset=>{
      const points:Point[]=[[.465,.039,.007],[.441,.025,.018],[.424,.019,.023],[.401,.018,.029]]
      return points.map(([x,y,z])=>vert([x,y+offset,s*z],7,x,y,s))
    }))
    grid([-.0025,.0025].map(offset=>{
      const points:Point[]=[[.294,.058,.038],[.262,.032,.057],[.248,-.013,.06],[.262,-.048,.052],[.296,-.057,.041]]
      return points.map(([x,y,z])=>vert([x+offset,y,s*z],8,x,y,s))
    }))
  }
  // Fin rays fan across two rows of translucent membrane. Their
  // attachment points deform with exactly the same body as the skin.
  const fin=(a:Point,c:Point,tip:Point,end:Point,n:number,side=0,curve=.007)=>{
    grid([0,.44,1].map(v=>Array.from({length:n+1},(_,j)=>{
      const u=j/n
      const blend=(k:number)=>(a[k]*(1-u)+c[k]*u)*(1-v)+(tip[k]*(1-u)+end[k]*u)*v
      const arc=Math.sin(u*Math.PI)
      const x=blend(0)-v*curve*arc,y=blend(1)
      const z=blend(2)+side*arc*.004+.004*Math.sin(u*4.7)*v
      return vert([x,y,z],side?5:4,u*n,v,side)
    })))
  }
  fin([-.312,.023,0],[-.312,-.022,0],[-.496,.102,0],[-.496,-.102,0],11,0,.026)
  fin([-.217,.041,0],[-.098,.046,0],[-.288,.127,0],[-.159,.136,0],7,0,.016)
  fin([-.249,-.039,0],[.038,-.076,0],[-.312,-.127,0],[-.041,-.157,0],13,0,.005)
  for(const s of [-1,1]){
    fin([.024,-.066,s*.025],[.081,-.067,s*.026],[-.067,-.116,s*.06],[.005,-.134,s*.066],4,s)
    fin([.232,.011,s*.05],[.198,-.034,s*.051],[.119,.036,s*.108],[.061,-.075,s*.089],7,s,.013)
  }
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3))
  geometry.setAttribute('mark',new Float32BufferAttribute(marks,4))
  geometry.setIndex(triangles)
  geometry.computeVertexNormals()
  return geometry
}

const vertexShader=`
attribute vec4 mark;
attribute vec4 beat;
varying vec4 vMark;
varying vec3 vNormal;
varying vec3 vEye;
varying vec3 vKey;
varying float vTone;
#ifdef REFLECTED
  varying vec3 mirrorPoint;
  uniform float side;
  uniform float lens;
#endif
void main(){
  vec3 p=position;
  float w=clamp((.235-p.x)*1.31,0.,1.);
  float phase=beat.x-w*3.92;
  float a=.026+.084*beat.y;
  float amp=a*sin(phase)+beat.z*.173;
  float dz=-1.31*(2.*w*amp-3.92*w*w*a*cos(phase));
  p.z+=w*w*amp;
  p.x+=.19*p.z*dz;
  if(mark.x==5.){
    p.z+=mark.w*mark.z*.035*sin(beat.x*1.42+mark.w*.3);
    p.x+=mark.z*.011*cos(beat.x*1.42+mark.w*.3);
  }
  vec3 n=normalize(vec3(normal.x-dz*normal.z,normal.y,normal.z));
  vec4 local=instanceMatrix*vec4(p,1.);
  #ifdef REFLECTED
    mirrorPoint=local.xyz;
  #endif
  vec4 mv=modelViewMatrix*local;
  vEye=-mv.xyz;
  vKey=normalize(mat3(modelViewMatrix)*vec3(.11,1.,.24));
  vNormal=normalize(normalMatrix*mat3(instanceMatrix)*n);
  vMark=mark;
  vTone=beat.w;
  gl_Position=projectionMatrix*mv;
}`

const fragmentShader=`
varying vec4 vMark;
varying vec3 vNormal;
varying vec3 vEye;
varying vec3 vKey;
varying float vTone;
#ifdef REFLECTED
  varying vec3 mirrorPoint;
  uniform float side;
  uniform float lens;
#endif
uniform float exposure;
void main(){
  #ifdef REFLECTED
    vec3 centre=vec3(0.,0.,lens);
    vec3 image=vec3(mirrorPoint.x,side*70.-mirrorPoint.y,mirrorPoint.z);
    vec3 hit=mix(centre,image,side*35./image.y);
    if(any(greaterThan(abs(hit.xz),vec2(69.,30.))))discard;
  #endif
  vec3 eye=normalize(vEye);
  vec3 N=normalize(vNormal);
  if(!gl_FrontFacing)N=-N;
  float diffuse=.276+.586*max(0.,dot(N,vKey));
  float gloss=max(0.,dot(N,normalize(eye+vKey)));
  float kind=vMark.x;
  vec3 color;
  float alpha=1.;
  if(kind<1.5){
    float x=vMark.y,y=vMark.z;
    vec3 pearl=vec3(.84,.729,.532);
    vec3 gold=mix(vec3(.882,.208,.021),vec3(.908,.513,.156),vTone);
    color=mix(pearl,gold,smoothstep(-.73,.22,y));
    color=mix(color,vec3(.466,.198,.05),.65*smoothstep(.61,.996,y));
    float gill=exp(-1200.*pow(abs(x-.24),2.)-12.*pow(abs(y+.32),2.));
    color=mix(color,vec3(.97,.173,.049),gill*.56);
    float band=exp(-pow(abs(y-.041)*9.,2.))*(1.-smoothstep(.146,.301,x));
    color=mix(color,vec3(.843,.846,.672),band*.61);
    // Overlapping chevrons catch the light along the silver flank.
    float scale=cos(151.*x+3.8*abs(y))*cos(13.6*y);
    float detail=1.-smoothstep(.002,.008,fwidth(x));
    color*=1.+detail*scale*.139;
    float sheen=.27+.51*pow(1.-clamp(dot(N,eye),0.,1.),1.6);
    color=color*diffuse+vec3(.151,.209,.229)*sheen+
      vec3(.74,.81,.9)*pow(gloss,38.)+
      vec3(.129,.142,.156)*smoothstep(.27,.84,-y);
  }else if(kind<2.5){
    color=vec3(.89,.83,.544)*(.32+.7*diffuse)+vec3(.4)*pow(gloss,9.);
  }else if(kind<3.5){
    color=vec3(.008,.011,.013)+vec3(.27)*pow(gloss,54.);
  }else if(kind<5.5){
    float ray=pow(abs(cos(vMark.y*3.14159)),10.);
    color=mix(vec3(.71,.44,.196),vec3(.92,.82,.586),vTone)*(.619+.45*diffuse);
    alpha=.18+.16*(1.-vMark.z)+.23*ray+.17*smoothstep(.8,1.,vMark.z);
  }else if(kind<6.5)color=vec3(2.1,2.4,2.6);
  else if(kind<7.5)color=vec3(.132,.067,.032);
  else color=vec3(.497,.18,.04);
  #ifdef REFLECTED
    alpha*=.143;
  #endif
  gl_FragColor=vec4(color*exposure,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

const transform=new Matrix4(),pose=new Euler()
export class Medaka {
  readonly group:Shoal
  readonly mesh:InstancedMesh<BufferGeometry,ShaderMaterial>
  private beat:InstancedBufferAttribute
  constructor(seed:number){
    this.group=new Shoal(seed)
    const geo=fishGeometry()
    const count=this.group.fish.length
    const mat=new ShaderMaterial({vertexShader,fragmentShader,uniforms:{exposure:{value:1}},
      side:DoubleSide,transparent:true,depthWrite:true})
    mat.forceSinglePass=true
    const mesh=this.mesh=new InstancedMesh(geo,mat,count)
    mesh.name='Medaka'
    mesh.frustumCulled=false
    mesh.renderOrder=1
    const movement=new InstancedBufferAttribute(new Float32Array(count*4),4)
    this.beat=movement.setUsage(DynamicDrawUsage)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    geo.setAttribute('beat',movement)
    this.tick(0)
  }
  tick(seconds:number){
    this.group.tick(seconds)
    for(const [i,f] of this.group.fish.entries()){
      const u=f.forward
      pose.set(f.roll,-Math.atan2(u.z,u.x),Math.asin(u.y),'YZX')
      transform.makeRotationFromEuler(pose)
      transform.multiplyScalar(f.length)
      transform.elements[15]=1
      transform.setPosition(f.position)
      this.mesh.setMatrixAt(i,transform)
      this.beat.setXYZW(i,f.phase,f.effort,f.bend,(i*.257+.1)%1)
    }
    this.mesh.instanceMatrix.needsUpdate=true
    this.beat.needsUpdate=true
  }
}
