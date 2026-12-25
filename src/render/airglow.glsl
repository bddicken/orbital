// Nightglow from thin emitting layers above the denser, scattering air.
// Integrate a Gaussian emissivity profile along a line of sight grazing a
// spherical shell. x is the height of closest approach in layer widths.
// Closed fit to integral exp(-(x+t²)²) dt, normalized at the limb maximum.
// The negative branch tends to sqrt(pi/-x)/2.152 at steep incidence.
float columnLight(float x){
  if(x>=0.)return .8427*exp(-x*x)*inversesqrt(1.+x*(1.352+.255*x));
  float u=-x;
  float numerator=.71+u*(.39683+u*(-.34127+.26735*u));
  float denominator=1.+u*(-.79308+u*(1.2174+u*(-.59154+.39411*u)));
  return sqrt(numerator/denominator);
}

vec3 airglow(vec3 ro,vec3 ray,vec3 sun,float along,float perp2,vec3 transmission){
  const float green=R+96.,amber=R+88.,red=R+240.;
  float halfPath=sqrt(max(.0,green*green-perp2));
  vec3 nearPos=normalize(ro-ray*(along+halfPath));
  vec3 farPos=normalize(ro-ray*(along-halfPath));
  float nearNight=1.-smoothstep(-.285,-.073,dot(nearPos,sun));
  float farNight=1.-smoothstep(-.285,-.073,dot(farPos,sun));
  if(nearNight+farNight<.002)return vec3(0.);
  // The two intersections have different solar times and color. At the
  // horizon the far layer is seen through a much longer column of air.
  vec3 air=.5*(nearNight+transmission*farNight);
  vec2 p=lonLat(nearPos);
  vec3 ripple=textureLod(uNoise,p*vec2(3.,1.5),1.97).rgb;
  float wave=textureLod(uNoise,p*vec2(26.,13.)+ripple.gr*.1,2.32).r;
  float band=.91+.4*(wave-.5)+.52*(ripple.b-.5);
  float lower=columnLight((perp2-amber*amber)/(2.*amber*10.6));
  float upper=columnLight((perp2-green*green)/(2.*green*5.7));
  float high=columnLight((perp2-red*red)/(2.*red*32.));
  vec3 glow=vec3(.0187,.0106,.0033)*lower*(1.47-ripple.g);
  glow+=vec3(.0065,.0197,.0068)*upper*(.49+ripple.g);
  glow+=vec3(.0031,.00081,.00054)*high*(.83+.52*ripple.r);
  return glow*air*band;
}
