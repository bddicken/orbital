// The IGOAL cylinder texture wraps around Unity. Fetch the exact
// boundaries of each plate, including the narrow ones beside the CBMs.
uniform highp sampler2D uNodeGrid;
uniform float uRows[5];
flat varying float vNodeId;
uniform vec2 uCollar,uKeeper,uStud;

// Beyond the instance range the very same seats have filtered washer,
// rim and recess profiles. Keep a contact ring underneath the 3D parts.
void washer(inout vec3 color,inout float height,inout float metal,vec2 p,float r,float aa,bool ring,float farMask){
  float d=length(p);
  // Hide the analytic profile under the physical fastener. A thin
  // contact penumbra still grounds the rim against the hull.
  color*=1.-(1.-farMask)*.33*(1.-smoothstep(.89*r,1.23*r,d));
  if(farMask<=0.)return;
  if(d>r+max(.012,aa))return;
  float base=1.-smoothstep(r-aa,r+aa,d);
  float rim=1.-smoothstep(.0008,.0042+aa,abs(d-r));
  float pin=1.-smoothstep(.48*r-aa,.48*r+aa,d);
  float bore=1.-smoothstep(.15*r-aa,.15*r+aa,d);
  vec3 body=mix(ring?vec3(.866,.867,.847):vec3(.646,.649,.64),vec3(.26,.267,.282),pin);
  color=mix(color,mix(color,body,base)*(1.-.53*rim)*(1.-.8*bore),farMask);
  height+=farMask*(.0035*base+.0027*pin-.0014*rim-.002*bore);
  if(ring)metal*=1.-.87*base*(1.-pin)*farMask;
}

