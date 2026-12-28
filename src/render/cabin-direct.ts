import {ShaderChunk} from 'three'
import {threadReflection} from './flight-fabric'
import {maxPanels,panelBands,panelPixels} from './cabin-panels'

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
  vec3 tangent=geometryViewDir-geometryNormal*dot(geometryViewDir,geometryNormal);
  if(dot(tangent,tangent)<1.e-8){
    tangent=cross(geometryNormal,abs(geometryNormal.z)<.9?vec3(0.,0.,1.):vec3(1.,0.,0.));
  }
  tangent=normalize(tangent);
  vec3 bitangent=-cross(geometryNormal,tangent);
  mat3 basis=transpose(mat3(tangent,bitangent,geometryNormal));
  mat3 toLobe=inverseLobe*basis*panelToEye;
`

// The solved rectangle is the front face of the luminaire. About 15 mm
// of the frosted lens also projects out of its bezel. Approximate those
// curved shoulders by two thin strips, visible even just behind the face.
// Their contribution is confined to the housing and nearby hardware.
export const panelSource=`
  #if NUM_RECT_AREA_LIGHTS > 0
  #ifdef LOCAL_PANELS
    uniform vec4 uPanelFrame[${maxPanels*3}];
    uniform ivec4 uPanelBands[${panelBands}];
    uniform vec4 uPanelAxis;
    uniform vec3 uPanelRange;
    uniform float uBandsPerMetre;
    uniform sampler2D uPanelDepth;
    uniform vec2 uPanelAtlas;

    // Match panel_light.py's unit hemisphere. Project the actual surface
    // onto each neighbouring ray before comparing depths. A single depth
    // for all four corners can put a steeply sloping lip in its own shade.
    float panelVisibility(int i,vec3 dir,vec3 u,vec3 v,float facing,float r,float incidence,vec3 N){
      const float pitch=1./${panelPixels}.;
      const float a=.35;
      vec2 scale=inversesqrt(vec2(dot(u,u),dot(v,v)));
      float cosine=facing*scale.x*scale.y;
      float lens=1.+a*cosine;
      vec2 p=vec2(-dot(u,dir),dot(v,dir))*scale/lens;
      #ifdef PANEL_COVERAGE
        const int size=${panelPixels};
        vec2 xy=clamp((.5+.5*p)*float(size)-.5,0.,float(size-1));
        vec2 f=fract(xy);
        ivec2 origin=ivec2(i&3,i>>2)*size;
        ivec2 lo=origin+ivec2(xy),hi=min(lo+1,origin+(size-1));

        vec2 n=vec2(dot(N,u),-dot(N,v))*scale;
        float nz=-dot(N,cross(u,v))*scale.x*scale.y;
        // Differentiate ray.xy = p * (1 + a * ray.z) on the unit sphere.
        vec2 slope=(n-(nz-a*incidence)*lens/(cosine+a)*p)*lens;
        vec2 delta=slope*(2.*pitch*r/max(.14,incidence));
        vec4 plane=vec4(0.,delta.x,delta.y,delta.x+delta.y)-dot(delta,f);
        // The stored square-root depth has half a step of error, or up to
        // sqrt(5*r)/255 metres. Allow a small margin for geometry curvature.
        float halfStep=.00877*sqrt(r);
        float bias=.002+halfStep+.36*pitch*r/max(.18,incidence);
        float feather=.002+.45*halfStep;
        vec4 receiver=r-bias+plane;

        vec2 tl=texelFetch(uPanelDepth,lo,0).rg;
        vec2 tr=texelFetch(uPanelDepth,ivec2(hi.x,lo.y),0).rg;
        vec2 bl=texelFetch(uPanelDepth,ivec2(lo.x,hi.y),0).rg;
        vec2 br=texelFetch(uPanelDepth,hi,0).rg;
        vec4 z=vec4(tl.r,tr.r,bl.r,br.r);
        // The second channel holds the other group's ray count above
        // five depth bits. Filter the resulting visibility across the edge.
        vec4 code=floor(vec4(tl.g,tr.g,bl.g,br.g)*255.+.5);
        vec4 count=floor(code/32.);
        vec4 other=(code-32.*count)/31.;
        vec4 full=smoothstep(-feather,feather,5.*z*z-receiver);
        vec4 part=smoothstep(-feather,feather,5.*other*other-receiver);
        vec4 clear=mix(full,part,count/13.);
        vec2 row=mix(clear.xz,clear.yw,f.x);
        return mix(1.,mix(row.x,row.y,f.y),uPanelAtlas.y);
      #else
        // The wider Ultra search also lights rough paint and plastic.
        // A broad lobe can use the filtered median in a single lookup.
        float footprint=4.*pitch*r;
        float bias=.017+.37*footprint/max(.333,incidence);
        float feather=.014+.35*footprint;
        vec2 cell=vec2(float(i&3),float(i>>2));
        vec2 uv=cell+clamp(.5+.5*p,.5*pitch,1.-.5*pitch);
        float value=textureLod(uPanelDepth,uv*vec2(.25,uPanelAtlas.x),0.).r;
        float gap=5.*value*value-r;
        return mix(1.,smoothstep(-feather,feather,gap+bias),uPanelAtlas.y);
      #endif
    }
  #endif

  float diffuserEdge(vec3 offset,vec3 u,vec3 v,vec3 N){
    vec2 extent2=vec2(dot(u,u),dot(v,v));
    vec2 projected=vec2(dot(offset,u),dot(offset,v))/extent2;
    vec2 limit=clamp(projected,-1.,1.);
    vec2 outside=abs(projected-limit)*sqrt(extent2);
    vec3 back=cross(u,v)*inversesqrt(extent2.x*extent2.y);
    vec3 delta=offset-u*limit.x-v*limit.y+.009*back;
    float r2=dot(delta,delta)+.00014;
    // Integrate the projected length of each edge. A surface behind
    // the mounting tray cannot see either strip.
    vec2 span=inversesqrt(1.+r2/extent2);
    float angle=2.*dot(outside,span.yx)/r2;
    float cosine=max(0.,dot(N,delta))*inversesqrt(r2);
    float visible=(1.-smoothstep(.055,.123,-dot(back,delta)))*(1.-smoothstep(.016,.067,r2));
    return .0007*angle*cosine*visible;
  }
  #endif
