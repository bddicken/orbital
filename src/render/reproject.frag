varying vec3 vView;
uniform sampler2D uSkyFrame;
uniform ivec2 uGuard;
uniform mat3 uToGround,uToStars;
uniform vec3 uOffset,uEye,uAxis;
uniform float uClearance;
uniform vec2 uLastAngle,uLastShift;
uniform sampler2D uPriorFrame;
uniform mat3 uPriorGround,uPriorStars;
uniform vec3 uPriorOffset;
uniform vec2 uPriorAngle,uPriorShift;
uniform float uBlend;

// Five bilinear taps reconstruct a sharp centre with a small negative
// lobe. A plain bilinear lookup visibly pulses on a slow drift past a city.
vec3 sampleSky(sampler2D frame,vec2 uv){
  vec2 size=vec2(textureSize(frame,0));
  vec2 p=uv*size;
  vec2 center=floor(p-.5)+.5;
  vec2 f=p-center;
  vec2 a=-.5*f*(1.-f)*(1.-f);
  vec2 b=-.5*f*f*(1.-f);
  vec2 w=1.-a-b;
  vec2 mid=(center+(f+a-2.*b)/w)/size;
  vec2 lo=(center-1.)/size,hi=(center+2.)/size;
  vec3 c=texture2D(frame,mid).rgb*w.x*w.y;
  c+=texture2D(frame,vec2(lo.x,mid.y)).rgb*a.x*w.y;
  c+=texture2D(frame,vec2(hi.x,mid.y)).rgb*b.x*w.y;
  c+=texture2D(frame,vec2(mid.x,lo.y)).rgb*a.y*w.x;
  c+=texture2D(frame,vec2(mid.x,hi.y)).rgb*b.y*w.x;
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
  vec3 color=sampleSky(uSkyFrame,uv);
  // A fresh image is a little sharper than one that has been moved by a
  // fraction of a texel. Changing over at once made the clouds flicker
  // about nine times a second. Let each image take over gradually.
  if(uBlend<1.){
    dir=mix(uPriorStars*ray,uPriorGround*ray+uPriorOffset*invDistance,hit);
    uv=.5-.5*(dir.xy/dir.z+uPriorShift)/uPriorAngle;
    color=mix(sampleSky(uPriorFrame,uv),color,uBlend);
  }
  gl_FragColor=vec4(color,1.);
}
