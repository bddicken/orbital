import type {MeshStandardMaterial} from 'three'
import {emitterUniforms,type EyeLights} from '../render/eye-lights'

const declarations='varying vec4 vFiber;\n'
const grainMap=`
  // RG stores the doubled angle. Linear texture filtering can then
  // average the grain even when neighbouring directions are reversed.
  #ifdef USE_NORMALMAP_TANGENTSPACE
    vec3 lock=texture2D(normalMap,vNormalMapUv).rgb;
    vec2 direction=lock.rg-vec2(.502);
    float angle=.5*atan(direction.y,direction.x+1.e-7);
    vec3 warp=cos(angle)*tbn[0]+sin(angle)*tbn[1];
    float coherence=smoothstep(.026,.34,length(direction));
    float side=dot(warp,fiberAxis)<0.?-1.:1.;
    fiberAxis=normalize(fiberAxis*(1.-.936*coherence)+side*warp*coherence);
    sheen*=mix(.29,1.21,lock.b)*(.54+.46*coherence);
  #endif
`
const gloss=`
  // Two displaced longitudinal lobes from the same source. Integrate
  // each light's angular width along the fibre before normalising it so
  // broad panels have a wider, softer highlight than compact work lights.
  float highlight(float h,float variance){
    return inversesqrt(variance)*exp(-.5*h*h/variance);
  }
  vec3 hairGloss(vec3 N,vec3 T,vec3 V,vec3 color){
    vec3 shine=vec3(0.);
    float angle=1.-clamp(dot(V,N),0.,1.);
    vec3 dye=sqrt(max(vec3(0.),color)*15.5);
    for(int i=0;i<10;i++){
      if(i>=uCatchCount)break;
      vec3 L=uCatchAt[i].xyz;
      float face=dot(L,N);
      if(face<-.31)continue;
      vec3 H=normalize(L+V);
      vec4 x=uCatchX[i],y=uCatchY[i];
      float a=x.w*dot(T,x.xyz),b=y.w*dot(T,y.xyz);
      float variance=(a*a+b*b)*.105;
      float theta=dot(T,H),lift=max(.12,dot(N,H));
      float original=highlight(theta-.069*lift,.0081+variance);
      float warm=highlight(theta+.148*lift,.0229+variance);
      vec3 lobes=vec3(original*(.0051+.0033*angle*angle))+dye*(warm*.0074);
      float area=4.*x.w*y.w;
      shine+=uCatchColor[i]*lobes*(area*smoothstep(-.31,.57,face));
    }
    // Dense fibres mask the sheen of adjacent locks. Brown absorption
    // persists across the broad lobe, particularly under a nearby SSLA.
    return .774*shine/(1.+shine*1.29);
  }
`

export function hair(material:MeshStandardMaterial,lights:EyeLights){
  const prior=material.customProgramCacheKey()
  const before=material.onBeforeCompile.bind(material)
  const strands=material.name!=='hair'
  if(material.normalMap)material.normalMap.anisotropy=4
  material.customProgramCacheKey=()=>prior+(strands?' wisps':' hair')
  material.onBeforeCompile=(shader,renderer)=>{
    before(shader,renderer)
    Object.assign(shader.uniforms,lights.uniforms)
    shader.vertexShader=declarations+'attribute vec4 _fiber;\n'+shader.vertexShader
      .replace('#include <project_vertex>',`
        #include <project_vertex>
        vec3 grain=mat3(modelViewMatrix)*mat3(skinMatrix)*_fiber.xyz;
        vFiber=vec4(normalize(grain),_fiber.w);
      `)
    shader.fragmentShader=declarations+emitterUniforms+gloss+shader.fragmentShader
      .replace('#include <normal_fragment_maps>',`
        vec3 fiberAxis=normalize(vFiber.xyz);
        float sheen=vFiber.w;
        ${strands?'normal*=faceDirection;':grainMap}
      `)
      .replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        // Dampen the isotropic dielectric response of the underlying
        // shell. Keep a small broad reflection of the rest of the room.
        reflectedLight.directSpecular*=.119;
        reflectedLight.indirectSpecular*=.122;
        vec3 N=normal*mat3(viewMatrix);
        vec3 T=fiberAxis*mat3(viewMatrix);
        vec3 V=normalize(vViewPosition)*mat3(viewMatrix);
        reflectedLight.directSpecular+=sheen*hairGloss(N,T,V,diffuseColor.rgb);
      `)
  }
}

