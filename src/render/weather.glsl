uniform sampler2D uRelief,uWind;

// Decode 20..255 to kilometres. A shifted square root gives low hills
// more precision. Keep negative values for continental-shelf color.
float metresToKm(float code){
  float q=(code*255.-20.)/235.;
  return q<0.?-.5*sq(q*11.75):sq(.2+2.8*q)-.04;
}

// surfaceData packs wind and snow/ice first, then one latitude band
// per channel for aerosols. Keep the first two mip levels of the wind
// field inside their rectangle even at the southern edge.
vec4 surfaceWeather(vec2 uv,float level){
  vec2 size=vec2(textureSize(uWind,0));
  float rows=.5*size.x;
  float y=clamp(uv.y*rows,1.,rows-1.);
  return textureLod(uWind,vec2(uv.x,y/size.y),level);
}
float hazeAt(vec2 uv){
  vec2 size=vec2(textureSize(uWind,0));
  float v=clamp(uv.y,0.,1.)*4.;
  float band=min(3.,floor(v));
  float y=(.5+.125*(v-band))*size.x+1.;
  vec4 depths=textureLod(uWind,vec2(uv.x,y/size.y),0.);
  float depth=(exp2(8.*depths[int(band)])-1.)/32.;
  // Optical depth describes the whole column *above* local terrain.
  // Normalize by the fraction of each exponential above the model grid
  // height. Leave ridges and valleys within a cell to the ray integral.
  float lod=log2(float(textureSize(uRelief,0).x)/size.x);
  float h=max(0.,metresToKm(textureLod(uRelief,uv,lod).r));
  float above=mix(exp(-h/boundaryScale),exp(-h/loftedScale),loftedFraction);
  return max(0.,depth-sulfateDepth)/max(.04,above);
}
