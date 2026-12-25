// Parameterized sheets in a polar chart. The low-frequency envelope
// comes from the oval traced in NOAA's intensity grid. Smaller undulations
// and the individual rays are generated in chart coordinates.
uniform mat3 uPole,uEarth;
uniform vec3 uEye,uSun;
uniform sampler2D uNoise,uShape,uMap;
uniform float uClock,uMix;
varying vec4 vLight;
varying vec3 vCoords;

const float pi=3.14159265359;
const float R=6378.137;
const vec3 scale=vec3(1.,1.,1.00336409);

void main(){
  float a=position.x,id=position.y,t=position.z;
  float sid=id*.137713;
  vec2 drift=vec2(-uClock,uClock);
  vec3 mid=textureLod(uNoise,vec2(a+sid,.2+sid)+drift,1.).rgb-.5;
  vec3 folds=textureLod(uNoise,vec2(a*4.+sid+mid.r*.04,sid+mid.g*.06)+drift*3.,.78).rgb-.5;
  vec3 finer=textureLod(uNoise,vec2(a*11.+sid+folds.g*.022,sid+.017*folds.b)+drift*7.,1.25).rgb-.5;
  // Slow waves shared by neighboring sheets; small curls along each one.
  float wave=2.*pi*(a*9.-uClock*3.+.077*id);
  float turn=sin(wave+3.5*mid.r+1.2*folds.r);
  float b=a+(.011*mid.y+.009*folds.x+.0024*finer.x+.014*turn)/(2.*pi);
  float angle=2.*pi*b;
  vec3 profile=textureLod(uShape,vec2(b+.5/256.,uMix*.5+.25),0.).rgb;
  float delta=id*.618;
  float rho=profile.r+profile.g*(delta+.94*mid.x+.192*folds.y+.049*finer.z+.285*turn);
  vec2 unit=vec2(cos(angle),sin(angle));
  vec3 axis=uPole*vec3(unit*sin(rho),cos(rho));
  vec2 uv=vec2(atan(axis.y,axis.x)/(2.*pi)+.5/360.,
               (.5-asin(clamp(axis.z,-1.,1.))/pi)*(180./181.)+.5/181.);
  vec2 activity=textureLod(uMap,uv,0.).rg;
  float level=mix(activity.r,activity.g,uMix)*2.55;
  // Oxygen has a lower green and a higher red emission region. Follow
  // the outward magnetic field, leaning slightly toward the polar cap.
  float base=98.+9.*mid.r+2.*folds.g-8.*level;
  float h=base+t*(309.+26.*mid.y);
  float r=rho-.48*tan(min(rho,.94))*(h-base)/R;
  vec3 radial=uPole*vec3(unit*sin(r),cos(r));
  vec3 eye=uEye*scale;
  vec3 p=(R+h)*radial;
  vec3 d=p-eye;
  vec3 ray=normalize(d);
  float path=clamp(-dot(eye,ray),0.,length(d));
  float alt=length(eye+path*ray)-R;
  float sun=dot(radial,normalize(uEarth*uSun));
  float night=1.-smoothstep(-.206,.023,sun);
  float vis=smoothstep(1.,29.,alt)*night;
  float ridge=.12+1.48*smoothstep(-.129,.199,mid.y+.37*folds.x-.23*mid.r);
  ridge*=.28+.9*smoothstep(-.23,.138,mid.r+.43*mid.g+.061*turn);
  float opacity=vis*ridge*pow(max(0.,level-.011),1.74);
  float peak=clamp(profile.b*.01,0.,1.);
  vLight=vec4(opacity,t,peak,exp(-delta*delta*.303));
  vCoords=vec3(a,sid,h);
  vec3 world=transpose(uEarth)*(d/scale);
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*world,0.);
  gl_Position.z=.0;
}
