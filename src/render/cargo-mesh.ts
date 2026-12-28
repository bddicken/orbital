import {DoubleSide,MeshBasicMaterial} from 'three'

// The storage net is fine enough for a single pixel to cover several
// threads. Integrating the periodic strips across a pixel keeps the
// open area constant on a long sightline down the transfer tunnel.
export function cargoMesh(){
  const material=new MeshBasicMaterial({name:'netting',side:DoubleSide,vertexColors:true,
    transparent:true,forceSinglePass:true,depthWrite:false})
  material.customProgramCacheKey=()=>'cargo net'
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 vThread;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vThread=mat2(.866,.5,-.5,.866)*(uv-.5)*384.;
    `)
    shader.fragmentShader=`
      varying vec2 vThread;
      vec2 fibre(vec2 x){
        const float width=.127;
        return floor(x)*width+min(fract(x),vec2(width));
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 span=max(fwidth(vThread),vec2(.001));
      vec2 cover=(fibre(vThread+.5*span)-fibre(vThread-.5*span))/span;
      diffuseColor.a*=1.-(1.-cover.x)*(1.-cover.y);
    `)
  }
  return material
}
