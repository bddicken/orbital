import type {Color,MeshStandardMaterial} from 'three'

import {cabinDirect} from './cabin-direct'
import {cabinTone} from './cabin-response'
import type {ScreenField} from './screen-meter'
import type {Daylight} from '../station/daylight'
import type {SurfaceLight} from './cabin-lightmaps'
export {fixtureRange} from './cabin-direct'

const uvDeclaration=`
  #ifndef USE_UV1
    attribute vec2 uv1;
  #endif
  varying vec2 vPatch;
  varying float vChange;
`
const mapDeclarations=`
  varying vec2 vPatch;
  varying float vChange;
  uniform sampler2D uSurfaceLight;
  uniform float uLightMip;
  uniform vec3 uIllumination;
  #ifdef SIGNAL_PITCH
    uniform sampler2D uIndicators;
    // The page table addresses the same physical surface in both
    // resolutions. The guard ring retains bilinear continuity across tiles.
    vec3 instrumentLight(vec2 pos){
      ivec2 tile=ivec2(floor(pos/SIGNAL_PITCH));
      vec2 cell=floor(texelFetch(uIndicators,tile,0).rg*255.+.5);
      if(cell.x==0.)return vec3(0.);
      vec2 origin=vec2(1.,257.)+(cell-vec2(1.,0.))*(SIGNAL_PITCH+2.);
      vec2 uv=(origin+pos-vec2(tile)*SIGNAL_PITCH)/vec2(textureSize(uIndicators,0));
      vec3 power=textureLod(uIndicators,uv,0.).rgb;
      return power*power;
    }
  #endif
  #ifdef WORK_SURFACE
    uniform vec3 uWorkOutput;
    varying float vWorkWeight;
    float workEnergy(vec2 uv,float lod){
      float e=textureLod(uSurfaceLight,uv,lod).r;
      return .5*e*e;
    }
  #endif
`
const sample=`
  {
  vec2 st=vPatch*uIllumination.xy;
  vec2 dx=dFdx(st),dy=dFdy(st);
  float lod=.5*log2(max(.001,max(dot(dx,dx),dot(dy,dy))));
  if(vPatch.x>0.&&uIllumination.z>0.){
    float level=clamp(lod,0.,uLightMip);
    float e=textureLod(uSurfaceLight,vPatch,level).r;
    float energy=4.*e*e;
    if(vChange>.0001){
      float open=textureLod(uSurfaceLight,vPatch+vec2(.5,0.),level).r;
      energy=mix(energy,4.*open*open,vChange);
    }
    float weight=uIllumination.z*(1.-smoothstep(2.78,5.7,lod));
    #ifdef SIGNAL_PITCH
      if(lod<3.4&&textureSize(uIndicators,0).x>1){
        localSpill=instrumentLight(st);
        if(vChange>.0001){
          vec2 opened=st+vec2(.5*uIllumination.x,0.);
          localSpill=mix(localSpill,instrumentLight(opened),vChange);
        }
        localSpill*=weight*(1.-smoothstep(1.,3.4,lod));
      }
    #endif
    #ifdef WORK_SURFACE
      // Half-density lamp samples are folded into a strip underneath
      // the fixture map. Across the fold the guard texels overlap.
      if(uWorkOutput.g>.0001){
        float gap=WORK_PADDING/uIllumination.y;
        float primary=.8*(1.-2.*gap);
        float halfIndex=step(.5*primary,vPatch.y);
        vec2 lampUV=vec2(.5*(vPatch.x+halfIndex),primary+gap+.5*vPatch.y-.25*primary*halfIndex);
        float lampLevel=clamp(lod-1.,0.,max(0.,uLightMip-.87));
        float intensity=workEnergy(lampUV,lampLevel);
        if(vChange>.0001){
          float opened=workEnergy(lampUV+vec2(.25,0.),lampLevel);
          intensity=mix(intensity,opened,vChange);
        }
        workCorrection=(intensity-vWorkWeight)*weight;
      }
    #endif
    vec3 chroma=(cabinLight+.062)/(cabinExposure+.062);
    cabinLight=mix(cabinLight,energy*clamp(chroma,vec3(.62),vec3(1.39)),weight);
    cabinExposure=dot(cabinLight,vec3(.213,.715,.072));
  }
  }
`

