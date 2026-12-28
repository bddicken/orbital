import {cabinTexture} from './cabin-texture'
import {wovenSurface} from './flight-fabric'
import {
  RepeatWrapping,type MeshStandardMaterial,type Texture,
} from 'three'

const maps=['coat','alloy','weave','wear','folds','polymer','stipple'] as const
type Field=typeof maps[number]
export type CabinMaterials=Partial<Record<Field,Texture>>
export async function cabinMaterials(limited:boolean){
  const result:CabinMaterials={}
  await Promise.all(maps.map(async key=>{
    if(limited&&key!=='folds')return
    try{
      const data=await cabinTexture('./interior/surfaces/'+key+(limited?'-small':'')+'.webp')
      data.wrapS=data.wrapT=RepeatWrapping
      data.anisotropy=limited?2:8
      data.flipY=false
      result[key]=data
    }catch{
      // Keep the base BRDF if a detail texture is unavailable.
    }
  }))
  return result
}

// No shared UV layout is required. The location and surface gradient
// are in the rest frame of the part. Filtering the signed derivatives
// of the scanned relief avoids glitter as the weave becomes subpixel.
const varying=`
  varying vec3 vSurface;
  varying vec3 vFaces;
`
const definitions=`
  uniform sampler2D uGrain;
  uniform sampler2D uFinish;
  uniform mat3 normalMatrix;
  vec3 unpackSurface(vec3 t){
    return vec3((t.rb-t.gg)*5.544,(dot(t,vec3(.299,.587,.114))-.5)*9.107);
  }
  vec3 cabinData(sampler2D field,vec2 coord){
    return unpackSurface(texture2D(field,coord).rgb);
  }
  // A face aligned with a panel needs just one projection. Evaluate
  // the gradients for the whole quad before any pixels branch, so
  // the texture filter still sees the footprint at bevels and seams.
  vec4 cabinTexture(sampler2D field,vec3 uv,vec3 w){
    vec3 sx=dFdx(uv),sy=dFdy(uv);
    // Offset each plane in depth so successive drawer fronts,
    // label frames and recessed faces don't share a scratch.
    const vec2 v=vec2(.122,-.326),u=vec2(-.228,.164),t=vec2(.256,.188);
    vec4 value=vec4(0.);
    if(w.x>0.){
      vec3 x=unpackSurface(textureGrad(field,uv.yz+uv.x*v,sx.yz+sx.x*v,sy.yz+sy.x*v).rgb);
      value+=w.x*vec4(0.,x.xy,x.z);
    }
    if(w.y>0.){
      vec3 y=unpackSurface(textureGrad(field,uv.zx+uv.y*u,sx.zx+sx.y*u,sy.zx+sy.y*u).rgb);
      value+=w.y*vec4(y.y,0.,y.x,y.z);
    }
    if(w.z>0.){
      vec3 z=unpackSurface(textureGrad(field,uv.xy+uv.z*t,sx.xy+sx.z*t,sy.xy+sy.z*t).rgb);
      value+=w.z*vec4(z.xy,0.,z.z);
    }
    return value;
  }
`
const prepare=`
  vec3 w=vFaces*vFaces;
  w*=w;
  w/=max(.000001,w.x+w.y+w.z);
`
const perturb=`
  // The object is a dequantised mesh, so remove the common scale from
  // the normal matrix before transporting the surface gradient.
  vec3 shift=(normalMatrix*relief)*(faceDirection/max(.000001,length(normalMatrix[0])));
  normal=normalize(normal+shift-dot(normal,shift)*normal);
`
const coating=`
  vec4 base=cabinTexture(uFinish,vSurface*1.329,w);
  vec4 cells=cabinTexture(uGrain,vSurface*6.42,w);
  vec3 relief=cells.xyz*.024+base.xyz*.012;
  float rubbed=clamp(base.w,-2.,2.);
  // A scuff first breaks the paint's specular finish. Only the deeper
  // marks and tiny pits appreciably change the pigment underneath.
  float pits=max(-cells.w-1.11,0.);
  diffuseColor.rgb*=clamp(.989+.014*rubbed+.014*cells.w-.042*pits,.786,1.062);
  roughnessFactor=clamp(.354-.063*rubbed+.036*cells.w+.091*pits,.238,.74);
`
const aluminum=`
  vec4 base=cabinTexture(uFinish,vSurface*1.97,w);
  vec4 grain=cabinTexture(uGrain,vSurface*5.77,w);
  vec3 relief=base.xyz*.012+grain.xyz*.029;
  float polish=clamp(.84*base.w+.68*grain.w,-2.,1.86);
  diffuseColor.rgb*=clamp(.973+.021*base.w+.031*grain.w,.762,1.116);
  roughnessFactor=clamp(.343-.068*polish,.214,.598);
`
// A dyed oxide is an optically different surface from bright machined
// metal. Its outer dielectric layer also scatters some reflected light
// in the shadows, especially at low grazing angles.
const anodized=`
  vec4 wear=cabinTexture(uFinish,vSurface*2.12,w);
  vec4 textureGrain=cabinTexture(uGrain,vSurface*3.68,w);
  vec3 relief=wear.xyz*.0074+textureGrain.xyz*.019;
  diffuseColor.rgb*=clamp(1.+.049*wear.w+.032*textureGrain.w,.71,1.34);
  roughnessFactor=clamp(.349-.056*wear.w-.036*textureGrain.w,.195,.563);
`
const elastomer=`
  vec4 cells=cabinTexture(uFinish,vSurface*5.13,w);
  vec3 relief=cells.xyz*.049;
  diffuseColor.rgb*=clamp(.925+.062*cells.w,.713,1.17);
  roughnessFactor=clamp(.734-.079*cells.w,.439,.954);
`

