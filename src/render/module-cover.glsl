// Station coordinates for the fixed pressure vessels, independent of the
// translations and scales used to compress individual material batches.
varying vec3 vCoverPosition;

// A reefed hem with binding tape and twin rows of thread. Use the pixel
// footprint on the surface to filter the narrowest features first.
void poiskHems(inout Finish s,float amount){
  vec3 p=vCoverPosition+vec3(23.69,0.,0.);
  vec2 radial=p.xz;
  float radius=length(radial);
  float y=p.y;
  float band=min(min(abs(y+.454),abs(y+1.789)),min(abs(y-.321),abs(y+2.701)));
  float slack=sin(15.58*y+radial.y*1.21)+.42*sin(38.9*y-29.*radial.x);
  float around=radius<.58?0.:atan(radial.y,radial.x)*1.9098593;
  float across=abs(fract(around+.5+.003*slack)-.5)*(.5235988*radius);
  float w=length(fwidth(p));
  amount*=smoothstep(.63,.81,radius)*(1.-smoothstep(.012,.048,w));
  float d=min(across,band*.61);
  // The two circular patches sit on opposite sides of the waist.
  // Follow their cut lines past the vertical seam in the surrounding sheet.
  vec2 centre=radial.x>0.?vec2(1.253,-.129):vec2(-1.255,-.108);
  float ring=length(vec3(radial-centre,y+1.107));
  float seam=ring-.235-.00187*slack;
  d=mix(abs(seam)*1.39,min(d,abs(seam)*1.39),smoothstep(.0,.013,seam));
  s.height+=amount*.0033*(1.-smoothstep(-.008,.003+w,seam));
  float wide=1.-smoothstep(.011,.018+w,d);
  float bead=1.-smoothstep(.002,.007+w,d);
  float edge=1.-smoothstep(.001,.004+.5*w,abs(d-.013));
  float stitch=(1.-smoothstep(.0006,.0016+.4*w,abs(d-.009)))*(1.-smoothstep(.001,.006,w));
  float thread=smoothstep(-.53,.14,sin(824.*(radial.x-radial.y+y)));
  s.height+=amount*(.0017*wide-.0026*bead-.0013*edge+.00041*thread*stitch);
  s.color*=1.+amount*(.067*wide-.235*bead-.122*edge+(.16*thread-.183)*stitch);
}

void moduleCover(inout Finish s,float range,float closeUp,float gray){
  // IDs are the one-based IGOAL node numbers. Exclude handrails,
  // thrusters, instruments and antenna faces on the same material.
  float id=vCoverId;
  bool hatches=id>=398.&&id<=401.;
  bool vessel=id==252.||id==263.||id==273.||id==406.||id==572.||id==587.;
  if(!vessel&&!hatches)return;
  if(vSheet.z>0.){
    coolingSheet(s,closeUp);
    return;
  }
  float amount=closeUp*smoothstep(.138,.483,gray);
  vec3 p=vCoverPosition;
  float slack=id==273.?.91:id==406.||hatches?.84:.69;
  if(id==587.){
    // The broad forward drum has a rigid outer skin. Only the blankets
    // in the interstage and around the narrower forward section sag.
    float radius=length(p.yz+vec2(4.13,0.));
    slack*=radius>1.89?.139:.71;
  }
  float shade;
  vec2 gradient=blanketRelief(1.,range,shade);
  s.color*=1.+amount*slack*.777*shade;
  s.relief+=amount*slack*gradient;
  // The imported metallic mask includes the metal beneath the garment.
  // Use a diffuse cloth face where the white cover is exposed.
  s.roughness=mix(s.roughness,.456+slack*(.16+.15*shade),amount);
  s.metal=mix(s.metal,.042,amount);
  s.replace=amount;
  if(id==273.)poiskHems(s,amount);
}
