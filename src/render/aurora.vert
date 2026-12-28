// Parameterized sheets in a polar chart. The low-frequency envelope
// comes from the oval traced in NOAA's intensity grid. Smaller undulations
// and the individual rays are generated in chart coordinates.
uniform mat3 uPole,uEarth;
uniform vec3 uEye,uSun;
uniform sampler2D uNoise,uShape,uMap;
uniform float uClock,uMix;
varying vec4 vLight;
varying vec3 vCoords,vDelta;

const float pi=3.14159265359;
const float R=6378.137;
const vec3 scale=vec3(1.,1.,1.00336409);

float activity(vec3 axis){
  vec2 uv=vec2(atan(axis.y,axis.x)/(2.*pi)+.5/360.,
               (.5-asin(clamp(axis.z,-1.,1.))/pi)*(180./181.)+.5/181.);
  vec2 values=textureLod(uMap,uv,0.).rg;
  return mix(values.r,values.g,uMix)*2.55;
}
vec4 projectPoint(vec3 d){
  vec3 world=transpose(uEarth)*(d/scale);
  vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*world,0.);
  clip.z=.0;
  return clip;
}
void main(){
  float a=position.x,id=position.y,t=position.z;
  vec3 eye=uEye*scale;
  vec3 sun=normalize(uEarth*uSun);
  if(t<0.){
    float polar=2.*pi*a;
    vec3 axis=uPole*vec3(vec2(cos(polar),sin(polar))*sin(id),cos(id));
    vec3 d=(R+6.)*axis-eye;
    float night=1.-smoothstep(-.206,.023,dot(axis,sun));
    float visible=smoothstep(.005,.1,-dot(axis,normalize(d)));
    float level=activity(axis);
    vLight=vec4(level*level*night*visible,t,0.,0.);
    vDelta=d;
    vCoords=vec3(0.);
    gl_Position=projectPoint(d);
    return;
  }
  float sid=id*.137713;
  vec2 drift=vec2(-uClock,uClock);
  // Larger features evolve together. Give each curtain a few broad
  // loops and much smaller rolls where the field doubles back.
  vec3 mid=textureLod(uNoise,vec2(a+sid,.2+sid)+drift,3.75).rgb-.5;
  vec3 folds=textureLod(uNoise,vec2(a*4.+sid+mid.r*.034,sid+mid.g*.051)+drift*3.,4.).rgb-.5;
  vec3 finer=textureLod(uNoise,vec2(a*11.+sid+folds.g*.012,sid+.017*folds.b)+drift*7.,3.99).rgb-.5;
  float wave=2.*pi*(a*10.-uClock*3.+.094*id);
  float phase=wave+4.3*mid.r+.72*folds.r;
  float turn=sin(phase);
  float roll=2.*pi*(a*35.-uClock*6.+.217*id)+1.82*turn+5.*mid.g+2.5*folds.r;
  float radius=.11+smoothstep(-.11,.26,folds.r+mid.r-.45*mid.g);
  float curl=radius*cos(roll);
  float b=a+(.013*mid.y+.004*folds.x+.006*turn+.008*curl)/(2.*pi);
  float angle=2.*pi*b;
  vec3 profile=textureLod(uShape,vec2(b+.5/256.,uMix*.5+.25),0.).rgb;
  float delta=id*.464+.223*sin(1.75*id+1.3*turn);
  float rho=profile.r+profile.g*(delta+1.13*mid.x+.22*folds.y+.06*finer.z+.29*turn+.109*radius*sin(roll));
  vec2 unit=vec2(cos(angle),sin(angle));
  vec3 axis=uPole*vec3(unit*sin(rho),cos(rho));
  float level=activity(axis);
  // Oxygen has a lower green and a higher red emission region. Follow
  // the outward magnetic field, leaning slightly toward the polar cap.
  float base=96.+9.*mid.r+3.*folds.g-5.*level;
  float h=base+t*(309.+26.*mid.y);
  vec3 field=uPole*vec3(-unit*cos(rho),sin(rho));
  vec3 d=(R+h)*axis+.48*tan(min(rho,.94))*(h-base)*field-eye;
  vDelta=d;
  float night=1.-smoothstep(-.206,.023,dot(axis,sun));
  float wavefront=.43*turn+mid.x+.41*folds.r;
  float ridge=.06+1.28*smoothstep(-.176,.187,mid.y+.49*folds.x-.23*mid.r);
  ridge*=.12+1.24*smoothstep(-.29,.19,wavefront+.46*mid.g);
  float opacity=night*ridge*pow(max(0.,level-.011),1.74);
  float peak=clamp(profile.b*.01,0.,1.);
  vLight=vec4(opacity,t,peak,exp(-delta*delta*.42));
  vCoords=vec3(a,sid,h);
  gl_Position=projectPoint(d);
}
