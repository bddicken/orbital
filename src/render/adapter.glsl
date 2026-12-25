// Black thermal covers of the pressurized mating adapters. Coordinates
// are texels of the source gores, from the wide edge to the narrow edge.
flat varying float vAdapter;
uniform highp sampler2D uAdapterMarks;
bool adapterPanel(vec2 p,out vec4 edge){
  float shear;
  vec2 q;
  if(p.y>875.){
    // Narrow band around the opposite end. The atlas wraps at x=511.
    float x=mod(p.x-4.,507.5);
    edge=vec4(x,507.5-x,p.y-876.,1021.-p.y);
    return true;
  }
  if(p.x<785.&&p.y<229.){
    float t=clamp((p.y-5.7)/221.,0.,1.);
    if(p.x<mix(220.,170.,t)){
      q=p-vec2(3.8,5.7);shear=22.8;
    }else if(p.x<mix(461.,319.,t)){
      q=p-vec2(250.1,5.7);shear=-75.3;
    }else if(p.x<mix(629.,511.6,t)){
      q=vec2(510.3,226.7)-p;shear=-114.8;
    }else{
      q=vec2(699.5,226.7)-p;shear=-73.5;
    }
  }else if(p.x>790.&&p.y<305.-(p.x-795.)*.515){
    q=vec2(p.y-3.,1015.9-p.x);shear=160.8;
  }else if(p.x>716.){
    q=vec2(521.2-p.y,p.x-719.1);shear=119.8;
  }else if(p.x<248.){
    q=vec2(493.6-p.y,p.x-18.4);shear=121.3;
  }else{
    q=vec2(431.2-p.y,p.x-297.5);shear=22.8;
  }
  float x=q.x-shear*q.y/221.;
  edge=vec4(x,186.4-46.6*q.y/221.-x,q.y,221.-q.y);
  return min(min(edge.x,edge.y),min(edge.z,edge.w))>-.93;
}
float foldStrip(float x,float width,float aa){
  return (1.-smoothstep(max(0.,width-aa),width+aa,abs(x)))*min(1.,width/aa);
}
void adapterCover(inout Finish s,vec2 uv,vec3 sheet,vec3 grain,float amount){
  vec2 p=uv*1024.;
  float aa=clamp(.46*length(fwidth(p)),.016,2.5);
  vec4 edge;
  if(amount<=0.||!adapterPanel(p,edge))return;
  float fine=1.-smoothstep(.31,.737,aa);
  bool band=p.y>875.;
  float m=min(edge.x,edge.y),y=min(edge.z,edge.w);
  float lip=min(m,y);
  float hem=1.-smoothstep(4.-aa,6.+aa,lip);
  float roll=foldStrip(lip-3.2,1.62,aa);
  float stitch=foldStrip(abs(lip-4.9)-.61,.179,aa);
  float run=band?abs(edge.z-41.):abs(edge.z-171.);
  float tack=band?abs(edge.z-128.):abs(edge.z-31.);
  float flap=foldStrip(tack,2.97,aa);
  float welt=foldStrip(run,2.87,aa);
  float rope=foldStrip(abs(run-2.52),.254,aa);
  float thread=1.-smoothstep(.242,.444,abs(fract((m<y?edge.z:edge.x)*.68)-.5));
  float cord=1.-smoothstep(.183,.331,abs(fract(edge.x*.63)-.5));
  float seam=(stitch*(.37+fine*thread*.89)+rope*(.54+fine*cord));
  float pitch=band?24.1:14.96;
  float r=length(vec2(mod(edge.x+pitch*.5,pitch)-pitch*.5,run));
  float tie=length(vec2(mod(edge.x+3.,6.)-3.,tack));
  float dart=foldStrip(tie,.712,aa);
  float socket=foldStrip(r,2.36,aa);
  float bore=foldStrip(r,.78,aa);
  float rim=foldStrip(r-1.68,.37,aa);
  float seal=foldStrip(lip,.74,aa);
  vec3 cloth=vec3(.021,.023,.028)*(1.+1.88*(sheet.g-.72)+.32*grain.r+.18*grain.b);
  cloth*=1.+.54*hem+.49*roll-.72*seal+.35*welt+.37*flap+seam+2.98*dart;
  float h=.0097*(sheet.r-.44)*(1.-.69*hem)+.0036*roll-.0028*seal+.0019*welt+.00061*seam+.00134*flap-.00079*dart;
  vec3 cover=mix(cloth,vec3(.213,.202,.19)*(1.+1.1*rim-.94*bore),socket);
  float metal=.031+.53*socket,rough=.81-.41*socket+.32*(sheet.b-.69);
  h+=.0025*socket+.0013*rim-.0022*bore;

  ivec2 cell=ivec2(clamp(floor(p/8.),vec2(0.),vec2(127.)));
  vec4 mark=round(texelFetch(uAdapterMarks,cell,0)*255.);
  if(mark.w>0.){
    vec2 d=p-vec2(cell)*8.-(mark.xy-128.)*.5;
    float radius=.5*mark.z;
    vec2 rect=abs(d);
    float sd=length(d)-radius;
    vec3 ink=vec3(.85,.846,.797);
    if(mark.w==2.){
      sd=length(max(rect-radius+1.42,0.))+min(max(rect.x,rect.y)-radius+1.42,0.)-1.42;
      ink=vec3(.388,.39,.389)*(1.+.212*grain.r-.22*foldStrip(sd+1.04,.31,aa));
    }else if(mark.w==7.){
      ink=vec3(.25,.256,.269)*(1.-.85*foldStrip(sd+1.,1.2,aa));
    }else if(mark.w>=3.){
      if(mark.w==4.)d=-d;
      if(mark.w==5.)d=vec2(d.y,-d.x);
      if(mark.w==6.)d=vec2(-d.y,d.x);
      sd=max(abs(d.x)-22.,abs(d.y)-7.);
      vec2 at=vec2(vAdapter,62.)+vec2(1.,2.)*clamp(d/vec2(44.,14.)+.5,vec2(.012,.041),vec2(.988,.959));
      ink=textureLod(uCodes,at/vec2(8.,64.),max(0.,log2(aa*8.6))).rgb;
    }
    float mask=1.-smoothstep(-aa,aa,sd);
    float edgeLight=foldStrip(sd,.25,aa);
    ink*=1.+grain.r*.138+(sheet.g-.714)*.457;
    cover=mix(cover*(1.-edgeLight*.36),ink,mask);
    h+=.00091*mask+.00049*edgeLight;
    metal=mix(metal,.036,mask);
    rough=mix(rough,.535,mask);
  }
  s.color=mix(s.color,cover,amount);
  s.height+=h*amount;
  s.roughness=mix(s.roughness,rough,amount);
  s.metal=mix(s.metal,metal,amount);
  s.replace=amount;
}