const sunDeclaration=`
  attribute vec3 _bounce;
  uniform sampler2D uSunCurve;
  uniform vec3 uReflectedSun;
  uniform float uSunRows;
  varying vec3 vSolarFill;
`
const sunVertex=`
  vec2 response=(floor(255.*_bounce.xy+.5)+.5)/vec2(32.,uSunRows);
  float reflected=textureLod(uSunCurve,response,0.).r;
  vSolarFill=uReflectedSun*(_bounce.z*_bounce.z*reflected);
`
function daylightSource(n:number){
  const channels=n===1?['_sky']:['_sky.x','_sky.y','_sky.z','_sky.w','_sky_1.x','_sky_1.y','_sky_1.z']
  const vertex=`
    attribute ${n===1?'float':n===2?'vec2':'vec4'} _sky;
    ${n>4?'attribute vec3 _sky_1;':''}
    uniform vec3 uViewLight[${n}];
    varying vec3 vDaylight;
  `
  const light=channels.slice(0,n).map((k,i)=>`uViewLight[${i}]*${k}*${k}`).join('+')
  return {vertex,body:`vDaylight=${light};`}
}

function screenSource(screens:ScreenField,mapped:boolean){
  const work=screens.work
  const vertex=`
    attribute vec4 _screens;
    uniform vec3 uDisplay[${screens.values.length}];
    varying vec3 vScreens;
    ${mapped?'varying float vWorkWeight;':''}
  `
  const body=screens.sparse&&work>=0?`
    int ids=int(_screens.x*255.+.5);
    float contribution=_screens.z*_screens.z;
    vScreens=uDisplay[ids&15]*(_screens.y*_screens.y)+uDisplay[ids>>4]*(_screens.w*_screens.w)
             +uDisplay[${work}]*contribution;
    ${mapped?'vWorkWeight=contribution;':''}
  `:screens.sparse?`
    ivec2 index=ivec2(_screens.xz*255.+.5);
    vScreens=uDisplay[index.x]*(_screens.y*_screens.y)+uDisplay[index.y]*(_screens.w*_screens.w);
  `:`
    vec4 gain=_screens*_screens;
    vScreens=uDisplay[0]*gain.x+uDisplay[1]*gain.y+uDisplay[2]*gain.z+uDisplay[3]*gain.w;
    ${mapped?'vWorkWeight=gain['+work+'];':''}
  `
  return {vertex,body}
}

