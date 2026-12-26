// A common panel coordinate system, in metres. The peeled skin is unrolled
// here so its adhesive tracks meet the extrusions on the stationary part.
uniform sampler2D uMetalGrain;
varying vec2 vPanel;
struct RejectionSurface {
  vec3 color;
  float height;
  float roughness;
  float metal;
};

float stroke(float d,float halfWidth,float feather){
  return 1.-smoothstep(halfWidth-feather,halfWidth+feather,abs(d));
}
#ifdef EXPOSED_CORE
float honeycomb(vec2 p,float footprint){
  const vec2 repeatSize=vec2(1.,1.732051);
  vec2 a=mod(p,repeatSize)-repeatSize*.5;
  vec2 b=mod(p+repeatSize*.5,repeatSize)-repeatSize*.5;
  vec2 h=abs(dot(a,a)<dot(b,b)?a:b);
  float edge=.5-max(h.x,dot(h,vec2(.5,.8660254)));
  float webs=1.-smoothstep(.038-footprint,.038+footprint,edge);
  return mix(webs,.15,smoothstep(.19,.64,footprint));
}
#endif
RejectionSurface radiator(){
  #ifdef POWER_PANEL
    float entry=step(1.5,vPanel.x);
    vec2 p=(vPanel-.5-vec2(entry*2.,0.))*vec2(3.1622,1.778);
    const float margin=1.534,endY=.889,spacing=.066;
  #else
    vec2 p=(vPanel-.5)*vec2(3.33375,2.7178);
    const float margin=1.582,endY=1.3589,spacing=2.7178/22.;
  #endif
  #ifdef LIFTED_SKIN
    vec2 start=vec2(-1.484,-.908),span=vec2(2.918,1.536);
    vec2 crease=start+span*vPanel.x;
    vec2 down=normalize(vec2(span.y,-span.x));
    float r=min((crease.y+1.262)/-down.y,(1.49-crease.x)/down.x);
    p=crease+down*(vPanel.y*r);
  #endif
  vec3 grain=texture2D(uMetalGrain,p*1.79).rgb-.5;
  vec3 patina=texture2D(uMetalGrain,p*.414).rgb-.5;
  float y=p.y/spacing;
  float d=(fract(y)-.5)*spacing;
  #ifdef POWER_PANEL
    d=mix(.08,d,step(abs(p.y),12.*spacing));
  #endif
  float aa=max(.000042,.53*length(fwidth(p)));
  float tube=stroke(d,.008,aa);
  float track=stroke(d,.0029,aa);
  float tide=cos(6.283185*y)*(1.-smoothstep(.014,.068,aa));
  float rim=margin-abs(p.x);
  float lap=1.-smoothstep(-aa,aa,rim);
  float joint=stroke(rim,.0012,aa);
  float radius=length(vec2(rim+.006,(fract(p.y/.031)-.5)*.031));
  float pin=stroke(radius,.0038,aa)*(1.-smoothstep(.006,.016,aa));
  float score=stroke(endY-.045-abs(p.y),.00091,aa);
  float mark=stroke(abs(p.y)-endY+.073,.008,aa);
  // Z-93 returns about four fifths of the sunlight when new. Beside the sunlit
  // hull a fully white panel would clip, together with everything printed
  // through the face sheet: the bond lines over the 22 flow tubes, the two
  // butt joints across the core, and the uneven tan of the aging binder.
  vec3 cloud=texture2D(uMetalGrain,p*.093+.31*floor(vPanel)).rgb-.5;
  vec2 run=vec2(p.x*.21,p.y*2.6);
  vec3 streak=texture2D(uMetalGrain,run*.37).rgb-.5;
  float age=.046*grain.r+.082*patina.g+.06*patina.r+.11*cloud.r+.055*streak.g;
  float butt=stroke(abs(p.x)-.53,.0016,aa)*step(abs(p.y),endY-.045);
  float frame=max(score,stroke(rim-.041,.0014,aa));
  float dust=smoothstep(.31,.0,min(rim,endY-abs(p.y)))*(.55+.9*patina.g+.8*cloud.b);
  // Micrometeoroid pits, one candidate in each 17 cm cell.
  vec2 cell=floor(p/.17),seed=fract(sin(cell*mat2(127.1,311.7,269.5,183.3)+cell.yx)*43758.5453);
  float pitSize=.0009+.0024*pow(fract(seed.x*37.7+seed.y),6.);
  float pitDistance=length(p-(cell+.16+.68*seed)*.17);
  float pit=(1.-smoothstep(pitSize,pitSize+aa,pitDistance))*step(.63,fract(seed.y*91.3))*smoothstep(.012,.003,aa);
  float bond=tube*(1.-smoothstep(.02,.05,aa));
  RejectionSurface s;
  s.color=vec3(.63)*(1.+1.5*age+.013*tide-.055*bond+.02*track-.05*lap-.25*joint-.3*pin-.34*frame-.27*butt-.04*mark);
  s.color*=1.-vec3(.115,.142,.185)*clamp(dust+1.6*max(cloud.g,0.),0.,1.);
  s.color*=1.-pit*vec3(.55,.57,.6);
  s.height=tide*.00016+.00011*tube-.00016*butt+.000063*grain.b+.00034*patina.g
           +.0007*lap-.0003*joint-.00034*frame+.00043*pin;
  s.roughness=.69+.084*grain.r-.17*lap-.121*pin;
  s.metal=.021+.392*lap+.264*pin;
  #ifdef POWER_PANEL
    float tape=stroke(rim+.024,.0114,aa);
    float pins=1.-stroke(fract(p.y*11.8)-.5,.417,aa*11.8);
    s.color*=1.-tape*(.421+.206*pins);
    s.height+=.00042*tape;
    s.metal+=.19*tape;
    s.roughness-=.082*tape;
    // Local coating loss around the entry hole on P4. The smaller
    // through-hole and the bent material on the far side are geometry.
    vec2 fromImpact=p-vec2(-1.326,-.029);
    vec3 chip=texture2D(uMetalGrain,fromImpact*17.1).rgb-.5;
    float r=length(fromImpact*vec2(1.23,.834))+.008*chip.r+.012*grain.r;
    float flake=entry*(1.-smoothstep(.013-aa,.015+aa,r));
    float spray=entry*(1.-smoothstep(.007,.065,r));
    s.color*=max(vec3(.16),vec3(1.)-vec3(.51,.5,.47)*flake-
        vec3(.38,.35,.29)*spray*(1.+1.12*chip.g));
    s.metal+=.42*flake;
    s.roughness-=.268*flake+.071*spray;
    s.height+=.00021*spray*chip.r-.00026*flake;
  #endif
  #ifdef EXPOSED_CORE
    // Face separation on the inboard starboard wing, seventh panel.
    float edge=min(min(p.x+1.484,1.49-p.x),
                   min(p.y+1.262,-.908+(p.x+1.484)*(1.536/2.918)-p.y));
    edge+=.0061*grain.g+.025*patina.r;
    float cover=smoothstep(-aa,aa,edge);
    float web=honeycomb(p/.0094,aa/.0094);
    float lines=stroke(d,.0138,aa);
    vec3 honey=vec3(.048,.041,.034)+vec3(.461,.442,.381)*web;
    vec3 alloy=vec3(.277,.268,.239)*(.93+.76*tube-.73*track+.23*grain.g);
    vec3 exposed=mix(honey,alloy,lines);
    float glue=stroke(edge,.005,aa);
    s.color=mix(s.color,exposed,cover)*(1.-glue*.24);
    s.height+=cover*(.00058*web*(1.-lines)+.00081*lines+.00052*tube-.00047*track)-glue*.00041;
    s.roughness=mix(s.roughness,.468-.116*lines,cover);
    s.metal=mix(s.metal,.43+.25*lines,cover);
  #endif
  #ifdef LIFTED_SKIN
    float flutes=stroke(d,.0131,aa);
    float dimple=stroke(abs(d)-.0121,.002,aa);
    float adhesive=stroke(abs(d)-.008,.0045,aa);
    float damage=.33*patina.g+.27*patina.r+.18*grain.b;
    float creaseLines=.000416*cos(dot(p,vec2(40.,4.))+grain.b*.77)
                     +.00071*sin(dot(p,vec2(23.,28.))+patina.r*2.58);
    if(gl_FrontFacing){
      s.color=vec3(.386,.362,.314)*(1.+damage-.54*flutes+.71*adhesive+.63*track+.22*dimple);
      s.roughness=.388+.091*patina.r-.089*adhesive;
      s.metal=.571+.146*track;
      s.height+=.00037*adhesive-.00063*flutes+.00013*grain.r;
    }else{
      s.color*=1.+.069*patina.r-.034*flutes;
      s.height+=.00022*flutes;
    }
    s.height+=creaseLines;
  #endif
  return s;
}
