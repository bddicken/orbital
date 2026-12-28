uniform vec2 uReverseUV;
uniform vec4 uLeaf;
uniform sampler2D uWear;
varying vec3 vHardware;

struct FerryWing {
  vec3 color;
  vec3 tint;
  vec3 transmission;
  float gloss;
  float roughness;
  vec2 tilt;
};

FerryWing ferryWing(vec2 uv,vec2 dp,vec4 sampleCell){
  vec2 p=(uv-.5)*vec2(.838,1.696);
  vec2 grain=vec2(vHardware.x+.72*vHardware.z,vHardware.y-.44*vHardware.z);
  vec3 wear=texture2D(uWear,grain+p*.81).rgb-.5;
  vec3 color=sampleCell.rgb*(1.+.18*wear.b);
  vec3 tint=vec3(1.);
  float glass=0.;
  float rough=.445+.074*wear.r;
  vec2 slope=wear.rg*.019;
  float gap=1.-sampleCell.a;
  if(gl_FrontFacing){
    // The anti-reflection coating changes hue with angle. Average
    // the small differences between glass slides as they recede.
    vec2 g=vec2(uv.x*16.,abs(uv.y-.5)*51.-.75);
    float footprint=max(dp.x,dp.y);
    float detail=1.-smoothstep(.096,.764,footprint);
    vec2 id=floor(g)+vec2(0.,uv.y<.5?0.:24.);
    float chip=(pvRand(id+.747)-.5)*detail;
    float trim=(pvRand(floor(g/vec2(4.,24.))+.1)-.5)*(1.-smoothstep(.56,3.,footprint));
    float finger=pvLine(g.y*7.,.063,dp.y*7.);
    glass=max(0.,1.-2.2*gap);
    color+=vec3(.045,.046,.053)*(finger*glass);
    vec3 n=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
    float slide=dot(n,normalize(vViewPosition));
    vec3 phase=vec3(.0101,.0116,.0137)*sqrt(.48+.52*slide*slide);
    vec3 film=.96+.37*cos(phase*(304.+35.*chip))+.21*cos(phase*(849.+67.*chip+31.*trim));
    tint=mix(tint,mix(vec3(.94,1.,1.08),film,detail),glass);
    rough=mix(rough,.178+.044*chip+.032*wear.g+.022*trim,glass);
    slope+=vec2(chip,(pvRand(id.yx+5.1)-.5)*detail)*.031+vec2(.007,.011)*trim;
  }else{
    // ISS074-E-0825704 resolves the rear wire mesh on both spacecraft.
    // Filter the crossings, keeping their mean coverage at a distance.
    vec2 pitch=p*vec2(63.,116.);
    float width=dot(fwidth(pitch),vec2(1.));
    float a=pvLine(pitch.x+pitch.y,.114,width);
    float b=pvLine(pitch.x-pitch.y,.114,width);
    float wire=a+b-a*b;
    vec3 alloy=vec3(.352,.331,.306)*(1.+.46*wear.g);
    color=mix(color,alloy,wire*.61);
    rough-=.112*wire;
    gap*=1.-.79*wire;
  }
  vec3 light=vec3(.011,.007,.0038)+vec3(.126,.078,.036)*gap;
  return FerryWing(color,tint,light,glass,rough,slope);
}
