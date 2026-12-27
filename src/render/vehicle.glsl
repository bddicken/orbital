// The cargo blankets are covered in stitched insulation. Smooth white
// thermal protection and brushed aluminium carry much finer relief.
float distanceToCraft=length(vViewPosition);
float craftRange=1.-smoothstep(13.,48.,distanceToCraft);
#ifdef USE_COLOR_ALPHA
  // The fourth channel distinguishes rubber, paint and metal on the
  // opaque shell. Keep the original BRDF for each full-detail face.
  float bareMetal=smoothstep(.52,.99,vColor.a);
  metalnessFactor=mix(.081,.47,bareMetal);
  roughnessFactor=mix(.68,.41,bareMetal);
  craftRange*=min(1.,2.*vColor.a);
  diffuseColor.a=1.;
#endif
#ifdef CRAFT_INSULATION
  // Bright aluminized film on the service bay is more reflective
  // than the dark covers over the pressure vessels.
  float silver=smoothstep(.094,.334,diffuseColor.r);
  metalnessFactor=mix(.221,.714,silver);
  roughnessFactor=mix(.464,.316,silver)+.051*(1.-craftRange);
#endif
if(craftRange>0.){
  vec3 grain=wear();
  float height=.00028*grain.r+.000058*grain.g+.000062*grain.b;
  float tint=.23*grain.r+.11*grain.g+.2*grain.b;
  float rough=.167*grain.r+.23*grain.g;
  vec2 relief=vec2(dFdx(height),dFdy(height));
  #ifdef CRAFT_INSULATION
    // Blend the fabric slopes in metres. Differentiating a mirrored
    // height tile here magnified a single texel into a bright ridge.
    float cavities;
    vec2 folds=blanketRelief(1.16,distanceToCraft,cavities);
    relief=.45*relief+mix(.86,1.25,silver)*folds;
    tint+=.91*cavities;
    rough+=.23*cavities;
  #endif
  diffuseColor.rgb*=max(.35,1.+tint*craftRange);
  normal=reliefNormal(normal,relief*craftRange);
  roughnessFactor=clamp(roughnessFactor+craftRange*rough,.196,.94);
}
