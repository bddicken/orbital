varying vec2 vCover;

void canisterSurface(inout vec3 base,inout vec3 n,inout float rough,inout float metal){
  if(vCover.x>1.5){
    // The cover is sewn into the two narrow flange seats. Suppress
    // large slopes there and return the seam tape to the metal.
    float a=min(vCover.y,1.-vCover.y);
    float seam=1.-smoothstep(.018,.04,a);
    float shade;
    vec2 grad=blanketRelief(1.21,length(vViewPosition),shade);
    n=reliefNormal(n,grad*(.87-.66*seam));
    base*=1.+.74*shade-.134*seam;
    rough=.694-.264*seam;
    metal=.045+.19*seam;
  }else{
    // Long panel joints and paired rivet rows on the cylinder below
    // the thermal collar. The first chart wraps once around the mast.
    vec2 p=vec2(vCover.x*3.751,vCover.y*1.468);
    vec2 d=fwidth(p);
    vec2 joint=vec2((fract(vCover.x*8.+.5)-.5)*.469,p.y);
    float w=max(.00012,max(d.x,d.y));
    float strip=1.-smoothstep(.012,.014+w,abs(joint.x));
    float seam=(1.-smoothstep(.0008,.0012+w,abs(joint.x)))*(1.-smoothstep(.002,.014,w));
    vec2 lug=vec2(abs(joint.x)-.009,(fract(p.y/.041)-.5)*.041);
    vec2 end=vec2((fract(vCover.x*96.)-.5)*.039,min(p.y,1.468-p.y)-.032);
    float rivet=(1.-smoothstep(.002,.0035+w,min(length(lug),length(end))))*(1.-smoothstep(.003,.009,w));
    vec3 grain=wear();
    base*=1.-.086*strip-.44*seam-.312*rivet+dot(grain,vec3(.25,.16,.08));
    rough=.521+.18*grain.r-.19*rivet-.04*strip;
    metal=.237+.29*rivet;
    n=applyRelief(n,.00045*strip-.00059*seam+.00047*rivet+.000067*grain.r);
  }
}
