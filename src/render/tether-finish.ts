import {DoubleSide,MeshStandardMaterial,type Texture} from 'three'

// Metres from the waist socket and turns around the line. Keep the
// insulating sleeve fixed on the suit side while the reel pays out.
export function tetherFinish(fabric:{value:Texture|null},orlan:{value:number}){
  const m=new MeshStandardMaterial({side:DoubleSide,roughness:.47,metalness:.62})
  m.name='Safety tether'
  m.customProgramCacheKey=()=>m.name
  m.onBeforeCompile=shader=>{
    shader.uniforms.uTetherCloth=fabric
    shader.uniforms.uOrlan=orlan
    shader.vertexShader='varying vec2 vCord;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vCord=uv;
    `)
    shader.fragmentShader='varying vec2 vCord;\nuniform sampler2D uTetherCloth;\nuniform float uOrlan;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        float dist=vCord.x;
        float px=max(.00017,fwidth(dist)*.5);
        float jacket=1.-smoothstep(.186-px,.186+px,dist);
        float strand=6.*vCord.y-112.*dist;
        float detail=1.-smoothstep(.17,.63,fwidth(strand));
        float twist=cos(6.2831853*strand)*detail;
        vec3 finish=vec3(.541,.555,.572)*(.98+.243*twist);
        vec3 fabric=texture2D(uTetherCloth,vec2(dist*6.7,vCord.y)).rgb-.5;
        float fold=dist*48.+.095*sin(vCord.y*6.2831853+dist*53.);
        float ridge=cos(6.2831853*fold)*(1.-smoothstep(.15,.6,fwidth(fold)));
        float binding=1.-smoothstep(.002-px,.002+px,abs(dist-.176));
        vec3 sleeve=mix(vec3(.805,.773,.701),vec3(.51,.022,.039),uOrlan);
        vec3 cloth=sleeve*(.96+.365*fabric.r+.238*fabric.g+(.041+.164*uOrlan)*ridge-.163*binding);
        diffuseColor.rgb=mix(finish,cloth,jacket);
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(.496-.124*twist,.824+.137*fabric.r,jacket);
      `)
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        metalnessFactor*=1.-jacket;
      `)
  }
  return m
}