const enclosure=`
  vec4 tooth=cabinTexture(uFinish,vSurface*4.39,w);
  vec4 marks=cabinTexture(uGrain,vSurface*2.18,w);
  vec3 relief=tooth.xyz*.043+marks.xyz*.0043;
  float wear=clamp(.77*marks.w-.25*tooth.w,-2.,2.);
  float casing=dot(diffuseColor.rgb,vec3(.299,.587,.114));
  diffuseColor.rgb*=clamp(.993+.021*tooth.w+.028*wear,.852,1.107);
  roughnessFactor=clamp(.394+.071*tooth.w-.047*wear+.078*casing,.267,.684);
`
const stippled=`
  vec4 cells=cabinTexture(uFinish,vSurface*5.01,w);
  vec4 satin=cabinTexture(uGrain,vSurface*3.177,w);
  vec3 relief=cells.xyz*.084+satin.xyz*.009;
  diffuseColor.rgb*=clamp(.998-.094*cells.w+.044*satin.w,.71,1.26);
  roughnessFactor=clamp(.624+.077*cells.w-.069*satin.w,.338,.83);
`

export function cabinMaterial(material:MeshStandardMaterial,fields:CabinMaterials,key:string,sewn=false,scroll?:{value:number}){
  const cloth=key==='soft',metal=key==='metal',rubber=key==='rubber'
  const molded=key==='polymer',grip=key==='grip',oxide=key==='anodized'
  if(!cloth&&!metal&&!oxide&&!rubber&&!molded&&!grip&&key!=='paint')return
  const finish=molded?fields.polymer:grip?fields.stipple:cloth?fields.folds:rubber?fields.coat:fields.wear
  const micro=molded||grip?fields.wear:cloth?fields.weave:metal||oxide?fields.alloy:fields.coat
  if(!finish)return
  const selected=oxide?anodized:molded?enclosure:grip?stippled:cloth?wovenSurface:metal?aluminum:rubber?elastomer:coating
  if(!cloth&&!micro)return
  material.metalness=metal?.681:oxide?.114:0
  material.customProgramCacheKey=()=>'cabin finish '+key+(micro?'':' smooth')+(sewn?' sewn':'')+(scroll?' scrolling':'')
  material.onBeforeCompile=shader=>{
    if(scroll)shader.uniforms.uScroll=scroll
    shader.uniforms.uFinish={value:finish}
    shader.uniforms.uGrain={value:micro??finish}
    const fabric=sewn?'varying vec4 vLoom;\n':''
    shader.vertexShader=(scroll?'uniform float uScroll;\n':'')+(sewn?'attribute vec4 _sewn;\n':'')+fabric+varying+shader.vertexShader.replace('#include <worldpos_vertex>',`
      #include <worldpos_vertex>
      vSurface=position*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
      ${scroll?'vSurface.y-=uScroll;':''}
      vFaces=normal;
      ${sewn?'vLoom=vec4(_sewn.xy,_sewn.zw*_sewn.zw*2.5400390625);':''}
    `)
    shader.fragmentShader=(micro?'':'#define SOFT_ONLY\n')+(sewn?'#define SEWN_PANEL\n':'')+
      (cloth?'#define CABIN_TEXTILE\n':'')+fabric+varying+definitions+
      shader.fragmentShader.replace('#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\n{'+prepare+selected+perturb+'}\n')
    if(oxide)shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>',
      '#include <lights_physical_fragment>\nmaterial.specularColorBlended+=vec3(.014);')
  }
}
