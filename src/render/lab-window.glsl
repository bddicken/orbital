// Project onto the plane of the glass. The WORF port looks down and
// the two Kibo windows look out across the exposed facility.
uniform vec4 uLabBore;    // debris pane centre in station space, clear radius
uniform vec3 uLabNormal;
uniform vec4 uLabPower;   // light returned through the bore, closure
uniform vec4 uLabUp;      // cabin up in station space, pane index
uniform vec4 uThrough;    // cabin output at exterior exposure, stack depth

vec3 labGlass(vec3 n,vec3 offset,float rough){
  vec3 eye=transformDirectionByInverseViewMatrix(normalize(vViewPosition),viewMatrix);
  // Apparent lateral displacement through air and fused silica (n=1.46).
  // A reflected path has to clear the seal on its way back out as well.
  float mu=max(.025,dot(eye,uLabNormal));
  vec3 across=eye-uLabNormal*mu;
  vec3 radial=offset-uLabNormal*dot(offset,uLabNormal);
  vec3 glass=across*inversesqrt(1.46*1.46-1.+mu*mu);
  vec3 shift=across*(.061/mu)+.080*glass;
  float radius=uLabBore.w;
  float inner=1.-smoothstep(radius-.006,radius+.001,length(radial-shift));
  float rear=1.-smoothstep(radius-.006,radius+.001,length(radial-2.*shift));
  vec3 faces=vec3(.86,1.,1.06)+inner*vec3(.47,.86,.81)+rear*vec3(.56,.83,.79);
  vec3 reflected=min(vec3(.81),earthFresnel(n)*faces);
  vec3 result=earthRadiance(n,rough)*reflected;
  if(textureSize(uPanelImages,0).x>1&&dot(eye,uLabNormal)>0.){
    // Look through the pressure stack along the refracted path. The
    // two axes are those of the inward-looking capture at this pane.
    vec3 up=uLabUp.xyz,right=cross(uLabNormal,up);
    vec3 origin=radial-shift*(uThrough.w/.141);
    vec2 at=vec2(dot(origin,right),dot(origin,up));
    vec3 dir=vec3(-dot(eye,right),-dot(eye,up),mu);
    float aperture=1.-smoothstep(radius-.004,radius+.002,length(at));
    vec3 cabin=portLight(at,dir,uLabUp.w);
    result+=uThrough.rgb*cabin*(1.-reflected)*vec3(.74,.86,.85)*aperture;
  }
  return result;
}

// When seated, the underside of the blanket faces the cabin through
// the pane. The exterior environment map cannot illuminate this cavity.
vec3 labLining(vec3 n,vec3 face,vec3 offset,vec3 albedo,vec3 outside){
  float gap=max(0.,dot(offset,uLabNormal));
  vec3 radial=offset-gap*uLabNormal;
  float limit=uLabBore.w;
  float r=length(radial);
  float view=1.-smoothstep(limit-.067,limit+.06+gap*.26,r);
  float facing=smoothstep(.1,.64,-dot(transformDirectionByInverseViewMatrix(face,viewMatrix),uLabNormal));
  float inner=facing*smoothstep(.008,.026,gap)*smoothstep(.45,.92,uLabPower.w);
  float seal=inner*(1.-smoothstep(.052,.19,gap))*(1.-smoothstep(limit+.045,limit+.092,r));
  vec3 toPort=normalize(-radial-.29*uLabNormal);
  float cosine=max(0.,dot(transformDirectionByInverseViewMatrix(n,viewMatrix),toPort));
  vec3 cabin=albedo*uLabPower.rgb*(inner*view*cosine/(1.+gap*gap*22.));
  return outside*(1.-seal)+cabin;
}
