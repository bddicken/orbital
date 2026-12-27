// Light scattered inside the eye and the camera lens. Join a tent filter
// of one mip level to the wider ones already summed below it.
uniform sampler2D uWider;
uniform float uLevel,uShare;
vec3 tent(sampler2D image,float level){
  vec2 p=1./vec2(textureSize(image,int(level)));
  vec3 c=4.*textureLod(image,vUV,level).rgb;
  c+=2.*(textureLod(image,vUV+vec2(p.x,0.),level).rgb+textureLod(image,vUV-vec2(p.x,0.),level).rgb
    +textureLod(image,vUV+vec2(0.,p.y),level).rgb+textureLod(image,vUV-vec2(0.,p.y),level).rgb);
  c+=textureLod(image,vUV+p,level).rgb+textureLod(image,vUV-p,level).rgb
    +textureLod(image,vUV+vec2(p.x,-p.y),level).rgb+textureLod(image,vUV+vec2(-p.x,p.y),level).rgb;
  return c/16.;
}
void main(){
  vec3 c=tent(uSurface,uLevel);
  // A diffuse panel sends very little into the wings of the lens.
  // Give bright sources a soft core and retain a faint wider halo.
  c*=scatterShare(c);
  if(uShare>0.)c=mix(c,tent(uWider,0.),uShare);
  gl_FragColor=vec4(c,1.);
}