export function cabinIrradiance(mat:MeshStandardMaterial,tint:Color,shadows:{value:number},page?:SurfaceLight,powered=false,day?:Pick<Daylight,'weights'|'solar'>,screens?:ScreenField){
  const setup=mat.onBeforeCompile.bind(mat),prior=mat.customProgramCacheKey()
  const glossy=['metal','anodized','polymer','braid','machined','visor','leaf','fruit','laminate'].includes(mat.name)
  const dielectric=mat.metalness===0&&!mat.metalnessMap
  const n=day?.weights.length??0
  const sky=n?daylightSource(n):undefined
  const solar=day?.solar
  const work=screens?.work??-1
  const mapped=!!page&&work>=0
  const consoles=screens?screenSource(screens,mapped):undefined
  mat.customProgramCacheKey=()=>prior+' displays '+(screens?.values.length??0)+' lamp '+work+' sky '+n+(solar?' sunlight':'')+' diffuse transport'+(page?' mapped':'')+(page?.indicators?' leds':'')+(powered?' powered':'')+(glossy?' area':'')+(dielectric?' dielectric':'')
  mat.onBeforeCompile=(shader,renderer)=>{
    setup(shader,renderer)
    shader.uniforms.uCabinTint={value:tint}
    shader.uniforms.uCabinShadows=shadows
    if(page){
      if(page.indicators)shader.uniforms.uIndicators=page.indicators
      shader.uniforms.uSurfaceLight=page.sampler
      shader.uniforms.uLightMip={value:page.compact?.69:1.74}
      shader.uniforms.uIllumination=page.size
    }
    if(screens)shader.uniforms.uDisplay={value:screens.values}
    if(mapped)shader.uniforms.uWorkOutput={value:screens!.values[work]}
    if(day)shader.uniforms.uViewLight={value:day.weights}
    if(solar){
      shader.uniforms.uSunCurve=solar.sampler
      shader.uniforms.uSunRows=solar.rows
      shader.uniforms.uReflectedSun={value:solar.gain}
    }
    shader.vertexShader=(consoles?.vertex??'')+(solar?sunDeclaration:'')+(sky?.vertex??'')+(powered?'attribute vec3 _powered; varying vec3 vPowered;\n':'')+
      (page?uvDeclaration:'')+'attribute vec4 _irradiance; varying vec3 vIncoming;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vIncoming=4.*_irradiance.rgb*_irradiance.rgb;
        ${sky?.body??''}
        ${consoles?.body??''}
        ${solar?sunVertex:''}
        ${powered?'vPowered=_powered;':''}
        ${page?'vPatch=uv1; vChange=1.-_irradiance.w;':''}
      `)
    // These fixed finishes never read a metallic map. Let the compiler
    // eliminate the metallic half of the physical material calculation.
    if(dielectric)shader.fragmentShader=shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>','float metalnessFactor=0.;')
    shader.fragmentShader=(page?.indicators?'#define SIGNAL_PITCH '+(page.compact?'8.':'16.')+'\n':'')+(mapped?'#define WORK_SURFACE\n#define WORK_PADDING '+(page?.compact?'4.':'8.')+'\n':'')+
      (screens?'#define CABIN_SCREENS\nvarying vec3 vScreens;\n':'')+(solar?'varying vec3 vSolarFill;\n':'')+(sky?'#define CABIN_DAY\nvarying vec3 vDaylight;\n':'')+(glossy?'#define CABIN_LUSTRE\n':'')+
      (powered?'varying vec3 vPowered;\n':'')+
      (page?mapDeclarations:'')+'varying vec3 vIncoming; uniform vec3 uCabinTint; uniform float uCabinShadows;\n'+shader.fragmentShader
      .replace('#include <tonemapping_fragment>',cabinTone)
      .replace('#include <lights_fragment_begin>',`
        vec2 cabinCosines=vec2(.27);
        #ifdef WORK_SURFACE
          float workCorrection=0.;
        #endif
        vec3 localSpill=vec3(0.);
        vec3 cabinLight=vIncoming;
        float cabinExposure=dot(cabinLight,vec3(.213,.715,.072));
        ${page?sample:''}
        vec3 share=${powered?'clamp(vPowered,0.,1.)':'vec3(0.)'};
        vec3 powerBalance=mix(uCabinTint,vec3(1.),share);
        float activePanel=max(share.r,max(share.g,share.b));
        float cabinAccess=.052+.948*smoothstep(.004,.298,cabinExposure${sky?'+vDaylight.g':''});
        ${cabinDirect}
        // The helmet and the astronaut still use the ambient and sky
        // lights. On metal these also produce a second, uniform mirror
        // image. Replace it with the traced room before sampling the PMREM.
        #if defined( RE_IndirectSpecular )
          radiance=vec3(0.);
        #endif
      `)
      .replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        // Radiance is divided by pi in the offline solver. Keep the
        // reflectance in linear RGB all the way to the tone mapper.
        float reliefResponse=mix(1.,clamp(cabinCosines.x/cabinCosines.y,.56,1.52),.764*cabinAccess);
        vec3 roomLight=cabinLight*powerBalance+localSpill;
        ${sky?'roomLight+=vDaylight;':''}
        vec3 irradianceRoom=roomLight*2.23;
        ${solar?'irradianceRoom+=vSolarFill;':''}
        ${screens?'irradianceRoom+=vScreens;':''}
        #ifdef WORK_SURFACE
          irradianceRoom+=workCorrection*uWorkOutput;
        #endif
        reflectedLight.indirectDiffuse=material.diffuseContribution*irradianceRoom*reliefResponse;
        reflectedLight.indirectSpecular*=cabinAccess;
      `)
  }
}
