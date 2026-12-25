uniform samplerCube uLocalScene;
uniform sampler2D uOrbitalDisc;
uniform float uVisorGain;

// The probe is centred on the pressure bubble. It holds scene-linear
// radiance and coverage, with unoccupied pixels open to the sky. The
// Earth is sampled at the actual reflected direction, so its limb is
// continuous between cube faces even when the wearer rotates.
vec3 reflectedVisor(vec3 n,vec3 highlights){
  vec3 eye=normalize(vViewPosition);
  vec3 viewRay=reflect(-eye,n);
  vec3 dir=transformDirectionByInverseViewMatrix(viewRay,viewMatrix);
  // A single pixel near the rim can span several degrees of reflected
  // scene. Filter coverage and linear radiance with the same footprint.
  vec4 station=textureCube(uLocalScene,dir,-.36);
  vec2 p=.5+dir.xz/(1.292*sqrt(max(.02,2.-2.*dir.y)));
  vec3 planet=texture2D(uOrbitalDisc,clamp(p,.0,1.)).rgb;
  planet=planet*planet/.48*(1.-smoothstep(-.32,-.176,dir.y));
  vec3 reflected=station.rgb+(1.-station.a)*planet*uVisorGain;

  // The warm metallic film is behind a clear cover. Their reflections
  // separate slightly off-axis and the clear interface takes over at
  // grazing incidence. Both layers see the same moving surroundings.
  float mu=clamp(dot(eye,n),0.,1.);
  float clear=.052+.948*pow(1.-mu,5.);
  vec3 film=mix(vec3(.758,.451,.493),vec3(.932,.644,.345),smoothstep(.31,.96,mu));
  vec3 backcoat=vec3(.008,.005,.009)*min(1.,uVisorGain*.72);
  vec3 axis=transformDirectionByInverseViewMatrix(n,viewMatrix);
  vec4 cover=textureCube(uLocalScene,dir+.019*axis,.6);
  vec3 front=cover.rgb+(1.-cover.a)*planet*uVisorGain;
  vec3 base=(reflected*film+backcoat)*(1.-clear);
  return base+clear*front+min(vec3(34.),highlights)*mix(film,vec3(1.),.37);
}
