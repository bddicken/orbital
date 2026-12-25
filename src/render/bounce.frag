// One diffuse reflection between the surfaces on screen, after Therrien,
// Levesque and Gilet, "Screen Space Indirect Lighting with Visibility
// Bitmask", 2023. Each slice of the hemisphere is divided in 32 sectors.
// A surface fills the sectors it covers and lights the point through
// those nothing nearer has filled. Thin parts such as handrails block
// only their own thickness, so light still arrives from behind them.
uniform highp sampler2D uDepth;
uniform vec2 uPixel,uClip,uFrame;
uniform float uReach,uThickness,uFarthest;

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
// Light on a matte surface from the part of a slice between the eye and
// this angle. The slices turn about the eye's direction, so a wedge
// narrows towards it, and the surface faces away by `tilt`.
float received(float angle,float tilt){
  float s=angle<0.?-1.:1.;
  float a=abs(angle),n=s*tilt;
  return s*.25*(cos(n)-cos(2.*a-n)+2.*a*sin(n));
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
  P+=N*(.0012+.0011*z);
  float reach=min(uReach*(1.+.05*z),z*uFov.y*.85);
  vec2 toUV=reach/(2.*z*uFov);
  float turn=interleaved(gl_FragCoord.xy);
  float shift=interleaved(gl_FragCoord.yx+vec2(37.,17.));
  float texel=1./uFrame.y;
  float filled=0.,weight=0.;
  vec3 light=vec3(0.);
  for(int s=0;s<SLICES;s++){
    float phi=PI*(float(s)+turn)/float(SLICES);
    vec2 dir=vec2(cos(phi),sin(phi));
    vec3 along=vec3(dir,0.);
    vec3 across=along-dot(along,V)*V;
    vec3 axis=normalize(cross(along,V));
    vec3 flatN=N-axis*dot(N,axis);
    float flatness=length(flatN);
    float tilt=sign(dot(across,flatN))*acos(clamp(dot(flatN,V)/max(flatness,.0001),-1.,1.));
    float first=received(tilt-.5*PI,tilt),whole=received(tilt+.5*PI,tilt)-first;
    uint mask=0u;
    for(int side=-1;side<=1;side+=2)for(int i=0;i<STEPS;i++){
      float t=(float(i)+shift)/float(STEPS);
      t=t*t+.75*texel/toUV.y;
      vec2 offset=dir*toUV*t;
      vec2 uv=vUV+float(side)*offset;
      if(any(greaterThan(abs(uv-.5),vec2(.5))))break;
      // Wider steps read a smaller copy of the image.
      float level=clamp(log2(t*toUV.y*uFrame.y*.16),0.,4.);
      vec4 tap=textureLod(uSurface,uv,level);
      vec3 delta=eyePoint(uv,tap.a)-P;
      float range=length(delta);
      if(range>reach*2.)continue;
      vec3 L=delta/max(range,.0001);
      vec3 rear=normalize(delta-V*(uThickness*(1.+.12*z)));
      vec2 angle=float(side)*acos(clamp(vec2(dot(L,V),dot(rear,V)),-1.,1.));
      angle=clamp(angle,vec2(tilt-.5*PI),vec2(tilt+.5*PI));
      vec2 horizon=(vec2(received(angle.x,tilt),received(angle.y,tilt))-first)/max(whole,.0001);
      uint covers=sectors(horizon.x,horizon.y,shift);
      uint fresh=covers&~mask;
      mask|=covers;
      if(fresh==0u)continue;
      float share=float(countBits(fresh))/32.;
      share*=1.-smoothstep(.7*reach,2.*reach,range);
      light+=tap.rgb*(share*flatness*whole);
    }
    filled+=float(countBits(mask))/32.*flatness*whole;
    weight+=flatness*whole;
  }
  float fade=1.-smoothstep(.72*uFarthest,uFarthest,z);
  // A uniform white surround returns its own radiance.
  gl_FragColor=vec4(light,filled)*(fade/max(weight,.0001));
}
