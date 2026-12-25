// Use the existing model UVs, including the texture transforms used for
// quantized meshes. Take derivatives before wrapping or selecting a sign.
uniform int uPrintCount;
uniform vec4 uPrintBoxes[PRINT_CAPACITY],uPrintImages[PRINT_CAPACITY],uPrintOptions[PRINT_CAPACITY];
vec2 printTurn(vec2 p,int turn){
  if(turn==1)return vec2(p.y,-p.x);
  if(turn==2)return -p;
  if(turn==3)return vec2(-p.y,p.x);
  return p;
}
void hullPrint(inout Finish s,vec2 uv){
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  vec2 point=fract(uv);
  for(int i=0;i<uPrintCount;i++){
    vec4 box=uPrintBoxes[i];
    vec2 p=(point-box.xy)*box.zw;
    if(any(greaterThan(abs(p-.5),vec2(.5))))continue;
    vec4 patchUV=uPrintImages[i],info=uPrintOptions[i];
    int rotation=int(info.x);
    p=printTurn(p-.5,rotation)+.5;
    vec2 tx=printTurn(dx*box.zw,rotation),ty=printTurn(dy*box.zw,rotation);
    vec2 footprint=abs(tx)+abs(ty);
    float amount=1.-smoothstep(.056,.145,max(footprint.x,footprint.y));
    amount*=1.-smoothstep(26.,42.,length(vViewPosition));
    if(amount<=0.)return;
    // Keep the anisotropic footprint clear of the next island. Retain
    // the source mip chain when the whole sign is only a few pixels tall.
    vec2 guard=max(.5/info.zw,min(.84*footprint-8./info.zw,.09));
    vec2 sampleAt=patchUV.xy+clamp(p,guard,1.-guard)*patchUV.zw;
    vec3 ink=textureGrad(uCodes,sampleAt,tx*patchUV.zw,ty*patchUV.zw).rgb;
    vec2 margin=min(p,1.-p);
    float edge=min(margin.x,margin.y);
    float aa=clamp(max(footprint.x,footprint.y)*.5,.0006,.026);
    float level=0.;
    if(info.y==2.){
      // Paint on the service module blanket has no rectangular backing.
      amount*=smoothstep(.001,.06,margin.x)*smoothstep(.001,.148,margin.y);
    }else if(info.y>0.){
      float border=1.-smoothstep(.008-aa,.008+aa,edge);
      ink*=1.-border*(info.y==3.?.58:.18);
      level=.00036*smoothstep(.0,.007+aa,edge);
    }
    float grain=clamp(s.height*105.+s.roughness*.35,-.139,.115);
    s.color=mix(s.color,ink*(1.+grain),amount);
    s.roughness=mix(s.roughness,.519+.39*grain,amount);
    s.metal=mix(s.metal,.038,amount);
    s.replace=mix(s.replace,1.,amount);
    s.height+=amount*level;
    return;
  }
}
