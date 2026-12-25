import {cabinTexture} from '../render/cabin-texture'
import {
  DataTexture,RepeatWrapping,type MeshStandardMaterial,type Texture,
} from 'three'
import {catchlightCount,emitterUniforms,type EyeLights} from '../render/eye-lights'

const neutral=new DataTexture(new Uint8Array([128,128,128,127]),1,1)
neutral.needsUpdate=true
const detail={value:neutral as Texture}
let requested=false

// The detail tile has no baked skin colour. It stores relative height,
// local pigment variation, the oil film and sparse follicles.
function load(){
  if(requested||typeof document==='undefined')return
  requested=true
  void cabinTexture('./models/crew/skin.webp',true).then(texture=>{
    texture.wrapS=texture.wrapT=RepeatWrapping
    texture.anisotropy=4
    texture.needsUpdate=true
    detail.value=texture
  },()=>{requested=false})
}

const common=`
  varying vec3 vSkinPoint,vSkinWeights;
  varying vec4 vTissue,vScatter,vLocalBlock;
`
const vertex=`
  #include <project_vertex>
  vSkinPoint=position*17.4;
  vSkinWeights=pow(abs(normal),vec3(5.));
  vTissue=_dermis;
  vec3 blockAxis=normalMatrix*mat3(skinMatrix)*_local.xyz;
  vLocalBlock=vec4(blockAxis*(length(_local.xyz)/max(.000001,length(blockAxis))),_local.w);
  vScatter=vec4(normalize(normalMatrix*mat3(skinMatrix)*_scatter.xyz),_scatter.w);
`
const body=`
  #include <color_fragment>
  vec3 proportions=vSkinWeights/max(dot(vSkinWeights,vec3(1.)),.0001);
  vec4 coat=texture2D(uSkinTile,vSkinPoint.zy)*proportions.x
      +texture2D(uSkinTile,vSkinPoint.xz)*proportions.y
      +texture2D(uSkinTile,vSkinPoint.xy)*proportions.z;
  coat-=vec4(128.,128.,128.,127.)/255.;
  float whisker=vTissue.y*max(0.,2.*coat.w);
  float oil=clamp(vTissue.x+.82*coat.b,0.,1.);
  float relief=coat.r*(1.-.47*vTissue.z)*mix(.85,1.13,vTissue.w);
  diffuseColor.rgb*=1.+coat.g*vec3(.525,.631,.671);
  diffuseColor.rgb*=1.-whisker*vec3(.75,.722,.663);
  diffuseColor.rgb*=1.+vScatter.w*vec3(.074,-.029,-.017);
`

const perturb=`
  #include <normal_fragment_maps>
  // Convert micron-scale height variation into a surface gradient.
  // Sampling in the rest pose keeps the film attached during a blink
  // or wrist rotation. Derivatives are taken after deformation.
  vec3 dx=-dFdx(vViewPosition),dy=-dFdy(vViewPosition);
  vec3 axisU=cross(dy,normal),axisV=cross(normal,dx);
  float area=dot(dx,axisU);
  float h=.000086*relief-.000019*whisker;
  vec3 slope=sign(area)*(axisU*dFdx(h)+axisV*dFdy(h))/max(abs(area),1.e-12);
  normal=normalize(normal-slope*min(1.,.285/max(.0001,length(slope))));
  roughnessFactor=clamp(.626-.277*oil+.063*abs(coat.g)+.119*whisker,.29,.75);
`

const specular=`
  #include <lights_physical_fragment>
  material.specularColor=vec3(.024+.009*oil);
  material.specularColorBlended=material.specularColor;
  material.specularF90=.456+.173*oil;
`

// Convolve the visible fixture footprint with a narrow distribution of
// slopes in the surface film. The broad, rough response still comes from
// the underlying skin. Keep the solid angle in the convolution so a tiny
// distant LCD cannot light up the face like a nearby overhead diffuser.
const gloss=emitterUniforms+`
vec3 surfaceFilm(vec3 N,vec3 V,float moisture){
  vec3 R=reflect(-V,N)*mat3(viewMatrix);
  vec3 n=N*mat3(viewMatrix);
  vec3 sum=vec3(0.);
  float rough=mix(.254,.122,moisture);
  vec3 footprint=min(fwidth(R),vec3(.36));
  float variance=rough*rough+.067*dot(footprint,footprint);
  for(int i=0;i<${catchlightCount};i++){
    if(i>=uCatchCount)break;
    vec3 L=uCatchAt[i].xyz;
    float facing=dot(n,L);
    float front=dot(R,L);
    if(front<.33||facing<-.1)continue;
    vec2 size=vec2(uCatchX[i].w,uCatchY[i].w);
    vec2 q=vec2(dot(R,uCatchX[i].xyz),dot(R,uCatchY[i].xyz));
    vec2 var2=variance+size*size*.343;
    float mass=.63662*size.x*size.y*inversesqrt(var2.x*var2.y);
    float lobe=exp(-.5*dot(q,q/var2));
    sum+=uCatchColor[i]*min(1.,mass*lobe)*smoothstep(-.1,.31,facing);
  }
  float fresnel=.026+.66*pow(1.-max(dot(V,N),0.),5.);
  return sum*fresnel;
}
`

export function tissue(material:MeshStandardMaterial,lights:EyeLights){
  load()
  const prior=material.customProgramCacheKey()
  const setup=material.onBeforeCompile.bind(material)
  material.customProgramCacheKey=()=>prior+' tissue'
  material.onBeforeCompile=(shader,renderer)=>{
    setup(shader,renderer)
    shader.uniforms.uSkinTile=detail
    Object.assign(shader.uniforms,lights.uniforms)
    shader.vertexShader=common+'attribute vec4 _dermis,_scatter,_local;\n'+shader.vertexShader
      .replace('#include <project_vertex>',vertex)
    shader.fragmentShader=common+gloss+'uniform sampler2D uSkinTile;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',body)
      .replace('#include <normal_fragment_maps>',perturb)
      .replace('#include <lights_physical_fragment>',specular)
      .replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        // Grazing highlights are masked by adjacent pores, stubble and
        // folds. The PMREM cannot resolve the opposing side of a crease.
        float cavity=1.-.88*clamp(vLocalBlock.w*1.74,0.,1.);
        float velvet=pow(1.-clamp(dot(geometryViewDir,normal),0.,1.),2.);
        reflectedLight.indirectSpecular*=cavity*(1.-velvet*.78);
        float amount=(.154+.294*oil+.081*vTissue.z)*vTissue.w;
        vec3 film=surfaceFilm(normal,geometryViewDir,oil);
        if(uCatchCount>0)reflectedLight.directSpecular=mix(reflectedLight.directSpecular,film,amount);
        reflectedLight.directSpecular*=mix(.19,1.,cavity)*(1.-velvet*.451);
      `)
  }
}
