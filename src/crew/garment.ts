import {cabinTexture} from '../render/cabin-texture'
import {stageTexture} from '../render/staged-upload'
import {DataTexture,RepeatWrapping,type MeshStandardMaterial,type Texture} from 'three'

const flat=new DataTexture(new Uint8Array([128,128,128,255]),1,1)
flat.needsUpdate=true
const samples=new Map<string,{value:Texture}>()
function textile(id:string){
  const known=samples.get(id)
  if(known)return known
  const tile={value:flat as Texture}
  if(typeof document==='undefined')return tile
  samples.set(id,tile)
  void cabinTexture('./models/crew/'+id+'.webp',true).then(async t=>{
    t.wrapS=t.wrapT=RepeatWrapping
    t.anisotropy=8
    t.needsUpdate=true
    // The crew may already be on screen. Swap the weave in once resident.
    await stageTexture(t)
    tile.value=t
  },()=>samples.delete(id))
  return tile
}

// The large normal map describes the cut, seams and puckering of the
// garment. Add the yarn slopes in the same tangent basis. Filtering both
// slopes and occlusion together keeps the weave quiet at a distance.
const finish=`
  #include <normal_fragment_maps>
  #ifdef USE_NORMALMAP_TANGENTSPACE
    vec3 lay=texture2D(uThread,vNormalMapUv*uRepeat).rgb-128./255.;
    normal=normalize(normal+tbn*vec3(lay.xy*.61,0.));
    diffuseColor.rgb*=1.+lay.z*.893;
    roughnessFactor=clamp(roughnessFactor-.36*lay.z,.696,.965);
  #endif
  // A triangle in a compressed underarm fold can turn through the cloth
  // while the interpolated vertex normals still face the camera. Three
  // reverses the latter on back faces. Restore the visible side before
  // computing Fresnel, otherwise the entire fold reflects at grazing.
  #ifdef DOUBLE_SIDED
    if(!gl_FrontFacing&&dot(vViewPosition,normal)<0.)normal=-normal;
  #endif
`
const fuzz=`
  #include <aomap_fragment>
  // The fibres scatter some of the incident light back out at grazing
  // angles. Scale by the local bounced field so the edge stays dark in
  // shadow and changes colour with the fixtures illuminating this panel.
  float fibreFacing=saturate(dot(geometryViewDir,normal));
  float nap=pow(1.-fibreFacing,2.42);
  float mask=.37+.63*smoothstep(.012,.262,fibreFacing);
  reflectedLight.directSpecular*=mask;
  reflectedLight.indirectSpecular*=mask;
  vec3 dyed=max(diffuseColor.rgb,vec3(.016));
  vec3 scattered=reflectedLight.indirectDiffuse*inversesqrt(dyed);
  reflectedLight.indirectDiffuse*=1.-.069*nap;
  reflectedLight.indirectSpecular+=scattered*nap*.144;
`

export function garment(material:MeshStandardMaterial){
  const prior=material.customProgramCacheKey()
  const apply=material.onBeforeCompile.bind(material)
  const knit=material.name==='polo'
  const tile=textile(knit?'pique':'ripstop')
  // Median metric length per UV unit, measured on the unposed pieces.
  const repeat=(knit?1.16:1.20)/.0792
  material.customProgramCacheKey=()=>prior+' clothing'
  material.onBeforeCompile=(shader,renderer)=>{
    apply(shader,renderer)
    shader.uniforms.uThread=tile
    shader.uniforms.uRepeat={value:repeat}
    shader.fragmentShader='uniform sampler2D uThread;uniform float uRepeat;\n'+shader.fragmentShader
      .replace('#include <normal_fragment_maps>',finish)
      .replace('#include <aomap_fragment>',fuzz)
  }
}
