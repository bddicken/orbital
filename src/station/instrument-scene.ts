import {Mesh,type Material,type Object3D} from 'three'

// Copy the logical model once. The cabin renderer creates optional
// draw-only children on the same vertices as their parent. Those
// children are clipped to the pilot's view and do not belong in a feed.
export function instrumentCopy(source:Object3D):Object3D{
  const target=source.clone(false)
  for(const part of source.children){
    if(part instanceof Mesh&&source instanceof Mesh&&Array.isArray(part.material)
      &&part.geometry.attributes===source.geometry.attributes)continue
    target.add(instrumentCopy(part))
  }
  return target
}

// Retain nearby shadows in the instrument image while allowing a separate
// light, white balance and exposure at the lens. The mesh and the current
// light field are shared with the moving carrier.
export function instrumentShade(material:Material){
  const setup=material.onBeforeCompile.bind(material)
  const key=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>key+' instrument shading'
  material.onBeforeCompile=(shader,renderer)=>{
    setup(shader,renderer)
    shader.vertexShader='attribute vec3 _irradiance;\n'+shader.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      vColor.rgb*=.119+min(vec3(.712),1.193*_irradiance);
    `)
  }
}
