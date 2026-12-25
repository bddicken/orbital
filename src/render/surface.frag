varying vec2 vUV;
uniform sampler2D uScene;
uniform highp sampler2D uDepth;
uniform vec2 uClip;
void main(){
  vec4 c=texture2D(uScene,vUV);
  float d=texture2D(uDepth,vUV).x;
  float z=(uClip.x*uClip.y)/(uClip.y*(1.-d)+uClip.x*d);
  // One glinting bolt must not light a whole panel.
  float peak=max(c.r,max(c.g,c.b));
  gl_FragColor=vec4(max(c.rgb,vec3(0.))*(min(peak,12.)/max(peak,.0001)),min(z,6.e4));
}
