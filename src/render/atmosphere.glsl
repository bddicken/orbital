// Precomputed finite solar disc, multiple scattering and diffuse light.
// Keep the texture mapping in sync with air.ts and build-atmosphere.ts.
uniform sampler2D uAir;
vec2 airUV(float h,float mu){
  float d=mu+sqrt(h*(2.*R+h))/(R+h);
  return clamp(vec2((d/(abs(d)+.114)+.8125)/1.75,sqrt(h/112.)),0.,1.);
}
vec3 sunlightAt(vec2 uv){
  return textureLod(uAir,(.5+vec2(383.,175.)*uv)/vec2(384.,264.),0.).rgb;
}
vec3 ambientAt(vec2 uv){
  return textureLod(uAir,(vec2(.5,176.5)+vec2(191.,87.)*uv)/vec2(384.,264.),0.).rgb;
}
vec3 diffuseAt(vec2 uv){
  return textureLod(uAir,(vec2(192.5,176.5)+vec2(191.,87.)*uv)/vec2(384.,264.),0.).rgb;
}
vec3 solar(float h,float mu){
  return sunlightAt(airUV(h,mu));
}

// Each leg terminates at the surface, a cloud or a tangent point. Set the
// interval lengths in distance from that low point. The quadratic change of
// variables concentrates samples in the optically dense bottom kilometres.
void atmosphere(vec3 ro,vec3 ray,vec3 sun,float low,float high,bool farLeg,
                inout vec3 radiance,inout vec3 visibility) {
  float c=dot(ray,sun);
  float phaseR=.1875*(1.+c*c);
  const float g=.78;
  float phaseM=.25*(1.-g*g)/pow(max(.01,1.+g*g-2.*g*c),1.5);
  const vec3 bRay=vec3(.005802,.013558,.0331);
  const vec3 bOzone=vec3(.00065,.001881,.000085);
  float width=high-low;
  #ifdef LOW
    const int steps=8;
  #else
    const int steps=13;
  #endif
  float signStep=(farLeg?1.:-1.)/float(steps);
  vec3 moon=normalize((uWorldToEarth*uMoon)*polarScale);
  float phase=sat1(.5-.5*dot(uMoon,uSun));
  vec3 moonlit=vec3(.0081,.0112,.0165)*phase*phase*phase;
  float noise=(hash(gl_FragCoord.xy)-.5)*.053;
  // A sunlit slant column is also illuminated from the neighbouring
  // atmosphere. Fade this broad skylight out on the dark side of the limb.
  vec3 lowPoint=normalize(ro+ray*low);
  float slant=1.-smoothstep(.015,.45,abs(dot(lowPoint,ray)));
  float daylight=smoothstep(-.096,.29,dot(lowPoint,sun));
  vec3 horizon=daylight*slant*vec3(.042,.138,.353);
  for(int i=0;i<steps;i++){
    float f=(float(i)+.5)/float(steps);
    if(farLeg)f=1.-f;
    float dist=low+width*f*f;
    float ds=2.*width*f*signStep;
    vec3 p=ro+ray*(dist+ds*noise);
    float r=length(p);
    float h=clamp(r-R,.0,112.);
    float mu=dot(p,sun)/r;
    vec2 uv=airUV(h,mu);
    vec3 light=sunlightAt(uv);
    vec3 ambient=ambientAt(uv);
    vec3 a=bRay*exp(-h*.125);
    float m=.00444*exp(-h*.8333333);
    vec3 o=bOzone*max(0.,1.-abs(h-25.)/15.);
    vec3 extinction=a+m+o;
    vec3 atten=exp(-extinction*ds);
    vec3 indirect=ambient+horizon+moonlit*max(0.,dot(p,moon)/r)*.314;
    vec3 src=(a*phaseR+m*.9*phaseM)*light+(a+.9*m)*indirect;
    // Closed integral for constant coefficients within each short segment.
    radiance=mix(src/extinction,radiance,atten);
    visibility*=atten;
  }
}
