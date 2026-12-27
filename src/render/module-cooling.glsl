// Curved white radiator panels on Zarya, Nauka and Rassvet. Axial
// coordinates (p.x) follow the module even on rotated atlas islands.
flat varying float vCoverId;
varying vec4 vSheet;

// Differentiate the rolled edge or the dome, not two neighbouring
// heights. A narrow rim still has two smooth sides in a close-up.
vec2 sheetRidge(float d,float width,float height,float aa){
  float w=max(width,1.37*aa);
  float t=clamp(d/w,-1.,1.);
  float slope=-4.*height*t*(1.-t*t)*width/(w*w);
  return slope*vec2(dFdx(d),dFdy(d));
}

void fasteningRow(inout vec3 stud,vec2 q,float spacing,float radius,float aa){
  q.x-=spacing*floor(q.x/spacing+.5);
  float d=length(q);
  float amount=plateMask(d,radius,aa)*(1.-smoothstep(.47*radius,2.2*radius,aa));
  vec2 delta=sheetRidge(d,radius,.0017,aa);
  if(amount>stud.x)stud=vec3(amount,delta);
}

// Each short radiator on Nauka carries two parallel circuits. The
// returns alternate between the centre clips and the edge clips.
float coolingLoop(vec2 p){
  float pitch=.156;
  float y=abs(p.y);
  bool outer=y>.59;
  float start=outer?-.684:-.84;
  float turn=start+2.*pitch*clamp(floor(.5*(p.x-start)/pitch+.5),0.,5.);
  float end=outer?y-.988:.178-y;
  float d=abs(length(vec2(p.x-turn,max(end,0.)))-.5*pitch);
  float terminal=outer?-.918:.954;
  return min(d,length(vec2(p.x-terminal,max(end,0.))));
}

// Two bronze straps at each bend, placed over the low-resolution clamp
// marks. The two circuits have slightly different spacing at their ends.
float tubeClips(vec2 p,float aa,inout vec3 paint,inout vec2 slope){
  float y=abs(p.y);
  bool outer=y>.59;
  float start=outer?(p.y>0.?-.762:-.744):-.847;
  float stepSize=outer?(p.y>0.?.3136:.319):.3136;
  float i=clamp(floor((p.x-start)/stepSize+.5),0.,5.);
  vec2 q=vec2(p.x-start-i*stepSize,y-(outer?1.097:.072));
  float d=plateRound(vec2(q.x,abs(q.y)-.021),vec2(.037,.012),.005);
  float backing=plateRound(q,vec2(.067,.063),.012);
  float strap=plateMask(d,0.,aa);
  float crimp=plateLine(d+.006,.0022,aa);
  paint=mix(paint,vec3(.701),1.-smoothstep(-.008,.029+aa,backing));
  paint=mix(paint,vec3(.427,.338,.222)+crimp*.14,strap);
  slope+=sheetRidge(d,.005,-.0013,aa)+sheetRidge(d+.006,.005,.0008,aa);
  return strap;
}

void coolingSheet(inout Finish s,float amount){
  vec2 p=vSheet.xy,extent=vSheet.zw;
  vec2 edge=extent-abs(p);
  float aa=clamp(.53*max(length(dFdx(p)),length(dFdy(p))),.00013,.05);
  if(min(edge.x,edge.y)<-.002)return;
  bool loop=extent.y>1.&&vCoverId==252.;
  bool narrow=extent.y<.25;
  float rim=narrow?.021:loop?.048:.078;
  float inset=plateRound(p,extent-rim,narrow?.014:.052);
  float panel=plateMask(inset,0.,aa);
  float border=plateLine(inset,.0043,aa);
  float edgeDist=min(edge.x,edge.y);
  float edgeBand=plateLine(edgeDist,.012,aa);
  float seal=plateLine(inset+.011,.008,aa);
  vec3 stud=vec3(0.);
  fasteningRow(stud,vec2(p.x,edge.y-.45*rim),narrow?.146:.311,.006,aa);
  fasteningRow(stud,vec2(p.y,edge.x-.32*rim),.048,.004,aa);
  float stripe=0.,dip=0.,hardwareMask=0.;
  vec3 coating=s.color;
  vec2 slope=sheetRidge(edgeDist,.019,.0019,aa)+sheetRidge(inset,.008,-.0018,aa)
             +sheetRidge(inset+.011,.014,.0011,aa);
  if(loop){
    float d=coolingLoop(p);
    stripe=plateMask(d,.052,aa);
    dip=plateLine(d-.058,.006,aa);
    slope+=sheetRidge(d,.071,.009,aa)+sheetRidge(d-.056,.017,-.0014,aa);
    hardwareMask=tubeClips(p,aa,coating,slope);
  }else if(narrow){
    // Rassvet has four recessed fasteners on each white rectangle.
    float d=length(abs(p-vec2(.006,-.012))-vec2(.677,.122));
    float socket=plateMask(d,.013,aa);
    float center=plateMask(d,.005,aa);
    coating=mix(coating,vec3(.985),plateMask(d,.028,aa));
    coating=mix(coating,vec3(.279,.265,.244),socket)*(1.-.82*center);
    slope+=sheetRidge(d-.009,.006,.0017,aa)-sheetRidge(d,.009,.0034,aa);
    hardwareMask=socket;
  }else{
    // Pressed ribs under the white finish. Filter small heads and raised
    // channels independently as the surface recedes.
    float period=(extent.x-rim)/floor(extent.x/.141+.5);
    float x=p.x-period*floor(p.x/period+.5);
    float visible=1.-smoothstep(.013,.049,aa);
    stripe=(1.-smoothstep(.002,.033+aa,abs(x)))*visible;
    dip=plateLine(abs(x)-.035,.0036,aa)*visible;
    fasteningRow(stud,vec2(p.y,x),.294,.0049,aa);
    float depth=vCoverId==572.?.00158:.00119;
    slope+=visible*panel*(sheetRidge(x,.041,depth,aa)+sheetRidge(abs(x)-.035,.008,-.00026,aa));
  }
  s.relief+=amount*(slope+stud.yz);
  float shade=1.+panel*(.023+.032*stripe-.072*dip)-.11*border+.039*seal-.04*edgeBand;
  vec3 painted=mix(coating*shade,vec3(.69,.673,.617),stud.x*.68);
  s.color=mix(s.color,painted,amount);
  float bare=max(stud.x,hardwareMask);
  s.metal=mix(s.metal,.138+.49*bare,amount);
  s.roughness=mix(s.roughness,.516-.121*bare-.042*stripe,amount);
  s.replace=amount;
}
