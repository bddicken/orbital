// The cargo blankets are covered in stitched insulation. Smooth white
// thermal protection and brushed aluminium carry much finer relief.
float craftRange=1.-smoothstep(13.,48.,length(vViewPosition));
#ifdef USE_COLOR_ALPHA
  // The fourth channel distinguishes rubber, paint and metal on the
  // opaque shell. Keep the original BRDF for each full-detail face.
  float bareMetal=smoothstep(.52,.99,vColor.a);
  metalnessFactor=mix(.081,.47,bareMetal);
  roughnessFactor=mix(.68,.41,bareMetal);
  craftRange*=min(1.,2.*vColor.a);
  diffuseColor.a=1.;
#endif
if(uInsulation){
  // Bright aluminized film on the service bay is more reflective
  // than the dark covers over the pressure vessels.
  float silver=smoothstep(.094,.334,diffuseColor.r);
  metalnessFactor=mix(.221,.714,silver);
  roughnessFactor=mix(.491,.301,silver)+.051*(1.-craftRange);
}
if(craftRange>0.){
  vec3 grain=wear();
  float height=.00028*grain.r+.000058*grain.g+.000062*grain.b;
  float tint=.23*grain.r+.11*grain.g+.2*grain.b;
  float rough=.167*grain.r+.23*grain.g;
  if(uInsulation){
    // Tension varies between the sewn restraints. Distort a continuous
    // patch inside the blanket tile so it has no repeating square hem.
    vec3 p=vHardware*vec3(.87,1.13,.71)+.28*vHardware.zxy;
    vec2 field=textureLod(uMetalGrain,p.xy+.62*p.z,4.8).rg-.5;
    vec3 sheet=quilt(.5+.42*sin(p*3.328+1.78*field.rgr+.173*grain.rrr));
    height+=.012*(sheet.r-.46)+.00038*grain.g;
    tint+=1.67*(sheet.g-.728);
    rough+=.89*(sheet.b-.771);
  }
  diffuseColor.rgb*=max(.35,1.+tint*craftRange);
  normal=applyRelief(normal,height*craftRange);
  roughnessFactor=clamp(roughnessFactor+craftRange*rough,.196,.94);
}
