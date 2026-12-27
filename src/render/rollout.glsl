// A pair of flexible slit tubes unrolls behind the end drums. Coordinates
// on their skins are continuous from one edge of the opening to the other.
void rolloutSurface(inout vec3 base,inout vec3 n,inout float rough,inout float metal){
  vec2 uv=vMapUv;
  float range=length(vViewPosition);
  float detail=1.-smoothstep(8.,32.,range);
  vec3 grain=vec3(0.);
  if(detail>0.)grain=wear()*detail;
  float bump=dot(grain,vec3(.000091,.000049,.000064));
  if(uv.y<.34){
    // The alpha channel encodes distance at the punched edges. Give
    // the thin aluminum a shallow return without filling in the holes.
    #ifdef USE_MAP
      vec2 pixel=fwidth(uv)*1024.;
      float resolve=1.-smoothstep(1.1,4.,max(pixel.x,pixel.y));
      float rim=resolve*(1.-smoothstep(.41,.963,texture2D(map,uv).a));
      bump-=.00117*rim;
      base*=1.-.27*rim;
      rough=.423-.103*rim;
      metal=.556+.158*rim;
    #endif
  }else if(uv.x>.62&&uv.y>.36&&uv.y<.5){
    // The brown web has a raised woven border on either side. Suppress
    // the relief before the hem is narrower than a pixel.
    float u=(uv.x*1024.-648.)/336.;
    float edge=min(u,1.-u);
    float border=1.-smoothstep(.054,.073,edge);
    float seam=exp(-abs(edge-.084)*167.);
    bump+=(.00042*border-.00023*seam)*(1.-smoothstep(.012,.045,fwidth(u)));
    rough=.766;
    metal=.026;
  }else if(uv.x<.618&&uv.y>.54){
    // The bare slit in a boom faces the back of the wing. The short
    // sleeve outboard of the last band carries a ring of fasteners.
    bool tube=uv.y<.745;
    vec2 p=(uv-vec2(.02,tube?.56:.77))/vec2(.57,tube?.16:.2);
    vec2 metres=p*(tube?vec2(19.153,.555):vec2(.504,.823));
    vec2 d=fwidth(metres);
    float w=max(.00006,max(d.x,d.y));
    float fine=1.-smoothstep(.003,.013,w);
    float seam;
    vec2 bolt;
    if(tube){
      float edge=min(p.y,1.-p.y)*.555;
      seam=(1.-smoothstep(.002,.003+w,edge))*(1.-smoothstep(.002,.012,w));
      float x=min(metres.x,19.153-metres.x);
      // Rows of small fittings along the transition to the flattened
      // end. Keep the smooth curved surface along the deployed run.
      bolt=vec2((fract(x/.043)-.5)*.043,(p.y-.5)*.555);
      fine*=1.-smoothstep(.815,.83,x);
    }else{
      float longitudinal=(fract(p.y*2.+.5)-.5)*.4115;
      seam=(1.-smoothstep(.0006,.0013+w,abs(longitudinal)))*(1.-smoothstep(.001,.006,w));
      bolt=vec2((p.x-.5)*.504,(fract(p.y*20.+.5)-.5)*.04115);
    }
    float r=length(bolt);
    float seat=(1.-smoothstep(.004-w*.49,.004+w*.49,r))*fine;
    float head=(1.-smoothstep(.0024-w*.45,.0024+w*.45,r))*fine;
    base*=1.-.137*seam-.78*seat+.26*head;
    rough=.46-.153*head;
    metal=.133+.54*head;
    bump+=.00072*seat+.00061*head-.00041*seam;
  }else if(uv.x<.53&&uv.y>.345){
    // One retaining band for each of the 18 web ends. Resolve the
    // woven strip and its narrow lip before fading to the atlas mip.
    float phase=(.51-uv.x)*(18.36/.49)-.957;
    float w=max(fwidth(phase),.000025);
    float fine=1.-smoothstep(.073,.32,w);
    float d=abs(fract(phase+.5)-.5);
    float band=1.-smoothstep(.05-.5*w,.05+.5*w,d);
    float lip=exp(-abs(d-.058)*120.);
    float rim=cos(6.2831853*phase);
    float shade=.88+.098*(1.-exp(-d*17.))+.015*sin(phase*6.2831853);
    vec3 film=vec3(.815,.457,.087)*shade*shade;
    base=mix(base,mix(film,vec3(.039,.031,.018),band)*(1.+.28*lip),fine);
    rough=.489-.136*band*fine;
    metal=.19+.162*band*fine;
    bump+=fine*(.00084*band-.00132*rim+.00024*lip);
  }else if(uv.x>.63&&uv.x<.745&&uv.y>.756&&uv.y<.866){
    // Thermal blankets on the six struts. One seam on the outward
    // face of each sleeve with rectangular hook-and-loop closures.
    // The narrowing at the ends is in the actual cloth surface.
    vec2 p=(uv-vec2(.635,.761))*vec2(1./.042,2.68);
    vec2 footprint=fwidth(p);
    float w=max(.00015,max(footprint.x,footprint.y)*.5);
    float fine=1.-smoothstep(.0016,.007,w);
    float t=min(p.y,.268-p.y);
    float flap=1.-smoothstep(.0122-w,.0138+w,t);
    float seam=1.-smoothstep(.00031,.00146+w,abs(t-.013));
    float d=max(abs(fract(p.x/.112)-.5)*.112-.032,t-.0085);
    float closure=1.-smoothstep(-w-.00078,w+.00078,d);
    float hem=1.-smoothstep(.00016,.00106+w,abs(d+.0012));
    float thread=.5+.5*cos(p.x*(6.2831853/.0027));
    float stitches=thread*(1.-smoothstep(.00022,.00066,w));
    float tuck=1.-smoothstep(.0004,.0012+w,abs(t-.0107));
    if(detail>0.){
      float cavities;
      n=reliefNormal(n,detail*(.404-.143*flap)*blanketRelief(2.88,range,cavities));
      base*=1.+detail*(.75-.27*flap)*cavities;
    }
    base*=vec3(.987,.973,.924)*(1.-fine*(.038*flap+.18*seam+.079*closure+.19*hem+.124*tuck*stitches));
    bump+=fine*(.00075*flap-.00018*seam+.00037*closure-.000135*hem+.000086*tuck*stitches);
    rough=.774;
    metal=.034;
  }else{
    rough=.47;
    metal=.493;
  }
  base*=1.+dot(grain,vec3(.196,.126,.122));
  rough=clamp(rough+.16*grain.r+.081*grain.b,.22,.9);
  n=applyRelief(n,bump);
}
