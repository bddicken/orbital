// Fine finish for the JSC assembly. A panel tile is approximately one
// texel per millimetre. The original UV map still indexes the individual
// modules, fiducial targets and structural hardware outside each shield.
uniform sampler2D uCodes;
uniform vec2 uPanelGrid;
vec2 panelUV(vec2 p){
  return p*vec2(8.,64.)/uPanelGrid;
}
uniform int uModule;
uniform vec4 uPlate;
uniform float uBlanket;

struct Finish {
  vec3 color;
  float height;
  float roughness;
  float metal;
  float replace;
  vec2 relief;
};
float insideLabel(vec2 p){
  vec2 edge=abs(p-.5)-.5;
  float w=clamp(length(fwidth(p))*.46,.001,.123);
  return 1.-smoothstep(-w,w,max(edge.x,edge.y));
}
float panelRandom(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
vec3 plateFinish(vec2 at,vec2 tx,vec2 ty,out vec2 delta){
  vec3 surface=textureGrad(uShields,at,tx,ty).rgb;
  // In a close view a stamp spans hundreds of pixels. Estimate the
  // slope across whole height texels to avoid stair steps on the ridges.
  delta=vec2(dFdx(surface.r),dFdy(surface.r));
  vec2 texel=1./vec2(textureSize(uShields,0));
  float fine=1.-smoothstep(.74,2.12,max(length(tx/texel),length(ty/texel)));
  if(fine>0.){
    vec2 a=vec2(texel.x,0.),b=vec2(0.,texel.y);
    vec2 slope=.5*vec2(textureLod(uShields,at+a,0.).r-textureLod(uShields,at-a,0.).r,
                        textureLod(uShields,at+b,0.).r-textureLod(uShields,at-b,0.).r)/texel;
    delta=mix(delta,vec2(dot(tx,slope),dot(ty,slope)),fine);
  }
  return surface;
}

Finish hardware(vec3 baseColor,vec2 uv){
  Finish s=Finish(baseColor,0.,0.,0.,0.,vec2(0.));
  float range=length(vViewPosition);
  if(range>=42.)return s;
  float closeUp=1.-smoothstep(7.,42.,range);
  vec3 grain=wear();
  float gray=dot(baseColor,vec3(.263,.643,.094));
  float metal=smoothstep(.097,.55,gray);
  grain.g*=1.-.938*uBlanket;
  vec3 brushed=vec3(1.)+vec3(.18,.192,.201)*grain.r+.105*grain.g+.162*grain.b;
  s.color*=mix(vec3(1.),brushed,closeUp);
  s.height=(grain.x*.00028+grain.y*.000068+grain.z*.000079)*closeUp;
  s.roughness=(grain.y*.294+.177*grain.r+.148*grain.z)*closeUp;
  s.metal=.062*metal*closeUp;
  #ifdef MODULE_COVER
  moduleCover(s,range,closeUp,gray);
  #elif defined(INSULATED)
  {
    #ifdef ADAPTER_COVERS
    // Slack insulation between restraints, without a tiled square hem.
    vec3 p=vHardware*vec3(.923,1.131,.816)+.23*vHardware.zxy;
    vec3 b=quilt(.5+.423*sin(p*3.21+.44*sin(p.yzx*7.807)+.083*grain.rrr));
    #else
    vec3 b=quilt(vHardware*vec3(1.04,1.32,1.16)+.0027*sin(vHardware.zxy*13.2+vHardware.yzx*3.1));
    #endif
    float weight=uBlanket*closeUp*metal;
    s.height+=weight*(b.r-.435)*.0099;
    s.color*=1.+weight*(b.g-.719)*1.8;
    s.roughness+=weight*(b.b-.686)*.71;
    s.metal-=weight*.11;
    #ifdef ADAPTER_COVERS
    adapterCover(s,uv,b,grain,1.-smoothstep(12.,31.,range));
    return s;
    #endif
  }
  #endif
  #ifdef USE_MAP
  #ifdef LOGISTICS
  logistics(s,uv,brushed,range);
  return s;
  #elif defined(PRESSURE_PLATES)
  leonardo(s,uv,brushed,range);
  return s;
  #elif defined(NODE_SHIELDS)
  nodePanels(s,uv,brushed,range);
  return s;
  #elif defined(MODULE_SHIELD)
  vec2 tile=(uv-uPlate.xy)*uPlate.zw,offset=vec2(0.);
  vec2 size=vec2(1.13,1.364);
  vec2 letters=vec2(0.);
  float section=0.;
  // Full cylinder of the US laboratory in the original IGOAL atlas.
  if(uModule==1&&uv.x<.568){
    section=1.;
    letters=vec2(6.-floor(tile.x),floor(tile.y));
  }else if(uModule==2&&uv.y<.704&&distance(uv,vec2(.5,.16))>.078){
    letters=vec2(floor(tile.y),10.+floor(tile.x));
    size=vec2(1.168,1.107);
    section=2.;
    offset.x=.5;
  }else if(uModule==3&&uv.x>.386&&uv.x<.766&&uv.y>.402&&uv.y<.611){
    letters=vec2(floor(tile.y),22.+floor(tile.x));
    size=vec2(1.414,1.72);
    section=3.;
    offset.y=.5;
  }else if(uModule==4&&uv.x<.376){
    letters=vec2(floor(tile.x),32.+floor(tile.y));
    size=vec2(1.101,1.108);
    section=4.;
    offset.y=.5;
  }
  if(section<.5)return s;
  vec2 cell=floor(tile);
  vec2 f=tile-cell;
  vec2 at=offset+clamp(.5*f,.001,.499);
  vec2 tx=.5*dFdx(tile),ty=.5*dFdy(tile);
  vec2 delta;
  vec3 surface=plateFinish(at,tx,ty,delta);
  float level=0.;
  float stain=(panelRandom(cell)-.5)*.078;
  vec3 metalColor=vec3(.557,.586,.608)+stain;
  if(section==2.)metalColor=vec3(.641,.646,.651)+stain;
  if(section==4.)metalColor=vec3(.5,.524,.546)+stain;
  vec3 cover=metalColor*brushed*max(0.012,1.+(surface.g-.753)*1.51);
  float rough=surface.b*.621+.067+stain+s.roughness*.78;
  float metallic=section==2.?.28:.57;
  float amount=1.-smoothstep(8.,32.,range);
  // Two adjacent shields carry rectangular fiducials instead of round
  // ones. The sheet has only seven texels across each black centre.
  bool labTargets=section==1.&&cell.y==9.&&(cell.x==2.||cell.x==3.);
  vec2 labelCenter=vec2(.87,.685);
  // The target locations come from the lab's own painted texture. Read
  // one point inside the white ring, then resolve the two sharp circles
  // in metres so close inspection does not reveal magnified pixels.
  if(section==1.||section==3.){
    vec2 p=f-.5;
    vec2 corner=abs(p.x)>abs(p.y)?vec2(sign(p.x)*.224,0.):vec2(0.,sign(p.y)*.209);
    vec2 target=(p-corner)*size;
    vec2 sampleUv=(cell+.5+corner+vec2(section==3.?.044:.055,0.))/uPlate.zw+uPlate.xy;
    float present=smoothstep(.691,.857,textureLod(map,sampleUv,0.).g);
    float radius=length(target);
    float aa=clamp(length(fwidth(tile))*.4,.00035,.028);
    float mask=present*(1.-smoothstep(.127-aa,.127+aa,radius));
    if(labTargets){
      // Preserve the unequal margins of the three white strips and
      // the fourth target above its partner on the tall backing.
      bool pair=cell.x==3.&&f.x>.47;
      float u=cell.x==2.?.2165:.207;
      vec2 center=pair?vec2(.739,.536):vec2(u,.834);
      vec2 halfSize=pair?vec2(.192,.456):vec2(.1795,.159);
      vec2 edge=(abs(f-center)-halfSize)*size;
      mask=1.-smoothstep(-aa,aa,max(edge.x,edge.y));
      vec2 dotAt=pair?vec2(.727,f.y<.551?.284:.819):vec2(u,.829);
      radius=length((f-dotAt)*size);
      delta*=1.-mask;
      labelCenter=cell.x==2.?vec2(.9,.829):vec2(.14,.284);
    }
    float white=smoothstep(.043-aa,.043+aa,radius);
    vec3 paint=mix(vec3(.008,.009,.012),vec3(.863,.86,.821),white);
    cover=mix(cover,paint*mix(vec3(1.),brushed,.31),mask);
    rough=mix(rough,.551,mask);
    metallic*=1.-mask;
    level+=.042*mask;
  }
  if(section==2.&&gray<.132)amount*=smoothstep(.041,.132,gray);
  // A separate stencil atlas allows sub-centimetre type on the individual
  // panels without requiring a multi-gigapixel texture of the station.
  vec2 tag=vec2(f.y-labelCenter.y,labelCenter.x-f.x)*size.yx/vec2(.187,.041)+.5;
  if(section==2.)tag=(f-vec2(.381,.865))*size/vec2(.187,.041)+.5;
  vec2 st=(clamp(letters,vec2(0.),vec2(7.,47.))+clamp(tag,.009,.991))/vec2(8.,64.);
  vec3 code=textureGrad(uCodes,panelUV(st),dFdx(tag)/uPanelGrid,dFdy(tag)/uPanelGrid).rgb;
  float printArea=insideLabel(tag);
  cover=mix(cover,code,printArea);
  metallic*=1.-.79*printArea;
  level+=.054*printArea;
  s.color=mix(s.color,cover,amount);
  s.height+=amount*level*.0133;
  s.relief=amount*delta*.0133;
  s.roughness=mix(s.roughness,rough,amount);
  s.metal=mix(s.metal,metallic,amount);
  s.replace=amount;
  #endif
  #endif
  return s;
}
