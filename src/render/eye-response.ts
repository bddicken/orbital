// Lift the short toe of the ACES curve while the eye adapts. Shift
// the deepest tones toward rod vision using Ward Larson et al., 1997,
// eq. 13. Use the same response on the direct and composited paths.
export const eyeTone=`
  {
  #ifdef TONE_MAPPING
    vec3 sensorRGB=max(gl_FragColor.rgb,vec3(0.));
  #endif
  #include <tonemapping_fragment>
  #ifdef TONE_MAPPING
    if(uEyeShadows>0.){
      float y=dot(sensorRGB,vec3(.213,.715,.072));
      float adapted=smoothstep(.58,2.27,uEyeShadows);
      // Approximate rod luminance from CIE XYZ, scaled to keep D65
      // neutral. Clamp the fit outside the range of reflective colours.
      float x=dot(sensorRGB,vec3(.41246,.35758,.18044));
      float z=dot(sensorRGB,vec3(.01933,.11919,.95030));
      float rod=clamp(.389*(1.33*(y+z)/max(.000001,x)-.35),.3,1.85);
      float share=0.54*adapted/(1.+128.*y);
      vec3 dim=vec3(0.93,1.01,1.124)*rod;
      vec3 signal=mix(mix(vec3(y),sensorRGB,.85),y*dim,share);
      float toe=1./(1.+mix(40.,35.,adapted)*y);
      float slope=uEyeShadows*toe*toe*(1.+0.835*adapted)*(1.-smoothstep(.046,.193,y));
      float yOut=dot(gl_FragColor.rgb,vec3(.213,.715,.072));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,yOut*dim,share)+signal*slope;
    }
  #endif
  }
`
