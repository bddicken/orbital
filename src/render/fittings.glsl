// Fittings carry their finish in the otherwise unused UVs. The albedo
// is independent of baked visibility, including on dark rubber boots.
varying vec2 vFinish;
void fitSurface(inout vec3 tint,inout vec3 n,inout float roughness,inout float metalness){
  roughness=vFinish.x;
  metalness=vFinish.y;
  // The smooth optical surfaces use their own reflected Earth radiance.
  if(roughness<.15)return;
  float range=length(vViewPosition);
  float strength=1.-smoothstep(3.,14.,range);
  if(strength>0.){
    vec3 grain=wear();
    float bare=smoothstep(.55,.8,metalness);
    float height=mix(.000179,.00009,bare)*grain.r+.00004*grain.g+.000063*grain.b;
    float contrast=dot(grain,vec3(.184,.137,.161));
    float rough=.173*grain.x+.198*grain.y+.089*grain.z;
    vec2 folds=vec2(0.);
    if(roughness>.72){
      // Insulation over flexible lines has soft wrinkles and a coarser
      // weave than the locking sleeves and molded rubber on either end.
      float cavities;
      // The close-fitting covers on rigid boxes have shallower folds
      // than loose thermal blankets. Their roughness is .739 vs .779.
      float slack=mix(.34,1.,smoothstep(.74,.776,roughness));
      folds=(.663*slack)*blanketRelief(1.78,range,cavities);
      rough+=.193*slack*cavities-.126;
      contrast+=.555*slack*cavities;
    }
    tint*=max(.3,1.+strength*contrast);
    n=reliefNormal(n,strength*(folds+vec2(dFdx(height),dFdy(height))));
    roughness=clamp(roughness+strength*rough,.194,.92);
  }
}
