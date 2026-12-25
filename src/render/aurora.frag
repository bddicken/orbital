uniform sampler2D uNoise;
uniform float uClock;
varying vec4 vLight;
varying vec3 vCoords;
void main(){
  float t=vLight.y;
  float a=vCoords.x;
  float sid=vCoords.y;
  float h=vCoords.z;
  if(vLight.x<.000014)discard;
  vec2 scroll=vec2(uClock,-uClock);
  vec3 streaks=texture2D(uNoise,vec2(a*9.+sid,.68+sid+.027*t)+scroll*5.).rgb;
  vec3 fine=texture2D(uNoise,vec2(a*31.+sid,.04+sid+.011*t)+scroll*9.).rgb;
  float strand=smoothstep(.247,.88,.654*streaks.g+.244*streaks.b+.34*fine.b);
  float rays=.17+.33*streaks.r+.219*fine.b+2.04*strand*strand;
  float glow=smoothstep(.0,.062,t)*exp(-11.3*t);
  float core=exp(-pow(abs(t-.066)*23.,2.));
  float red=smoothstep(145.,226.,h)*exp(-max(0.,h-228.)/64.)*(1.-smoothstep(.66,1.,t));
  float nitrogen=smoothstep(.0,.023,t)*(1.-smoothstep(.025,.078,t));
  vec3 lower=vec3(.197,1.,.33)*(.521*core+.66*glow);
  vec3 upper=vec3(.651,.061,.339)*red*(.064+.163*vLight.z);
  vec3 edge=vec3(.45,.063,.339)*nitrogen*.124*vLight.z;
  float brightness=vLight.x*vLight.w*(.034+.31*rays);
  gl_FragColor=vec4(brightness*(lower+upper+edge),1.);
}
