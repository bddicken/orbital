varying vec3 vPanePosition;
varying vec3 vFacing;
uniform vec3 uOrigin;
uniform vec3 uSun;
uniform vec3 uLight;
uniform float uCabinLux;
uniform float uTransmission[7];
uniform samplerCube uInside;
uniform sampler2D uFilm;

vec3 toCupola(vec3 p){return vec3(-p.z,p.x,-p.y);}
vec3 toWorld(vec3 v){return vec3(v.y,-v.z,-v.x);}

// Reproject a cubemap close to the observer. The two radii account
// for the dark ring around the Cupola and the wider node behind it.
vec3 parallax(vec3 start,vec3 dir){
  float r2=dot(start.xy,start.xy);
  float k=dot(start.xy,dir.xy);
  float a=max(.0001,dot(dir.xy,dir.xy));
  float side=(-k+sqrt(max(.0001,k*k+a*(.72*.72-r2))))/a;
  float hatch=(-.61-start.z)/min(-.001,dir.z);
  float farWall=min((-3.92-start.z)/min(-.001,dir.z),
    (-k+sqrt(max(.0001,k*k+a*(1.42*1.42-r2))))/a);
  float throat=(1.-smoothstep(.47,.696,length(start.xy+hatch*dir.xy)))*step(-.03,-dir.z);
  return toWorld(start+dir*mix(side,farWall,throat)+vec3(0.,0.,.112));
}

void main(){
  vec3 n=normalize(vFacing);
  vec3 look=normalize(vPanePosition-cameraPosition);
  vec3 p=toCupola(vPanePosition-uOrigin);
  vec3 facing=toCupola(n);
  bool top=abs(facing.z)>.94;
  vec3 right=top?vec3(1.,0.,0.):normalize(vec3(facing.y,-facing.x,0.));
  vec3 up=cross(right,facing);
  vec2 xy=vec2(dot(right,p),dot(up,p));
  int index=top?6:int(mod(floor(atan(-facing.y,-facing.x)*.95492966+.5)+6.,6.));
  vec2 st=.5+xy*(top?1.101:1.23)+vec2(.014,.027)*sin(float(index)*vec2(.75,1.96));
  vec3 surface=texture2D(uFilm,st).rgb;
  float film=surface.r;
  float dust=surface.g;
  vec3 polish=right*(surface.b-.5)+up*(texture2D(uFilm,st.yx).b-.5);
  vec3 reflected=toCupola(reflect(look,n))+.005*polish;
  float mu=clamp(abs(dot(look,n)),0.,1.);
  float edge=pow(1.-mu,4.7);
  float exposed=uTransmission[index];

  // First and second reflections separate as the line of sight tilts
  // away from normal incidence. At the centre they coincide.
  vec3 escape=reflect(toCupola(look),facing);
  vec3 ghost=p+.064*(escape-facing*dot(escape,facing));
  vec3 reflection=textureCube(uInside,parallax(p,reflected)).rgb;
  vec3 second=textureCube(uInside,parallax(ghost,reflected)).rgb;
  vec3 scatter=reflection*vec3(.785,.818,.848)+second*vec3(.236,.213,.226);
  float f=.049+.558*edge;
  // Tiny surface imperfections catch light near the solar direction.
  // Keep this restrained so the view through the centre stays clear.
  float alignment=max(0.,dot(look,uSun));
  vec3 glint=uLight*exposed*(.10*pow(alignment,8.)+1.35*pow(alignment,143.));
  float falloff=length(xy*(top?vec2(2.84):vec2(3.9,4.9)));
  float wipe=smoothstep(.48,1.05,falloff);
  float grime=film*(.16+.32*wipe)+2.2*dust;
  vec3 haze=glint*grime+uCabinLux*(.027+.18*dust+.027*grime)*vec3(.73,.93,1.);
  vec3 radiance=mix(scatter,haze,.124+.21*wipe+.53*dust);
  radiance+=glint*grime;
  float coverage=min(.86,f+.013*wipe*film+.28*dust+.18*length(glint)*grime);
  gl_FragColor=vec4(max(radiance,vec3(0.)),coverage);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
