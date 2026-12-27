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
#ifdef FINE_LIGHT
uniform sampler2D uSurface,uBounce,uVeil;
uniform vec2 uBounceSize;
uniform int uCrewSize;
// Join the four nearest results that lie on this surface.
vec4 bounceAt(float z){
  vec2 p=vUV*uBounceSize-.5,base=floor(p),f=p-base;
  vec4 sum=vec4(0.);
  float total=0.,nearest=1.;
  for(int i=0;i<4;i++){
    vec2 corner=vec2(float(i&1),float(i>>1));
    vec2 uv=(base+corner+.5)/uBounceSize;
    vec2 side=mix(1.-f,f,corner);
    float away=abs(textureLod(uSurface,uv,0.).a-z)/z;
    nearest=min(nearest,away);
    float w=(side.x*side.y+.002)/(.0004+away*away);
    sum+=w*texture2D(uBounce,uv);
    total+=w;
  }
  // Thin cables and lettering can miss all four half-resolution taps.
  // A sample from the wall behind them would produce a dark fringe.
  return sum*((1.-smoothstep(.012,.06,nearest))/total);
}
#endif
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
  #ifdef FINE_LIGHT
  vec3 veil=texture2D(uVeil,vUV).rgb;
  float veiling=uCabin?.149:.095;
  if(scene.a<.001&&max(veil.r,max(veil.g,veil.b))<.002)discard;
  #else
  if(scene.a<.001)discard;
  #endif
  vec3 c=scene.rgb/max(.001,scene.a);
  #ifdef FINE_LIGHT
  if(scene.a>=.001){
    vec4 bounce=bounceAt(readDepth(vUV));
    float luma=dot(c,vec3(.21,.72,.07));
    if(uCabin){
      // The cabin already contains diffuse bounce. Replace the fraction
      // of its surround we can see, using the local average as the prior.
      // Only close contact casts an additional shadow in a uniform room.
      vec3 nearby=textureLod(uSurface,vUV,5.).rgb;
      float ambient=mix(luma,dot(nearby,vec3(.21,.72,.07)),.55);
      float returned=dot(bounce.rgb,vec3(.21,.72,.07));
      vec3 change=(mix(vec3(returned),bounce.rgb,.65)-ambient*bounce.a)/(.08+ambient);
      float response=.56*(1.-smoothstep(.5,1.5,luma));
      c*=1.+response*clamp(change,vec3(-.85),vec3(.38));
    }else{
      // Solar shadows are resolved separately. Exchange the indirect
      // part of the illumination, reducing its share on bright surfaces.
      vec3 reflectance=min(c/(.18+.84*luma),vec3(.92));
      float indirect=1.-.8*smoothstep(.09,1.,luma);
      c*=1.-min(.78,bounce.a)*indirect;
      c+=reflectance*bounce.rgb*(.38+.4*indirect);
    }
    if(uCrewSize>0)c*=1.-min(.72,cavity()*uOcclusion);
  }
  vec2 q=(vUV-.5)*2.;
  c*=1.-.038*dot(q,q);
  c+=veiling*(veil-c*scatterShare(c));
  #elif !defined(NO_EFFECTS)
  float occlusion=cavity()*uOcclusion;
  float luma=dot(c,vec3(.21,.72,.07));
  c*=1.-min(.72,occlusion)*(1.-smoothstep(.93,1.85,luma));
  vec2 q=(vUV-.5)*2.;
  c*=1.-.038*dot(q,q);
  vec3 glow=glowAt(vUV);
  c*=1.-uDiffusion*smoothstep(.88,2.4,luma);
  c+=uDiffusion*glow;
  #endif
  gl_FragColor=vec4(max(c,vec3(0.)),scene.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  #ifdef FINE_LIGHT
  // Blend premultiplied. Beyond the outline only the scattered light is
  // left, laid over Earth and the sky like a second exposure.
  vec3 halo=veil*veiling;
  #ifdef TONE_MAPPING
  halo=toneMapping(halo);
  #endif
  halo=linearToOutputTexel(vec4(halo,1.)).rgb*(1.-scene.a);
  gl_FragColor.rgb=gl_FragColor.rgb*scene.a+halo;
  gl_FragColor.a=min(1.,scene.a+dot(halo,vec3(.21,.72,.07)));
  #endif
  gl_FragColor.rgb+=(noise-.5)/255.;
}
