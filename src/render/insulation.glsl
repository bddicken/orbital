// A sewn outer cloth over slack multilayer insulation. Blend slopes
// instead of heights, so oblique parts retain fine creases and don't
// grow a false ridge where the projection changes.
vec3 blanketSlope(vec3 p,vec3 w,out float cavities){
  vec3 x=texture2D(uShields,p.yz).rgb;
  vec3 y=texture2D(uShields,p.zx).rgb;
  vec3 z=texture2D(uShields,p.xy).rgb;
  cavities=dot(vec3(x.z,y.z,z.z),w)-.524;
  return (vec3(0.,x.xy-.5)*w.x+vec3(y.y-.5,0.,y.x-.5)*w.y+vec3(z.xy-.5,0.)*w.z)/.7;
}

vec2 blanketRelief(float scale,float range,out float shade){
  vec3 w=faceWeights();
  // Keep the larger folds in local metres. A gentle shear and a second
  // layer of shorter ripples break up repetitions along a long cylinder.
  vec3 p=vHardware*scale;
  vec3 q=p+.041*sin(p.yzx*4.81+sin(p.zxy*5.07));
  vec3 slope=blanketSlope(q/1.32,w,shade);
  float nearCloth=1.-smoothstep(2.,11.,range);
  if(nearCloth>0.){
    float depth;
    vec3 small=blanketSlope(p.zxy*3.442+.381,w.zxy,depth);
    slope+=.44*nearCloth*small.yzx;
    shade+=.31*nearCloth*depth;
  }
  // The raised threads form a coarse reinforcing grid. Fade each
  // direction at its own footprint so a receding sheet cannot crawl.
  vec3 pitch=p*vec3(184.,176.,182.);
  vec3 fade=1.-smoothstep(vec3(.135),vec3(.48),fwidth(pitch));
  vec3 line=cos(pitch*6.2831853);
  vec3 rib=max(line,vec3(0.));
  vec3 strength=fade*(1.-w);
  slope+=.101*strength*max(rib,.135)*sin(pitch*6.2831853);
  shade+=.076*dot(strength,rib*rib-.25);
  return vec2(dot(slope,dFdx(vHardware)),dot(slope,dFdy(vHardware)));
}
