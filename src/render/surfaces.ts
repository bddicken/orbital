import {DoubleSide,MeshDepthMaterial,RepeatWrapping,type MeshStandardMaterial,type Texture,type Quaternion,type Vector3} from 'three'

const attributes=`
varying vec3 vSurface;
varying vec3 vFaces;`
const projected=`
  #include <worldpos_vertex>
  // Keep wrinkles and brush marks fixed to the part while a joint turns.
  vSurface=position*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
  vFaces=abs(normal);
`
const detail=`
  vec3 w=vFaces*vFaces;
  w*=w;
  w/=max(dot(w,vec3(1.)),.00001);
  vec3 uv=vSurface*2.12;
  vec3 detail=texture2D(uSurface,uv.yz).rgb*w.x
    +texture2D(uSurface,uv.zx).rgb*w.y
    +texture2D(uSurface,uv.xy).rgb*w.z;
  detail-=.50;
  #ifdef CLOTH
    #ifdef GLOVE
      float height=.00049*detail.r+.000164*detail.g+.000041*detail.b;
      diffuseColor.rgb*=vec3(.913,.907,.888)+.385*detail.r+.177*detail.g+.162*detail.b;
    #else
      // A sample of the four-texel weave is no longer a raised thread
      // once its neighbours land on alternate warps. Retain the folds.
      float footprint=length(fwidth(uv))*float(textureSize(uSurface,0).x);
      float threads=1.-smoothstep(.61,2.43,footprint);
      float height=.00256*detail.r+threads*(.00016*detail.g+.000039*detail.b);
      #ifdef USE_MAP
        // The printed panels have the same grain under a coat of ink.
        height*=.34;
        diffuseColor.rgb*=.967+.151*detail.r+.069*detail.g+.055*detail.b;
      #else
        diffuseColor.rgb*=vec3(.913,.907,.888)+.369*detail.r+.158*detail.g+.108*detail.b;
      #endif
    #endif
    roughnessFactor=clamp(roughnessFactor+.2*detail.r,.59,1.);
  #else
    float height=.00011*detail.b;
    diffuseColor.rgb*=.969+.177*detail.b+.036*detail.r;
    roughnessFactor=clamp(roughnessFactor+.321*detail.b+.114*detail.r,.215,.97);
  #endif
  vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
  vec3 b1=cross(dy,normal),b2=cross(normal,dx);
  float det=dot(dx,b1);
  vec3 slope=sign(det)*(dFdx(height)*b1+dFdy(height)*b2);
  #if defined(CLOTH) && !defined(GLOVE)
    // Bound the slope of a crease at glancing incidence.
    normal=normalize(normal-slope/max(abs(det)+2.3*length(slope),1e-10));
  #else
    normal=normalize(normal-slope/max(abs(det),1e-10));
  #endif
`

// Spacesuit fabric is seen within centimetres of the helmet in raking
// sunlight. Keep the coarse folds, but let the weave contribute albedo
// and roughness as it gets too fine to resolve as raised threads.
const pressureCloth=`
  vec3 weight=vFaces*vFaces;
  weight*=weight;
  weight/=max(dot(weight,vec3(1.)),.00001);
  vec3 uv=vSurface*3.93;
  vec3 fabric=texture2D(uSurface,uv.yz,.31).rgb*weight.x
    +texture2D(uSurface,uv.zx,.31).rgb*weight.y
    +texture2D(uSurface,uv.xy,.31).rgb*weight.z-.5;
  float texels=length(fwidth(uv))*float(textureSize(uSurface,0).x);
  float weave=1.-smoothstep(.56,2.65,texels);
  diffuseColor.rgb*=vec3(.919,.913,.896)+.238*fabric.r+.128*fabric.g+.116*fabric.b;
  roughnessFactor=clamp(roughnessFactor+.18*fabric.r+.13*fabric.g,.71,.98);
  float height=.00071*fabric.r+.000026*weave*fabric.g;
  vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
  vec3 b1=cross(dy,normal),b2=cross(normal,dx);
  float det=dot(dx,b1);
  vec3 slope=sign(det)*(dFdx(height)*b1+dFdy(height)*b2);
  // A fold edge or a hard vertex seam must not overturn the normal.
  normal=normalize(normal-slope/max(abs(det)+6.*length(slope),1e-10));
`

interface Sleeve {
  rotation:Quaternion
  pivot:Vector3
  scale:number
}
const armFunction=`
  uniform vec4 uWrist;
  uniform vec3 uPivot;
  uniform float uMeshUnit;
  vec3 applyWrist(vec4 q,vec3 v){
    return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);
  }
`

export function sleeveDepth(glove:Sleeve){
  const depth=new MeshDepthMaterial({side:DoubleSide,colorWrite:false})
  depth.onBeforeCompile=shader=>{
    shader.uniforms.uWrist={value:glove.rotation}
    shader.uniforms.uPivot={value:glove.pivot}
    shader.uniforms.uMeshUnit={value:glove.scale}
    shader.vertexShader=armFunction+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 armPoint=position-uPivot;
      float arc=smoothstep(-.061,.078,armPoint.z*uMeshUnit);
      vec4 wrist=normalize(mix(vec4(0.,0.,0.,1.),uWrist,arc));
      transformed=uPivot+applyWrist(wrist,armPoint);
    `)
  }
  return depth
}

// The source meshes include curved tubes, merged rack faces and an EMU
// with no common UV layout. Project the textile in metres on all three
// axes so seams do not track a camera turn or a change in level of detail.
export function cabinSurface(material:MeshStandardMaterial,texture:Texture,cloth:boolean,glove?:Sleeve,pressure=false){
  texture.wrapS=texture.wrapT=RepeatWrapping
  texture.anisotropy=4
  const defines=(cloth?'#define CLOTH\n':'')+(glove?'#define GLOVE\n':'')
  const projection=glove?`
    #include <worldpos_vertex>
    vSurface=position*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz))*2.54;
    vFaces=abs(normal);
  `:projected
  const grain=pressure?pressureCloth:detail
  material.customProgramCacheKey=()=>pressure?'pressure textile':glove?'glove':cloth?'textile':'panels'
  material.onBeforeCompile=shader=>{
    shader.uniforms.uSurface={value:texture}
    if(glove){
      shader.uniforms.uWrist={value:glove.rotation}
      shader.uniforms.uPivot={value:glove.pivot}
      shader.uniforms.uMeshUnit={value:glove.scale}
      shader.vertexShader=armFunction+shader.vertexShader
        .replace('#include <beginnormal_vertex>',`
          #include <beginnormal_vertex>
          vec3 armPoint=position-uPivot;
          float arc=smoothstep(-.061,.078,armPoint.z*uMeshUnit);
          vec4 wrist=normalize(mix(vec4(0.,0.,0.,1.),uWrist,arc));
          objectNormal=applyWrist(wrist,objectNormal);
        `).replace('#include <begin_vertex>',`
          #include <begin_vertex>
          transformed=uPivot+applyWrist(wrist,armPoint);
        `)
    }
    shader.vertexShader=attributes+'\n'+shader.vertexShader.replace('#include <worldpos_vertex>',projection)
    shader.fragmentShader=defines+attributes+'\nuniform sampler2D uSurface;\n'+
      shader.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+grain)
  }
}
