varying vec2 vBlanket;
varying float vWing;
uniform sampler2D uSolarWear;
struct PVSurface {
  vec3 color;
  vec3 transmitted;
  float glass;
  float roughness;
  vec2 tilt;
  vec3 specularTint;
};

// Convolve both neighbouring strips with a tent. Unlike box coverage,
// this has a continuous slope as a wire crosses a pixel centre. Above
// the useful sampling frequency, preserve the mean area of metal.
float pvLine(float s,float fraction,float footprint){
  float w=max(1.09*footprint,.00013);
  float d=abs(fract(s+.5)-.5);
  vec4 x=(vec4(fraction*.5)*vec4(1.,1.,-1.,-1.)-vec2(d,1.-d).xyxy)/w;
  x=clamp(x,-1.,1.);
  x*=2.-abs(x);
  float area=.5*dot(x,vec4(1.,1.,-1.,-1.));
  return mix(max(area,0.),fraction,smoothstep(.24,.67,w));
}
float pvRand(vec2 p){
  vec3 a=fract(p.xyx*vec3(.10991,.10381,.10247));
  a+=dot(a,a.yzx+31.78);
  return fract((a.x+a.y)*a.z);
}
float pvBorder(float s,float fraction,float width){
  float d=min(s,1.-s);
  return 1.-smoothstep(fraction-.55*width,fraction+.55*width,d);
}
// Integrate the area under the smoothed edge. This applies to both the
// round solder pads and the diamonds between four clipped corners.
float pvPatch(float distanceToCenter,float radius,float width){
  float a=max(0.,radius-.77*width),b=radius+.77*width;
  float area=.25*(b+a)*(b+a)+.05*(b-a)*(b-a);
  return (1.-smoothstep(a,b,distanceToCenter))*radius*radius/area;
}
float pvSpot(vec2 p,float radius,float width){
  return pvPatch(length(p),radius,width);
}

