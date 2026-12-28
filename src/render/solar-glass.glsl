// Convolve both neighbouring strips with a tent. Unlike box coverage,
// this has a continuous slope as a wire crosses a pixel centre. Above
// the useful sampling frequency, preserve the mean area of metal.
float pvLine(float s,float fraction,float footprint){
  float w=max(1.09*footprint,.00013);
  float d=abs(fract(s+.5)-.5);
  vec4 x=(vec4(fraction*.5)*vec4(1.,1.,-1.,-1.)-vec2(d,1.-d).xyxy)/w;
  x=clamp(x,-1.,1.);
  x*=2.-abs(x);
  float area=.5*dot(x,vec4(1.,1.,-1.,-1.));
  return mix(max(area,0.),fraction,smoothstep(.24,.67,w));
}
float pvRand(vec2 p){
  vec3 a=fract(p.xyx*vec3(.10991,.10381,.10247));
  a+=dot(a,a.yzx+31.78);
  return fract((a.x+a.y)*a.z);
}

vec3 glassNormal(vec2 uv,vec3 n,vec2 tilt,out vec3 axis){
  vec2 u=dFdx(uv),v=dFdy(uv);
  float flip=sign(u.x*v.y-u.y*v.x);
  vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition);
  vec3 tangent=a*v.y-b*u.y;
  vec3 bitangent=b*u.x-a*v.x;
  tangent*=inversesqrt(max(1e-25,dot(tangent,tangent)));
  bitangent*=inversesqrt(max(1e-25,dot(bitangent,bitangent)));
  #ifdef ROLL_OUT
    axis=flip*bitangent;
  #else
    axis=flip*tangent;
  #endif
  if(!gl_FrontFacing)tilt=-tilt;
  return normalize(n+flip*(tangent*tilt.x+bitangent*tilt.y));
}