`

// The lightmap contains the diffuse response to the flat emitting face.
// Keep the moving highlights, surface relief and spill at the lens edge.
const rectangles=`
  // The indexed sources are in station space, the small live pool
  // in eye space. Transform the lobe once for every panel in the band.
  #ifdef LOCAL_PANELS
    mat3 panelToEye=mat3(viewMatrix);
  #else
    mat3 panelToEye=mat3(1.);
  #endif
  vec3 surfaceN=transpose(panelToEye)*geometryNormal;
  vec3 flatN=transpose(panelToEye)*nonPerturbedNormal;
  #ifdef CABIN_LUSTRE
    ${projection}
  #endif
  vec3 highlights=vec3(0.);
  float access=sqrt(cabinAccess);
  #ifdef LOCAL_PANELS
  // The directional test resolves a visible highlight in the shade.
  // Allow for obstacles below the map resolution in the lamp circuit.
  // Display light is independent of the room's ceiling illumination.
  float overheadAccess=mix(access,1.,.61*uPanelAtlas.y);
  float screenAccess=mix(access,1.,uPanelAtlas.y);
  vec3 receiver=cameraPosition+transpose(mat3(viewMatrix))*geometryPosition;
  float axial=dot(uPanelAxis,vec4(receiver,1.));
  ivec4 band=uPanelBands[clamp(int(axial*uBandsPerMetre),0,${panelBands-1})];
  int lamps=band.y-band.x;
  for(int j=0;j<lamps+band.w-band.z;j++){
    // Select lights at the receiving surface. A rack halfway down the
    // module retains its local highlights as the eye moves down the aisle.
    int i=j<lamps?band.x+j:band.z+j-lamps;
    vec4 source=uPanelFrame[3*i];
    vec3 offset=source.xyz-receiver;
    float r2=dot(offset,offset);
    float reach2=j<lamps?uPanelRange.x:uPanelRange.y;
    float dz=dot(uPanelAxis.xyz,offset);
    float falloff=r2+uPanelRange.z*dz*dz;
    if(falloff>=reach2||r2<.000001)continue;
    vec4 axisU=uPanelFrame[3*i+1],axisV=uPanelFrame[3*i+2];
    vec3 u=axisU.xyz,v=axisV.xyz;
    vec3 light=vec3(source.w,axisU.w,axisV.w)*(1.-smoothstep(.49*reach2,reach2,falloff));
    if(max(light.r,max(light.g,light.b))<.00001)continue;
    float lens=j<lamps?1.:0.;
    float weight=j<lamps?overheadAccess:screenAccess;
  #else
  // The six nearby lights also illuminate moving equipment.
  for(int j=0;j<NUM_RECT_AREA_LIGHTS;j++){
    RectAreaLight panel=rectAreaLights[j];
    vec3 light=panel.color;
    if(max(light.r,max(light.g,light.b))<.00001)continue;
    vec3 offset=panel.position-geometryPosition;
    float r2=max(.000001,dot(offset,offset));
    vec3 u=panel.halfWidth,v=panel.halfHeight;
    // Fade out the lens contribution with the pooled light. The
    // low radiance of an LCD produces no appreciable edge spill.
    float lens=smoothstep(.8,2.1,light.g);
    float weight=access;
  #endif
    if(r2<.32&&lens>0.){
      float spill=lens*diffuserEdge(offset,u,v,flatN)*(1.-smoothstep(.24,.32,r2));
      reflectedLight.directDiffuse+=material.diffuseContribution*light*spill;
    }
    vec3 direction=offset*inversesqrt(r2);
    float facing=max(0.,dot(cross(u,v),direction));
    #ifdef CABIN_LUSTRE
      if(facing<=0.)continue;
    #endif
    float solidAngle=4.*facing/(.034+r2);
    vec2 incidence=max(vec2(0.),vec2(dot(surfaceN,direction),dot(flatN,direction)));
    #ifdef LOCAL_PANELS
      if(uPanelAtlas.y>0.){
        float clear=panelVisibility(i,direction,u,v,facing,sqrt(r2),incidence.y,flatN);
        if(clear<=0.)continue;
        light*=clear;
      }
    #endif
    cabinCosines+=(.39+incidence)*(solidAngle*light.g);
    #ifdef CABIN_LUSTRE
      // Skip only rectangles entirely below the surface. For a partial
      // view retain Three's winding, edge integral and horizon clipping.
      if(dot(surfaceN,offset)+abs(dot(surfaceN,u))+abs(dot(surfaceN,v))<=0.)continue;
      vec3 center=toLobe*offset,right=toLobe*u,up=toLobe*v;
      vec3 a=normalize(center+right-up),b=normalize(center-right-up);
      vec3 c=normalize(center-right+up),d=normalize(center+right+up);
      vec3 area=LTC_EdgeVectorFormFactor(a,b)+LTC_EdgeVectorFormFactor(b,c)
        +LTC_EdgeVectorFormFactor(c,d)+LTC_EdgeVectorFormFactor(d,a);
      highlights+=light*(weight*LTC_ClippedSphereFormFactor(area));
    #else
      // On rough dielectrics the highlight is broad relative to the
      // aperture. Integrate at the centroid, preserving projected area.
      vec3 incoming=direction;
      vec3 energy=weight*incidence.x*solidAngle*light;
      highlights+=energy*BRDF_GGX(incoming,geometryViewDir,geometryNormal,material);
      #ifdef CABIN_TEXTILE
        ${threadReflection}
      #endif
    #endif
  }
  #ifdef CABIN_LUSTRE
    highlights*=fresnel;
  #else
    highlights*=material.multiScatteringCompensation;
  #endif
  reflectedLight.directSpecular+=highlights*1.4;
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