PVSurface pvSheet(){
  vec2 uv=vBlanket;
  vec2 width=max(fwidth(uv),vec2(.000002));
  float front=gl_FrontFacing?1.:0.;
  #ifdef ROLL_OUT
    // Two flexible strips between the composite booms. Preserve the
    // trapezoidal cell pattern and the backing of the rollable laminate.
    vec2 g=uv*vec2(32.,3.);
    vec2 dw=width*vec2(32.,3.);
    vec2 cell=g*vec2(8.,6.);
    vec2 span=dw*vec2(8.,6.);
    float band=pvLine(g.x,.032,dw.x);
    float ribbon=pvLine(g.y,.028,dw.y);
    float binding=pvBorder(uv.x,.0023,width.x);
    float edge=max(binding,pvBorder(uv.y,.015,width.y));
    float crease=sin(g.x*6.28318);
  #else
    // Two end sections and 82 live panels. Four rows of 50 cells on
    // each panel, in five groups across the width of the blanket.
    vec2 g=vec2((uv.x*84.-1.)*.5,(uv.y-.026)*(5./.948));
    vec2 dw=width*vec2(42.,5./.948);
    vec2 cell=g*vec2(8.,10.);
    vec2 span=dw*vec2(8.,10.);
    float band=pvLine(g.x,.063,dw.x);
    float ribbon=pvLine(g.y,.047,dw.y);
    float edge=max(pvBorder(uv.y,.026,width.y),pvBorder(uv.x,1./84.,width.x));
    float crease=sin(g.x*6.28318);
  #endif
  vec3 wear=texture2D(uSolarWear,g*vec2(1.28,1.41)).rgb-.5;
  vec3 patina=texture2D(uSolarWear,g.yx*vec2(.704,.538)).rgb-.5;
  float wx=max(span.x,span.y);
  float close=1.-smoothstep(.091,.553,wx);
  float pads=1.-smoothstep(.047,.334,wx);
  float folds=1.-smoothstep(.217,.754,max(dw.x,dw.y));
  vec2 id=floor(cell);
  vec2 p=fract(cell)-.5;
  float phase=pvRand(id+vWing);
  float variant=pvRand(floor(g)+vWing);
  float weather=pvRand(vec2(floor(g.x),id.y)+vWing);
  float blend=1.-smoothstep(.5-.67*wx,.5,max(abs(p.x),abs(p.y)));
  float detail=close*(phase-.5)*blend;
  float delta=(variant-.5)*folds;
  // Vary the anti-reflection coating with angle and between cells.
  // Keep the mean cool reflection as the individual cells disappear.
  vec3 plane=cross(dFdx(vViewPosition),dFdy(vViewPosition));
  float incidence=abs(dot(normalize(plane),normalize(vViewPosition)));
  float filmPath=sqrt(.55+.45*incidence*incidence);
  float path=filmPath*(1040.+262.*detail+103.*delta+94.*wear.r+37.*patina.y);
  vec3 coating=vec3(.936,.992,1.106)+.267*close*cos(vec3(.01013,.01164,.01372)*path);
  // Cover glass has clipped corners, small contacts and current
  // collecting traces. The white bars have recessed attachment holes.
  #ifdef ROLL_OUT
    // Adjacent cells nest. Their diagonal edges are shared.
    float odd=mod(floor(cell.y+.5),2.)*2.-1.;
    float warp=cell.y+.172*odd*p.x;
    float gap=max(pvLine(cell.x,.045,span.x),pvLine(warp,.03,span.y+.172*span.x));
    vec2 pad=abs(p)-vec2(.458,.27);
    float contact=mix(.0137,pvSpot(pad,.033,wx),pads);
  #else
    float corners=pvPatch(1.-abs(p.x)-abs(p.y),.136,wx*1.151);
    float gap=max(pvLine(cell.x,.019,span.x),pvLine(cell.y,.017,span.y));
    gap=max(gap,mix(.037,corners,close));
    vec2 pad=abs(p)-vec2(.215,.224);
    float contact=mix(.0154,pvSpot(pad,.035,wx),pads);
  #endif
  float stripe=pvLine(cell.y*7.,.058,span.y*7.)*(1.-smoothstep(.09,.35,span.y));
  float seam=pvLine(g.x,.019,dw.x);
  float stitching=pvLine(g.x*2.,.022,dw.x*2.);
  float line=band+ribbon-band*ribbon;
  float onGlass=(1.-edge)*(1.-line)*(1.-gap);
  float stain=1.+wear.r*.42+wear.g*.28+wear.b*.22;
  vec3 tape=vec3(.18,.043,.008)*stain;
  vec3 silver=vec3(.479,.508,.541)*(stain+.54*patina.y);
  vec3 cellTint=vec3(.0084,.0114,.0246)*(1.+detail*.34+delta*.24);
  float aged=smoothstep(.22,.79,weather+.91*wear.r+.272*patina.z);
  cellTint+=vec3(.016,.024,.031)*(aged-.32)*close;
  cellTint.b+=.007*detail;
  float resolved=1.-smoothstep(.013,.062,wx);
  float solder=pvSpot(pad,.021,wx)*resolved;
  cellTint*=coating;
  cellTint+=(contact-.48*solder)*vec3(.109,.112,.12)+stripe*.005;
  cellTint*=1.+wear.b*.48+patina.r*.18;
  #ifdef ROLL_OUT
    cellTint*=vec3(.69,.8,.84);
    vec3 rear=vec3(.285,.182,.157);
    float traces=pvLine(uv.y*54.,.061,width.y*54.);
    rear+=.12*traces+.067*band;
    float bus=pvLine(cell.x,.019,span.x);
    float wire=pvLine(cell.y*9.,.04,span.y*9.);
    cellTint+=wire*vec3(.046,.042,.052);
    vec3 color=mix(cellTint,tape*.83,gap);
    color=mix(color,silver*.61,bus);
    color=mix(color,tape*1.28,max(edge,line));
    color=mix(rear,color,front);
    color=mix(color,silver*1.36,binding);
    vec3 through=vec3(.014,.004,.002)*(.28+.49*gap+.23*line);
  #else
    // Discoloured polyimide at the clipped corners and a little exposed
    // foil. Inspection distances reveal the rivet and the folded hinge.
    float joint=pvSpot(abs(p)-.5,.023,wx)*close;
    float pitch=max(dw.x,dw.y);
    vec2 seat=vec2(fract(g.x)-.5,fract(g.y+.5)-.5);
    seat.x-=seat.x<0.?-.253:.253;
    seat.y*=1.14;
    float holes=pvSpot(seat,.013,pitch)*folds;
    float ring=max(0.,pvSpot(seat,.018,pitch)*folds-holes);
    float bevel=1.-smoothstep(.003,.016,pitch);
    // Opposing lips of each punched hole catch different amounts of sky.
    vec2 lip=seat*(24.*ring*bevel);
    float ridge=fract(g.y+.5)-.5;
    float edgeFold=pvLine(g.y,.051,dw.y)-pvLine(g.y,.042,dw.y);
    lip.y+=edgeFold*sign(ridge)*.28*bevel;
    vec3 frontFace=mix(cellTint,tape*.45,gap)+joint*vec3(.173,.066,.014);
    frontFace=mix(frontFace,tape*(.70+.43*delta),edge);
    float hinge=pvLine(g.x,.052,dw.x)-pvLine(g.x,.041,dw.x);
    float teeth=pvLine(g.y*73.,.61,dw.y*73.);
    frontFace=mix(frontFace,vec3(.224,.126,.072)*stain,band*.78);
    frontFace=mix(frontFace,silver,.74*seam+.098*stitching+hinge*teeth*.79);
    frontFace=mix(frontFace,silver,ribbon*(1.-edge)*.87);
    frontFace*=1.-.938*holes-.314*ring;
    // On the passive side the knuckles face out on the opposite folds.
    // The through-film light comes mostly from between cells. Thin
    // contacts and the cuffs around the hinge pins interrupt it.
    float backBand=pvLine(g.x+.5,.038,dw.x);
    float pin=pvLine(g.x+.5,.0095,dw.x);
    float split=pvLine(g.y*36.,.076,dw.y*36.);
    float jointShade=pin*(1.-.77*split);
    float flap=fract(g.x)-.5;
    lip.x+=mix(pin*flap*112.,seam*(fract(g.x+.5)-.5)*38.,front)*bevel;
    float wire=pvLine(cell.x*2.,.069,span.x*2.);
    float comb=pvLine(cell.y*8.,.43,span.y*8.);
    float trace=wire*(.33+.67*comb);
    float rearTrace=max(gap,.56*trace+.15*stripe);
    vec3 rear=vec3(.117,.029,.009)*(.67+rearTrace*.77+detail*.139)*stain;
    rear=mix(rear,vec3(.29,.094,.022)*stain,max(ribbon,edge));
    rear=mix(rear,tape*1.1,band);
    rear=mix(rear,silver*.48,backBand);
    rear=mix(rear,silver*1.49,jointShade);
    rear=mix(rear,vec3(.046,.023,.007),holes);
    rear*=1.-.34*ring;
    vec3 color=mix(rear,frontFace,front);
    // Broad, reddened light scattered under the opaque cells and
    // direct transmission through the exposed amber backing. Resolve
    // the same contact pads and hinge strips as on the sunlit face.
    float film=max(.24,1.+.58*delta+.32*detail+.82*wear.r+.27*wear.b);
    vec3 through=vec3(.0134,.0038,.0007)*film;
    through+=vec3(.157,.075,.009)*gap*stain;
    through=mix(through,vec3(.119,.045,.0049)*stain,max(max(ribbon,edge),band));
    through*=1.-.67*trace-.18*stripe;
    through*=1.-.94*max(contact,max(seam,backBand));
    through*=1.-.97*holes-.62*ring;
  #endif
  #ifdef ROLL_OUT
    vec2 tilt=vec2(.007*crease+.009*delta,.049*sin(g.y*6.28318)+.013*crease);
  #else
    vec2 tilt=vec2(.043*crease+.011*delta,.015*cos(31.5*uv.y)+.006*detail)+lip;
  #endif
  tilt+=vec2(.032,.015)*detail+(wear.rg+patina.gb)*.014;
  tilt+=sign(p)*pad*(7.4*resolved*contact*front*onGlass);
  tilt*=.18+.82*folds;
  float gloss=front*onGlass*(1.-.63*contact*resolved);
  float rough=mix(.521+.094*delta,.116+.021*detail+.019*delta+.033*wear.r,
                  mix(gloss,sqrt(max(0.,gloss)),close));
  return PVSurface(max(color,vec3(.001)),through*(1.-front),gloss,rough,tilt,mix(vec3(1.),coating,gloss));
}

vec3 glassNormal(vec3 n,vec2 tilt){
  vec2 u=dFdx(vBlanket),v=dFdy(vBlanket);
  float flip=sign(u.x*v.y-u.y*v.x);
  vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition);
  vec3 tangent=a*v.y-b*u.y;
  vec3 bitangent=b*u.x-a*v.x;
  tangent*=inversesqrt(max(1e-25,dot(tangent,tangent)));
  bitangent*=inversesqrt(max(1e-25,dot(bitangent,bitangent)));
  return normalize(n+flip*(tangent*tilt.x+bitangent*tilt.y));
}
