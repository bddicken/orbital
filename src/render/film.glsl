// One continuous sheet over the service module, in rest-frame metres.
// Filter the three-component normals directly, then project their slopes
// onto the actual surface. This preserves small folds on grazing faces.
uniform sampler2D uFoil;
vec3 foldSlope(vec3 p,vec3 w,out float variance){
  vec3 x=2.*texture2D(uFoil,p.yz).rgb-1.;
  vec3 y=2.*texture2D(uFoil,p.zx).rgb-1.;
  vec3 z=2.*texture2D(uFoil,p.xy).rgb-1.;
  variance=max(0.,1.-dot(w,vec3(dot(x,x),dot(y,y),dot(z,z))));
  return vec3(0.,x.xy)*(w.x/max(x.z,.476))+
    vec3(y.y,0.,y.x)*(w.y/max(y.z,.476))+
    vec3(z.xy,0.)*(w.z/max(z.z,.476));
}

void filmSurface(inout vec3 n,inout float rough,inout float metal){
  vec3 w=faceWeights();
  float coarse,fine;
  vec3 slope=foldSlope(1.073*vHardware,w,coarse);
  slope+=.387*foldSlope(3.381*vHardware.zxy+.567,w.zxy,fine).yzx;
  vec2 gradient=vec2(dot(slope,dFdx(vHardware)),dot(slope,dFdy(vHardware)));
  n=reliefNormal(n,gradient);
  // Recover energy from lost normal variance as broader, dimmer glints.
  rough=clamp(sqrt(.0225+.95*coarse+.153*fine),.15,.52);
  metal=.929;
}
