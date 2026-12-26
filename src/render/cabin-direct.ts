import {ShaderChunk} from 'three'
import {threadReflection} from './flight-fabric'

// Real-time window, screen and instrument light still changes as the
// station moves. Only the ceiling lamps have their diffuse component
// replaced. Their directional highlights still respond to the eye.
export const fixtureRange=4
const direct=ShaderChunk.lights_fragment_begin
const call=direct.match(/RE_Direct\( directLight,[^;]*;/)?.[0]
const areaCall=direct.match(/RE_Direct_RectArea\( rectAreaLight,[^;]*;/)?.[0]
const areaLoop=/RectAreaLight rectAreaLight;[\s\S]*?#pragma unroll_loop_end/
const spot=/getSpotLightInfo\([\s\S]*?RE_Direct\( directLight,[^;]*;/
const pointStage=direct.match(/getPointLightInfo\([\s\S]*?(?=RE_Direct\( directLight,)/)?.[0]
if(!call||!areaCall||!pointStage||!areaLoop.test(direct)||!spot.test(direct))throw Error('Missing direct lighting stage')

// All rectangular lights share the eye, surface and LTC lookup tables.
// Compute Three's physical material fit once per fragment.
const projection=`
  vec2 uv=LTC_Uv(geometryNormal,geometryViewDir,material.roughness);
  vec4 fit=textureLod(ltc_1,uv,0.);
  vec4 brdf=textureLod(ltc_2,uv,0.);
  mat3 inverseLobe=mat3(vec3(fit.x,0.,fit.y),vec3(0.,1.,0.),vec3(fit.z,0.,fit.w));
  vec3 fresnel=material.specularColorBlended*brdf.x+(material.specularF90-material.specularColorBlended)*brdf.y;
  vec3 tangent=normalize(geometryViewDir-geometryNormal*dot(geometryViewDir,geometryNormal));
  vec3 bitangent=-cross(geometryNormal,tangent);
  mat3 basis=transpose(mat3(tangent,bitangent,geometryNormal));
  mat3 toLobe=inverseLobe*basis;
`

// Hardware already has diffuse in its lightmap. Only the directional
// relief and moving highlights need to be calculated here.
const rectangles=`
  #ifdef CABIN_LUSTRE
    ${projection}
  #endif
  vec3 highlights=vec3(0.);
  for(int i=0;i<NUM_RECT_AREA_LIGHTS;i++){
    RectAreaLight lamp=rectAreaLights[i];
    if(lamp.color.g>0.){
      vec3 offset=lamp.position-geometryPosition;
      float r2=dot(offset,offset);
      vec3 incoming=offset*inversesqrt(max(r2,.00001));
      vec3 w=lamp.halfWidth,h=lamp.halfHeight;
      // Three winds the diffuser toward its local negative Z.
      float facing=dot(cross(w,h),incoming);
      float weight=4.*max(0.,facing)*lamp.color.g/(.034+r2);
      cabinCosines+=(.39+max(vec2(0.),vec2(dot(normal,incoming),
        dot(nonPerturbedNormal,incoming))))*weight;
      #ifdef CABIN_LUSTRE
        if(facing>=0.){
          // Project all four corners. Keep Three's winding, edge
          // integral and horizon clipping.
          vec3 center=toLobe*offset,right=toLobe*w,up=toLobe*h;
          vec3 a=normalize(center+right-up),b=normalize(center-right-up);
          vec3 c=normalize(center-right+up),d=normalize(center+right+up);
          vec3 area=LTC_EdgeVectorFormFactor(a,b)+LTC_EdgeVectorFormFactor(b,c)
            +LTC_EdgeVectorFormFactor(c,d)+LTC_EdgeVectorFormFactor(d,a);
          highlights+=lamp.color*LTC_ClippedSphereFormFactor(area);
        }
      #else
        // On rough dielectrics the highlight is broad relative to the
        // aperture. Integrate at the centroid, preserving projected area.
        if(weight>.0002){
          vec3 energy=saturate(dot(geometryNormal,incoming))*(lamp.color*(weight/lamp.color.g));
          highlights+=energy*BRDF_GGX(incoming,geometryViewDir,geometryNormal,material);
          #ifdef CABIN_TEXTILE
            ${threadReflection}
          #endif
        }
      #endif
    }
  }
  #ifdef CABIN_LUSTRE
    highlights*=fresnel;
  #else
    highlights*=material.multiScatteringCompensation;
  #endif
  reflectedLight.directSpecular+=highlights*(1.296*cabinAccess);
`

// Keeping the pool sizes fixed avoids recompiling materials as the nearest
// fixtures change. A dark slot can skip attenuation, shadows and the BRDF.
// The point approximation of a panel only reaches its powered surfaces.
// Window glints already replace the entire sky bounce on reflective parts.
const points=`
  {
    float ordinary=step(${(fixtureRange-.002).toFixed(3)},pointLight.distance);
    float panel=step(1.91,pointLight.distance)*(1.-step(2.52,pointLight.distance));
    #ifdef CABIN_DAY
      float through=step(3.74,pointLight.distance)*(1.-ordinary);
    #endif
    if(pointLight.color.g>0.&&(panel==0.||activePanel>0.)
      #if defined(CABIN_DAY) && defined(CABIN_GLINT)
        &&through==0.
      #endif
    ){
      ${pointStage}
      vec3 previousDiffuse=reflectedLight.directDiffuse;
      vec3 previousSpecular=reflectedLight.directSpecular;
      if(directLight.visible&&directLight.color.g>0.){ ${call} }
      // Perturb only the directional part of diffuse irradiance. The
      // ratio is unity for a flat surface and dims in occluded recesses.
      vec2 cosines=max(vec2(0.),vec2(dot(normal,directLight.direction),
        dot(nonPerturbedNormal,directLight.direction)));
      cabinCosines+=(.39+cosines)*(ordinary+panel*activePanel)*min(directLight.color.g,9.);
      float keep=1.-ordinary-panel;
      float earthSpecular=0.;
      #ifdef CABIN_DAY
        // The mobile lights still illuminate the astronaut. On static
        // hardware replace sky diffuse with the window transfer below.
        keep-=through;
        #ifndef CABIN_GLINT
          earthSpecular=through*smoothstep(.0007,.059,vDaylight.g);
        #endif
      #endif
      #ifdef CABIN_SCREENS
        // Only moving characters need the point approximation of a display.
        // Keep a faint glint on static surfaces which actually face an LCD.
        float monitor=1.-step(1.6,pointLight.distance);
        keep-=monitor;
        earthSpecular+=monitor*.47*smoothstep(.00021,.016,vScreens.g);
      #endif
      // A light inside a chamber cannot shine through the metal shell.
      // Use the separately traced share to gate its direct highlight.
      float gloss=keep+earthSpecular+cabinAccess*(.37*ordinary+.54*panel*smoothstep(.07,.77,activePanel));
      reflectedLight.directDiffuse=mix(previousDiffuse,reflectedLight.directDiffuse,keep);
      reflectedLight.directSpecular=mix(previousSpecular,reflectedLight.directSpecular,gloss);
    }
  }`
const lit=direct.replace(spot,`if(any(notEqual(spotLight.color,vec3(0.)))){
    $&
  }`)
export const cabinDirect=lit.replace(pointStage+call,points).replace(areaLoop,rectangles)
// Moving objects and display glass need both lobes of Three's area
// lights. Leave the calculation intact for each powered fixture, but
// skip both rectangle integrals for empty slots in the light pool.
export const fullDirect=lit.replace(pointStage+call,`if(any(notEqual(pointLight.color,vec3(0.)))){
    $&
  }`).replace(areaCall,`if(any(notEqual(rectAreaLight.color,vec3(0.)))){
    $&
  }`)
