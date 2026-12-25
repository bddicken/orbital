// Kibo's pressurised logistics section. Use cylindrical arc length and
// height in the station frame so the two differently packed islands and
// the welded edges line up with real handrail posts.
varying vec3 vLogistics;
uniform vec2 uAxis;
uniform float uRings[5];
uniform vec4 uType;

float digits(float value,int column){
  return column==0?floor(value*.1):mod(value,10.);
}
void logisticsTag(inout vec3 color,vec2 p,int row,float sector,bool arrow,float aa){
  if(uType.z<=0.||abs(p.y)>.071||abs(p.x)>.15)return;
  vec2 size=arrow?vec2(.072,.083):vec2(.231,.058);
  vec2 local=p/size+.5;
  float mask=plateMask(plateRound(p,.5*size,.0029),0.,aa);
  if(mask<.001)return;
  int column=int(clamp(floor(9.*local.x),0.,8.));
  float glyph=15.;
  if(!arrow){
    if(column<4)glyph=10.+float(column);
    else if(column<6)glyph=digits(float(row+1),column-4);
    else if(column==6)glyph=14.;
    else glyph=digits(sector,column-7);
    local.x=9.*local.x-float(column);
  }
  float scale=aa*(arrow?19.:43.);
  vec2 tile=vec2(glyph,0.)+clamp(local,.02,.98);
  vec3 ink=textureLod(uCodes,uType.xy+uType.zw*tile*vec2(.0625,1.),clamp(log2(48.*scale),0.,3.7)).rgb;
  color=mix(color,ink*(.917+.16*color.g),mask);
}
float swage(float d,float aa){
  return 1.-smoothstep(.004-aa,.019+aa,abs(d));
}

// The upper deck occupies two concentric rings of the UV net. Each
// sector ends at the as-built cutout around the recessed latch assembly.
void endDeck(inout Finish s,vec2 st,vec3 brushed,float strength,float aa){
  vec2 q=(st-vec2(211.9,555.3))*.01093;
  float r=length(q);
  if(r<.006||r>2.485)return;
  bool hub=r<1.082;
  float stepAngle=hub?1.04719755:.52359878;
  float theta=atan(q.y,q.x)-(hub?-.34:0.);
  float k=floor(theta/stepAngle+.5);
  float a=theta-k*stepAngle;
  vec2 p=vec2(r*sin(a),r*cos(a));
  vec2 edge=vec2(r*sin(.5*stepAngle-abs(a)),min(abs(r-1.082),hub?r-.105:2.226-r));
  float shell=min(edge.x,edge.y);
  float clearance=plateLine(shell,.0046,aa);
  float lip=plateLine(shell-.011,.0047,aa);
  float band=plateLine(r-1.087,.019,aa);
  vec3 stud=vec3(0.);
  if(aa<.01&&r>.12){
    plateRivets(stud,vec2(edge.x-.033,r),aa);
    if(edge.x>.046)plateRivets(stud,vec2(edge.y-.035,r*a),aa);
  }
  // Flush latch pockets and a five-head rosette in the middle of
  // each sector. The four small heads resolve only in the near field.
  vec2 local=p-vec2(0.,hub?.651:1.618);
  float seat=min(length(local),length(vec2(max(abs(local.x),abs(local.y))-.029,min(abs(local.x),abs(local.y))))*1.42);
  seat=min(seat,length(edge-.058));
  float head=plateMask(seat,.014,aa);
  float hole=plateMask(seat,.006,aa);
  float cover=plateMask(r,.1,aa);
  float stain=panelRandom(vec2(k,hub?6.:5.))-.5;
  vec3 color=(vec3(.434,.456,.479)+.049*stain)*(1.-.36*clearance+.075*lip-.14*band-.225*stud.x);
  color=mix(color,vec3(.247,.256,.265),cover);
  color=mix(color,vec3(.361,.366,.359),head)*(1.-.86*hole);
  vec2 label=vec2(-p.x,p.y-(hub?.858:2.005));
  logisticsTag(color,label,hub?5:4,mod(k+7.,hub?6.:12.)+1.,false,aa);
  s.color=mix(s.color,color*brushed,strength);
  s.height+=strength*(.00074*lip-.0013*clearance+.0016*band+.00176*head-.0019*hole+.0054*cover);
  s.relief+=strength*stud.yz;
  s.metal=mix(s.metal,.493+stain*.06+.134*head,strength);
  s.roughness=mix(s.roughness,.43+.087*stain+.67*s.roughness,strength);
  s.replace=strength;
}

