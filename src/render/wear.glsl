// Local metres keep the finish rigid on articulated parts, including
// hardware whose GLB positions were quantized and scaled on export.
varying vec3 vHardware;
varying vec3 vLocalFace;
uniform sampler2D uShields;
uniform sampler2D uMetalGrain;
vec3 faceWeights(){
  vec3 w=vLocalFace*vLocalFace;
  w*=w;
  return w/max(dot(w,vec3(1.)),.0001);
}
const float grainRate=1.371;
vec3 wear(){
  vec3 w=faceWeights();
  vec3 t=vHardware*grainRate;
  return texture2D(uMetalGrain,t.yz).rgb*w.x+
    texture2D(uMetalGrain,t.zx).rgb*w.y+
    texture2D(uMetalGrain,t.xy).rgb*w.z-.5;
}
vec3 quilt(vec3 p){
  // Fold the local pattern at each hem. Use derivatives from the
  // continuous sheet, keeping the atlas gutter out of every mip.
  vec3 w=faceWeights();
  w*=w;
  w/=max(dot(w,vec3(1.)),.0001);
  vec3 cell=floor(p);
  vec3 flip=2.*step(vec3(.5),fract(cell*.619+.796))-1.;
  vec3 st=.75+.5*flip*(fract(p)-.5);
  vec3 dx=.5*flip*dFdx(p),dy=.5*flip*dFdy(p);
  vec3 guard=clamp(1.7*max(abs(dx),abs(dy)),.00079,.12);
  st=clamp(st,vec3(.5)+guard,vec3(1.)-guard);
  return textureGrad(uShields,st.yz,dx.yz,dy.yz).rgb*w.x
       + textureGrad(uShields,st.zx,dx.zx,dy.zx).rgb*w.y
       + textureGrad(uShields,st.xy,dx.xy,dy.xy).rgb*w.z;
}
