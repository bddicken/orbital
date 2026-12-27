// The launch pins passed through alternate sides of each fold. Use
// the same openings on both faces, in the local Sun and lamp maps,
// and in the station map when a projection can resolve them.
const vec2 panelRepeat=vec2(84.,5./.936);
vec2 panelAt(vec2 uv){
  return (uv-vec2(1./84.,.032))*panelRepeat;
}
float pinWidth(vec2 dp){
  return max(dp.x*.456,dp.y);
}
vec3 pinSeat(vec2 panel){
  float rib=floor(panel.y+.5);
  float stagger=mod(floor(panel.x)+min(rib,5.-rib),2.);
  float offset=(stagger-.5)*.275;
  return vec3((fract(panel.x)-.5)*.456-offset,fract(panel.y+.5)-.5,offset);
}
bool pinOpen(vec2 panel,vec2 cut,float pitch){
  // Let the analytic coverage of the dark recess take over when
  // the hole would dither between solid and clear across one pixel.
  float area=.012*.012*(1.-smoothstep(.004,.012,pitch));
  return panel.x>=0.&&panel.x<=82.&&dot(cut,cut)<area;
}
