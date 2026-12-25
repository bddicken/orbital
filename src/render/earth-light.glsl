uniform sampler2D uEarthLight;
uniform float uEarthGain;
// Address the texel centres of a single octahedron. Each edge is
// duplicated by its folded neighbour, so no atlas padding is needed.
vec2 earthCoord(vec3 v,float side){
  vec2 p=v.xz/dot(abs(v),vec3(1.));
  if(v.y>0.)p=(1.-abs(p.yx))*mix(vec2(-1.),vec2(1.),step(vec2(0.),p));
  return (.5+.5*p*(1.-1./side))*vec2(.2,1.);
}
vec3 groundIrradiance(vec3 n){
  float side=float(textureSize(uEarthLight,0).y);
  vec2 uv=earthCoord(n,side)+vec2(.8,0.);
  vec3 e=texture2D(uEarthLight,uv).rgb;
  return e*e*(PI/.48)*uEarthGain;
}
vec3 groundRadiance(vec3 r,float rough){
  float side=float(textureSize(uEarthLight,0).y);
  float level=clamp((rough-.125)/.21875,0.,4.);
  float base=min(3.,floor(level));
  vec2 uv=earthCoord(r,side)+vec2(.2*base,0.);
  vec3 a=texture2D(uEarthLight,uv).rgb;
  vec3 b=texture2D(uEarthLight,uv+vec2(.2,0.)).rgb;
  return mix(a*a,b*b,level-base)*(uEarthGain/.48);
}

uniform highp sampler3D uStationLight;
uniform vec3 uProbeOrigin,uProbeScale;
struct StationLight {
  vec3 reflected;
  float sky;
};
vec4 readProbe(vec3 p,float layer){
  vec3 uvw=vec3(p.x,(p.y+layer)/7.,p.z);
  return textureLod(uStationLight,uvw,0.)*255.-vec4(128.,128.,128.,0.);
}

StationLight nearbyLight(vec3 surface,vec3 n){
  // Bias the sample toward free space. Fade before the outer half texel
  // to keep the trilinear sampler inside its own volume.
  vec3 p=.5+(surface+.465*n-uProbeOrigin)*uProbeScale;
  vec3 d=abs(p-.5);
  float w=1.-smoothstep(.39,.485,max(max(d.x,d.y),d.z));
  if(w<=0.)return StationLight(vec3(0.),1.);
  vec4 mask=readProbe(p,0.);
  float blocked=(mask.w/255.+2.13*dot(n,mask.xyz)/176.)/max(.43,1.-1.43*n.y);
  float sky=1.-w*clamp(blocked,0.,.9);
  vec3 fill=vec3(0.);
  #if NUM_DIR_LIGHTS > 0
    vec3 sun=transformDirectionByInverseViewMatrix(directionalLights[0].direction,viewMatrix);
    vec3 layer=vec3(1.,3.,5.)+step(vec3(0.),-sun);
    vec3 blend=sun*sun;
    vec4 transfer=blend.x*readProbe(p,layer.x)+blend.y*readProbe(p,layer.y)+blend.z*readProbe(p,layer.z);
    float bounce=max(0.,transfer.w/1020.+dot(n,transfer.xyz)/508.);
    // Directional probes resolve the first reflection. Between closely
    // spaced modules the remaining diffuse exchanges keep the shadow
    // side legible, particularly on anodized metal facing away from Earth.
    float shelter=clamp(mask.w/255.,0.,1.);
    vec3 mean=groundIrradiance(vec3(0.,-1.,0.));
    vec3 scattered=vec3(.142,.163,.184)*min(mean,vec3(1.13))+.018*directionalLights[0].color;
    fill=w*(bounce*directionalLights[0].color*vec3(1.,.973,.938)
      +shelter*scattered*(.98+.32*shelter-.317*n.y-.112*dot(sun,n)));
  #endif
  return StationLight(fill,sky);
}
