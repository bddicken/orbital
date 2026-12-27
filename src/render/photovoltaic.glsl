varying vec2 vBlanket;
varying float vWing;
uniform sampler2D uSolarWear;
uniform sampler2D uSolarCollectors;
uniform sampler2D uCellGlass;
uniform sampler2D uFoil;
struct PVSurface {
  vec3 color;
  vec3 transmitted;
  float glass;
  float roughness;
  vec2 tilt;
  vec3 specularTint;
  vec3 cover;
  vec3 glint; // footprint, surface slope, unresolved variance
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
  vec2 key=vec2(11.,7.)*floor(vWing+.5);
  vec2 width=max(fwidth(uv),vec2(.000002));
  float front=gl_FrontFacing?1.:0.;
  #ifdef ROLL_OUT
    // Each solar power module has eight rows of six nested cells.
    // The row texture already includes the space between columns.
    // Keep the sampling footprint continuous over the end tapes.
    vec2 g=uv*vec2(32.,3.);
    vec2 dw=width*vec2(32.,3.);
    vec2 density=vec2(8./.972,738.8/117.85);
    vec2 local=(fract(g)-.5)*density+vec2(4.,3.);
    vec2 rate=vec2(3.,32.*density.x);
    vec3 collector=textureGrad(uSolarCollectors,vec2(g.y,local.x),
      dFdx(uv).yx*rate,dFdy(uv).yx*rate).rgb;
    // Assign reflections to the same interlocking outlines. The
    // midpoint of a shared edge moves 31 mm across a 71 mm row.
    float side=2.*mod(floor(local.y+.5),2.)-1.;
    local.y+=.268*side*(fract(local.x)-.5);
    vec2 cell=floor(g)*vec2(8.,6.)+clamp(local,vec2(0.),vec2(7.999,5.999));
    vec2 span=dw*density;
    float band=pvLine(g.x,.028,dw.x);
    float ribbon=pvLine(g.y,.009,dw.y);
    float binding=pvBorder(uv.x,.00063,width.x);
    float edge=max(binding,pvBorder(uv.y,.0024,width.y));
  #else
    // Two end sections and 82 live panels. Four rows of 50 cells on
    // each panel, in five groups across the width of the blanket.
    vec2 panel=panelAt(uv);
    vec2 dp=width*panelRepeat;
    vec2 g=panel*vec2(.5,1.);
    vec2 dw=dp*vec2(.5,1.);
    // Fit the 80 mm wafers BETWEEN the hinge and ribbon strips. Use
    // the derivative of one field even where the coordinates jump
    // behind the metal. A pair of rows shares each rear return.
    vec2 count=vec2(4.,10.);
    vec2 density=count/vec2(.85,.96);
    vec2 cell=(floor(panel)+.5)*count+(fract(panel)-.5)*density;
    vec2 span=dp*density;
    vec2 rate=(panelRepeat*density).yx*vec2(1.,.5);
    vec3 collector=textureGrad(uSolarCollectors,cell.yx*vec2(1.,.5),
      dFdx(uv).yx*rate,dFdy(uv).yx*rate).rgb;
    float band=pvLine(panel.x,.15,dp.x);
    float ribbon=pvLine(panel.y,.04,dp.y);
    float edge=max(pvBorder(uv.y,.028,width.y),pvBorder(uv.x,1./84.,width.x));
    float crease=sin(g.x*6.28318);
  #endif
  vec2 offset=fract(key*vec2(.2171,.5628));
  vec3 wear=texture2D(uSolarWear,g*vec2(1.28,1.41)+offset).rgb-.5;
  vec3 patina=texture2D(uSolarWear,g.yx*vec2(.704,.538)-offset.yx).rgb-.5;
  float wx=max(span.x,span.y);
  float close=1.-smoothstep(.091,.553,wx);
  float folds=1.-smoothstep(.217,.754,max(dw.x,dw.y));
  vec2 id=floor(cell);
  vec2 p=fract(cell)-.5;
  float phase=pvRand(id+key);
  float variant=pvRand(floor(g)+key);
  float weather=pvRand(vec2(floor(g.x),id.y)+key);
  float blend=1.-smoothstep(.5-.67*wx,.5,max(abs(p.x),abs(p.y)));
  float detail=close*(phase-.5)*blend;
  float patchWidth=max(dw.x,dw.y);
  vec2 patchEdge=abs(fract(g)-.5);
  float variation=1.-smoothstep(.5-.64*patchWidth,.5,max(patchEdge.x,patchEdge.y));
  float delta=(variant-.5)*folds*variation;
  // Vary the anti-reflection coating with angle and between cells.
  vec3 plane=cross(dFdx(vViewPosition),dFdy(vViewPosition));
  float incidence=abs(dot(normalize(plane),normalize(vViewPosition)));
  // Cover glass has clipped corners, small contacts and current
  // collecting traces. The white bars have recessed attachment holes.
  #ifdef ROLL_OUT
    float gap=1.-collector.r;
    float contact=collector.g;
    // The flexible assembly has its own cell coating beneath the
    // clear cover. Use the same outer slide response as the silicon.
    vec3 slide=textureLod(uCellGlass,vec2((.5+127.*incidence)/128.,.5/130.),0.).rgb;
    float path=sqrt(.55+.45*incidence*incidence)*(1.+.12*detail+.053*delta+.07*wear.r);
    vec3 coating=vec3(.91,.946,1.13)+.184*close*cos(vec3(10.5,11.8,14.1)*path);
    vec3 cover=slide*slide;
    cover+=coating*(.0068*(1.-cover));
    vec2 tile=cell*vec2(.23,.383)+vec2(phase,weather)+offset;
    vec2 repeat=vec2(32.,3.)*density*vec2(.23,.383);
    vec2 ripple=2.*textureGrad(uFoil,tile,dFdx(uv)*repeat,dFdy(uv)*repeat).rg-1.;
  #else
    float pads=1.-smoothstep(.047,.334,wx);
    float corners=pvPatch(1.-abs(p.x)-abs(p.y),.119,wx*1.151);
    float gap=max(pvLine(cell.x,.019,span.x),pvLine(cell.y,.017,span.y));
    gap=mix(.057,max(gap,corners),close);
    vec2 pad=abs(p)-.25;
    float contact=mix(.0154,pvSpot(pad,.035,wx),pads);
    // The first row stores the MgF2 cover slide. The remaining rows
    // store the two buried oxide layers, seen through that slide.
    // Uneven reflections group along a string but stop at the edges
    // of each cover slide. Keep gradients continuous across that cut.
    vec2 shape=vec2(.267,.18);
    vec2 tile=cell*shape+vec2(phase,weather)+offset;
    vec2 ripple=2.*textureGrad(uFoil,tile,dFdx(uv)*panelRepeat*density*shape,
      dFdy(uv)*panelRepeat*density*shape).rg-1.;
    float island=smoothstep(.482,.728,.48*weather+.23*phase+.11*variant+.09+.37*wear.r+
      dot(ripple,vec2(.126,.157))+.091*patina.g);
    float column=(.5+127.*incidence)/128.;
    float row=.5+.447*detail+.127*delta+.19*wear.r+.123*ripple.x*close;
    vec3 slide=textureLod(uCellGlass,vec2(column,.5/130.),0.).rgb;
    vec3 wafer=textureLod(uCellGlass,vec2(column,(1.5+128.*row)/130.),0.).rgb;
    wafer*=wafer;
    vec3 cover=slide*slide+.43*wafer;
  #endif
  float line=band+ribbon-band*ribbon;
  float onGlass=(1.-edge)*(1.-line)*(1.-gap);
  float stain=1.+wear.r*.42+wear.g*.28+wear.b*.22;
  vec3 tape=vec3(.18,.043,.008)*stain;
  vec3 silver=vec3(.479,.508,.541)*(stain+.54*patina.y);
  #ifdef ROLL_OUT
    vec3 cellTint=vec3(.0032,.0038,.0057)*(1.+.41*detail+.27*delta)*coating;
    float flash=smoothstep(.59,.89,phase+.21*ripple.y+.43*wear.g);
    cellTint+=vec3(.004,.007,.013)*flash*close;
  #else
    vec3 cellTint=wafer*(.27+.114*detail+.084*delta)+vec3(.0017,.0023,.0043);
    vec3 flash=vec3(.016,.028,.032)+vec3(.008,-.007,.011)*ripple.x;
    cellTint+=mix(.27*flash,flash*island,close);
    float resolved=1.-smoothstep(.013,.062,wx);
    float solder=pvSpot(pad,.021,wx)*resolved;
    cellTint+=(contact-.48*solder)*vec3(.109,.112,.12);
  #endif
  cellTint*=1.+wear.b*.48+patina.r*.18;
  #ifdef ROLL_OUT
    // Narrow interconnects cross the exposed red substrate and turn
    // under the next cell. The backing also carries separate leads
    // to the diode boards. A pair of modules feeds each string.
    vec3 resin=vec3(.173,.026,.011)*stain;
    vec3 color=mix(cellTint,resin*.64,gap)+contact*silver*.33;
    color=mix(color,resin*1.14,line);
    float seam=max(pvLine(g.x,.004,dw.x),pvLine(g.y,.003,dw.y));
    color=mix(color,silver*.56,seam);
    float harness=pvLine(g.y*6.,.21,dw.y*6.);
    float lead=pvLine(g.y*6.,.078,dw.y*6.);
    float weld=collector.b;
    vec3 rear=vec3(.118,.071,.056)*stain*(1.+.19*detail+.17*delta);
    rear+=weld*vec3(.18,.136,.078)+.041*gap;
    rear=mix(rear,vec3(.238,.126,.098)*stain,.63*harness);
    rear=mix(rear,vec3(.27,.153,.082)*stain,.74*lead);
    rear=mix(rear,vec3(.366,.234,.153)*stain,.58*line);
    color=mix(rear,color,front);
    color=mix(color,tape*1.29,edge);
    color=mix(color,silver*1.36,binding);
    vec3 through=vec3(.008,.00146,.0008)*(.095+.57*gap+.47*line);
    through*=stain*(1.-.62*weld-.24*harness);
  #else
    // At each ribbon the punched opening alternates with a closed
    // pad. The silver hinges are interrupted by those ribbons.
    float pitch=pinWidth(dp);
    vec3 seat=pinSeat(panel);
    vec2 cut=seat.xy;
    if(pinOpen(panel,cut,pitch))discard;
    float holes=pvSpot(cut,.013,pitch)*folds;
    float ring=max(0.,pvSpot(cut,.018,pitch)*folds-holes);
    float tab=pvSpot(cut+vec2(seat.z*2.,0.),.017,pitch)*folds;
    float bevel=1.-smoothstep(.003,.018,pitch);
    vec2 lip=cut*(23.*ring*bevel);
    float ridge=fract(panel.y+.5)-.5;
    float edgeFold=pvLine(panel.y,.043,dp.y)-pvLine(panel.y,.035,dp.y);
    lip.y+=edgeFold*sign(ridge)*.24*bevel;
    float hinge=pvLine(panel.x,.073,dp.x);
    float stepSide=pvLine(panel.y*24.,.5,dp.y*24.)-.5;
    float slot=pvLine(panel.x+.023*stepSide,.0049,dp.x);
    slot+=pvLine(panel.y*48.+.5,.052,dp.y*48.)*pvLine(panel.x,.023,dp.x);
    float fold=fract(panel.x+.5)-.5;
    lip.x+=fold*hinge*3.7*bevel;
    // The front collectors radiate from four through holes. They are
    // finer than a pixel even at arm's length. The blue channel stores
    // integrated wire coverage, including where the fingers branch.
    cellTint+=collector.b*vec3(.082,.093,.102);
    vec3 frontFace=mix(cellTint,tape*.53,gap);
    frontFace=mix(frontFace,tape*(.45+.26*delta),band);
    frontFace=mix(frontFace,silver*.48,pvLine(panel.x,.053,dp.x));
    frontFace*=1.-.75*clamp(slot,0.,1.);
    frontFace=mix(frontFace,silver,ribbon*.89);
    frontFace*=1.-.955*holes-.272*ring;
    // On the reverse the foil outlines each cell and has a pair of
    // welded lands and transverse leads inside its clipped corners.
    // Preserve their average transmission when individual traces blur.
    float openFilm=collector.r;
    float amber=1.+.54*wear.g+.27*patina.z+.087*delta+.069*detail;
    vec3 rear=vec3(.117,.032,.006)*(.56+openFilm*.9+.15*detail)*stain;
    rear=mix(rear,vec3(.38,.212,.07),collector.g*.73);
    rear=mix(rear,tape*1.34,band);
    rear=mix(rear,silver*1.28,hinge);
    rear*=1.-.81*clamp(slot,0.,1.);
    rear=mix(rear,vec3(.29,.094,.022)*stain,ribbon);
    rear=mix(rear,silver*1.17,tab+ring);
    rear=mix(rear,vec3(.037,.017,.003),holes);
    float film=max(.052,.058+openFilm*.94+.047*delta+.031*detail+.073*wear.r+.034*wear.b);
    vec3 through=vec3(.119,.021,.0015)*film*amber;
    through+=vec3(.063,.031,.004)*collector.g;
    through=mix(through,vec3(.108,.023,.002)*stain,band);
    through=mix(through,vec3(.044,.044,.045)*(1.-clamp(slot,0.,1.)),hinge);
    through=mix(through,vec3(.122,.032,.002)*stain,ribbon);
    through=mix(through,vec3(.059,.056,.052),tab+ring);
    through*=1.-.99*holes;
    // Narrow copper tracks run around every crest of the edge harness.
    // At the outer edge a notched flap turns up past the last trace.
    float border=pvBorder(uv.y,.028,width.y);
    float retainer=pvBorder(uv.y,.008,width.y);
    float across=min(uv.y,1.-uv.y);
    float pathY=(across-.009)*816.;
    float stripes=pvLine(pathY,.152,width.y*816.);
    float bus=pvLine(pathY*.25,.066,width.y*204.);
    float clear=pvBorder(uv.y,.009,width.y)+1.-pvBorder(uv.y,.025,width.y);
    float tracks=1.-(.51*stripes+.28*bus)*(1.-clear);
    float crimp=pvLine(panel.x,.036,dp.x);
    float curl=sin((.008-across)*607.)*(1.-smoothstep(.001,.006,width.y));
    float copper=stain*(1.+.47*delta+.29*patina.z)*(1.-.32*crimp);
    float foldLight=1.+.54*delta+.26*curl;
    vec3 jacket=mix(vec3(.287,.082,.029)*tracks,vec3(.485,.185,.024)*foldLight,retainer)*copper;
    vec3 light=mix(vec3(.168,.044,.009)*tracks,vec3(.245,.087,.003)*foldLight,retainer)*copper;
    // Reinforcing strips cross the two inactive panels at the ends.
    float straps=pvLine(panel.y,.048,dp.y);
    float seam=pvLine(panel.x,.05,dp.x);
    vec3 margin=mix(tape*(1.+.39*delta),silver*.65,front*straps)*(1.-.32*seam);
    vec3 color=mix(mix(rear,frontFace,front),mix(margin,jacket,border),edge);
    through=mix(through,mix(vec3(.156,.046,.004)*stain*(1.-.61*straps-.23*seam),light,border),edge);
  #endif
  #ifdef ROLL_OUT
    // Tension runs along the boom. A shallow transverse bow in
    // each column produces a single long highlight that travels
    // across it as the view moves. The cover slides have smaller
    // independent bends which break up that reflection up close.
    float flex=clamp(min(g.x,32.-g.x),0.,1.);
    float curl=flex*(.1+.019*sin(g.x*.502+offset.x*6.)+.011*delta);
    vec2 tilt=vec2(.003*sin(g.x*6.28318)+.007*delta,.002*delta);
    tilt+=ripple*vec2(.009,.014)*close*onGlass*front;
  #else
    // Adjacent panels lean in opposite directions. Integrate how much
    // of each one falls inside this pixel, even when both disappear.
    float even=pvLine(g.x-.25,.5,dw.x);
    float resolvedFold=1.-smoothstep(.026,.225,patchWidth);
    float slope=.041+(.006*abs(crease)-.003+.009*delta)*resolvedFold;
    vec2 tilt=vec2(.008*delta*resolvedFold,.012*cos(31.5*uv.y)+.006*detail)+lip;
    tilt+=ripple*(.002+.007*island)*close*onGlass*front;
    tilt+=sign(p)*pad*(7.4*resolved*contact*front*onGlass);
  #endif
  tilt+=vec2(.028,.016)*detail+(wear.rg+patina.gb)*.014;
  tilt*=1.-.91*smoothstep(.064,.347,patchWidth);
  float gloss=front*onGlass;
  float rough=.521+.094*delta;
  float widthGlass=.008+.0028*detail+.0021*delta*close+.004*wear.r;
  float variance=widthGlass*widthGlass+.000073*(1.-close)+.000056*(1.-folds);
  vec3 specular=vec3(1.);
  #ifdef ROLL_OUT
    float spanY=min(1.,dw.y);
    tilt.y+=curl*(fract(g.y)-.5)*(1.-smoothstep(.36,.86,spanY));
    vec3 glint=vec3(spanY,curl,variance);
  #else
    tilt.x+=slope*(2.*even-1.);
    vec3 glint=vec3(even,slope,variance);
    gloss*=1.-.63*contact*resolved;
    tilt=mix(tilt,(wear.rg+patina.gb)*.081,border);
    rough=mix(rough,.309+.064*delta+.091*patina.r-.091*retainer,border);
    specular=mix(specular,vec3(1.32,.888,.67),border);
  #endif
  return PVSurface(max(color,vec3(.001)),through*(1.-front),gloss,rough,tilt,specular,cover,glint);
}

