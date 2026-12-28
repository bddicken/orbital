uniform vec3 uEye;
uniform float uExposure;
uniform bool uMonitor;
varying vec3 vRay,vSource;
varying vec4 vPulse;

const float R=6378.137;
const vec3 polarScale=vec3(1.,1.,1.00336409);
vec2 lonLat(vec3 p){
  return vec2(.5+atan(p.y,p.x)/6.2831853,.5-asin(clamp(normalize(p*polarScale).z,-1.,1.))/3.14159265);
}
// VOLUME

void main(){
  vec3 ray=normalize(vRay);
  vec3 toSource=vSource-uEye;
  float axis=dot(ray,toSource);
  vec3 offset=ray*axis-toSource;
  float width=vPulse.x;
  float separation=length(offset)/width;
  float lod=log2(max(.1,length(fwidth(ray))*axis)/uTexelKm);
  if(separation>3.7)discard;
  float along=dot(ray,uEye);
  vec3 closest=uEye-ray*along;
  float tangent=dot(closest,closest)-R*R;
  if(tangent>0.)discard;
  vec3 up=normalize(vSource);
  vec3 east=normalize(vec3(-up.y,up.x,0.));
  vec3 spread=east*vPulse.z+cross(up,east)*vPulse.w;
  float slope=max(.13,-dot(ray,up));
  float pass=1.,energy=0.;
  // Light spreads along a short channel inside the storm. Sample
  // through the same dense updrafts that mask the city lights.
  for(int i=0;i<12;i++){
    float h=16.4-float(i)*1.2;
    float dist=-along-sqrt((2.*R+h)*h-tangent);
    vec4 column=columnAt(relativeUV(uEye+ray*dist),lod);
    float d=density(column,h);
    float alpha=1.-exp(-d*1.2/slope);
    vec3 delta=(offset+ray*(dist-axis))/width;
    float r2=dot(delta,delta);
    float cloud=smoothstep(5.4,11.,17.*column.g)*smoothstep(.09,.7,column.b);
    vec3 end=delta-spread;
    float next=dot(end,end);
    float core=.9*exp(-1.85*r2)+.63*exp(-2.53*next);
    float scatter=.21*exp(-.24*(r2+next));
    // Scalloped cloud tops break up the rim of the illuminated patch.
    cloud*=.51+.49*smoothstep(.0,.42,d);
    energy+=pass*alpha*cloud*(core+scatter)*(.54+.88*column.b);
    pass*=1.-alpha;
    if(pass<.012)break;
  }
  energy*=1.-smoothstep(2.8,3.7,separation);
  vec3 tint=mix(vec3(.28,.38,1.),vec3(.88,.90,1.),smoothstep(.06,1.23,energy));
  vec3 light=tint*(1.-exp(-energy*1.26))*vPulse.y*min(.91,.36*uExposure);
  gl_FragColor=vec4(uMonitor?pow(light,vec3(2.2)):light,1.);
}
