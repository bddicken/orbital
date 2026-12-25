// On tailored pieces use the dimensions of the unrolled sheet. The
// material coordinates stay with the cloth as it wraps around a bag.
// Other padding and curved ducts retain the room-space projection.
export const wovenSurface=`
  vec4 base=cabinTexture(uFinish,vSurface*1.07,w);
  vec3 relief=base.xyz*.099;
  float openness=0.,welt=0.,thread=0.,press=0.;
  #ifdef SEWN_PANEL
  if(vLoom.z>.0001){
    vec2 metric=vLoom.xy*vLoom.zw;
    vec2 sx=dFdx(metric),sy=dFdy(metric);
    vec3 px=dFdx(vSurface),py=dFdy(vSurface);
    float orientation=sign(sx.x*sy.y-sx.y*sy.x);
    vec3 x=orientation*(px*sy.y-py*sx.y);
    vec3 y=orientation*(py*sx.x-px*sy.x);
    x*=inversesqrt(max(dot(x,x),1.e-23));
    y*=inversesqrt(max(dot(y,y),1.e-23));
    float width=min(vLoom.z,vLoom.w);
    float webbing=1.-smoothstep(.046,.109,width);
    relief*=1.-.66*webbing;
    #ifndef SOFT_ONLY
      vec2 pitch=vec2(4.42);
      // Closer warp on narrow webbing, always parallel to its length.
      pitch+=webbing*(vLoom.z>vLoom.w?vec2(-1.2,1.86):vec2(1.86,-1.2));
      vec3 yarn=cabinData(uGrain,metric*pitch+vLoom.wz*1.47);
      relief+=.132*(x*yarn.x+y*yarn.y);
      openness=yarn.z;
    #endif

    // Fold and needle track. Resolve the thread and pierced holes only
    // until a display pixel is wider than their pitch. Average the seam
    // across that footprint to keep the fine line steady in flight.
    vec2 dist=min(vLoom.xy,1.-vLoom.xy)*vLoom.zw;
    float margin=clamp(width*.064,.00163,.0064);
    bool side=dist.x<dist.y;
    vec3 across=side?x:y;
    float edge=side?dist.x:dist.y;
    float along=side?metric.y:metric.x;
    float flip=side?vLoom.x:vLoom.y;
    across*=sign(.5-flip);
    vec2 foot=abs(sx)+abs(sy);
    float pixel=max(.000053,side?foot.x:foot.y);
    float blur=side?foot.y:foot.x;
    float stepSize=mix(.0038,.00288,webbing);
    float phase=along/stepSize;
    float resolve=1.-smoothstep(.00066,stepSize*.72,blur);
    float dash=mix(.63,smoothstep(.12,.42,abs(fract(phase)-.5)),resolve);
    float trough=edge-margin;
    float s=trough/(.00096+.41*pixel);
    float sew=exp(-s*s)*(.00124/(.00124+pixel));
    float roll=edge/max(.0001,margin)-.51;
    welt=exp(-12.*roll*roll)*(1.-smoothstep(.0017,.0082,pixel));
    press=sew*(.55+.45*(1.-dash));
    float ridge=trough/(.000345+.48*pixel);
    thread=dash*exp(-ridge*ridge)*(.0008/(.0008+pixel));
    relief+=across*(.51*roll*welt-.31*sew*s+.28*thread*ridge);
  }else
  #endif
  {
    #ifndef SOFT_ONLY
      vec4 yarn=cabinTexture(uGrain,vSurface*4.83,w);
      relief+=yarn.xyz*.127;
      openness=yarn.w;
    #endif
  }
  float lift=clamp(.922+.035*base.w+.132*openness+.036*welt-.37*press,.48,1.31);
  diffuseColor.rgb*=vec3(1.,.997,.987)*lift;
  diffuseColor.rgb+=thread*vec3(.358,.344,.312);
  roughnessFactor=clamp(.882-.021*base.w-.061*openness-.062*thread,.704,.977);
`

// A broad sheen at grazing angles from the loops of fibre. With
// roughness 0.5 the Estevez–Kulla distribution reduces to sin²(theta).
// Neubelt visibility stays bounded at silhouettes.
export const threadReflection=`
  vec3 fibreHalf=normalize(geometryViewDir+incoming);
  float NdotH=saturate(dot(geometryNormal,fibreHalf));
  float NdotV=saturate(dot(geometryNormal,geometryViewDir));
  float NdotL=saturate(dot(geometryNormal,incoming));
  float sheen=(1.-NdotH*NdotH)*.159155/max(.025,NdotV+NdotL-NdotV*NdotL);
  highlights+=energy*sheen*(vec3(.054)+.118*sqrt(max(vec3(.0),diffuseColor.rgb)));
`
