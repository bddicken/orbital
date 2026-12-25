uniform sampler2D uWind;

// Unpolarized Fresnel reflection of air at a water surface.
float waterFresnel(float cosine){
  const float water=1.334;
  float ct=sqrt(1.-(1.-cosine*cosine)/(water*water));
  float rs=(cosine-water*ct)/(cosine+water*ct);
  float rp=(water*cosine-ct)/(water*cosine+ct);
  return .5*(rs*rs+rp*rp);
}

// Anisotropic Cox-Munk slopes in the local wind frame. The same facet
// distribution reflects the Sun by day and the Moon in eclipse.
float glitter(vec3 n,vec3 ray,vec3 light,vec3 downwind,vec2 mss,float view){
  float mu=dot(n,light);
  if(mu<=0.)return 0.;
  vec3 halfway=normalize(light-ray);
  float c=dot(n,halfway);
  if(c<.42)return 0.;
  vec2 slope=vec2(dot(halfway,downwind),dot(halfway,cross(n,downwind)))/c;
  float delta=dot(slope,slope/mss);
  // A narrower central lobe, with some steeper facets in the tail.
  float probability=(1.04*exp(-.639*delta)+.102*exp(-.265*delta))/(2.*sqrt(mss.x*mss.y));
  float reflected=waterFresnel(sat1(-dot(ray,halfway)));
  float shadow=smoothstep(.0,.106,mu)*smoothstep(0.,.129,view);
  return shadow*probability*reflected/(4.*max(.09,view)*sq(sq(c)));
}

vec3 sea(vec3 n,vec3 ray,vec3 sun,vec2 uv,vec3 algae,vec3 direct,vec3 diffuse,float footprint,float moon){
  float mu=dot(n,sun);
  float view=max(.018,-dot(n,ray));
  vec2 wind=(textureLod(uWind,uv,.51).rg*255.-128.)/3.;
  vec3 breeze=textureLod(uNoise,uv*vec2(49.,24.5),max(0.,log2(footprint*1.3))).rgb-.5;
  vec3 wave=textureLod(uNoise,uv*vec2(251.,125.5)+.15*breeze.xy,max(0.,log2(footprint*5.54))).rgb-.5;
  wind+=breeze.xy*3.68+wave.xy*1.47;
  float speed=clamp(length(wind),1.15,22.);
  vec3 east=normalize(vec3(-n.y,n.x,0.));
  vec3 north=cross(n,east);
  vec3 downwind=normalize(east*wind.x+north*wind.y+east*.0001);
  vec2 mss=vec2(.00316*speed,.003+.00192*speed);
  float sparkle=1.+wave.z*.23+.145*breeze.r;
  vec3 spec=direct*glitter(n,ray,sun,downwind,mss,view)*1.78;
  if(moon>.001&&mu<0.){
    vec3 moonDir=normalize((uWorldToEarth*uMoon)*polarScale);
    float strength=moon*(1.-smoothstep(-.12,0.,mu));
    spec+=vec3(.042,.061,.094)*glitter(n,ray,moonDir,downwind,mss,view)*strength;
  }
  // Dissolved material and shelf depth come from the mosaic. Smooth
  // whitecap coverage adds a neutral component only in rough water.
  float foam=pow(speed/22.,3.37);
  vec3 deep=vec3(.0024,.0119,.0293)+vec3(.024,.034,.039)*foam;
  vec3 base=deep+algae*vec3(.473,.895,.704);
  float roughness=1.+.21*breeze.y+.115*wave.g;
  float grazing=1.-view;
  vec3 skylight=vec3(.011,.025,.054)*(.42+1.51*sq(grazing))*smoothstep(-.10,.48,mu);
  return base*diffuse+skylight*roughness+spec*sparkle;
}
