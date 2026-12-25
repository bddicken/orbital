// Near-field ambient occlusion. Reconstruct the surface normal from the
// nearer of the two one-sided position derivatives on each screen axis.
varying vec2 vUV;
uniform sampler2D uDepth;
uniform vec2 uPixel,uFov,uClip;
uniform float uRange;
uniform vec4 uBody[48];
uniform int uCrewSize;
uniform bool uCabin;
uniform vec3 uCrewCenter;
uniform sampler2D uCaster;
uniform int uSources;
uniform float uFill;
uniform mat4 uProject[4];
uniform vec4 uPlace[4],uEmitter[4],uCone[4],uPower[4];

vec3 moment(vec2 uv,vec2 tile,float level){
  // Stay within this lamp's quadrant, including the upper mip level.
  float margin=exp2(ceil(level))*.5/512.;
  vec2 p=clamp(uv,vec2(margin),vec2(1.-margin));
  return textureLod(uCaster,p*.5+tile,level).rgb;
}
float occluded(vec2 uv,vec2 tile,float level,float depth){
  vec3 m=moment(uv,tile,level);
  float w=1./max(.0001,m.g);
  float mean=m.r*w;
  float variance=max(.000004,m.b*w-mean*mean);
  float delta=max(0.,depth-mean);
  return m.g*delta*delta/(delta*delta+variance);
}

// Separable soft shadow. The apparent source width grows in proportion
// to the distance between the blocker and receiver. A strip light makes
// an elongated penumbra whose long axis follows the fixture.
float castShadow(int i,vec3 p,vec3 N,float cosine){
  vec4 q=uProject[i]*vec4(p+N*.0031,1.);
  if(q.w<.04)return 0.;
  vec2 uv=.5+.5*q.xy/q.w;
  float edge=max(abs(uv.x-.5),abs(uv.y-.5));
  if(edge>.5)return 0.;
  vec2 tile=uPower[i].zw;
  vec4 axes=uEmitter[i];
  float a=length(axes.xy),b=length(axes.zw);
  vec2 along=a>b?axes.xy:axes.zw;
  float center=uPlace[i].w;
  float plane=max(.12,center-.178);
  float radius=max(0.,1./plane-1./q.w)*max(a,b);
  float lod=clamp(log2(1.+radius*425.),0.,5.3);
  vec3 search=moment(uv,tile,lod);
  if(search.g<.002)return 0.;
  float blocker=max(.06,center+search.r/search.g);
  float width=max(0.,1./blocker-1./q.w);
  float level=clamp(log2(1.+512.*width*max(.48*max(a,b),1.67*min(a,b))),0.,5.1);
  float depth=q.w-center-.0026-.0024*(1.-cosine);
  vec2 stepUV=along*(width*.398);
  float cover=.229*occluded(uv,tile,level,depth);
  cover+=.211*(occluded(uv-stepUV,tile,level,depth)+occluded(uv+stepUV,tile,level,depth));
  cover+=.1745*(occluded(uv-2.*stepUV,tile,level,depth)+occluded(uv+2.*stepUV,tile,level,depth));
  // The face resolves its own near-field occlusion on the animated
  // mesh. Keep projections from more distant limbs and other objects.
  vec3 head=p-uBody[0].xyz;
  float local=(1.-smoothstep(.021,.039,dot(head,head)))*(1.-smoothstep(.141,.277,q.w-blocker));
  return cover*(1.-smoothstep(.41,.5,edge))*(1.-.951*local);
}

float crew(vec3 p,vec3 N){
  vec3 diff=uCrewCenter-p;
  float range=dot(diff,diff);
  if(range>10.24)return 0.;
  float ambient=0.;
  if(range<3.24)for(int i=0;i<24;i++){
    if(i>=uCrewSize)break;
    vec4 origin=uBody[i*2],span=uBody[i*2+1];
    vec3 q=origin.xyz-p;
    float r=origin.w*.846;
    vec3 v=span.xyz;
    vec3 nearPoint=q-v*clamp(dot(q,v)*span.w,-1.,0.);
    float range2=max(dot(nearPoint,nearPoint),.00001);
    float horizon=max(0.,dot(N,nearPoint)-.007)*inversesqrt(range2);
    float omega=min(1.,r*r/range2);
    ambient+=horizon*omega*(1.-smoothstep(.39,1.42,range2));
  }
  float blocked=0.,total=uFill;
  for(int i=0;i<4;i++){
    if(i>=uSources)break;
    vec4 light=uPlace[i];
    vec3 delta=light.xyz-p;
    float d2=max(.0001,dot(delta,delta));
    vec3 L=delta*inversesqrt(d2);
    float cosine=dot(L,N);
    if(cosine<=0.)continue;
    vec4 cone=uCone[i];
    float projected=dot(cone.xyz,cone.xyz)>.01?clamp(dot(L,cone.xyz)/cone.w,0.,2.):1.;
    float falloff=clamp((.023+light.w*light.w)/(.023+d2),.034,3.1);
    float weight=uPower[i].x*uPower[i].y*cosine*falloff*projected;
    if(weight<.00002)continue;
    total+=weight;
    blocked+=weight*castShadow(i,p,N,cosine);
  }
  float direct=blocked/max(.001,total);
  return min(.238,.13*ambient)+.71*direct*(1.-smoothstep(5.7,10.24,range));
}
float depthAt(vec2 uv){
  float d=texture2D(uDepth,uv).x;
  return (uClip.x*uClip.y)/(uClip.y*(1.0-d)+uClip.x*d);
}
vec3 pointAt(vec2 uv){
  return vec3((uv*2.-1.)*uFov,-1.)*depthAt(uv);
}
vec3 tangent(vec3 at,vec2 offset){
  vec3 f=pointAt(vUV+offset)-at;
  vec3 b=at-pointAt(vUV-offset);
  return abs(f.z)<abs(b.z)?f:b;
}
void main(){
  vec3 at=pointAt(vUV);
  float z=-at.z;
  if(z>uRange*2.){
    gl_FragColor=vec4(0.,z,0.,1.);
    return;
  }
  vec3 dx=tangent(at,vec2(uPixel.x,0.));
  vec3 dy=tangent(at,vec2(0.,uPixel.y));
  vec3 N=normalize(cross(dx,dy));
  #ifdef FINE_LIGHT
    gl_FragColor=vec4(crew(at,N),z,0.,1.);
    return;
  #endif
  float span=clamp(.32*z,.113,.32+.023*z);
  float pixels=min(110.,span/(2.*z*uFov.y*uPixel.y));
  float bias=max(.0013,z*.00095);
  float phi=6.2831853*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec2 dir=vec2(cos(phi),sin(phi));
  mat2 spiral=mat2(-.737369,.67549,-.67549,-.737369);
  float sum=0.;
  for(int i=0;i<15;i++){
    float u=(float(i)+.7)/15.;
    vec2 uv=vUV+dir*uPixel*(2.+pixels*u*u);
    vec3 diff=pointAt(uv)-at;
    float len2=dot(diff,diff)+.0000007;
    float w=1.-smoothstep(.002,1.,len2/(span*span));
    sum+=w*max(0.,(dot(diff,N)-bias)*inversesqrt(len2)-.03);
    dir=spiral*dir;
  }
  float ao=min(1.,sum*.187)*(1.-smoothstep(uRange*.81,uRange*2.,z));
  // The cabin already carries traced fixture shadows. Keep just enough
  // of this near-field term for moving hardware and silhouette contact.
  if(uCabin)ao*=.41;
  if(uCrewSize>0)ao+=crew(at,N);
  gl_FragColor=vec4(ao,z,0.,1.);
}
