// Fittings carry their finish in the otherwise unused UVs. The albedo
// is independent of baked visibility, including on dark rubber boots.
varying vec2 vFinish;
void fitSurface(inout vec3 tint,inout vec3 n,inout float roughness,inout float metalness){
  roughness=vFinish.x;
  metalness=vFinish.y;
  // The smooth optical surfaces use their own reflected Earth radiance.
  if(roughness<.15)return;
  float strength=1.-smoothstep(3.,14.,length(vViewPosition));
  if(strength>0.){
    vec3 grain=wear();
    float bare=smoothstep(.55,.8,metalness);
    float height=mix(.000179,.00009,bare)*grain.r+.00004*grain.g+.000063*grain.b;
    float contrast=dot(grain,vec3(.184,.137,.161));
    float rough=.173*grain.x+.198*grain.y+.089*grain.z;
    if(roughness>.72){
      // Insulation over flexible lines has soft wrinkles and a coarser
      // weave than the locking sleeves and molded rubber on either end.
      vec3 sheet=quilt(.5+.448*sin(vHardware*12.78+.15*grain.xxx));
      height+=.00145*(sheet.r-.43);
      rough+=.51*(sheet.b-.714);
      contrast+=1.31*(sheet.g-.728);
    }
    tint*=max(.3,1.+strength*contrast);
    n=applyRelief(n,strength*height);
    roughness=clamp(roughness+strength*rough,.194,.92);
  }
}
