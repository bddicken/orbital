uniform sampler2D uRelief,uHeights;

// Decode 20..255 to kilometres. A shifted square root gives low hills
// more precision. Keep negative values for continental-shelf color.
float metresToKm(float code){
  float q=(code*255.-20.)/235.;
  return q<0.?-.5*sq(q*11.75):sq(.2+2.8*q)-.04;
}

float reliefAt(vec2 uv,float footprint){
  float level=max(0.,log2(max(.001,footprint*.18)));
  if(footprint<5.4&&uDetailed){
    vec2 point=fract(uv)*tiles;
    vec4 page=tilePage(floor(point));
    if(page.a>.66){
      vec2 f=fract(point);
      float samples=page.a>.9?1350.:675.;
      vec2 coord=(tileSlot(page)+(1.+f*samples)/1352.)/uSize;
      float fine=metresToKm(textureLod(uHeights,coord,0.).r);
      float age=borderFade(floor(point),f,page.b)*(1.-smoothstep(1.23,5.4,footprint));
      if(age>.999)return fine;
      float coarse=metresToKm(textureLod(uRelief,uv,level).r);
      return mix(coarse,fine,age);
    }
  }
  return metresToKm(textureLod(uRelief,uv,level).r);
}

float landHeight(vec2 uv,float footprint){
  return max(0.,reliefAt(uv,footprint));
}

// The tangent plane supplies map derivatives, but the intersection distance
// to each trial height retains Earth's curvature. Distances are in km.
float ascent(float h,float cosView){
  float a=R*cosView;
  float h2=h*(2.*R+h);
  return h2/(a+sqrt(a*a+h2)+.0001);
}
float raiseGround(vec3 origin,vec3 ray,float footprint,inout float stop){
  vec3 p=origin+ray*stop;
  vec3 n=normalize(p);
  vec3 track=tangentFrame(n)*ray;
  float cosine=max(.001,-track.z);
  vec2 uv=lonLat(p);
  float datum=reliefAt(uv,footprint);
  if(datum<=.004||footprint>13.)return datum;
  float height=datum;
  if(cosine<.998){
    if(cosine>.689){
      // Near nadir the fixed point converges in two small corrections.
      for(int i=0;i<2;i++){
        vec2 point=uv-track.xy*ascent(height,cosine);
        height=landHeight(point,footprint);
      }
    }else{
      // Search toward the ground to hit the near side of an intervening
      // ridge first. Refine the crossing within the last height interval.
      float top=min(9.,max(2.2,datum*2.+.82));
      #ifdef LOW
        const int steps=5;
      #else
        const int steps=9;
      #endif
      float dh=top/float(steps);
      float high=top,low=0.,above=top,below=datum;
      for(int i=1;i<steps;i++){
        float test=top-dh*float(i);
        float error=test-landHeight(uv-track.xy*ascent(test,cosine),footprint);
        if(error<=.0){low=test;below=-error;break;}
        high=test;above=error;
      }
      for(int j=0;j<2;j++){
        float test=mix(low,high,clamp(below/(above+below+.00001),.21,.79));
        float error=test-landHeight(uv-track.xy*ascent(test,cosine),footprint);
        if(error<.0){low=test;below=-error;}
        else{high=test;above=error;}
      }
      height=mix(low,high,below/(above+below+.00001));
    }
  }
  stop-=ascent(height,cosine);
  return height;
}

// Reconstruct east and south slopes with physical post spacing. The sunlit
// normal is independent of camera direction and the fixed image mosaic.
vec4 terrainNormal(vec3 n,vec2 uv,float h,float footprint){
  vec3 east=normalize(vec3(-n.y,n.x,0.));
  vec3 south=cross(east,n);
  float spacing=clamp(.766*footprint,.345,7.);
  vec2 stepUV=spacing/vec2(40075.*max(.1,length(n.xy)),20037.5);
  float e=landHeight(uv+vec2(stepUV.x,0.),footprint);
  float w=landHeight(uv-vec2(stepUV.x,0.),footprint);
  float s=landHeight(uv+vec2(0.,stepUV.y),footprint);
  float d=landHeight(uv-vec2(0.,stepUV.y),footprint);
  float valley=max(0.,e+w+s+d-4.*h)/spacing;
  vec3 slope=normalize(n-(east*(e-w)+south*(s-d))*(.492/spacing));
  return vec4(slope,clamp(1.-.413*valley,.53,1.));
}