void logistics(inout Finish s,vec2 uv,vec3 brushed,float range){
  vec2 st=uv*768.;
  float amount=1.-smoothstep(6.,24.,range);
  float aa=clamp(.5*max(length(dFdx(vLogistics)),length(dFdy(vLogistics))),.00023,.022);
  if(amount<=0.)return;
  if(st.y>349.&&st.x<472.&&vLogistics.y>.39){
    endDeck(s,st,brushed,amount,aa);
    return;
  }
  if(!(st.y<255.||(st.x>513.&&st.y>263.)))return;
  vec2 radial=vLogistics.xz-uAxis;
  if(dot(radial,radial)<4.8)return;
  float column=atan(radial.x,radial.y)*1.90985932;
  float sector=floor(column+.5);
  float arc=(column-sector)*1.1692;
  float y=vLogistics.y;
  int i=y<uRings[1]?0:y<uRings[2]?1:y<uRings[3]?2:3;
  float halfH=.5*(uRings[i+1]-uRings[i]);
  vec2 p=vec2(arc,halfH+uRings[i]-y);
  vec2 edge=vec2(.5846,halfH)-abs(p);
  float outer=min(edge.x,edge.y);
  float seam=plateLine(outer,.0039,aa);
  float lip=plateLine(outer-.007,.0032,aa);
  float guide=plateRound(vec2(edge.x,p.y),vec2(.091,halfH-.085),.046);
  float cover=plateMask(guide,0.,aa);
  float recess=plateLine(guide,.004,aa);
  vec3 stud=vec3(0.);
  float rib=0.;
  bool bandEnd=i==0||i==3;
  if(!bandEnd){
    float channel=min(abs(p.x),abs(abs(p.x)-.335));
    // Three pressed vertical ribs. The narrow transverse relief and
    // double row of rivets follow the seams near the ends of the sheet.
    float crease=min(abs(edge.y-.109),abs(edge.y-.272));
    float band=swage(crease,aa),vertical=swage(channel,aa);
    rib=(vertical*.91+band-.43*vertical*band)*smoothstep(.018,.046,edge.y);
    rib*=smoothstep(.076,.125,edge.x);
    if(aa<.011){
      float nearEnd=abs(edge.y-.052);
      float weld=abs(edge.y-.218)-.018;
      float strip=min(nearEnd,abs(weld));
      if(edge.x>.114)plateRivets(stud,vec2(strip,p.x),aa);
      plateRivets(stud,vec2(edge.x-.167,p.y),aa);
    }
  }else{
    if(edge.x>.103)plateRivets(stud,vec2(edge.y-.038,p.x),aa);
    plateRivets(stud,vec2(edge.x-.168,p.y),aa);
  }
  s.relief+=amount*stud.yz;
  float rivets=stud.x;
  float gap=i==0?.076:i==3?.094:.137;
  float washer=length(edge-vec2(.124,gap));
  {
    vec2 d=bandEnd?vec2(abs(p.x)-.186,p.y+(i==3?.021:0.)):vec2(p.x,abs(p.y)-halfH*.41);
    float l=length(d);
    float cluster=length(vec2(max(abs(d.x),abs(d.y))-.027,min(abs(d.x),abs(d.y))));
    washer=min(washer,min(l*1.36,cluster*2.31));
  }
  float ring=plateMask(washer,.016,aa);
  float head=plateMask(washer,.01,aa);
  float socket=plateMask(washer,.005,aa);
  float salt=panelRandom(vec2(sector,float(i)))-.5;
  vec3 color=(vec3(.421,.45,.472)+.062*salt)*(1.+.034*rib-.331*seam-.24*rivets+.065*lip);
  color=mix(color,vec3(.393,.409,.426),cover*.96)*(1.-.28*recess);
  color=mix(color,vec3(.27,.266,.264),ring);
  color=mix(color,vec3(.535,.553,.57),head)*(1.-.88*socket);
  float yLabel=i==0?halfH-.061:i==3?halfH-.094:halfH-.175;
  bool alternate=!bandEnd&&mod(sector,2.)==1.;
  logisticsTag(color,p-vec2(bandEnd?-.312:alternate?.185:-.185,yLabel),i,mod(sector+8.,12.)+1.,false,aa);
  if(sector==3.||sector==-3.)logisticsTag(color,p-vec2(.394,-.31*halfH),i,0.,true,aa);
  s.color=mix(s.color,color*brushed,amount);
  s.height+=amount*(.0051*rib-.0045*cover-.00163*recess-.00145*seam+.00046*lip
    +.00143*ring+.001*head-.0013*socket);
  s.metal=mix(s.metal,.525+.074*salt-.154*cover+.125*head,amount);
  s.roughness=mix(s.roughness,.427+.071*salt+.71*s.roughness-.1*ring,amount);
  s.replace=amount;
}
