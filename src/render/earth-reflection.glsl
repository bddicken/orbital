uniform sampler2D uEarthshine;
vec3 earthRadiance(vec3 n,float rough){
  vec3 eye=normalize(vViewPosition);
  vec3 ray=transformDirectionByInverseViewMatrix(reflect(-eye,n),viewMatrix);
  vec2 p=.5+ray.xz/(1.292*sqrt(max(.02,2.-2.*ray.y)));
  float level=max(0.,rough*10.2-1.);
  vec3 data=textureLod(uEarthshine,clamp(p,.0,1.),level).rgb;
  return (data*data/.48)*(1.-smoothstep(-.37,-.11,ray.y));
}
float earthFresnel(vec3 n){
  float grazing=pow(1.-clamp(dot(n,normalize(vViewPosition)),0.,1.),5.);
  return .058+.59*grazing;
}
vec3 earthReflection(vec3 n,float gloss,float rough){
  return earthRadiance(n,rough)*earthFresnel(n)*(.11+.89*gloss);
}
