// The chart starts at zero for the reflector, two for the painted lid
// and four for the binding. Y always runs across the parked blanket.
varying vec2 vBox;
varying vec3 vWidth;
varying vec3 vSunward;
uniform sampler2D uFoil;
uniform sampler2D uMetalGrain;

void boxSurface(inout vec3 base,inout vec3 n,inout float rough,inout float metal){
  vec2 p=vec2((.5-vBox.y)*4.512,vBox.x);
  vec2 footprint=fwidth(p);
  if(p.y<1.5){
    // Small slope changes make a broken, wavy reflection along the
    // bright sheet. Convert the slope to the local Y and Z directions.
    p.y*=.411;
    vec3 foil=2.*texture2D(uFoil,p*1.14).rgb-1.;
    vec3 crease=2.*texture2D(uFoil,p.yx*2.746+.439).rgb-1.;
    vec2 tilt=.164*foil.xy+.061*crease.yx;
    tilt.y+=.009*cos(p.y*69.+p.x*1.7)+.014*cos(p.y*14.-p.x*5.);
    n=normalize(n+tilt.x*vWidth+tilt.y*vSunward);
    float variance=max(0.,1.-dot(foil,foil))+.079*max(0.,1.-dot(crease,crease));
    rough=clamp(sqrt(.012+.142*variance),.11,.339);
    metal=.861;
  }else if(p.y<3.5){
    // Staggered domed fasteners on both sloping faces and the spine.
    p.y=(p.y-2.)*.22;
    float col=round((p.y-.022)/.044);
    vec2 q=vec2((fract(p.x/.048+.5*col)-.5)*.048,p.y-.022-.044*col);
    float w=max(.00024,max(footprint.x,.22*footprint.y));
    float resolve=1.-smoothstep(.003,.014,w);
    float stud=(1.-smoothstep(.0031-.55*w,.0031+.55*w,length(q)))*resolve;
    float head=(1.-smoothstep(.0014,.0029,length(q)))*resolve;
    vec3 grain=texture2D(uMetalGrain,p*1.7).rgb-.5;
    n=applyRelief(n,.00046*stud+.00028*head+dot(grain,vec3(.00005,.000019,.000013)));
    base*=1.+dot(grain,vec3(.17,.13,.09))-.27*stud;
    rough=.536+.27*grain.r-.24*head;
    metal=.21+.41*stud;
  }else{
    // A twisted amber braid over the alternating bright tabs on the
    // edge binding. Fade to its mean colour at subpixel pitches.
    float y=p.y-4.,x=p.x*96.;
    float w=footprint.x*96.+footprint.y*1.4;
    float fade=1.-smoothstep(.18,.67,w);
    float twist=cos(6.283185*(x+.72*y))*fade;
    float tab=.5+.5*cos(6.283185*x)*fade;
    float cord=1.-smoothstep(.354,.491,y-.032*twist);
    float notch=smoothstep(.45,.49,y)*(1.-smoothstep(.67,.73,y));
    vec3 teeth=mix(vec3(.027,.023,.022),vec3(.44,.455,.46),notch*tab);
    base*=mix(teeth*(.67+.66*tab),vec3(.919,.392,.034)*(1.+.49*twist),cord);
    n=applyRelief(n,.00068*tab+.0011*twist*cord+.0016*cord);
    rough=.397-.118*cord;
    metal=.53-.24*cord;
  }
}

// Intersect the reflected ray with the neighbouring blanket in the
// lid frame. The first panel is the translucent end strip. The darker
// silicon rows start beyond it. The coarse profile is blurred by the
// increasing footprint of the reflection in the wrinkled foil.
vec3 linerImage(vec3 n,float rough){
  vec3 ray=reflect(-normalize(vViewPosition),n);
  vec3 intoWing=cross(vSunward,vWidth);
  float down=-dot(vSunward,ray);
  float height=.026+.411*vBox.x;
  float lengthToSheet=height/max(.007,down);
  vec2 dir=vec2(dot(ray,intoWing),dot(ray,vWidth));
  vec2 point=vec2(0.,(.5-vBox.y)*4.5);
  vec2 hit=point+lengthToSheet*dir;
  // A crease can stretch the footprint much farther than the lobe
  // alone. Broaden the hinges while preserving the area of bright tape.
  float blur=.011+rough*rough*lengthToSheet*4.+.47*min(.27,length(fwidth(hit)));
  float over=smoothstep(-.02,.04,down)*smoothstep(-blur,blur,min(hit.x,2.25-abs(hit.y)));
  vec2 panel=vec2((hit.x-.37)/.385,hit.y/.843+.5);
  vec2 d=abs(fract(panel+.5)-.5)*vec2(.385,.843);
  float rib=(1.-smoothstep(.004,.022+blur,d.y))*.032/(.026+blur);
  float hinge=(1.-smoothstep(.004,.018+blur,d.x))*.021/(.022+blur);
  vec3 tape=vec3(.311,.088,.021);
  vec3 cells=mix(tape,vec3(.023,.031,.067),smoothstep(.31-blur,.43+blur,hit.x));
  vec3 reflected=mix(cells,vec3(.464,.478,.512),max(rib,hinge));
  // A near ray sees the edge binding before it sees the cells.
  float reach=.024/max(.045,dir.x);
  float z=height-reach*down;
  float twist=(point.y+dir.y*reach)*96.+z*21.;
  float fade=1.-smoothstep(.2,.74,fwidth(twist));
  float braid=smoothstep(.0,.055,dir.x)*(1.-smoothstep(.022,.036,z));
  vec3 fiber=mix(vec3(.052,.042,.039),vec3(1.19,.541,.035),1.-smoothstep(.007,.016,z));
  reflected=mix(reflected,fiber*(1.+.76*fade*cos(twist*6.283185)),braid);
  vec3 light=groundIrradiance(transformDirectionByInverseViewMatrix(vSunward,viewMatrix));
  #if NUM_DIR_LIGHTS > 0
    float lit=max(0.,dot(vSunward,directionalLights[0].direction));
    // Visibility at the wall is unreliable for the reflected point
    // when the incoming light runs parallel to the face of the tray.
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      float wall=abs(dot(intoWing,directionalLights[0].direction));
      lit*=mix(1.,solarVisibility,smoothstep(.035,.26,wall));
    #endif
    light+=directionalLights[0].color*lit;
  #endif
  vec3 planet=earthReflection(n,1.,rough);
  return mix(planet*2.94,reflected*light*(.83*RECIPROCAL_PI),over);
}
