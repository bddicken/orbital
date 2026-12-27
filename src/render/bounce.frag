// One diffuse reflection between the surfaces on screen, after Therrien,
// Levesque and Gilet, "Screen Space Indirect Lighting with Visibility
// Bitmask", 2023. Each slice of the hemisphere is divided in 32 sectors.
// A surface fills the sectors it covers and lights the point through
// those nothing nearer has filled. Thin parts such as handrails block
// only their own thickness, so light still arrives from behind them.
uniform highp sampler2D uDepth;
uniform vec2 uPixel,uClip,uFrame;
uniform float uReach,uFarthest;
uniform bool uCabin;

float eyeDepth(vec2 uv){
  float d=textureLod(uDepth,uv,0.).x;
  return (uClip.x*uClip.y)/(uClip.y*(1.-d)+uClip.x*d);
}
vec3 fullPoint(vec2 uv){return eyePoint(uv,eyeDepth(uv));}
// Take the nearer of the two neighbours on each axis so that an edge
// in front of or behind this surface does not bend its normal.
vec3 slope(vec3 at,vec2 offset){
  vec3 f=fullPoint(vUV+offset)-at,b=at-fullPoint(vUV-offset);
  return abs(f.z)<abs(b.z)?f:b;
}
uint countBits(uint v){
  v=v-((v>>1u)&0x55555555u);
  v=(v&0x33333333u)+((v>>2u)&0x33333333u);
  return (((v+(v>>4u))&0x0F0F0F0Fu)*0x01010101u)>>24u;
}
// Area of the unit disc between its centre and a chord at x.
// This is asin(x) + x*sqrt(1-x*x). Evaluate two endpoints together
// without inverting the angle at every step.
// For x >= 0 fit (acos(x)-x*sqrt(1-x*x))/(1-x)^(3/2), conserving the
// value and slope at zero. Error < 0.000014 radians over [0,1].
vec2 segment(vec2 cosine){
  vec2 x=abs(cosine),r=1.-x;
  vec2 fit=.5*PI+x*(.35619449+x*(-.05326979+.01259748*x));
  return sign(cosine)*(.5*PI-r*sqrt(r)*fit);
}
uint sectors(float a,float b,float dither){
  float first=floor(clamp(min(a,b),0.,1.)*32.+dither);
  float count=min(32.,floor(clamp(max(a,b),0.,1.)*32.+dither))-first;
  if(count<1.)return 0u;
  uint span=count>31.5?0xFFFFFFFFu:(1u<<uint(count))-1u;
  return span<<uint(min(first,31.));
}
void main(){
  vec3 P=fullPoint(vUV);
  float z=-P.z;
  if(z>uFarthest){gl_FragColor=vec4(0.);return;}
  vec3 N=normalize(cross(slope(P,vec2(uPixel.x,0.)),slope(P,vec2(0.,uPixel.y))));
  vec3 V=normalize(-P);
  // Lift the origin off the surface by more than the depth resolution.
  float lift=.0012+.0011*z;
  // In the distant view a thin cable must not grow into a metre-wide
  // shadow caster. Keep the neighbourhood local even from orbit.
  float scale=uCabin?z:min(z,12.);
  float reach=min(uReach*(1.+.05*scale),z*uFov.y*.85);
  // Approximate a narrow piece of hardware up close. Allow more
  // depth variation across a pixel as it recedes from view.
  float thickness=.12+scale*(uCabin?.0144:.026);
  vec2 toUV=reach/(2.*z*uFov);
  float turn=interleaved(gl_FragCoord.xy);
  float shift=interleaved(gl_FragCoord.yx+vec2(37.,17.));
  float texel=1./uFrame.y;
  // Preserve thin truss members against deep space. Averaging their
  // depths with the background would push them out of reach.
  float footprint=toUV.y*uFrame.y*(uCabin?.16:.08);
  float filled=0.,weight=0.;
  vec3 light=vec3(0.);
  // Rotate equally spaced directions around the view ray, then
  // project tangent offsets to the screen. This also accounts for
  // the larger footprint at the sides of a wide-angle image.
  float facing=max(0.,dot(N,V));
  vec3 tangent=normalize(vec3(V.z,0.,-V.x));
  vec3 bitangent=cross(V,tangent);
  for(int s=0;s<SLICES;s++){
    float phi=PI*(float(s)+turn)/float(SLICES);
    vec3 across=tangent*cos(phi)+bitangent*sin(phi);
    float towardEye=-across.z/V.z;
    vec2 dir=across.xy+V.xy*towardEye;
    // Integrate cosine-weighted solid angle in this slice. Its normal
    // projects to (facing, lateral) and only the front half contributes.
    float lateral=dot(N,across);
    float projected=facing*facing+lateral*lateral;
    float sinTilt=clamp(lateral*inversesqrt(max(1.e-8,projected)),-1.,1.);
    float whole=facing+lateral*asin(sinTilt);
    vec2 coefficients=.5*vec2(facing,lateral)/max(whole,.0001);
    float offPlane2=lift*lift*max(0.,1.-projected);
    uint mask=0u;
    for(int side=-1;side<=1;side+=2)for(int i=0;i<STEPS;i++){
      // Mirror the jitter so a near sample in one direction pairs
      // with a farther sample in the opposite direction.
      float t=(float(i)+(side<0?shift:1.-shift))/float(STEPS);
      t=t*t+.75*texel/toUV.y;
      vec2 offset=dir*toUV*t;
      vec2 uv=vUV+float(side)*offset;
      if(any(greaterThan(abs(uv-.5),vec2(.5))))break;
      float level=clamp(log2(t*footprint),0.,4.);
      vec4 tap=textureLod(uSurface,uv,level);
      // Resolve the sample displacement along V and across the slice.
      // A step projected at z spans tap.a/z times as far at the sample.
      // Only the normal offset of the origin extends out of plane.
      float along=float(side)*t*reach*(tap.a/z);
      float front=(z-tap.a)/V.z+along*towardEye-lift*facing;
      float offsetInPlane=along-lift*lateral;
      float radial2=offsetInPlane*offsetInPlane+offPlane2;
      float r2=front*front+radial2;
      if(r2>4.*reach*reach)continue;
      // The front and back of the blocker cut two chords on the
      // hemisphere. Clamp both cosines where the surface turns away.
      vec2 axial=vec2(front,front-thickness);
      vec2 mu=axial*inversesqrt(max(vec2(1.e-10),radial2+axial*axial));
      mu=clamp(mu,-float(side)*sinTilt,1.);
      vec2 horizon=.5+float(side)*coefficients.x*(1.-mu*mu)-coefficients.y*segment(mu);
      uint covers=sectors(horizon.x,horizon.y,shift);
      uint fresh=covers&~mask;
      mask|=covers;
      if(fresh==0u)continue;
      float share=float(countBits(fresh))/32.;
      float sector=share*whole;
      float range=sqrt(r2);
      float falloff=1.-smoothstep(.7*reach,2.*reach,range);
      light+=tap.rgb*(sector*falloff);
      // Fade occlusion with the light. Close obstacles interrupt the
      // local fill even in a uniformly bright room. Outside, the probe
      // volume already resolves much of the more distant obstruction.
      float contact=1.-smoothstep(.02,uCabin?.225:.47,range);
      filled+=sector*((uCabin?1.:.48)*falloff+.96*contact);
    }
    weight+=whole;
  }
  float fade=1.-smoothstep(.72*uFarthest,uFarthest,z);
  // Integrate over the projected hemisphere.
  gl_FragColor=vec4(light,filled)*(fade/max(weight,.0001));
}
