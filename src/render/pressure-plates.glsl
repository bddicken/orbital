// Riveted shields on Leonardo. Work in metres so a head or rolled
// flange keeps its physical size on the wide, narrow and clipped panels.
float plateMask(float d,float r,float aa){
  return 1.-smoothstep(r-aa,r+aa,d);
}
float plateLine(float d,float w,float aa){
  return plateMask(abs(d),w,aa)*min(1.,w/aa);
}
float plateRound(vec2 p,vec2 extent,float radius){
  vec2 q=abs(p)-extent+radius;
  return min(max(q.x,q.y),0.)+length(max(q,0.))-radius;
}
// Differentiate the rounded dome in plate space before sampling the
// repeated row. Screen-space differences of the mask would leave 2x2
// blocks on every rivet in a close-up.
void plateRivets(inout vec3 stud,vec2 point,float aa){
  vec2 dx=dFdx(point),dy=dFdy(point);
  vec2 p=vec2(point.x,point.y-.025*floor(point.y/.025+.5));
  float r=length(p),visible=1.-smoothstep(.002,.01,aa);
  float amount=plateMask(r,.0041,aa)*visible;
  if(amount>stud.x){
    float cap=clamp(1.-r*r/.00002025,0.,1.);
    vec2 slope=-p*(.00091*3./.00002025)*sqrt(cap)*visible;
    stud=vec3(amount,dot(slope,dx),dot(slope,dy));
  }
}
#ifdef PRESSURE_PLATES
uniform vec2 uColumns[6],uRows[4];
void leonardo(inout Finish s,vec2 uv,vec3 brushed,float range){
  vec2 p=uv*768.;
  // The two half barrels use transposed UVs. Exclude the end caps,
  // separate decals, the CBM and the grapple fixtures in the same map.
  bool transposeUV=p.y>325.;
  if(transposeUV)p=p.yx-vec2(321.5,0.);
  if(p.x>441.8||p.y>320.2||p.x<2.8||p.y<2.8)return;
  float aa=clamp(.008*max(length(dFdx(p)),length(dFdy(p))),.00022,.028);
  float amount=1.-smoothstep(6.,22.,range);
  if(amount<=0.)return;
  // The opposite axial end is wider. The two narrow centre rings and
  // the two service cutouts follow the panel divisions of the base map.
  int i=p.x<76.?0:p.x<152.?1:p.x<204.5?2:p.x<294.?3:p.x<369.?4:5;
  int j=p.y<94.?0:p.y<164.?1:p.y<237.?2:3;
  vec2 x=uColumns[i],y=uRows[j];
  bool slim=i==2;
  if(slim&&j>0)x.y=194.6;
  bool shoulder=i==3&&(j==0||j==3);
  vec2 center=vec2(x.x+x.y,y.x+y.y)*.5;
  vec2 q=(p-center)*.016;
  vec2 halfSize=vec2(x.y-x.x,y.y-y.x)*.008;
  vec2 edge=halfSize-abs(q);
  float outline=plateRound(q,halfSize,.012);
  float cut=-1.;
  if(shoulder){
    float ramp=y.x<10.?(255.-p.x)*.331+y.x-p.y:p.y-y.y+(264.-p.x)*.349+4.;
    cut=.0152*ramp;
    if(y.x>230.&&p.x>=259.)cut=-1.;
    outline=max(outline,cut);
  }
  bool port=i==1&&j<2;
  if(port){
    cut=-plateRound((p-vec2(132.,85.2))*.016,vec2(.322,.438),.009);
    outline=max(outline,cut);
  }
  float main=plateMask(outline,0.,aa);
  float flange=plateMask(outline,-.041,aa);
  float channel=plateLine(outline,.0039,aa);
  float fold=plateLine(outline+.042,.0019,aa);
  float bevel=plateLine(outline+.008,.0047,aa);
  float stain=panelRandom(center+float(transposeUV))-.5;
  float join=slim?0.:max(plateLine(q.x,.00094,aa),plateLine(q.y,.00094,aa))*flange;
  vec3 stud=vec3(0.);
  if(aa<.01){
    if(edge.y<edge.x&&cut<-.056)plateRivets(stud,vec2(outline+.046,q.x),aa);
    else plateRivets(stud,vec2(outline+.046,q.y),aa);
    if(!slim&&flange>.5&&min(edge.x,edge.y)>.057){
      plateRivets(stud,q,aa);
      plateRivets(stud,q.yx,aa);
    }
    stud*=plateMask(-min(edge.x,edge.y),-.026,aa)*main;
    s.relief+=amount*stud.yz;
  }
  float rivets=stud.x;
  // Doubler plates with flush heads at each corner. Small paired seats
  // beside the transverse joint align with the dark dots on the source.
  vec2 pad=edge-.039;
  float foot=plateMask(plateRound(pad,vec2(.037),.006),0.,aa)*main;
  if(port||shoulder)foot*=plateMask(cut,-.023,aa);
  float socket=length(pad);
  if(shoulder&&q.x<0.){
    vec2 bevelSeat=vec2(edge.x-.039,-cut-.037);
    socket=min(socket,length(bevelSeat));
    foot=max(foot,plateMask(plateRound(bevelSeat,vec2(.037),.006),0.,aa));
  }
  float clipSeat=length(vec2(abs(q.x)-.116,edge.y-.118));
  if(!slim&&i!=3&&cut<-.058)socket=min(socket,clipSeat);
  float washer=plateMask(socket,.017,aa)*main;
  float head=plateMask(socket,.011,aa)*main;
  float hole=plateMask(socket,.0048,aa)*main;
  float shade=1.-.24*channel-.12*fold-.074*join-.235*rivets+.055*bevel;
  vec3 backing=vec3(.408,.434,.45)*(.96+.04*main);
  vec3 panel=vec3(.465,.489,.516)+stain*.05;
  vec3 color=mix(backing,panel,main)*shade;
  color=mix(color,vec3(.545,.552,.558),.76*foot);
  color=mix(color,vec3(.232,.237,.244),washer);
  color=mix(color,vec3(.503,.501,.496),head)*(1.-.883*hole);
  s.color=mix(s.color,color*brushed,amount);
  s.roughness=mix(s.roughness,.46+stain*.077+.71*s.roughness-.157*washer,amount);
  s.metal=mix(s.metal,.396+.069*flange+.31*washer,amount);
  s.height+=amount*(.0053*main+.00142*flange+.00115*bevel-.0015*channel-.00065*fold
    -.00028*join+.00265*foot+.0016*washer+.00245*head-.0028*hole);
  s.replace=amount;
}
#endif
