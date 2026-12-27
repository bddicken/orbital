// The grain sheet carries slow changes in the oxide, directional
// tool marks and fine pitting. Paint fills the tool marks, leaving
// a small, isotropic stipple. Both use the local axes of the part.
void rigidSurface(inout vec3 tint,inout vec3 n,inout float roughness,float metalness){
  vec3 grain=wear();
  float bare=smoothstep(.32,.58,metalness);
  vec3 color=mix(vec3(.103,.008,.085),vec3(.186,.105,.072),bare);
  vec3 spread=mix(vec3(.097,.008,.083),vec3(.173,.121,.067),bare);
  tint*=.979+dot(grain,color);
  roughness=clamp(roughness+dot(grain,spread),.29,.77);

  // A one-texel pit stops acting like a resolved facet before its
  // albedo disappears. Fade the relief independently of the finish.
  vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
  float texels=max(length(dx),length(dy))*grainRate*float(textureSize(uMetalGrain,0).x);
  vec3 scale=mix(vec3(.000161,.000005,.000045),vec3(.000112,.000046,.000016),bare);
  scale*=1.-smoothstep(vec3(1.7,.63,.42),vec3(5.2,2.8,1.98),vec3(texels));
  vec2 gradient=vec2(dot(dFdx(grain),scale),dot(dFdy(grain),scale));
  vec3 x=cross(dy,n),y=cross(n,dx);
  float d=dot(dx,x);
  vec3 slope=sign(d)*(gradient.x*x+gradient.y*y);
  float resolve=smoothstep(.025,.19,dot(n,normalize(vViewPosition)));
  #if NUM_DIR_LIGHTS > 0
    // At the terminator the surface shelters its own microscopic
    // grooves. A raised normal alone cannot see a grazing Sun.
    resolve*=smoothstep(.005,.075,abs(dot(n,directionalLights[0].direction)));
  #endif
  n=normalize(n-resolve*slope/max(abs(d)+19.*length(slope),1e-12));
}
