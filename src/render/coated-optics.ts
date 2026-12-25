import type {MeshStandardMaterial} from 'three'

// Approximate a broad-band camera coating by a single dielectric film
// on crown glass. Evaluate both polarizations at three wavelengths. The
// surface is a shell in front of the physical stops, baffles and iris.
const film=`
  vec3 layerReflectance(float a,float b,vec3 phase){
    float product=a*b;
    vec3 crossTerm=2.*product*phase;
    return (a*a+b*b+crossTerm)/(1.+product*product+crossTerm);
  }
  vec3 lensFresnel(float c0){
    const float nf=1.38,ng=1.61,thickness=105.;
    float s2=1.-c0*c0;
    float cf=sqrt(1.-s2/(nf*nf)), cg=sqrt(1.-s2/(ng*ng));
    vec3 phase=cos((12.5663706*nf*thickness*cf)/vec3(625.,535.,455.));
    float s01=(c0-nf*cf)/(c0+nf*cf);
    float s12=(nf*cf-ng*cg)/(nf*cf+ng*cg);
    float p01=(nf*c0-cf)/(nf*c0+cf);
    float p12=(ng*cf-nf*cg)/(ng*cf+nf*cg);
    return .5*(layerReflectance(s01,s12,phase)+layerReflectance(p01,p12,phase));
  }
`

export function coatedOptics(mat:MeshStandardMaterial){
  const prior=mat.onBeforeCompile.bind(mat),key=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>key+' coated optics'
  mat.onBeforeCompile=(shader,renderer)=>{
    prior(shader,renderer)
    shader.fragmentShader=film+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 fresnel=lensFresnel(clamp(dot(normal,geometryViewDir),0.,1.));
      float loss=max(fresnel.r,max(fresnel.g,fresnel.b));
      diffuseColor.a=.028+.972*loss;
      // Convert from reflected radiance to the source RGB expected by
      // the normal, unpremultiplied alpha blend used on these shells.
      outgoingLight*=fresnel/diffuseColor.a;
      #include <opaque_fragment>
    `)
  }
}

