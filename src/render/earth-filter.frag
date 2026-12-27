// Five octahedral maps, from a tight highlight to cosine-weighted
// irradiance. Integrate the whole hemisphere, including black space.
uniform sampler2D uDisc;
const float tau=6.28318530718;
vec3 fromOctahedron(vec2 p){
  vec3 n=vec3(p.x,abs(p.x)+abs(p.y)-1.,p.y);
  n.xz-=sign(n.xz)*max(0.,n.y);
  return normalize(n);
}
void main(){
  float side=float(TILE);
  vec2 xy=gl_FragCoord.xy-.5;
  float level=floor(xy.x/side);
  vec3 n=fromOctahedron(vec2(mod(xy.x,side),xy.y)*(2./(side-1.))-1.);
  float rough=.125+level*.21875;
  float alpha=rough*rough;
  float a2=alpha*alpha;
  // Stable tangent frame, including at nadir. Its only singularity is
  // at the zenith where no point on Earth can contribute.
  float k=1./max(.00001,1.-n.y);
  float m=-n.x*n.z*k;
  vec3 s=vec3(1.-n.x*n.x*k,n.x,m);
  vec3 t=vec3(m,n.z,1.-n.z*n.z*k);
  float scale=float(textureSize(uDisc,0).x)*.45/sqrt(float(TAPS));
  vec3 color=vec3(0.);
  float total=0.;
  // Stratify by GGX half-vector elevation truncated at N.L = 0.
  // The final layer has alpha=1 so the light directions are uniform.
  for(int i=0;i<TAPS;i++){
    float u=(float(i)+.5)/(float(TAPS)*(1.+a2));
    float cos2=(1.-u)/(1.+u*(a2-1.));
    float w=2.*cos2-1.;
    total+=w;
    float angle=tau*fract(float(i)*.61803398875);
    vec3 l=n*w+sqrt(max(0.,1.-w*w))*(s*cos(angle)+t*sin(angle));
    if(l.y>-.15)continue;
    vec2 p=.5+l.xz/(1.292*sqrt(2.-2.*l.y));
    float lod=log2(scale*((a2-1.)*cos2+1.)/alpha);
    vec4 disc=textureLod(uDisc,p,max(0.,lod));
    vec3 energy=disc.rgb*disc.rgb;
    // Squaring an average undercounts bright clouds over dark water.
    // Restore the missing light, allowing half an RGBA8 quantization
    // step. Let a footprint straddle the limb before fading to space.
    energy+=max(0.,disc.a-dot(energy,vec3(.2126,.7152,.0722))-.002);
    color+=w*energy*(1.-smoothstep(-.24,-.15,l.y));
  }
  gl_FragColor=vec4(sqrt(color/total),1.);
}
