// Direct transmission for the finite solar disc and grazing auroral rays.
// Keep the texture mapping in sync with air.ts and build-atmosphere.ts.
uniform sampler2D uAir;
vec2 airUV(float h,float mu){
  float d=mu+sqrt(h*(2.*R+h))/(R+h);
  return clamp(vec2((d/(abs(d)+.114)+.8125)/1.75,sqrt(h/112.)),0.,1.);
}
vec3 sunlightAt(vec2 uv,float haze){
  vec4 beam=textureLod(uAir,(.5+vec2(383.,175.)*uv)/vec2(384.,264.),0.);
  return beam.rgb*exp(-haze*pathScale*beam.a);
}
