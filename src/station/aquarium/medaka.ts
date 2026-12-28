import {
  BufferGeometry,DoubleSide,DynamicDrawUsage,Euler,Float32BufferAttribute,
  InstancedBufferAttribute,InstancedMesh,Matrix4,ShaderMaterial,Sphere,Vector3,
} from 'three'
import {cellRadius,Shoal} from './shoal'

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
  // Each cornea is a convex cap set into the sloping head. Carry its
  // surface coordinates through for the iris, pupil and limbal ring.
  for(const s of [-1,1]){
    const cap=(x:number,y:number,h:number)=>vert([.362+.038*x,.033+.036*y,
      s*(.03+.033*h-.012*x-.009*y)],2,x,y,s)
    const rings=[0,.37,.69,1.05].map(t=>Array.from({length:12},(_,i)=>{
      const a=s*tau*i/12
      return cap(Math.cos(a)*Math.cos(t),Math.sin(a)*Math.cos(t),Math.sin(t))
    }))
    grid(rings,true)
    const tip=cap(0,0,1),inside=rings[rings.length-1]
    for(let i=0;i<inside.length;i++)triangles.push(inside[i],inside[(i+1)%inside.length],tip)
    grid([-.0026,.0026].map(offset=>{
      const points:Point[]=[[.465,.039,.007],[.441,.025,.018],[.424,.019,.023],[.401,.018,.029]]
      return points.map(([x,y,z])=>vert([x,y+offset,s*z],5,x,y,s))
    }))
    grid([-.0025,.0025].map(offset=>{
      const points:Point[]=[[.294,.058,.038],[.262,.032,.057],[.248,-.013,.06],[.262,-.048,.052],[.296,-.057,.041]]
      return points.map(([x,y,z])=>vert([x+offset,y,s*z],6,x,y,s))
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
      return vert([x,y,z],side?4:3,u*n,v,side)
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
  if(mark.x==4.){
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
  vKey=normalize(mat3(modelViewMatrix)*(vec3(-6.,40.,17.)-local.xyz*vec3(.24,.62,.83)));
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
  uniform float handed;
#endif
uniform float exposure;
void main(){
  #ifdef REFLECTED
    vec3 centre=vec3(0.,0.,lens);
    vec3 image=vec3(mirrorPoint.x,side*70.-mirrorPoint.y,mirrorPoint.z);
    vec3 hit=mix(centre,image,side*35./image.y);
    if(any(greaterThan(abs(hit.xz),vec2(68.5,29.5))))discard;
    // Opaque fittings interrupt the reflection in the upper cover.
    if(side>0.){
      vec2 tray=hit.xz-vec2(-26.*handed,1.);
      if(all(lessThan(abs(tray),vec2(22.2,18.7))))discard;
      if(length(hit.xz-vec2(24.*handed,3.))<21.)discard;
    }
  #endif
  vec3 eye=normalize(vEye);
  vec3 N=normalize(vNormal);
  if(!gl_FrontFacing)N=-N;
  float diffuse=.217+.757*max(0.,dot(N,vKey));
  float gloss=max(0.,dot(N,normalize(eye+vKey)));
  float kind=vMark.x;
  vec3 color;
  float alpha=1.;
  if(kind<1.5){
    float x=vMark.y,y=vMark.z;
    vec3 pearl=vec3(.91,.811,.562);
    vec3 gold=mix(vec3(.96,.229,.027),vec3(.96,.579,.158),vTone);
    float spine=smoothstep(-.7,.52,y);
    color=mix(pearl,gold,spine);
    float gill=exp(-782.*pow(abs(x-.264),2.)-6.*pow(abs(y+.13),2.));
    float belly=exp(-68.*pow(abs(x-.138),2.)-9.*pow(abs(y+.4),2.));
    color=mix(color,vec3(.435,.5,.451),.73*belly);
    color=mix(color,vec3(.94,.132,.022),gill*.67);
    // Alternating rows of scales, with a reflection that shifts as a
    // fish banks. Average the pattern before it reaches the pixel limit.
    float shimmer=pow(gloss,16.);
    float u=x*32.+.16*abs(y),v=y*2.8;
    float detail=1.-smoothstep(.32,.82,max(fwidth(u),fwidth(v)));
    float rows=cos(6.2832*u+1.3*cos(v*3.14159))*cos(6.2832*v);
    float scales=detail*(1.-smoothstep(.188,.29,x))*rows;
    color*=1.+scales*.135;
    float line=exp(-41.*pow(abs(y+.035),2.))*(1.-smoothstep(.17,.29,x));
    vec3 reflection=mix(vec3(.39,.63,.74),vec3(.89,.93,.625),smoothstep(.45,.94,gloss));
    float fresnel=pow(1.-clamp(dot(N,eye),0.,1.),2.);
    float flank=(.22+.35*shimmer+.057*scales)*(1.-smoothstep(.18,.39,x));
    color=color*(diffuse+.085*(1.-spine))+
      reflection*(line*.16+flank*belly+.23*fresnel)+
      vec3(1.,.891,.62)*(.144*spine+.296*shimmer*(1.+scales*.81)+.064*smoothstep(.06,.34,-x))+
      vec3(.87,.95,1.)*pow(gloss,53.)*.54+
      vec3(.208,.224,.208)*smoothstep(.57,.95,-y);
  }else if(kind<2.5){
    vec2 uv=vMark.yz;
    float pupil=length(uv-vec2(.085,.049));
    float width=clamp(fwidth(pupil)*.48,.052,.23);
    vec3 iris=vec3(.98,.872,.539)*(.44+.76*diffuse);
    iris*=1.-.82*smoothstep(.73,.966,length(uv));
    color=mix(vec3(.007,.008,.009),iris,smoothstep(.52-width,.56+width,pupil));
    color+=vec3(.91,1.03,1.16)*pow(gloss,53.);
  }else if(kind<4.5){
    float ray=pow(abs(cos(vMark.y*3.14159)),8.);
    ray=mix(ray,.259,smoothstep(.22,.71,fwidth(vMark.y)));
    float root=1.-smoothstep(0.,.33,vMark.z);
    float rim=smoothstep(.85,.994,vMark.z);
    color=mix(vec3(.73,.485,.197),vec3(.851,.831,.588),vTone)*(.52+.48*diffuse);
    color+=vec3(.69,.851,.94)*(.26*rim+.27*pow(gloss,9.));
    alpha=.046+.29*root+.174*ray+.159*rim;
  }else if(kind<5.5)color=vec3(.127,.059,.032);
  else color=vec3(.643,.213,.052);
  #ifdef REFLECTED
    alpha*=.066;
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
    const mat=new ShaderMaterial({vertexShader,fragmentShader,uniforms:{exposure:{value:.407}},
      side:DoubleSide,transparent:true,depthWrite:true})
    mat.forceSinglePass=true
    const mesh=this.mesh=new InstancedMesh(geo,mat,count)
    mesh.name='Medaka'
    // A school changes pose every tick. Bound the whole sealed cell
    // once, including the fin motion applied in the vertex shader.
    mesh.boundingSphere=new Sphere(new Vector3(),cellRadius)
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
