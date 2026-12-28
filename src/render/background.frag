varying vec3 vView;
varying vec2 screenUV;
uniform float uAurora;
uniform sampler2D uCurtain;
uniform vec3 uPosition,uSun,uMoon;
uniform vec3 uAppSun,uBeam;
uniform float uSunRadius;
uniform mat3 uWorldToEarth,uWorldToStars,uLunarAxes;
uniform sampler2D uMap,uNight,uSky,uNoise,uLunar;
uniform sampler2D uPages,uAtlas,uRegion;
uniform vec3 uScenePlace;
uniform float uSize,uMoonRadius,uClock,uExposure,uStarGain,uNightGain;
uniform bool uDetailed,uMonitor,uReflection;

const float PI=3.141592653589793;
const float R=6378.137;
const vec3 polarScale=vec3(1.,1.,1.00336409);
float sat1(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
vec2 lonLat(vec3 p){
  return vec2(.5+atan(p.y,p.x)/6.2831853,.5-asin(clamp(normalize(p*polarScale).z,-1.,1.))/PI);
}
vec2 celestial(vec3 p){
  return vec2(.5-atan(p.y,p.x)/6.2831853,.5-asin(clamp(p.z,-1.,1.))/PI);
}
float hash(vec2 p){
  return fract(52.982742*fract(dot(p,vec2(.06711056,.00583715))));
}
vec3 expose(vec3 x){
  x=max(vec3(0.),x*uExposure);
  return x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);
}
vec3 srgb(vec3 c){
  return mix(12.92*c,1.055*pow(max(c,vec3(.0)),vec3(.4166667))-.055,step(vec3(.0031308),c));
}

// Returns the distances to both intersections of a ray with a shell.
vec2 shell(float along,float perp2,float altitude){
  float h=sqrt(max(0.,sq(R+altitude)-perp2));
  return vec2(-along-h,-along+h);
}

// ATMOSPHERE

// Adjust the direct spectrum before the ordinary atmosphere and clouds
// attenuate it. Only pixels covering a rising or setting disc need this.
vec3 limbTransmission(float h){
  if(h>74.)return vec3(1.);
  if(h<0.)return vec3(0.);
  vec3 ramp=max(vec3(0.),vec3(40.,25.,10.)-h);
  float ozone=(4./45.)*sqrt(2.*(R+h))*dot(ramp*sqrt(ramp),vec3(1.,-2.,1.));
  float air=sqrt(2.*PI*(R+h)*8.)*exp(-.125*h);
  return exp(-LIMB_RAY*air-LIMB_OZONE*ozone);
}

vec3 heavens(vec3 local,vec3 sun,float pixel,float height){
  vec3 inertial=uWorldToStars*local;
  float gain=uStarGain;
  vec3 tex=textureLod(uSky,celestial(inertial),max(.0,log2(pixel*672.))).rgb;
  vec3 sky=vec3(.000081,.00012,.000204)+tex*tex*vec3(.046,.056,.074)*gain;
  float aa=max(.000001,pixel*.61);
  float theta=length(local-sun);
  float disc=1.-smoothstep(uSunRadius-aa,uSunRadius+aa,theta);
  float limb=.483+.517*sqrt(max(0.,1.-sq(theta/uSunRadius)));
  if(disc>0.)sky+=vec3(1.,.954,.872)*disc*limb*92.*limbTransmission(height);
  float radius=length(local-uMoon);
  float phase=sat1(.5-.5*dot(uMoon,uSun));
  float size=uMoonRadius/pixel;
  float glow=sq(phase)*.00142*exp(-max(0.,radius-uMoonRadius)*93.);
  sky+=vec3(.82,.89,1.)*glow;
  if(radius<uMoonRadius+aa){
    // Resolve the surface normal on a sphere at the observer's distance.
    // The IAU axes supply true orientation and apparent lunar libration.
    vec3 axis=local-uMoon;
    vec3 p=(axis-uMoon*dot(axis,uMoon))/uMoonRadius;
    float depth=sqrt(max(0.,1.-dot(p,p)));
    vec3 normal=normalize(p-uMoon*depth);
    vec3 rockNormal=uLunarAxes*(uWorldToStars*normal);
    vec2 uv=vec2(.5+atan(rockNormal.y,rockNormal.x)/(2.*PI),.5-asin(clamp(rockNormal.z,-1.,1.))/PI);
    float texels= float(textureSize(uLunar,0).x)/(2.*PI*uMoonRadius);
    vec3 rock=textureLod(uLunar,uv,max(0.,log2(pixel*texels*1.05))).rgb;
    float incidence=max(0.,dot(normal,sun));
    float earthshine=.004+.049*sq(.5+.5*dot(uSun,uMoon));
    float white=mix(3.41,1.464,smoothstep(6.,50.,size));
    vec3 face=pow(rock,vec3(2.36))*(earthshine+white*incidence/(incidence+depth+.044));
    sky=mix(sky,face*limbTransmission(height),1.-smoothstep(uMoonRadius-aa,uMoonRadius+aa,radius));
  }
  return sky;
}

