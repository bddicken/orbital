// The silicon tiles here are narrower along the wing than across it.
// The ISS crew close-ups show the same criss-cross support mesh on
// the back, visible through the slivers of sky between cell strings.
PVSurface serviceSheet(){
  vec2 uv=vBlanket;
  vec2 grid=uv*vec2(23.,4.);
  vec2 dp=max(fwidth(grid),vec2(.00001));
  vec2 du=dp/vec2(23.,4.);
  float front=gl_FrontFacing?1.:0.;
  vec2 id=floor(grid);
  vec2 p=fract(grid)-.5;
  float footprint=max(dp.x,dp.y);
  float close=1.-smoothstep(.24,1.21,footprint);
  float nearPanel=1.-smoothstep(.21,1.28,max(du.x,du.y));
  float seed=pvRand(id+13.37);
  float other=pvRand(id.yx-3.3);
  float block=pvRand(floor(uv)+.6);
  float coating=pvRand(floor(grid*vec2(.23,.36)));
  float strip=(block-.5)*nearPanel;
  float tile=(seed-.5)*close;
  float localPatch=(coating-.5)*(1.-smoothstep(.69,2.73,footprint));
  float age=1.-step(20.,uv.x);
  // Approximate colour shift of an anti-reflection film. Treat the
  // under-glass and upper reflections as two effective thin films.
  // The optical depths are visual estimates, in nanometres.
  vec3 planeNormal=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
  float ci=abs(dot(planeNormal,normalize(vViewPosition)));
  float ct=sqrt(.475+.525*ci*ci);
  vec3 phase=vec3(.01013,.01164,.01372)*ct;
  vec3 tint=.996+.256*cos(phase*(294.+34.*tile+18.*strip))
                  +.393*cos(phase*(906.+178.*tile+65.*strip+32.*localPatch));
  tint=mix(vec3(.89,1.,1.23),tint,close);
  vec2 metres=grid*vec2(.030,.050);
  vec3 film=texture2D(uSolarWear,metres*vec2(1.17,1.32)).rgb-.5;
  vec3 textureFine=texture2D(uSolarWear,metres.yx*vec2(3.32,3.7)).rgb-.5;
  float scuff=film.r+.49*film.b+.31*textureFine.g;
  // Vary the angle and tint of individual cover slides. A few oxidised
  // patches catch warm colours against the dark blue anti-reflection coat.
  float bronze=smoothstep(.6,1.06,.4*scuff+localPatch+2.15*strip+.34*tile);
  float marbling=.5+.5*sin(62.*scuff+textureFine.b*14.);
  vec3 blue=mix(vec3(.0046,.01,.022),vec3(.016,.049,.121),
    .46+tile*.57+localPatch*.55+strip*.35+.32*film.b);
  blue*=max(.37,1.+tile*.38+.19*film.g+strip*.32+.13*textureFine.r);
  blue+=vec3(.003,.007,.014)*cos(31.*scuff+other*11.)*close;
  vec3 amber=vec3(.076,.033,.008)*(.45+.68*marbling+.97*tile);
  vec3 color=mix(blue,amber,bronze*(.36+.48*age));
  float ribbon=pvLine(grid.x,.043,dp.x);
  float line=pvLine(grid.y,.021,dp.y);
  float seam=max(ribbon,line);
  float lug=pvLine(grid.x*2.,.043,dp.x*2.)*pvLine(grid.y,.083,dp.y);
  float thin=pvLine(grid.y*9.,.046,dp.y*9.);
  float joint=pvLine(grid.x,.018,dp.x);
  float clearance=pvLine(uv.y,.051,du.y);
  float crossbar=pvLine(uv.x,.017,du.x);
  float gap=max(crossbar,clearance);
  vec3 nickel=vec3(.544,.512,.439)*(1.+.4*film.r);
  vec3 copper=vec3(.174,.071,.019)*(.71+.83*tile+scuff*.31);
  color+=thin*vec3(.006,.008,.009);
  color=mix(color,copper*.48,seam);
  color=mix(color,nickel,.19*joint+.068*line+.7*lug);
  float dark=pvLine(grid.y*2.,.081,dp.y*2.);
  vec3 back=vec3(.078,.06,.049)*(.87+tile*.51+localPatch*.5+scuff*.23);
  back=mix(back,vec3(.242,.149,.071),.12+.17*strip+.065*age);
  back=mix(back,nickel,max(dark*.42,.91*seam));
  back=mix(back,vec3(.45,.198,.044),.6*lug);
  color=mix(back,color,front);
  float diagonal=(dp.x*2.+dp.y*3.33);
  float weaveA=pvLine(grid.x*2.+grid.y*3.33,.13,diagonal);
  float weaveB=pvLine(grid.x*2.-grid.y*3.33,.13,diagonal);
  float weave=weaveA+weaveB-weaveA*weaveB;
  color=mix(color,nickel,weave*(1.-front)*.77);
  color=mix(color,vec3(.033,.025,.018),gap);
  color=mix(color,nickel,gap*weave);
  float exposed=max(gap*.97,ribbon*.61);
  float open=exposed*(1.-weave);
  if(open>.56&&footprint<.169)discard;
  float painted=mullionsPainted();
  float bars=0.;
  if(painted>0.){
    float across=pvLine(uv.x,.0143,du.x),lengthwise=pvLine(uv.y,.034,du.y);
    bars=painted*(across+lengthwise-across*lengthwise);
    color=mix(color,vec3(.62,.575,.49),bars);
    open*=1.-bars;
  }
  float ripple=sin(uv.y*6.28318);
  vec2 tilt=vec2(.006*strip+.022*tile+.008*localPatch,
                 .015*ripple+.024*(other-.5)*close+.01*localPatch);
  tilt+=film.rg*.018+textureFine.bg*.006;
  tilt*=.29+.71*nearPanel;
  float glass=(1.-seam)*(1.-gap)*(1.-bars);
  vec3 through=vec3(.0029,.0016,.001)*glass*(.87+.26*tile)+vec3(.108,.081,.056)*open;
  float smoothness=front*glass;
  float rough=mix(.487-.088*weave,.136+.034*tile+.038*film.r+.014*strip,smoothness);
  return PVSurface(max(color,vec3(.001)),through,smoothness,rough,tilt,mix(vec3(1.),tint,smoothness),vec3(0.),vec3(0.));
}
