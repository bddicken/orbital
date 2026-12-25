varying vec2 vUV;
uniform sampler2D uScene,uDepth,uAO,uGlow;
uniform vec2 uClip,uAOSize,uGlowSize;
uniform float uOcclusion,uDiffusion;
uniform bool uCabin;
uniform vec2 uPixel;

float readDepth(vec2 uv){
  float z=texture2D(uDepth,uv).x;
  return (uClip.x*uClip.y)/(uClip.y*(1.-z)+uClip.x*z);
}
float cavity(){
  float z=readDepth(vUV);
  float sum=0.,weight=0.;
  vec2 p=vUV*uAOSize;
  vec2 base=floor(p)+.5;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    vec2 xy=base+vec2(float(i),float(j));
    vec2 tap=texture2D(uAO,xy/uAOSize).rg;
    vec2 dd=p-xy;
    float w=(1.-smoothstep(.007,.029+.012*z,abs(tap.g-z)))*exp2(-dot(dd,dd)*.64);
    sum+=w*tap.r;
    weight+=w;
  }
  return sum/max(.00001,weight);
}
vec3 glowAt(vec2 uv){
  vec2 d=vec2(0.,1.)/uGlowSize;
  vec3 color=.2161*texture2D(uGlow,uv).rgb;
  color+=.2382*(texture2D(uGlow,uv+d*1.3846).rgb+texture2D(uGlow,uv-d*1.3846).rgb);
  color+=.1209*(texture2D(uGlow,uv+d*3.2308).rgb+texture2D(uGlow,uv-d*3.2308).rgb);
  color+=.03285*(texture2D(uGlow,uv+d*5.25).rgb+texture2D(uGlow,uv-d*5.25).rgb);
  return color;
}
void main(){
  #ifdef USE_FXAA
  vec4 scene=ApplyFXAA(uScene,uPixel,vUV);
  #else
  vec4 scene=texture2D(uScene,vUV);
  #endif
  if(scene.a<.001)discard;
  vec3 c=scene.rgb/max(.001,scene.a);
  #ifndef NO_EFFECTS
  float occlusion=cavity()*uOcclusion;
  float luma=dot(c,vec3(.21,.72,.07));
  c*=1.-min(.72,occlusion)*(1.-smoothstep(.93,1.85,luma));
  vec2 q=(vUV-.5)*2.;
  c*=1.-.038*dot(q,q);
  vec3 glow=glowAt(vUV);
  c+=uDiffusion*glow;
  if(uCabin) {
    c=mix(vec3(dot(c,vec3(.235,.65,.115))),c,1.08);
    c*=vec3(1.,.996,.986);
  }
  #endif
  gl_FragColor=vec4(max(c,vec3(0.)),scene.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  gl_FragColor.rgb+=(noise-.5)/255.;
}
