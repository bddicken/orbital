uniform sampler2D uBand0,uBand1,uBand2;
uniform bool uClear;
uniform vec4 uProject0,uProject1,uProject2;
uniform vec2 uObserver;
uniform float uTexelKm;

vec2 relativeUV(vec3 p){
  vec2 v=lonLat(p)-uObserver;
  v.x-=floor(v.x+.5);
  return v;
}
vec4 columnAt(vec2 v,float lod){
  vec2 d=abs(v)*vec2(1.,.5);
  float extent=max(d.x,d.y);
  if(extent<.00695)
    return textureLod(uBand0,uProject0.xy+uProject0.zw*v,max(0.,lod));
  if(extent>.0346)
    return textureLod(uBand2,uProject2.xy+uProject2.zw*v,max(0.,lod-3.322));
  vec4 m=textureLod(uBand1,uProject1.xy+uProject1.zw*v,max(0.,lod-1.737));
  if(extent<.0104){
    vec4 n=textureLod(uBand0,uProject0.xy+uProject0.zw*v,max(0.,lod));
    return mix(n,m,smoothstep(.00695,.0104,extent));
  }
  if(extent>.025){
    vec4 f=textureLod(uBand2,uProject2.xy+uProject2.zw*v,max(0.,lod-3.322));
    return mix(m,f,smoothstep(.025,.0346,extent));
  }
  return m;
}
mat3 tangentFrame(vec3 n){
  float r=max(.16,length(n.xy));
  vec3 east=vec3(-n.y,n.x,0.)/r;
  vec3 south=cross(east,n);
  return transpose(mat3(east/(40075.*r),south/20037.5,n));
}
float deckTop(vec4 q){return .965+q.r*1.924;}
float coreBottom(vec4 q){
  float top=q.g*17.;
  return max(1.42,top*(.861-.61*q.b)-.72);
}
float density(vec4 q,float h) {
  float low=q.r*(1.-smoothstep(deckTop(q)-.643,deckTop(q)+.56,h));
  float top=q.g*17.;
  float a=.71+.078*top;
  float mid=q.b*(1.-smoothstep(top-a,top+a,h));
  mid*=smoothstep(coreBottom(q)-.87,coreBottom(q)+.576,h);
  return low*1.68+mid*1.09;
}
float projectSun(float altitude,float cosine){
  return altitude/(.5*cosine+sqrt(.25*cosine*cosine+altitude/(2.*R)));
}

// Offset each shadow in the solar direction at its own elevation.
float cloudShade(vec3 p,vec3 sun,float footprint,float mu,float h){
  if(uClear||mu<.004)return 1.;
  vec3 n=normalize(p);
  vec2 origin=relativeUV(p);
  vec2 light=(tangentFrame(n)*sun).xy;
  float lod=log2(footprint/uTexelKm);
  vec4 deck=columnAt(origin+light*projectSun(max(0.,1.48-h),mu),lod);
  vec4 front=columnAt(origin+light*projectSun(max(0.,4.16-h),mu),lod+.58);
  vec4 storm=columnAt(origin+light*projectSun(max(0.,9.45-h),mu),lod+1.);
  float low=1.67*deck.r*max(0.,deckTop(deck)-max(.376,h));
  float mid=2.46*density(front,max(h+.65,4.16))*(1.-smoothstep(4.,6.8,h));
  float optical=low+mid+4.14*density(storm,9.45)+.31*storm.a;
  return mix(1.,exp(-optical/max(.357,mu)),smoothstep(.006,.061,mu));
}

