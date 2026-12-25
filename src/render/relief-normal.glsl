vec3 reliefNormal(vec3 normal,vec2 gradient){
  vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
  vec3 b1=cross(dy,normal),b2=cross(normal,dx);
  float d=dot(dx,b1);
  vec3 slope=sign(d)*(gradient.x*b1+gradient.y*b2);
  return normalize(normal-slope/max(abs(d),1e-12));
}
vec3 applyRelief(vec3 normal,float height){
  return reliefNormal(normal,vec2(dFdx(height),dFdy(height)));
}