vec3 stencil(vec2 tag,float index){
  vec2 grid=vec2(8.,64.);
  vec2 cell=vec2(mod(index,8.),floor(index/8.));
  vec2 st=(cell+clamp(tag,vec2(.008,.024),vec2(.992,.976)))/grid;
  return textureGrad(uCodes,panelUV(st),dFdx(tag)/uPanelGrid,dFdy(tag)/uPanelGrid).rgb;
}
void targetMark(inout Finish s,vec2 p,float aa,float strength,int row){
  ivec2 grid=ivec2(p/16.);
  int i=grid.y*64+grid.x;
  vec4 marker=texelFetch(uNodeGrid,ivec2(i%1024,row+i/1024),0);
  if(marker.z<1.)return;
  vec2 d=abs(p-marker.xy);
  float r=length(d),edge=r;
  if(marker.w==1.)edge=length(max(vec2(0.),d-marker.z+1.7))+marker.z-1.7;
  if(marker.w==2.)edge=(d.x+d.y)*.707107;
  float ink=1.-smoothstep(.277*marker.z-aa,.277*marker.z+aa,r);
  float weight=(1.-smoothstep(marker.z-aa,marker.z+aa,edge))*strength;
  vec3 white=vec3(.82,.831,.836)+.15*(s.color-vec3(.5));
  s.color=mix(s.color,mix(white,vec3(.009),ink),weight);
  s.roughness=mix(s.roughness,.587,weight);
  s.metal*=1.-weight;
  s.height+=weight*.00048;
  s.relief*=1.-weight;
  s.replace=max(s.replace,weight);
}
// Narrow fluted end bands and the exposed shield between two radial
// port cutouts. Dimensions below are metres on the developed cylinder.
float roundBead(float d,float w,float aa){
  return (1.-smoothstep(max(0.,w-aa),w+aa,abs(d)))*min(1.,w/aa);
}
float rivetPitch(float x,float pitch){
  return mod(x+.5*pitch,pitch)-.5*pitch;
}
// The six end cones use polar projections in the gaps of the cylinder
// atlases. Resolve the stamped ribs and two rivet lines on the actual
// frustum, retaining the intervening targets and agency placards.
void coneSurface(inout Finish s,vec2 p,vec3 brushed,float pixel,float amount,bool unity){
  bool forward=p.x>(unity?510.:718.);
  vec2 origin=unity?(forward?vec2(769.0,253.86):vec2(250.66,258.78)):
    vec2(forward?870.33:565.,562.);
  vec2 q=p-origin;
  float r=length(q);
  float ri=unity?133.45:(forward?87.62:86.62);
  float ro=unity?(forward?225.61:215.59):(forward?142.56:144.45);
  if(r<ri-2.5||r>(unity?229.:150.1))return;
  float scale=unity?(forward?.00968:.01014):.01525;
  float aa=clamp(pixel*scale,.00027,.026);
  float y=(r-ri)*scale,span=(ro-ri)*scale;
  float rad=(unity?1.347:1.31)+y*.97;
  float edge=min(y,span-y);
  const float pitch=.78539816;
  float a=atan(q.y,q.x)+(unity?.112:-.398);
  float sector=fract(a/pitch);
  float seam=min(sector,1.-sector)*pitch;
  float x=sin(seam)*rad;
  float lip=unity?.065:.112;
  vec2 offset=vec2(lip+.032-x,.142-edge);
  float bevel=length(max(offset,0.))+min(max(offset.x,offset.y),0.)-.032;
  float raised=1.-smoothstep(-.019-aa,.019+aa,bevel);
  float toe=roundBead(bevel-.012,.007,aa);
  float crest=roundBead(bevel+.016,.0056,aa);
  float gap=roundBead(x,.0046,aa)+roundBead(edge,.0055,aa);
  float margin=roundBead(x-.011,.0024,aa)+roundBead(edge-.018,.0032,aa);
  float rail=1.-smoothstep(.027-aa,.032+aa,x);
  float variation=panelRandom(vec2(floor(mod(a/pitch,8.)),vNodeId));
  float ripple=roundBead(y-.062,.0022,aa)+roundBead(y-.083,.0022,aa);
  float pitchLine=.029;
  float pins=length(vec2(rivetPitch(x,pitchLine),min(abs(edge-.058),abs(edge-.083))));
  pins=min(pins,length(vec2(min(abs(x-.055),abs(x-.08)),rivetPitch(y,pitchLine))));
  // Larger captive fittings on each side of the joint, inside a
  // rectangular pitch of flush rivets.
  vec2 boss=vec2(x-(unity?.143:.194),y-span+.187);
  vec2 corners=abs(boss);
  float surround=max(corners.x,corners.y);
  float run=length(vec2(surround-.044,rivetPitch(min(corners.x,corners.y),.022)));
  pins=min(run,pins);
  float dotMark=roundBead(pins,.00365,aa);
  float rim=roundBead(pins-.005,.0018,aa);
  float d=length(boss);
  float collar=1.-smoothstep(.015-aa,.0165+aa,d);
  float socket=1.-smoothstep(.005-aa,.006+aa,d);
  float ring=roundBead(d-.017,.0023,aa);
  float id=mod(floor(a/pitch),8.);
  vec2 tag=vec2(rad*(pitch*sector-(unity?.136:.286)),y-span+.056);
  tag=tag/vec2(.19,.039)+.5;
  float label=insideLabel(tag);
  vec3 metal=(unity?vec3(.5,.514,.525):vec3(.553,.566,.562))*brushed;
  metal*=1.+.094*(variation-.5)-.193*toe+.101*crest-.046*rail-.05*ripple;
  metal*=max(.026,1.-.781*gap+.079*margin-.417*dotMark+.114*rim-.379*ring);
  metal=mix(metal,vec3(.67-.627*socket),collar);
  float code=unity?(forward?392.:384.):(vNodeId<2.5?440.:488.);
  metal=mix(metal,stencil(tag,code+id),label);
  float h=.008*raised-.001*toe+.0012*crest-.0035*gap+.00032*margin;
  h+=.00038*rim-.00041*dotMark+.0019*collar-.0015*socket-.00076*ring+.00038*label;
  s.color=mix(s.color,metal,amount);
  s.roughness=mix(s.roughness,.408+.76*s.roughness+.071*variation+.237*label,amount);
  s.metal=mix(s.metal,.576-.51*label,amount);
  s.height+=amount*h;
  s.replace=amount;
}

