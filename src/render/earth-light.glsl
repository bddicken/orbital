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
uniform vec4 uSunTransfer[3];
uniform vec3 uProbeOrigin,uProbeScale,uProbeCore,uProbeSpan,uProbeExtra;
struct StationLight {
  vec3 diffuse;
  vec3 specular;
  vec2 sky;
};
vec4 readProbe(vec3 p,vec3 tile){
  vec3 uvw=(p+tile)/vec3(2.,3.,3.);
  return textureLod(uStationLight,uvw,0.)*255.-vec4(128.,128.,128.,0.);
}

// The first moment points into the part of the Earth hidden by nearby
// hardware. Approximate the blocked projected solid angle, then divide
// by the projected area of the full cap for this orientation. The
// quadratic term keeps a small patch behind the face from shading it.
float blockedEarth(vec4 mask,vec3 n){
  float d=dot(n,mask.xyz);
  float quadratic=(3.*d*d-dot(mask.xyz,mask.xyz))/max(.004,mask.w);
  float covered=1.35*mask.w+2.5*d+.45*quadratic;
  return clamp(covered/max(.19,1.-1.62*n.y+.51*n.y*n.y),0.,.98);
}

// Evaluate each directional transfer twice. A polished tube sees the
// bright hull in its reflected direction, a painted shield over a much
// wider lobe. Coefficients include the byte scales in the probe bake.
vec2 returnedLight(vec4 t,vec3 n,vec3 ray){
  vec2 facing=vec2(dot(n,t.xyz),dot(ray,t.xyz));
  return max(vec2(0.),(.91/512.)*t.w+vec2(.68,.94)*facing/256.);
}

StationLight nearbyLight(vec3 surface,vec3 n,vec3 ray){
  // Bias toward free space. Stay inside the outer half texel of each
  // volume, even where it shares a boundary with another light field.
  vec3 q=surface+.34*n;
  vec3 p=(q-uProbeOrigin+clamp(q-uProbeCore,vec3(0.),uProbeSpan)*uProbeExtra)*uProbeScale;
  vec3 size=vec3(textureSize(uStationLight,0))/vec3(2.,3.,3.);
  vec3 edge=(.5-abs(p-.5))*size;
  float w=smoothstep(.5,3.,min(min(edge.x,edge.y),edge.z));
  if(w<=0.)return StationLight(vec3(0.),vec3(0.),vec2(1.));
  vec4 mask=readProbe(p,vec3(0.))/vec4(176.,176.,176.,255.);
  vec2 sky=1.-w*vec2(blockedEarth(mask,n),blockedEarth(mask,ray));
  // Integrated Earthlight reaching this point via a diffuse reflection
  // on another part. The nadir-facing projected disc covers 1-.34^2
  // of a hemisphere's cosine-weighted solid angle.
  vec2 planet=returnedLight(readProbe(p,vec3(1.,1.,2.)),n,ray);
  vec3 mean=groundIrradiance(vec3(0.,-1.,0.))/(1.-.34*.34);
  vec3 diffuse=planet.x*mean,specular=planet.y*mean;
  #if NUM_DIR_LIGHTS > 0
    vec4 a=uSunTransfer[0],b=uSunTransfer[1],c=uSunTransfer[2];
    vec4 transfer=a.w*readProbe(p,a.xyz)+b.w*readProbe(p,b.xyz)+c.w*readProbe(p,c.xyz);
    vec2 power=returnedLight(transfer,n,ray);
    diffuse+=power.x*directionalLights[0].color;
    specular+=power.y*directionalLights[0].color;
  #endif
  // Probes integrate each triangle's linear reflectance. Retain the
  // slight warm cast of the average return from the station exterior.
  vec3 hull=w*vec3(1.012,.991,.948);
  return StationLight(hull*diffuse,hull*specular*RECIPROCAL_PI,sky);
}