const vec2 tiles=vec2(64.,32.);
vec4 tilePage(vec2 id){
  return textureLod(uPages,fract((id+.5)/tiles),0.);
}
vec2 tileSlot(vec4 page){
  return mod(floor(page.xy*255.+.5),4.);
}
float lightPhase(vec4 page){
  return floor((255.*page.r+.5)/4.);
}
// Daytime pages and their light measurements arrive separately. At
// each edge use the lower of the two neighbors' blend amounts. If the
// two sides use different surveys, meet at the global sample.
float residency(vec4 page,float phase){
  if(phase<0.)return page.b;
  float other=lightPhase(page);
  if(phase==0.)return other==0.?1.:0.;
  return max(0.,(other-1.)/62.);
}
float edgeAge(vec2 id,vec2 f,float age,float phase){
  vec2 d=min(f,1.-f);
  float width=phase<0.?.018:.056;
  if(min(d.x,d.y)>width)return age;
  vec2 side=sign(f-.5);
  if(d.x<width)age=mix(min(age,residency(tilePage(id+vec2(side.x,0.)),phase)),age,smoothstep(.0,width,d.x));
  if(d.y<width)age=mix(min(age,residency(tilePage(id+vec2(0.,side.y)),phase)),age,smoothstep(.0,width,d.y));
  return age;
}
float borderFade(vec2 id,vec2 f,float age){
  return edgeAge(id,f,age,-1.);
}
float nightPost(ivec2 origin,ivec2 post){
  int channel=(post.x&1)+2*(post.y&1);
  return texelFetch(uAtlas,origin+(post>>1),0)[channel];
}
float nightLights(vec2 id,vec2 f,vec2 offset,vec4 page,float footprint,float base){
  vec2 b=clamp(f,.000745,.999255);
  vec2 uv=(offset+vec2((2.+b.x)/3.,.5+.5*b.y))/uSize;
  float phase=lightPhase(page);
  if(phase==1.)return base;
  float age=edgeAge(id,f,residency(page,phase),phase);
  vec4 samples=textureLod(uAtlas,uv,0.);
  if(phase==0.)return mix(base,samples.r*.71,age);
  float value=dot(samples,vec4(.25));
  if(footprint<1.12){
    // Linear reconstruction across packed 2x2 blocks, including odd
    // samples where the two halves live in different RGBA texels.
    vec2 xy=clamp(f*1350.-.5,0.,1348.9998);
    ivec2 p=ivec2(xy);
    ivec2 origin=ivec2(offset)*ivec2(2025,1350)+ivec2(1350,675);
    vec2 k=fract(xy);
    float a=mix(nightPost(origin,p),nightPost(origin,p+ivec2(1,0)),k.x);
    float b=mix(nightPost(origin,p+ivec2(0,1)),nightPost(origin,p+ivec2(1,1)),k.x);
    value=mix(mix(a,b,k.y),value,smoothstep(.39,1.12,footprint));
  }
  return mix(base,value,age);
}

// Screen footprint in kilometres. The atlas stores an extra 2:1 mip level
// so horizon samples can transition smoothly to the global mosaic.
vec4 terrain(vec2 uv,float footprint,bool night){
  float lod=max(0.,log2(max(.001,footprint*.21)));
  vec4 base=vec4(textureLod(uMap,uv,lod).rgb,night?textureLod(uNight,uv,lod).r*uNightGain:0.);
  if(footprint>4.6||!uDetailed)return base;
  vec2 index=fract(uv)*tiles;
  vec4 page=tilePage(floor(index));
  if(page.a==0.)return base;
  vec2 f=fract(index);
  vec2 a=clamp(f,.000372,.999628);
  vec2 b=clamp(f,.000745,.999255);
  vec2 offset=tileSlot(page);
  vec2 fine=(offset+vec2(a.x*2./3.,a.y))/uSize;
  vec2 coarse=(offset+vec2((2.+b.x)/3.,b.y*.5))/uSize;
  vec3 day=mix(texture2D(uAtlas,fine).rgb,texture2D(uAtlas,coarse).rgb,smoothstep(.48,1.2,footprint));
  float lights=night?nightLights(floor(index),f,offset,page,footprint,base.a):0.;
  float age=borderFade(floor(index),f,page.b);
  return mix(base,vec4(day,lights),age*(1.-smoothstep(1.35,4.6,footprint)));
}