// March from the upper troposphere down to the surface. Each interval
// follows a concentric shell, so its length naturally grows at the limb.
// Direct sunlight is attenuated inside each bank and by the clouds beyond.
void clouds(vec3 ro,vec3 ray,vec3 sun,float along,float perp2,
            float footprint,bool ground,float haze,inout vec3 color,inout float stop){
  if(uClear||perp2>=sq(R+16.916))return;
  float midDist=shell(along,perp2,6.).x;
  vec3 p=ro+ray*midDist;
  vec3 n=normalize(p);
  vec2 centre=relativeUV(p);
  mat3 frame=tangentFrame(n);
  vec2 line=(frame*ray).xy;
  vec3 daylight=frame*sun;
  float mu=daylight.z;
  float day=smoothstep(-.14,.162,mu);
  float dusk=1.-smoothstep(-.1,.06,mu);
  vec3 pollution=vec3(0.);
  if(mu<.045&&ground){
    // Upwelling artificial light diffuses through the base of a cloud.
    // More distant parts of the city produce a dimmer, warmer glow.
    vec2 base=centre+uObserver;
    float local=textureLod(uNight,base,0.).r;
    float medium=textureLod(uNight,base,1.77).r;
    float wide=textureLod(uNight,base,3.25).r;
    pollution=dusk*vec3(.089,.055,.024)*(.684*local+.235*medium+.16*wide);
  }
  float phase=dot(ray,sun);
  float glancing=pow(max(0.,phase),12.);
  float backward=pow(max(0.,-phase),6.);
  float moon=lunarLight(n);
  vec3 moonDir=frame*normalize((uWorldToEarth*uMoon)*polarScale);
  float twilight=smoothstep(-.146,-.039,mu);
  vec3 nightSky=vec3(.0015,.00245,.0043)+moon*vec3(.0105,.0132,.0172);
  vec3 sky=mix(nightSky,vec3(.046,.074,.116),day)+diffuseAt(airUV(2.,mu))*.691;
  vec3 directLo=solar(1.93,mu,haze);
  vec3 directHi=solar(10.8,mu,haze);
  float lod=log2(footprint/uTexelKm)-.25;
  vec3 result=vec3(0.);
  float transmission=1.;
  float depth=0.;
  float extent=sqrt(sq(R+16.916)-perp2);
  float start=-along-extent;
  // Equal height steps leave stripes along steep cloud walls in a
  // grazing view. Shorten them as the chord length grows, especially
  // when a pixel spans less than a kilometre across the viewing plane.
  float view=max(.0,-dot(n,ray));
  float slant=1.-smoothstep(.15,.52,view);
  float pixel=footprint*sqrt(max(.04,view));
  float detail=1.-smoothstep(.43,1.73,pixel);
  float zoom=(1.-smoothstep(.12,.39,pixel))*(1.-slant);
  float scale=uReflection?0.:.25+.75*smoothstep(-.148,-.041,mu);
  #ifdef LOW
    float count=10.+scale*(4.*detail+slant*mix(6.,30.,detail)+10.*zoom);
  #else
    float count=18.+scale*(4.*detail+slant*mix(11.,58.,detail)+24.*zoom);
  #endif
  // Subtract successive chord distances. dz / cos(view) overestimates
  // the path at a tangent and clips off the rising side of the shell.
  // Keep the spacing continuous when panning or zooming. Only the last
  // interval gets clipped to the boundary when count is fractional.
  int steps=int(ceil(count*(ground?1.:2.)));
  for(int i=0;i<steps;i++){
    if(transmission<.005)break;
    float u=max(ground?0.:-1.,1.-float(i+1)/count);
    float bottom=.376+16.54*u*(.68*u+.32);
    float end=ground?min(stop,-along-sqrt(max(0.,sq(R+bottom)-perp2))):
      -along-extent*u;
    float ds=end-start;
    if(ds<=0.)break;
    float distance=start+ds*.5;
    start=end;
    float h=(sq(along+distance)+(perp2-R*R))/(2.*R);
    vec2 xy=centre+line*(distance-midDist);
    vec4 q=columnAt(xy,lod);
    float d=density(q,h);
    // Spread ice over the inferred high-cloud top. A common altitude
    // everywhere cuts a perfectly circular edge into a grazing ray.
    float iceHeight=9.84+3.2*q.g+1.19*q.a;
    float ice=.135*q.a*exp(-sq((h-iceHeight)*.773));
    float amount=d+ice;
    if(amount<=.0016)continue;
    float tau=amount*ds;
    float alpha=1.-exp(-tau);
    float weight=transmission*alpha;
    float path=0.,face=0.;
    // The local horizon changes appreciably along a grazing sightline.
    float cosSun=mu+(distance-midDist)*(phase-mu*dot(ray,n))/R;
    if(twilight>0.){
      float stepLen=.68+.057*min(footprint,16.);
      vec4 ahead=columnAt(xy+daylight.xy*stepLen,lod+.21);
      float forward=density(ahead,h+cosSun*stepLen);
      face=clamp((d-forward)*1.8,-.7,.55);
      path=.31*d+1.59*forward;
      #ifndef LOW
        vec4 farSide=columnAt(xy+daylight.xy*3.17,lod+1.12);
        path+=2.87*density(farSide,h+cosSun*3.17);
        if(h<5.5&&q.g>.345){
          vec4 above=columnAt(xy+daylight.xy*7.84,lod+1.9);
          path+=3.59*density(above,h+cosSun*7.84);
        }
      #endif
    }
    if(twilight<1.){
      float moonPath=.53*d;
      if(moon>.002){
        vec4 towardsMoon=columnAt(xy+moonDir.xy*1.21,lod+.5);
        moonPath+=1.674*density(towardsMoon,h+moonDir.z*1.21);
      }
      path=mix(moonPath,path,twilight);
    }
    float illum=exp(-path);
    float thin=1.-smoothstep(.05,.62,d);
    float silver=thin*glancing*(.19+.72*illum);
    float body=mix(q.r,q.b,smoothstep(1.624,3.22,h));
    float bounce=.115+.157*body+.038*backward;
    float flux=(.287+.713*max(cosSun,0.))*(bounce+(.638+.216*face)*illum)+silver;
    vec3 sunlit=abs(cosSun)<.117?solar(h,cosSun,haze):
      mix(directLo,directHi,smoothstep(1.,10.8,h));
    vec3 cloud=sky*(.61+.58*illum)+sunlit*flux;
    cloud*=mix(vec3(.779,.885,1.016),vec3(.991,1.,1.025),.78*illum+.16*dusk);
    cloud+=pollution*exp(-.105*h)*(.64+.36*illum)*(.66+.84*sq(1.-q.r*q.b));
    result+=weight*cloud;
    depth+=weight*min(distance,stop);
    transmission*=1.-alpha;
  }
  if(transmission>=1.)return;
  float edge=ground?1.:1.-smoothstep(2.,16.91,sqrt(perp2)-R);
  color=mix(color,result+color*transmission,edge);
  stop=mix(stop,depth+stop*transmission,edge);
}

