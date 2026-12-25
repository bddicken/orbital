uniform sampler2D uEarthshine;
vec3 earthReflection(vec3 n,float gloss,float rough){
  vec3 eye=normalize(vViewPosition);
  vec3 ray=transformDirectionByInverseViewMatrix(reflect(-eye,n),viewMatrix);
  vec2 p=.5+ray.xz/(1.292*sqrt(max(.02,2.-2.*ray.y)));
  float level=max(0.,rough*10.2-1.);
  vec3 data=textureLod(uEarthshine,clamp(p,.0,1.),level).rgb;
  float grazing=pow(1.-clamp(dot(n,eye),0.,1.),5.);
  float fresnel=.058+.59*grazing;
  return (data*data/.48)*fresnel*(.11+.89*gloss)*(1.-smoothstep(-.37,-.11,ray.y));
}