// AIRGLOW

// A dark-adapted visual exposure for moonlit terrain and cloud cover.
// Attenuate oblique and crescent light with the lunar phase function.
float lunarLight(vec3 n){
  vec3 moon=normalize((uWorldToEarth*uMoon)*polarScale);
  float phase=sat1(.5-.5*dot(uMoon,uSun));
  float mu=dot(n,moon);
  return phase*phase*phase*smoothstep(-.045,.055,mu)*(.16+.84*max(.0,mu));
}

// CLOUDS
// SEA
// RELIEF

vec3 groundColor(vec3 p,vec3 ray,vec3 sun,float footprint,float elevation,float haze,vec3 curtain) {
  vec3 n=normalize(p*polarScale);
  float mu=dot(n,sun);
  vec2 uv=lonLat(p);
  vec4 surface=terrain(uv,footprint,mu<.05);
  vec3 albedo=pow(surface.rgb,vec3(2.05));
  float water=max(1.-smoothstep(.011,.062,max(surface.r,surface.g)),
    (1.-smoothstep(.053,.213,surface.r))*smoothstep(.005,.048,surface.b-surface.r));
  float h=max(0.,elevation);
  // Albedo distinguishes lakes, inland basins and ice from open water.
  // Submerged banks combine depth with the color of the original mosaic.
  float marine=(1.-smoothstep(-.026,.005,elevation))*smoothstep(.006,.037,surface.b-surface.r);
  water=max(water,marine*(1.-smoothstep(.22,.692,surface.r)));
  if(uDetailed&&uScenePlace.z>.0&&footprint<1.68){
    vec2 offset=(uv-uScenePlace.xy)*vec2(120.,60.);
    float span=max(abs(offset.x),abs(offset.y));
    if(span<.5){
      float level=max(.0,log2(max(.01,footprint*6.75)));
      vec4 detail=textureLod(uRegion,offset+.5,level);
      float mask=(detail.a*255.-160.)/95.;
      float fade=(1.-smoothstep(.29,.5,span))*(1.-smoothstep(.56,1.68,footprint));
      float weight=uScenePlace.z*fade*abs(mask);
      water=mix(water,step(mask,0.),weight);
      surface.rgb=mix(surface.rgb,detail.rgb,weight);
      albedo=pow(surface.rgb,vec3(2.05));
    }
  }
  float night=1.-smoothstep(-.16,.05,mu);
  vec2 optics=airUV(h,mu);
  vec3 sunlight=sunlightAt(optics,haze);
  float shade=cloudShade(p,sun,footprint,mu,h);
  float incidence=mu;
  float ambient=1.;
  float slope=1.;
  if(h>.006&&water<.995&&mu>-.07){
    vec4 local=terrainNormal(n,uv,h,footprint);
    slope=max(.0,dot(n,local.xyz));
    float reach=(1.-water)*smoothstep(.006,.064,h);
    float shadow=ridgeShadow(n,uv,h,sun,footprint,mu);
    float direct=max(.0,dot(local.xyz,sun))*shadow;
    incidence=mix(max(.0,mu),direct,reach);
    ambient*=mix(1.,(.877+.123*shadow)*(.674+.326*slope)*local.w,reach);
  }
  vec3 oceanBase=albedo;
  albedo=winterCover(albedo,surface.rgb,uv,h,slope,footprint,water);
  vec3 indirect=diffuseAt(optics)+vec3(.065,.076,.089)*smoothstep(-.08,.253,mu);
  vec3 light=indirect*(.56+.44*shade)*ambient+sunlight*max(.0,incidence)*shade;
  vec3 color=albedo*light*1.37;
  float moon=lunarLight(n);
  if(water>.001&&(mu>-.13||moon>.001)){
    float bank=marine*(1.-smoothstep(.014,.22,-elevation));
    vec3 lagoon=oceanBase+vec3(.003,.116,.106)*bank*smoothstep(.025,.197,surface.g);
    vec3 ocean=sea(n,ray,sun,uv,lagoon,sunlight*shade,light,footprint,moon);
    color=mix(color,ocean,water);
  }
  vec3 nightFill=mix(albedo*vec3(.022,.036,.062),vec3(.0003,.0007,.0015),water)+vec3(.00071,.0018,.0038);
  color+=night*(curtain*(.1+1.31*albedo)+nightFill*.67+(albedo+.046)*vec3(.026,.037,.052)*moon);
  if(night>0.){
    // The dimmest nonzero measurement is one quantization step above
    // black. Roll it off to avoid hard blocks over country and water.
    float lights=surface.a*smoothstep(.068,.198,surface.a);
    // Retain brightness variations inside built-up areas. The neutral
    // white and sodium spectra are illustrative, not measured RGB.
    float district=textureLod(uNoise,uv*vec2(19.,9.5),max(0.,log2(footprint*.55))).z-.5;
    float core=smoothstep(.246,.782,lights+.54*district);
    vec3 lamps=mix(vec3(1.,.448,.153),vec3(.82,.908,1.),core);
    vec3 city=lamps*(.726*lights*lights+.018*lights);
    city+=vec3(.024,.011,.0036)*textureLod(uNight,uv,1.71).r;
    color+=night*city;
  }
  return color;
}