vec3 glassNormal(vec3 n,vec2 tilt,out vec3 axis){
  vec2 u=dFdx(vBlanket),v=dFdy(vBlanket);
  float flip=sign(u.x*v.y-u.y*v.x);
  vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition);
  vec3 tangent=a*v.y-b*u.y;
  vec3 bitangent=b*u.x-a*v.x;
  tangent*=inversesqrt(max(1e-25,dot(tangent,tangent)));
  bitangent*=inversesqrt(max(1e-25,dot(bitangent,bitangent)));
  #ifdef ROLL_OUT
    axis=flip*bitangent;
  #else
    axis=flip*tangent;
  #endif
  if(!gl_FrontFacing)tilt=-tilt;
  return normalize(n+flip*(tangent*tilt.x+bitangent*tilt.y));
}

// Reflect the Sun from the glass independently of the surrounding
// tape, even at distances where both appear in the same pixel.
vec3 coverGlint(vec3 n,vec3 axis,PVSurface sheet){
  #if NUM_DIR_LIGHTS > 0
    if(sheet.glass<=0.)return vec3(0.);
    vec3 light=directionalLights[0].direction;
    vec3 eye=normalize(vViewPosition);
    vec3 offset=normalize(light+eye)-n;
    float x=dot(offset,axis);
    float across=max(dot(offset,offset)-x*x,0.);
    float variance=sheet.glint.z;
    #ifdef ROLL_OUT
      // A pixel may straddle two columns with opposite slopes. Split
      // its footprint at the join. For each piece keep the central
      // angle and the variance of a uniform ramp *across* the sheet.
      // An isotropic filter would also spread light along the boom.
      float width=max(sheet.glint.x,.00001),curl=sheet.glint.y;
      float t=(fract(3.*vBlanket.y)-.5)*(1.-smoothstep(.36,.86,width));
      float lo=fract(t+.5-.5*width);
      float a=min(width,1.-lo);
      vec2 size=vec2(a,width-a);
      vec2 u=x+curl*(t+.5-vec2(lo,0.)-.5*size);
      vec2 spread=variance+(curl*curl/6.)*size*size;
      vec2 d=u*u/spread+across/variance;
      vec2 weight=(size/width)*sqrt(variance/spread);
    #else
      float even=sheet.glint.x;
      vec2 u=x-2.*sheet.glint.y*vec2(1.-even,-even);
      vec2 d=(u*u+across)/variance;
      vec2 weight=vec2(even,1.-even);
    #endif
    // A narrow Gaussian core and a weaker, longer GGX tail.
    vec2 tail=1./(1.+d);
    vec2 lobe=.87*exp(-d)+.13*tail*tail;
    float density=dot(lobe,weight)/(4.*PI*variance);
    vec3 reflection=sheet.cover*(density*sheet.glass);
    return throughFilm(-n,reflection);
  #else
    return vec3(0.);
  #endif
}

vec3 coverEarth(vec3 n,PVSurface sheet){
  float blur=mix(sheet.roughness,.124,sheet.glass);
  vec3 tape=sheet.specularTint*(.11*earthFresnel(n));
  return earthRadiance(n,blur)*mix(tape,sheet.cover,sheet.glass);
}
