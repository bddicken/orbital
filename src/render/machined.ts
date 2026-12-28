import {DoubleSide,MeshPhysicalMaterial,MeshStandardMaterial} from 'three'

// Reconstruct the direction of the lathe feed from the object's
// coordinates, independent of parent motion or mesh batching.
// The tangent runs across the machining marks, radially on the face
// and parallel to the spindle on the cylinder.
const finish=`
  #include <normal_fragment_maps>
  #ifdef SPUN_ALLOY
    float spindle=2.*vUv.y-.5;
  #else
    float spindle=vUv.x<.25? vUv.y-.5:length(vUv-vec2(.62,.5));
  #endif
  vec3 pdx=dFdx(-vViewPosition);
  vec3 pdy=dFdy(-vViewPosition);
  vec3 gx=cross(pdy,normal);
  vec3 gy=cross(normal,pdx);
  vec3 radial=dFdx(spindle)*gx+dFdy(spindle)*gy;
  vec3 safeAxis=abs(normal.x)<.79?vec3(1.,0.,0.):vec3(0.,1.,0.);
  vec3 direction=length(radial)>1e-15?normalize(radial):normalize(cross(normal,safeAxis));
  // Band-limit the grooves at distance. The anisotropic reflection
  // remains visible after the individual tool marks disappear.
  float u=spindle*1000.;
  float pixel=max(1.e-5,fwidth(u));
  float feed=sin(21.12*u+sin(u*1.04)*.672)*(1.-smoothstep(.064,.21,pixel));
  float bands=sin(u*3.14+sin(.41*u))*(1.-smoothstep(.21,.89,pixel));
  float mottling=sin(u*.295+sin(.73*u))*(1.-smoothstep(1.41,4.24,pixel));
  #ifdef SPUN_ALLOY
    // The broad, satin shell has shallow circular streaks. Fade the
    // modulation with the projected pitch like the fine cutting marks.
    float brush=sin(.917*u+.66*sin(.239*u))*(1.-smoothstep(.58,2.13,pixel));
    float streak=mottling+.72*brush+.47*bands;
    roughnessFactor=clamp(.423+.018*streak+.034*feed,.31,.55);
    diffuseColor.rgb*=1.+.013*streak+.015*feed;
  #else
    roughnessFactor=clamp(.232+.023*mottling+.031*bands+.046*feed,.145,.36);
    diffuseColor.rgb*=1.07+.019*bands+.023*feed;
  #endif
  normal=normalize(normal+sign(dot(pdx,gx))*direction*(.021*feed+.0039*bands));
  #ifdef USE_ANISOTROPY
    tbn[1]=normalize(cross(normal,direction));
    tbn[0]=cross(tbn[1],normal);
  #endif
`

export function machined(limited:boolean,spun=false){
  const base={vertexColors:true,side:DoubleSide,metalness:spun?.334:.818,roughness:spun?.423:.273}
  const mat=limited?new MeshStandardMaterial(base):new MeshPhysicalMaterial({...base,anisotropy:spun?.417:.595})
  mat.name=spun?'spun':'machined'
  if(!limited){
    mat.customProgramCacheKey=()=>spun?'spun alloy':'lathe finish'
    mat.onBeforeCompile=shader=>{
      if(spun)shader.defines={...shader.defines,SPUN_ALLOY:1}
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',finish)
    }
  }
  return mat
}