void main(){
  vec3 local=normalize(vView);
  if(uReflection){
    vec2 p=(screenUV-.5)*1.292;
    float r2=dot(p,p);
    local=vec3(0.,2.*r2-1.,0.);
    local.xz=2.*p*sqrt(max(.0,1.-r2));
  }
  vec3 ro=uPosition*polarScale;
  vec3 ray=normalize((uWorldToEarth*local)*polarScale);
  vec3 sun=normalize((uWorldToEarth*uSun)*polarScale);
  float along=dot(ro,ray);
  float perp2=max(0.,dot(ro,ro)-along*along);
  bool ground=along<0. && perp2<R*R;
  float width=length(dFdx(ray));
  vec3 beyond=local;
  float tangentHeight=112.;
  if(!ground&&along<0.&&perp2<sq(R+75.)){
    // Invert the tangent ray to evaluate the apparent compression of
    // the Sun and Moon as they rise through dense air.
    float b=sqrt(perp2);
    float h=b-R;
    h=b/(1.+.000277*exp(-.125*h))-R;
    h=b/(1.+.000277*exp(-.125*h))-R;
    tangentHeight=h;
    float bend=.019605*exp(-.125*max(0.,h));
    vec3 up=normalize(vec3(0.,1.,0.)-local.y*local);
    beyond=normalize(local-bend*up);
  }
  // The Earthshine map uses a different projection. Only sample the
  // screen-space emission and diffuse lighting in their own view.
  vec4 wash=vec4(0.);
  if(uAurora>.0001&&!uReflection)wash=textureLod(uCurtain,screenUV,4.2);
  vec3 curtain=vec3(.018,.083,.044)*(uAurora*min(1.,wash.a));
  vec3 color=ground?vec3(0.):heavens(beyond,uSun,width,tangentHeight);
  vec3 backdrop=ground?vec3(0.):vec3(1.);
  if(along<0. && perp2<sq(R+112.)){
    vec2 air=shell(along,perp2,112.);
    float stop=ground?shell(along,perp2,0.).x:-along;
    vec3 pc=ro+ray*shell(along,perp2,6.).x;
    vec3 n=normalize(pc);
    float viewCos=max(.04,-dot(n,ray));
    float footprint=max(.08,width*stop/sqrt(viewCos));
    float elevation=0.;
    if(ground)elevation=raiseGround(ro,ray,footprint,stop);
    float haze=hazeAt(lonLat(ro+ray*stop));
    if(ground){
      color=groundColor(ro+ray*stop,ray,sun,footprint,elevation,haze,curtain);
    }
    else atmosphere(ro,ray,sun,-along,air.y,true,haze,color,backdrop);
    clouds(ro,ray,sun,along,perp2,footprint,ground,haze,curtain,color,stop);
    atmosphere(ro,ray,sun,stop,air.x,false,haze,color,backdrop);
  }
  if(along<0.&&perp2<sq(R+334.)){
    color+=airglow(ro,ray,sun,along,perp2,backdrop);
  }
  if(uReflection){
    // Keep dim sea and city lights in RGB. The unused alpha channel
    // carries linear luminance through the reflection map's mip chain.
    vec3 power=clamp(color*.48,0.,1.);
    gl_FragColor=vec4(sqrt(power),dot(power,vec3(.2126,.7152,.0722)));
    return;
  }
  if(uAurora>.0001){
    vec3 emission=textureLod(uCurtain,screenUV,.78).rgb;
    vec3 halo=textureLod(uCurtain,screenUV,2.52).rgb;
    // Bound the energy of subpixel folds by their wider footprint.
    halo=min(halo,2.1*wash.rgb+vec3(.001));
    emission=min(emission,halo*1.34+vec3(.001));
    color+=uAurora*(.57*emission+.281*halo+.207*wash.rgb);
  }
  // Optical spread occurs at the eye, after atmospheric attenuation.
  color+=solarHalo(local,uAppSun,uBeam);
  vec3 display=srgb(expose(color));
  display+=(hash(gl_FragCoord.xy)-.5)/255.;
  gl_FragColor=vec4(uMonitor?pow(max(display,vec3(0.)),vec3(2.2)):display,1.);
}
