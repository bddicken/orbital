import type {MeshStandardMaterial} from 'three'

// Interlaced stainless wire over flexible tubing. Parametric coordinates
// run along and around a real hose. Attenuating the relief when the pitch
// falls below a pixel prevents crawling highlights in long cabin views.
export function braidedSteel(material:MeshStandardMaterial,tracer=false){
  material.metalness=tracer?.113:.878
  material.roughness=tracer?.521:.383
  material.customProgramCacheKey=()=>tracer?'tracer-cord':'braided-steel'
  material.onBeforeCompile=shader=>{
    const declaration='varying vec2 vWeave;\n'
    shader.vertexShader=declaration+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vWeave=uv*1024.;
    `)
    shader.fragmentShader=declaration+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec2 yarn=vec2(vWeave.x+vWeave.y,vWeave.x-vWeave.y);
      vec2 halfCell=abs(fract(yarn)-.5);
      vec2 rise=1.-smoothstep(vec2(.26),vec2(.51),halfCell);
      vec2 pixel=fwidth(yarn);
      float seen=1.-smoothstep(.36,1.21,max(pixel.x,pixel.y));
      float order=mod(floor(yarn.x)+floor(yarn.y),2.);
      vec2 crown=rise*(.5+.5*cos(3.14159265*halfCell));
      float shape=mix(mix(.59*crown.x,crown.y,rise.y),mix(.59*crown.y,crown.x,rise.x),order);
      float relief=${tracer?'.00039':'.000327'}*seen*(shape-.67);
      vec3 tangentX=dFdx(-vViewPosition),tangentY=dFdy(-vViewPosition);
      vec3 b1=cross(tangentY,normal),b2=cross(normal,tangentX);
      float det=dot(tangentX,b1);
      normal=normalize(normal-sign(det)*(dFdx(relief)*b1+dFdy(relief)*b2)/max(abs(det),1.e-10));
      diffuseColor.rgb*=1.+seen*(.56*shape-.38);
      ${tracer?`
        // Three narrow red, silver and blue tracer threads among the
        // black nylon. Keep their mean tint as the pitch becomes subpixel.
        float offset=mod(yarn.x+3.,6.)-3.;
        float blur=clamp(.44*pixel.x,.035,1.7);
        vec3 dist=abs(offset+vec3(.42,0.,-.42));
        vec3 yarnColor=(1.-smoothstep(vec3(.11-blur),vec3(.15+blur),dist))*min(1.,.41/blur);
        vec3 marks=mat3(.39,.029,.014, .58,.568,.523, .015,.123,.344)*yarnColor;
        float fade=smoothstep(.24,2.72,pixel.x);
        float exposed=1.-(1.-order)*rise.y*.721*seen;
        diffuseColor.rgb+=mix(marks*exposed,vec3(.031,.023,.028),fade);
        roughnessFactor=.543+seen*(.051-.12*shape);
      `:`
        // Stainless braid has open, dark valleys. Once the individual
        // crossings disappear the average coverage still applies.
        float cover=clamp(.717+seen*(.344*shape-.248),.411,.868);
        diffuseColor.rgb*=vec3(.97,1.,1.025)*cover;
        roughnessFactor=clamp(.329+seen*(.113-.217*shape),.177,.56);
      `}
    `)
  }
}
