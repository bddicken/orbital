// Unrolled coordinates survive the bend of the shield, the sloping
// shoulder and the pressings. The three courses in V are the standard
// pressing, its half-width tapered counterpart and a flat white panel.
varying vec2 vCarrier;

void carrierSurface(inout vec3 tint,inout vec3 n,inout float rough,inout float metal){
  float v=vCarrier.y*5.;
  float white=step(3.5,v);
  float shoulder=step(1.5,v)-white;
  vec2 uv=vec2(vCarrier.x,v-2.*shoulder-4.*white);
  vec2 span=mix(vec2(1.5603,1.346),vec2(.78016,.46),shoulder);
  vec2 p=span*uv;
  vec2 edge=span*min(uv,1.-uv);
  vec2 pixel=max(fwidth(p),vec2(.00015));
  float width=max(pixel.x,pixel.y);
  float close=1.-smoothstep(.016,.047,width);
  vec3 grain=wear();

  // Staggered fasteners and the dark gasket inside the turned flange.
  // Compute widths on the continuous sheet before repeating the pitch.
  vec2 inset=mix(vec2(.029,.028),vec2(.023),shoulder);
  vec2 period=span/mix(vec2(33.,29.),vec2(17.,10.),shoulder);
  vec2 along=abs(fract(p/period)-.5)*period;
  vec2 band=abs(edge-inset);
  float head=min(length(vec2(along.x,band.y)),length(vec2(along.y,band.x)));
  vec2 inner=abs(edge-vec2(.056,.049));
  float second=min(length(vec2(along.x,inner.y)),length(vec2(along.y,inner.x)));
  head=mix(min(head,second),head,max(white,shoulder));
  float washer=(1.-smoothstep(.0053-.5*width,.0065+.5*width,head))*close;
  float crown=(1.-smoothstep(.003-.5*width,.0037+.5*width,head))*close;
  float seam=min(edge.x,edge.y);
  float rim=1.-smoothstep(.009-.45*width,.012+.45*width,seam);
  float emboss=1.-smoothstep(.002,.013,width);
  float cut=abs(seam-.012);
  float line=1.-smoothstep(.0007,.002+.5*width,cut);

  // The white faces have very shallow ribs running across the barrel.
  float groove=abs(fract(10.*uv.y)-.5)*.1346;
  float rib=(1.-smoothstep(.002,.005+.5*pixel.y,groove))*white*close;
  float height=.0014*crown+.00043*washer-.00046*line+.00063*rib;
  height=height*emboss+.00013*grain.r+.000048*grain.g;
  n=applyRelief(n,height);
  tint*=max(.28,1.+dot(grain,vec3(.18,.12,.12))-.23*rim-.26*line*close-.051*rib
    -.32*washer+.72*crown);
  rough=clamp(mix(.385,.578,white)+dot(grain,vec3(.21,.17,.15))-.18*washer,.219,.72);
  metal=mix(.58,.084,white)+(.27*washer);
}
