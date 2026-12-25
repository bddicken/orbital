import {KHRTextureTransform} from '@gltf-transform/extensions'

// Only the imported, repeating hardware atlases. Shield and solar UVs
// double as physical coordinates for the CPU and are left as authored.
const hardware=/^(Truss|ELC_Base|ELC_Payloads_0[234]|AMS|BEAM|STP-H8|JEM_EF_Diffuse|MLM|Zvezda\.SM|Node\..*|Node 1|Zarya)$/

// Several constant-colour faces were exported 1382 tiles from the rest
// of their atlas. A whole repeat can be removed only if every corner
// of each affected triangle moves by the same integer offset.
function recenter(primitive,uv){
  const index=primitive.getIndices().getArray()
  const shift=x=>Math.abs(x)>100?Math.floor(x):0
  for(let i=0;i<index.length;i+=3){
    for(let axis=0;axis<2;axis++){
      const a=shift(uv[index[i]*2+axis])
      if(a!==shift(uv[index[i+1]*2+axis])||a!==shift(uv[index[i+2]*2+axis]))
        throw Error('UV repeat would break interpolation on '+primitive.getMaterial().getName())
    }
  }
  for(let i=0;i<uv.length;i++)uv[i]-=shift(uv[i])
}

// KHR_texture_transform restores the original atlas coordinates at
// the vertex shader. No extra draws, varyings or fragment instructions.
// Run after meshopt's general quantizer so the hardware keeps 16-bit
// precision and vertex order is unchanged for picking and LODs.
export function packStationUVs(doc){
  const byMaterial=new Map()
  for(const mesh of doc.getRoot().listMeshes())for(const p of mesh.listPrimitives()){
    const mat=p.getMaterial(),uv=p.getAttribute('TEXCOORD_0')
    if(!uv||!mat||!hardware.test(mat.getName()))continue
    if(!byMaterial.has(mat))byMaterial.set(mat,new Map())
    byMaterial.get(mat).set(uv,p)
  }
  const transform=doc.createExtension(KHRTextureTransform).setRequired(true)
  for(const [mat,parts] of byMaterial){
    const infos=[mat.getBaseColorTextureInfo(),mat.getNormalTextureInfo(),mat.getMetallicRoughnessTextureInfo(),
      mat.getOcclusionTextureInfo(),mat.getEmissiveTextureInfo()].filter(Boolean)
    if(!infos.length||infos.some(q=>q.getWrapS()!==10497||q.getWrapT()!==10497||
      q.getTexCoord()!==0||q.getExtension('KHR_texture_transform')))continue
    const min=[0,0],max=[1,1]
    for(const [uv,p] of parts){
      const raw=uv.getArray()
      if(!(raw instanceof Float32Array))continue
      recenter(p,raw)
      for(let i=0;i<raw.length;i++){
        min[i%2]=Math.min(min[i%2],raw[i])
        max[i%2]=Math.max(max[i%2],raw[i])
      }
    }
    const scale=max.map((a,i)=>a-min[i])
    if(Math.max(...scale)===1)continue
    if(Math.max(...scale)>5)throw Error('Insufficient UV precision on '+mat.getName())
    const frame=transform.createTransform().setScale(scale).setOffset(min)
    for(const info of infos)info.setExtension('KHR_texture_transform',frame)
    for(const uv of parts.keys()){
      const values=uv.getArray(),result=new Uint16Array(values.length)
      const decode=uv.getNormalized()?1/65535:1
      for(let i=0;i<values.length;i++){
        const k=i%2
        result[i]=Math.round((values[i]*decode-min[k])*65535/scale[k])
      }
      uv.setArray(result).setNormalized(true)
    }
  }
}
