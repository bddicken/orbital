uniform sampler2D uNoise;
uniform float uClock;
uniform vec3 uEye;
varying vec4 vLight;
varying vec3 vCoords,vDelta;
const float R=6378.137;
// TRANSMISSION

void main(){
  float t=vLight.y;
  if(t<0.){
    gl_FragColor=vec4(0.,0.,0.,vLight.x);
    return;
  }
  float a=vCoords.x;
  float sid=vCoords.y;
  float h=vCoords.z;
  vec2 scroll=vec2(uClock,-uClock);
  // Preserve the derivatives across the occultation test and the
  // high-altitude branch, which only needs the broad red emission.
  vec2 dx=dFdx(vec2(a,t)),dy=dFdy(vec2(a,t));
  vec3 normal=cross(dFdx(vDelta),dFdy(vDelta));
  float cosRay=dot(normal,vDelta)*inversesqrt(max(1.e-15,dot(normal,normal)*dot(vDelta,vDelta)));
  // At a fold, a single pixel can span many kilometres of arc.
  // Limit the path gain there so a subpixel sheet cannot form a spike.
  float line=1.-.85*smoothstep(.00091,.0043,abs(dx.x)+abs(dy.x));
  if(vLight.x<.000014)discard;
  float through=.762*inversesqrt(.16+cosRay*cosRay);
  vec3 eye=uEye*vec3(1.,1.,1.00336409);
  // Minimum height along the segment to the emitting point. For rays
  // grazing the limb, sample the clear-air table at the far boundary.
  vec3 closest=eye+vDelta*clamp(-dot(eye,vDelta)/dot(vDelta,vDelta),0.,1.);
  float alt=length(closest)-R;
  if(alt<=0.)discard;
  vec3 transmission=vec3(1.);
  if(alt<112.){
    float mu=-sqrt((112.-alt)*(2.*R+112.+alt))/(R+112.);
    transmission=sunlightAt(airUV(112.,mu),haze);
  }
  vec2 phase=vec2(2.,.001);
  vec3 arc=textureGrad(uNoise,vec2(a*2.+sid,.8+sid+.001*t)+scroll*2.,dx*phase,dy*phase).rgb;
  // Longer-lived red oxygen blends across the finer green rays.
  float oxygen=(h-231.-22.*(arc.r-.5))/60.;
  float red=exp(-.5*oxygen*oxygen)*(1.-smoothstep(.73,1.,t));
  vec3 upper=vec3(.96,.077,.194)*red*(.019+.103*vLight.z)*(.19+1.05*arc.r);
  float brightness=line*vLight.x*vLight.w*through*(.2+1.73*arc.r);
  vec3 color=upper*(.221+.036*arc.g);
  if(h<206.){
    vec2 body=vec2(9.,.027);
    vec2 detail=vec2(31.,.011);
    vec3 streaks=textureGrad(uNoise,vec2(a*9.+sid,.68+sid+.027*t)+scroll*5.,dx*body,dy*body).rgb;
    vec3 fine=textureGrad(uNoise,vec2(a*31.+sid,.04+sid+.011*t)+scroll*9.,dx*detail,dy*detail).rgb;
    float strand=smoothstep(.247,.88,.654*streaks.g+.244*streaks.b+.34*fine.b);
    float rays=.17+.33*streaks.r+.219*fine.b+1.96*strand*strand;
    // Steep lower edge with a longer falloff toward the top of the curtain.
    float peak=greenHeight+8.*(arc.g-.5)-5.*(vLight.z-.4);
    float profile=(h-peak)*.115;
    float green=smoothstep(.005,.042,t)*exp(1.-profile-exp(-profile));
    float blue=exp(-.42*profile*profile);
    float edge=smoothstep(.0,.013,t)*(1.-smoothstep(99.,109.,h));
    vec3 core=vec3(.212,1.,.3)*green+vec3(.031,.012,.198)*blue*smoothstep(.0,.04,t);
    core+=vec3(.51,.064,.33)*edge*(.22*vLight.z);
    float tail=smoothstep(110.,127.,h)*(1.-smoothstep(135.,202.,h));
    core+=vec3(.27,1.,.684)*tail*(.023+.126*strand*strand);
    color+=core*(.029+.343*rays);
  }
  gl_FragColor=vec4(brightness*transmission*color,0.);
}
