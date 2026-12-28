// The WORF port sits at nadir. Sample the same live planet as the other
// optical surfaces, accounting for the dark barrel between the panes.
uniform vec4 uLabBore;    // debris pane centre in station space, clear radius
uniform vec4 uLabPower;   // light returned through the bore, closure

vec3 labGlass(vec3 n,vec3 offset,float rough){
  vec3 eye=transformDirectionByInverseViewMatrix(normalize(vViewPosition),viewMatrix);
  // Apparent lateral displacement through air and fused silica (n=1.46).
  // A reflected path has to clear the seal on its way back out as well.
  float mu=max(.025,-eye.y);
  vec2 glass=eye.xz*inversesqrt(1.46*1.46-1.+mu*mu);
  vec2 shift=eye.xz*(.061/mu)+.080*glass;
  float radius=uLabBore.w;
  float inner=1.-smoothstep(radius-.006,radius+.001,length(offset.xz-shift));
  float rear=1.-smoothstep(radius-.006,radius+.001,length(offset.xz-2.*shift));
  vec3 faces=vec3(.86,1.,1.06)+inner*vec3(.47,.86,.81)+rear*vec3(.56,.83,.79);
  vec3 reflected=min(vec3(.81),earthFresnel(n)*faces);
  return earthRadiance(n,rough)*reflected;
}

// When seated, the underside of the blanket faces the cabin through
// the pane. The exterior environment map cannot illuminate this cavity.
vec3 labLining(vec3 n,vec3 face,vec3 offset,vec3 albedo,vec3 outside){
  float gap=max(0.,-offset.y);
  float limit=uLabBore.w;
  float r=length(offset.xz);
  float view=1.-smoothstep(limit-.067,limit+.06+gap*.26,r);
  float facing=smoothstep(.1,.64,transformDirectionByInverseViewMatrix(face,viewMatrix).y);
  float inner=facing*smoothstep(.008,.026,gap)*smoothstep(.45,.92,uLabPower.w);
  float seal=inner*(1.-smoothstep(.052,.19,gap))*(1.-smoothstep(limit+.045,limit+.092,r));
  vec3 toPort=normalize(vec3(-offset.x,.29,-offset.z));
  float cosine=max(0.,dot(transformDirectionByInverseViewMatrix(n,viewMatrix),toPort));
  vec3 cabin=albedo*uLabPower.rgb*(inner*view*cosine/(1.+gap*gap*22.));
  return outside*(1.-seal)+cabin;
}
