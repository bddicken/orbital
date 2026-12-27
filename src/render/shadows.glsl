#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
uniform sampler2DShadow uLocalDepth,uWalkerDepth,uLampDepth;
uniform mat4 uLocalFromEye[LOCAL_TILES],uWalkerFromEye,uLampFromEye;
uniform float uLocalAmount,uWalkerAmount;
uniform bool uLampShadow;
uniform vec3 uSuitSlope,uLocalCenter[LOCAL_TILES];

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
// The close maps are all orthographic. Turn the same two edges of the
// receiving triangle into each one, outside any derivative instruction.
vec2 localSlope(mat3 turn,vec3 dx,vec3 dy,vec2 pitch){
  #ifdef EVA_RECEIVER
    return vec2(0.);
  #else
    vec3 plane=cross(turn*dx,turn*dy);
    return -plane.xy*sign(plane.z)*pitch/max(abs(plane.z),1.e-22);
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
// Castaño's tent filters place each hardware comparison according to its
// phase within a texel. The steps of a shallow diagonal edge disappear,
// where taps at fixed offsets leave a row of teeth stretched along a
// surface that the Sun only grazes. The slope is per texel, as above.
float tentDepth(sampler2DShadow depth,vec3 q,vec2 pitch,vec2 slope,float bias,bool wide){
  q.z-=bias+.94*(abs(slope.x)+abs(slope.y));
  vec2 at=q.xy/pitch,base=floor(at+.5),s=at+.5-base;
  base-=.5;
  // Corner of the tap grid, and the receiver's depth there.
  vec3 origin=vec3(base*pitch,q.z+dot(slope,base-at));
  #define SHADOW_TAP(x,y) texture(depth,origin+vec3(vec2(x,y)*pitch,dot(slope,vec2(x,y))))
  if(!wide){
    vec2 w0=3.-2.*s,w1=1.+2.*s;
    vec2 a=(2.-s)/w0-1.,b=s/w1+1.;
    return (w0.x*w0.y*SHADOW_TAP(a.x,a.y)+w1.x*w0.y*SHADOW_TAP(b.x,a.y)
      +w0.x*w1.y*SHADOW_TAP(a.x,b.y)+w1.x*w1.y*SHADOW_TAP(b.x,b.y))/16.;
  }
  vec2 w0=4.-3.*s,w2=1.+3.*s;
  vec2 a=(3.-2.*s)/w0-2.,b=(3.+s)/7.,c=s/w2+2.;
  return (w0.y*(w0.x*SHADOW_TAP(a.x,a.y)+7.*SHADOW_TAP(b.x,a.y)+w2.x*SHADOW_TAP(c.x,a.y))
    +7.*(w0.x*SHADOW_TAP(a.x,b.y)+7.*SHADOW_TAP(b.x,b.y)+w2.x*SHADOW_TAP(c.x,b.y))
    +w2.y*(w0.x*SHADOW_TAP(a.x,c.y)+7.*SHADOW_TAP(b.x,c.y)+w2.x*SHADOW_TAP(c.x,c.y)))/144.;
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
// Average the comparison over the part of the disc seen from here. A
// close map fills a column of its texture. Keep each tap inside it.
float filterDisc(sampler2DShadow depth,vec3 q,vec2 pitch,vec2 slope,float bias,float radius,float gap,float turn,vec2 column){
  if(radius<1.3*pitch.y)return tentDepth(depth,q,pitch,slope,bias,true);
  q.z-=bias+.94*(abs(slope.x)+abs(slope.y))+.004*gap;
  vec2 grade=slope/pitch;
  float sum=0.;
  for(int i=0;i<18;i++){
    vec2 o=discPoint(float(i),18.,turn)*radius*vec2(column.y-column.x,1.);
    o.x=clamp(q.x+o.x,column.x+pitch.x,column.y-pitch.x)-q.x;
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
  // Keep derivatives at pixel centres. Only the comparison itself
  // needs to move to an MSAA sample inside this primitive.
  vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
  // Fill in from the finest map outwards. The part of the pixel that is
  // still open after the last one falls to the map of the whole station.
  float shadow=0.,open=1.;
  #ifdef SOLAR_DISC
    float turn=discTurn();
    float gap=blockerGap(q,slope,pitch,turn);
  #endif
  if(uLocalAmount>0.){
    vec2 stepUV=1./vec2(textureSize(uLocalDepth,0));
    vec2 tile=vec2(stepUV.x*float(LOCAL_TILES),stepUV.y);
    float scale=1.;
    for(int i=0;i<LOCAL_TILES;i++){
      vec3 near=(uLocalFromEye[i]*vec4(vShadowPoint,1.)).xyz;
      // A cached map may lag the eye by a few percent of its width. Keep
      // its transition inside the valid texels even before a refresh.
      vec2 offset=abs(near.xy-uLocalCenter[i].xy);
      float weight=(1.-smoothstep(.312,.4,max(offset.x,offset.y)))*uLocalAmount*step(0.,near.z)*step(near.z,1.);
      if(weight>0.){
        vec2 gradient=localSlope(mat3(uLocalFromEye[i]),dx,dy,tile);
        near.x=(near.x+float(i))/float(LOCAL_TILES);
        float bias=.0000014+.000001/scale;
        #ifdef SOLAR_DISC
          vec2 column=vec2(i,i+1)/float(LOCAL_TILES);
          float value=filterDisc(uLocalDepth,near,stepUV,gradient,bias,uDiscSpread.y*scale*gap,gap,turn,column);
        #else
          float value=tentDepth(uLocalDepth,near,stepUV,gradient,bias,FINE_SHADOWS&&i<2);
        #endif
        shadow+=open*weight*value;
        open*=1.-weight;
        if(open<=0.)break;
      }
      scale/=LOCAL_STEP;
    }
  }
  if(open>0.){
    #ifdef SOLAR_DISC
      float farValue=filterDisc(distant,q,pitch,slope,.000011,uDiscSpread.x*gap,gap,turn,vec2(0.,1.));
    #else
      float farValue=tentDepth(distant,q,pitch,slope,.000011,false);
    #endif
    shadow+=open*farValue;
  }
  // A moving astronaut can cast onto the hull many metres away, outside
  // the close-up map. Widen the filter as the shadow leaves the boots.
  if(uWalkerAmount>0.){
    vec3 suit=(uWalkerFromEye*vec4(vShadowPoint,1.)).xyz;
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
  vec4 clip=uLampFromEye*vec4(vShadowPoint,1.);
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