void portRim(inout Finish s,vec2 p,vec3 brushed,float aa,float amount,bool unity){
  bool band=p.y<uRows[0]||p.y>=uRows[4];
  vec2 texel=unity?vec2(.01365,.01305):vec2(.01521,.01446);
  float pitch=unity?64.:57.727;
  float column=(p.x-(unity?1.7:50.14))/pitch;
  float width=pitch*texel.x;
  float u=fract(column)*width;
  float e=min(u,width-u);
  float margin=0.,groove=0.,fastener=10.,edge=0.,recess=0.;
  vec3 metal=unity?vec3(.502,.518,.54):vec3(.568,.581,.589);
  if(band){
    float top=p.y<uRows[0]?1.:0.;
    float v=abs(p.y-mix(uRows[4],uRows[0],top))*texel.y;
    float size=unity?mix(.233,.119,top):mix(.382,.341,top);
    float y=min(v,size-v);
    edge=roundBead(y,.005,aa)+roundBead(e,.0022,aa);
    groove=roundBead(y-.015,.003,aa)+roundBead(e-.012,.0025,aa);
    if(!unity){
      float slot=length(vec2(max(.112-e,0.),abs(v-size*.5)-.048))-.024;
      recess=1.-smoothstep(-.008-aa,.005+aa,slot);
      groove+=roundBead(slot,.003,aa);
      margin=roundBead(slot+.009,.005,aa);
    }
    fastener=length(vec2(rivetPitch(u,width/24.),y-.032));
    fastener=min(fastener,length(vec2(e-.047,rivetPitch(v-size*.5,.048))));
  }else{
    // Leave the actual cover, glazing and hatches inside the ring intact.
    vec2 d=vec2(rivetPitch(column,4.)*width,(p.y-(unity?899.2:287.5))*texel.y);
    float ring=length(d)-(unity?1.089:1.111);
    float y=min(p.y-uRows[unity?1:2],uRows[4]-p.y)*texel.y;
    float a=atan(d.y,d.x);
    edge=roundBead(ring-.051,.006,aa)+roundBead(y,.004,aa);
    groove=roundBead(ring-.095,.002,aa)+roundBead(y-.019,.003,aa);
    margin=roundBead(ring-.061,.003,aa);
    fastener=length(vec2(rivetPitch(a,6.2831853/132.)*1.18,ring-.076));
    fastener=min(fastener,length(vec2(rivetPitch(d.x,.029),y-.042)));
    float lap=1.-smoothstep(.052,.064,ring);
    metal=mix(metal,vec3(.247,.254,.263),lap);
    amount*=smoothstep(-.034,-.015,ring);
  }
  float pin=roundBead(fastener,.0033,aa);
  float rim=roundBead(fastener-.0053,.0017,aa);
  float gray=1.-.69*edge-.18*groove-.054*recess-.31*pin+.087*rim+.076*margin;
  float h=-.0048*edge-.0013*groove-.0068*recess+.0011*pin+.00053*rim+.0018*margin;
  metal*=1.+(panelRandom(vec2(floor(column),band?2.:3.))-.5)*.097;
  s.color=mix(s.color,metal*brushed*max(gray,.048),amount);
  s.roughness=mix(s.roughness,.399+s.roughness*.82-.083*pin,amount);
  s.metal=mix(s.metal,.553,amount);
  s.height+=amount*h;
  s.replace=amount;
}
void nodePanels(inout Finish s,vec2 uv,vec3 brushed,float range){
  bool unity=uModule==5;
  vec2 p=fract(uv)*1024.;
  vec2 dx=dFdx(uv)*1024.,dy=dFdy(uv)*1024.;
  float aa=clamp(.465*length(abs(dx)+abs(dy)),.012,2.4);
  float amount=1.-smoothstep(10.,34.,range);
  bool frame=vNodeId>0.&&(unity?p.y>=685.:p.y>=6.&&p.y<=403.6);
  if(p.y>=uRows[0]&&p.y<uRows[4]&&frame){
    int row=p.y<uRows[1]?0:p.y<uRows[2]?1:p.y<uRows[3]?2:3;
    vec4 entry=texelFetch(uNodeGrid,ivec2(int(p.x),row),0);
    if(entry.y>0.){
      vec2 dims=vec2(entry.y,uRows[row+1]-uRows[row]);
      vec2 f=(p-vec2(entry.x,uRows[row]))/dims;
      vec2 size=dims*(unity?vec2(.01365,.01305):vec2(.01521,.01446));
      float scale=unity?.5:1.;
      vec2 slope;
      vec3 finish=plateFinish(scale*clamp(f,.001,.999),scale*dx/dims,scale*dy/dims,slope);
      float variation=(panelRandom(entry.xz)-.5)*.079;
      vec3 gray=(unity?vec3(.49,.512,.535):vec3(.535,.55,.562))+variation;
      vec3 paint=gray*brushed*max(.018,1.+(finish.g-.75)*1.67);
      float metal=unity?.56:.632;
      float roughness=.089+finish.b*.635+variation+s.roughness*.68;
      float height=0.;
      vec2 tag=(f-vec2(.254,.069))*size/vec2(.184,.041)+.5;
      if(unity){
        // On Unity the stencil runs between the two pressed ribs.
        tag=(f-vec2(.5,entry.w))*size/vec2(.174,.038)+.5;
      }
      float printArea=insideLabel(tag);
      if(!unity){
        vec2 corner=min(f,1.-f);
        vec2 side=step(vec2(.5),f);
        float number=side.x+2.*side.y;
        float blur=clamp(aa*.015,.00023,.024);
        float hide=smoothstep(3.3,4.55,range);
        int skip=vNodeId>2.5?int(entry.w)>>6:int(entry.w)&63;
        if((skip&(1<<int(number)))==0){
          // Numbered patch beside the safety wire.
          vec2 label=(corner-uCollar-vec2(.091,-.006))*size/.044;
          vec2 q=label*(1.-2.*side)+.5;
          float mask=insideLabel(q);
          vec2 code=vec2((number+.5)*.125,.984375)+vec2(.046875,.03125)*(clamp(q,.01,.99)-.5);
          paint=mix(paint,texture2D(uCodes,panelUV(code)).rgb,mask);
          height+=.00043*mask;
          metal*=1.-.84*mask;
          roughness=mix(roughness,.72,mask);
          slope*=1.-mask;
          washer(paint,height,metal,(corner-uCollar)*size,.035,blur,true,hide);
          washer(paint,height,metal,(corner-uKeeper)*size,.013,blur,false,hide);
        }
        if((skip&(1<<(4+int(side.y))))==0)
          washer(paint,height,metal,(corner-uStud)*size,.035,blur,false,smoothstep(2.82,3.65,range));
      }
      float label=352.+48.*(vNodeId-1.)+entry.z;
      paint=mix(paint,stencil(tag,label),printArea);
      metal*=1.-.82*printArea;
      roughness=mix(roughness,.665,printArea);
      height+=.00058*printArea;
      s.color=mix(s.color,paint,amount);
      s.metal=mix(s.metal,metal,amount);
      s.height+=amount*height;
      s.relief=slope*(unity?.0102:.0133)*amount*(1.-printArea);
      s.roughness=mix(s.roughness,roughness,amount);
      s.replace=amount;
      frame=false;
    }
  }
  if(vNodeId>0.&&(unity?p.y<495.:p.y>407.&&p.y<715.))coneSurface(s,p,brushed,aa,amount,unity);
  if(frame)portRim(s,p,brushed,aa*.014,amount,unity);
  if(unity&&vNodeId==1.){
    targetMark(s,p,aa,amount,4);
    targetMark(s,p,aa,amount,8);
  }
}
