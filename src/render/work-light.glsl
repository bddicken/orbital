uniform highp sampler2DArrayShadow uWorkDepth;
uniform vec4 uWorkDiscs[WORK_SAMPLES];
uniform mat3 uWorkBasis[2];
uniform vec3 uWorkOrigin[2];
uniform vec4 uWorkBounds[2];
uniform float uWorkPower;

#ifndef EVA_RECEIVER
uniform vec4 uWorkParts[48];
uniform int uWorkCount;
uniform vec3 uWorkCenter;

// Moving crew occlude the fixtures even when the helmet camera hides
// the shell. Test the ray segment against the whole suit, then against
// the individual limbs. The penumbra grows with distance off the hull.
float suitVisibility(vec3 p,vec3 ray,float lengthToLamp){
  vec3 diff=uWorkCenter-p;
  diff-=ray*clamp(dot(diff,ray),0.,lengthToLamp);
  if(dot(diff,diff)>2.56)return 1.;
  float light=1.;
  for(int k=0;k<uWorkCount;k++){
    vec4 base=uWorkParts[k*2];
    vec3 v=uWorkParts[k*2+1].xyz;
    vec3 q=base.xyz-p;
    float t=dot(v,ray);
    float axis=(dot(q,ray)*t-dot(q,v))/max(.000001,dot(v,v)-t*t);
    q+=v*clamp(axis,0.,1.);
    float d=dot(ray,q);
    if(d<=0.||d>=lengthToLamp)continue;
    float penumbra=.005+.091*d/lengthToLamp;
    float gap=length(q-ray*d)-.952*base.w;
    float cover=1.-smoothstep(-penumbra,penumbra,gap);
    cover*=smoothstep(0.,.028,min(d,lengthToLamp-d));
    light=min(light,1.-cover);
    if(light<.001)break;
  }
  return light;
}
#endif

// Offset towards the emitter along the receiver normal, by at
// most one projected texel. Each hardware PCF lookup covers one
// stratum on the two apertures.
float workVisibility(int i,vec3 q,vec3 plane){
  float pitch=3./float(textureSize(uWorkDepth,0).x);
  plane*=inversesqrt(max(dot(plane,plane),1.e-26));
  q-=plane*(sign(dot(plane,q))*(.0012+.94*q.z*pitch));
  vec2 center=vec2(.5)+q.xy/(3.*q.z);
  float z=(q.z-.0007)/16.;
  float sum=0.;
  for(int k=0;k<WORK_SAMPLES;k++){
    vec2 offset=i==0?uWorkDiscs[k].xy:uWorkDiscs[k].zw;
    vec2 uv=center-offset/(3.*q.z);
    sum+=texture(uWorkDepth,vec4(uv,float(i*WORK_SAMPLES+k),z));
  }
  return sum/float(WORK_SAMPLES);
}

vec3 workColor(int i){
  return i==0?vec3(20.6,18.1,14.5):vec3(7.5,7.78,7.94);
}
// The two volumes occupy disjoint regions along the station's X axis.
// Their packed halves share a texture, so fade before the filter can
// reach the edge. The first moment preserves the side returning light.
void workBounce(vec3 p,vec3 n,vec3 ray,inout vec3 irradiance,inout vec3 radiance){
  int i=p.x<.5*(uWorkBounds[0].x+uWorkBounds[1].x)?0:1;
  vec4 box=uWorkBounds[i];
  vec3 reach=(p+.13*n-box.xyz)/box.w;
  float d=max(max(abs(reach.x),abs(reach.y)),abs(reach.z));
  // Two columns of tiles with two reflectors in the last column.
  float limit=.5-2./float(textureSize(uStationLight,0).x);
  if(d>=limit)return;
  vec3 uvw=.5+reach;
  uvw.x=(uvw.x+float(i))*.5;
  vec4 t=readProbe(uvw,vec3(1.,2.,2.));
  vec2 facing=vec2(dot(n,t.xyz),dot(ray,t.xyz));
  vec2 shape=(3.*facing*facing-dot(t.xyz,t.xyz))/max(1.,t.w);
  vec2 power=max(vec2(0.),.94*t.w+vec2(1.94,2.26)*facing+vec2(.42,.65)*shape);
  vec3 spill=workColor(i)*(uWorkPower*(1.-smoothstep(.429,limit,d))/8192.);
  irradiance+=power.x*spill;
  radiance+=power.y*spill*RECIPROCAL_PI;
}

bool workLight(vec3 position,vec3 normal,out IncidentLight beam){
  vec3 plane=cross(dFdx(position),dFdy(position))*mat3(viewMatrix);
  vec3 p=cameraPosition+position*mat3(viewMatrix);
  // Unity faces aft. The entire Destiny beam ends forward of that
  // fixture, so only one cone can contribute at a given point.
  int i=p.x<uWorkOrigin[0].x?0:1;
  vec3 delta=p-uWorkOrigin[i];
  float d2=dot(delta,delta);
  if(d2>169.||d2<.0036)return false;
  vec3 q=uWorkBasis[i]*delta;
  float inv=inversesqrt(d2);
  float aim=q.z*inv;
  if(aim<=.571)return false;
  beam.direction=mat3(viewMatrix)*(-delta*inv);
  float incidence=dot(normal,beam.direction);
  if(incidence<=0.)return false;
  float energy=workVisibility(i,q,uWorkBasis[i]*plane);
  #ifndef EVA_RECEIVER
    if(uWorkCount>0&&energy>0.)energy*=suitVisibility(p,-delta*inv,d2*inv);
  #endif
  if(energy<=0.)return false;
  energy*=smoothstep(.571,.961,aim)*(1.-smoothstep(81.,169.,d2));
  beam.color=workColor(i)*(uWorkPower*energy/(d2+.46));
  beam.visible=true;
  return true;
}
