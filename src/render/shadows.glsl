#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
uniform sampler2DShadow uLocalDepth,uWalkerDepth,uLampDepth;
uniform mat4 uLocalFromEye,uWalkerFromEye,uLampFromEye;
uniform float uLocalAmount,uWalkerAmount;
uniform bool uLampShadow;
uniform vec3 uSuitSlope,uLocalCenter;

// A sample beside the receiver has a different depth even on a perfectly
// flat shield. Fit the plane before branching or applying any normal map.
// Units are shadow depth per shadow texel, including perspective for the lamp.
vec2 receiverSlope(vec3 q,vec2 pitch){
  vec3 plane=cross(dFdx(q),dFdy(q));
  return -plane.xy*sign(plane.z)*pitch/max(abs(plane.z),1.e-22);
}
// Only the map containing the receiver can have self-intersections.
// Extrapolating a near-tangent triangle across the other map can move
// the depth test all the way through a glove or a handrail.
vec2 stationSlope(vec3 q,vec2 pitch){
  #ifdef EVA_RECEIVER
    return vec2(0.);
  #else
    return receiverSlope(q,pitch);
  #endif
}
vec2 boundedSlope(vec2 slope,float limit){
  return slope*min(1.,limit/max(1.e-12,abs(slope.x)+abs(slope.y)));
}
float filterDepth(sampler2DShadow depth,vec3 q,vec2 pitch,vec2 slope,float bias,float radius){
  // Each hardware comparison reads the four adjacent texels. Cover their
  // depth range, then move the reference along the plane at each tap.
  q.z-=bias+.94*(abs(slope.x)+abs(slope.y));
  vec3 u=vec3(pitch.x,0.,slope.x)*radius;
  vec3 v=vec3(0.,pitch.y,slope.y)*radius;
  return .25*(texture(depth,q+u+v)+texture(depth,q-u+v)
             +texture(depth,q+u-v)+texture(depth,q-u-v));
}
float coverage(vec3 q){
  vec2 d=abs(q.xy-.5);
  return (1.-smoothstep(.418,.496,max(d.x,d.y)))*step(.0,q.z)*step(q.z,1.);
}
#ifdef SOLAR_DISC
uniform highp sampler2D uBlockers;
uniform vec2 uDiscSpread;
// Turn the same well-spaced spiral by a different angle at each pixel.
float discTurn(){
  return 6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
}
vec2 discPoint(float i,float count,float turn){
  float a=2.39996323*i+turn;
  return sqrt((i+.5)/count)*vec2(cos(a),sin(a));
}
// Mean depth between this point and whatever hides part of the Sun. A
// blocker only counts if it lies inside the cone subtended by the disc.
float blockerGap(vec3 q,vec2 slope,vec2 pitch,float turn){
  float reach=uDiscSpread.x*min(q.z,.62);
  vec2 grade=slope/pitch;
  float total=0.,weight=0.;
  for(int i=0;i<14;i++){
    vec2 o=discPoint(float(i),14.,turn)*reach;
    float gap=q.z+dot(o,grade)-textureLod(uBlockers,q.xy+o,0.).r;
    // Closer than 11 cm, the edge is narrower than a millimetre.
    float w=step(.0006,gap)*step(length(o)*.8,uDiscSpread.x*gap+.00012);
    total+=w*gap;
    weight+=w;
  }
  return total/max(1.,weight);
}
// Average the comparison over the part of the disc seen from here.
float filterDisc(sampler2DShadow depth,vec3 q,vec2 pitch,vec2 slope,float bias,float radius,float gap,float turn){
  if(radius<.9*pitch.x)return filterDepth(depth,q,pitch,slope,bias,.52);
  q.z-=bias+.94*(abs(slope.x)+abs(slope.y))+.004*gap;
  vec2 grade=slope/pitch;
  float sum=0.;
  for(int i=0;i<18;i++){
    vec2 o=discPoint(float(i),18.,turn)*radius;
    sum+=texture(depth,q+vec3(o,dot(o,grade)));
  }
  return sum/18.;
}
#endif
// The single directional light also illuminates the back of each solar
// blanket. Reuse this exact result for the transmitted component.
float solarVisibility=1.;
float stationVisibility(sampler2DShadow distant,vec3 q,vec2 size){
  vec2 pitch=1./size;
  vec2 slope=stationSlope(q,pitch);
  float nearWeight=0.;
  float shadow=1.;
  #ifdef SOLAR_DISC
    float turn=discTurn();
    float gap=blockerGap(q,slope,pitch,turn);
  #endif
  if(uLocalAmount>0.){
    vec3 nearCoord=(uLocalFromEye*vec4(-vViewPosition,1.)).xyz;
    vec2 stepUV=1./vec2(textureSize(uLocalDepth,0));
    vec2 gradient=stationSlope(nearCoord,stepUV);
    // The cached 6.56 m map may lag the eye by .38 m. Keep its
    // transition inside the valid texels even just before a refresh.
    vec2 offset=abs(nearCoord.xy-uLocalCenter.xy);
    float edge=max(offset.x,offset.y);
    nearWeight=(1.-smoothstep(.312,.433,edge))*uLocalAmount*step(0.,nearCoord.z)*step(nearCoord.z,1.);
    #ifdef SOLAR_DISC
      if(nearWeight>0.)shadow=filterDisc(uLocalDepth,nearCoord,stepUV,gradient,.0000024,uDiscSpread.y*gap,gap,turn);
    #else
    if(nearWeight>0.)shadow=filterDepth(uLocalDepth,nearCoord,stepUV,gradient,.0000024,.53);
    #endif
  }
  if(nearWeight<1.){
    #ifdef SOLAR_DISC
      float farValue=filterDisc(distant,q,pitch,slope,.000011,uDiscSpread.x*gap,gap,turn);
    #else
    float farValue=filterDepth(distant,q,pitch,slope,.000011,.52);
    #endif
    shadow=mix(farValue,shadow,nearWeight);
  }
  // A moving astronaut can cast onto the hull many metres away, outside
  // the close-up map. Widen the filter as the shadow leaves the boots.
  if(uWalkerAmount>0.){
    vec3 suit=(uWalkerFromEye*vec4(-vViewPosition,1.)).xyz;
    vec2 stepUV=1./vec2(textureSize(uWalkerDepth,0));
    vec2 gradient=vec2(0.);
    #ifdef EVA_RECEIVER
      // Limit the correction to about one texel of travel in depth.
      // A pressure sleeve can turn through 90 degrees in a single fold.
      gradient=boundedSlope(receiverSlope(suit,stepUV),stepUV.x*1.24*uSuitSlope.x);
    #endif
    float amount=coverage(suit)*uWalkerAmount;
    if(amount>0.&&shadow>0.){
      float spread=smoothstep(.502,.528,suit.z);
      float value=filterDepth(uWalkerDepth,suit,stepUV,gradient,.0000031,.53+1.84*spread);
      shadow=min(shadow,mix(1.,value,amount));
    }
  }
  solarVisibility=shadow;
  return shadow;
}

float lampVisibility(){
  if(!uLampShadow)return 1.;
  vec4 clip=uLampFromEye*vec4(-vViewPosition,1.);
  vec3 q=clip.xyz/max(clip.w,.001);
  vec2 pitch=1./vec2(textureSize(uLampDepth,0));
  vec2 slope=receiverSlope(q,pitch);
  #ifdef EVA_RECEIVER
    // The same bound for the perspective lamp scales with inverse range.
    slope=boundedSlope(slope,pitch.x*1.24*uSuitSlope.y*max(0.,uSuitSlope.z-q.z));
  #endif
  float w=coverage(q)*(1.-smoothstep(.996,.99995,q.z));
  if(w<=0.)return 1.;
  float sampleDepth=filterDepth(uLampDepth,q,pitch,slope,.000034,1.04);
  return mix(1.,sampleDepth,w);
}
#endif
