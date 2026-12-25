varying vec3 vView;
uniform sampler2D uSkyFrame;
uniform ivec2 uGuard;
uniform mat3 uToGround,uToStars;
uniform vec3 uOffset,uEye,uAxis;
uniform float uClearance;
uniform vec2 uLastAngle,uLastShift;

// Five bilinear taps reconstruct a sharp centre with a small negative
// lobe. A plain bilinear lookup visibly pulses on a slow drift past a city.
vec3 sampleSky(vec2 uv){
  vec2 size=vec2(textureSize(uSkyFrame,0));
  vec2 p=uv*size;
  vec2 center=floor(p-.5)+.5;
  vec2 f=p-center;
  vec2 a=-.5*f*(1.-f)*(1.-f);
  vec2 b=-.5*f*f*(1.-f);
  vec2 w=1.-a-b;
  vec2 mid=(center+(f+a-2.*b)/w)/size;
  vec2 lo=(center-1.)/size,hi=(center+2.)/size;
  vec3 c=texture2D(uSkyFrame,mid).rgb*w.x*w.y;
  c+=texture2D(uSkyFrame,vec2(lo.x,mid.y)).rgb*a.x*w.y;
  c+=texture2D(uSkyFrame,vec2(hi.x,mid.y)).rgb*b.x*w.y;
  c+=texture2D(uSkyFrame,vec2(mid.x,lo.y)).rgb*a.y*w.x;
  c+=texture2D(uSkyFrame,vec2(mid.x,hi.y)).rgb*b.y*w.x;
  return c/(1.-(a.x+b.x)*(a.y+b.y));
}
void main(){
  if(uGuard.x>0){
    gl_FragColor=texelFetch(uSkyFrame,ivec2(gl_FragCoord.xy)+uGuard,0);
    return;
  }
  vec3 ray=normalize(vView);
  float z=dot(ray,uAxis);
  float along=dot(ray,uEye);
  float disc=along*along-(1.+.0067395*z*z)*uClearance;
  float hit=smoothstep(-142000.,126000.,disc)*step(along,0.);
  float invDistance=(-along+sqrt(max(disc,0.)))/uClearance;
  vec3 dir=mix(uToStars*ray,uToGround*ray+uOffset*invDistance,hit);
  vec2 uv=.5-.5*(dir.xy/dir.z+uLastShift)/uLastAngle;
  gl_FragColor=vec4(sampleSky(uv),1.);
}