float ridgeShadow(vec3 n,vec2 uv,float h,vec3 sun,float footprint,float mu){
  if(mu>.719||mu<-.051)return 1.;
  vec2 light=(tangentFrame(n)*sun).xy;
  float distance=max(.558,footprint*1.15);
  float shade=1.;
  #ifdef LOW
    const int samples=4;
  #else
    const int samples=8;
  #endif
  for(int k=0;k<samples;k++){
    float height=h+mu*distance+distance*distance/(2.*R);
    if(height>8.86||shade<.01)break;
    float clearance=height-landHeight(uv+light*distance,footprint);
    float soft=.083+distance*.022;
    shade=min(shade,smoothstep(-soft,soft,clearance+.027));
    distance*=1.852;
  }
  return mix(shade,1.,smoothstep(.49,.719,mu));
}

// The second GFS plane also holds snow depth and fractional sea ice.
// Modulate the quarter-degree field by local altitude and surface type.
// Tree cover and bare cliffs darken a snowy mountain from orbit.
vec3 winterCover(vec3 ground,vec3 reflectance,vec2 uv,float h,float slope,float footprint,inout float water){
  vec2 cover=textureLod(uWind,uv,.0).ba;
  if(max(cover.r,cover.g)<.009)return ground;
  float lod=log2(footprint);
  vec3 zone=textureLod(uNoise,uv*vec2(103.,51.5),max(.0,lod+1.27)).rgb-.5;
  vec3 fleck=textureLod(uNoise,uv*vec2(541.,270.5)+zone.gb*.134,max(.0,lod+3.44)).rgb-.5;
  float grain=zone.r*.41+zone.g*.25+fleck.b*.41+fleck.g*.16;
  float openWater=water;
  if(cover.y>.015&&water>.01){
    // Repeat the advection field at two independent scales and rotations.
    // The hash-free lookup remains stable through a moving window.
    vec2 frame=uv*vec2(52.,57.);
    vec2 swell=textureLod(uNoise,uv*6.,2.65).rg-.5;
    float front=textureLod(uNoise,frame+.082*swell,max(.0,lod+1.02)).a;
    vec2 q=vec2(106.*uv.x+49.*uv.y,49.*uv.x-106.*uv.y);
    float small=textureLod(uNoise,q+.13*swell,max(.0,lod+2.35)).a;
    float busy=front*.674+small*.325+grain*.157;
    float fraction=cover.y+.931*(busy-.5);
    float concentration=smoothstep(.108,.884,fraction);
    concentration*=smoothstep(.016,.246,cover.y);
    float mask=water*concentration;
    water-=mask;
    vec3 ice=vec3(.663,.776,.834)*(.742+.22*busy+.126*grain);
    ground=mix(ground,ice,mask/max(.0001,1.-water));
  }
  if(cover.x>.009&&openWater<.995){
    float mean=max(0.,metresToKm(textureLod(uRelief,uv,2.36).r));
    float delta=clamp(h-mean,-1.55,1.8);
    float depth=cover.x*cover.x*1.5;
    float index=cover.x*(1.+.22*delta)+.083*delta+grain*.12;
    float mask=smoothstep(.027,.242,index)*smoothstep(.001,.012,depth);
    float rock=smoothstep(.12,.5,1.-slope);
    float canopy=smoothstep(.001,.058,reflectance.g-reflectance.r)*
      (1.-smoothstep(.196,.397,reflectance.r))*(1.-smoothstep(2.25,4.22,h));
    float valley=smoothstep(.05,.546,-delta);
    float snowAlbedo=(1.-.713*canopy)*(1.-.69*rock)*(.93-.32*valley+.187*grain);
    vec3 snow=max(ground,vec3(.786,.813,.846)*snowAlbedo);
    ground=mix(ground,snow,mask*(1.-openWater));
  }
  return ground;
}
