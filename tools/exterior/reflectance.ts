import sharp from 'sharp'
import {Vector3,type Mesh,type MeshStandardMaterial,type BufferGeometry} from 'three'
import type {GLTFParser} from 'three/addons/loaders/GLTFLoader.js'

// Keep the embedded base colour images available to the solver without
// asking the scene loader to create DOM images or GPU textures.
export function surfaces(parser:GLTFParser){
  const {textures,images,materials}=parser.json
  parser.json.materials=materials.map(({name,pbrMetallicRoughness:paint,extras}:{
    name:string;pbrMetallicRoughness?:{baseColorFactor?:number[];baseColorTexture?:{index:number}}
    extras?:{reverseUV?:number[]}
  })=>{
    const map=paint?.baseColorTexture
    const texture=map&&textures[map.index]
    const image=texture&&images[texture.extensions?.EXT_texture_webp?.source??texture.source]
    return {name,pbrMetallicRoughness:{baseColorFactor:paint?.baseColorFactor},
      extras:{image:image?.bufferView,reverseUV:extras?.reverseUV}}
  })
  return {name:'stationMaterials'}
}

const linear=Float32Array.from({length:256},(_,i)=>{
  const x=i/255
  return x<=.04045?x/12.92:((x+.055)/1.055)**2.4
})
async function image(parser:GLTFParser,view:number,vehicleAtlas:string){
  const file=view<0?vehicleAtlas:Buffer.from(await parser.getDependency('bufferView',view))
  return sharp(file).removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true})
}

// Sample the centroid and two symmetric rings inside each triangle. The
// corners alone can all land on the pale piping around a dark blanket.
const points=[[1/3,1/3,1/3]]
for(const a of [.470142064,.101286507]){
  const b=1-2*a
  points.push([a,a,b],[a,b,a],[b,a,a])
}

export function reflectance(parser:GLTFParser,vehicleAtlas:string){
  const textures=new Map<number,ReturnType<typeof image>>()
  return async(mesh:Mesh<BufferGeometry,MeshStandardMaterial>)=>{
    const {material:m,geometry:g}=mesh
    const {color,uv}=g.attributes,index=g.index!
    const page=['craft-print','craft-cells','craft-fan','craft-wing'].includes(m.name)?-1:m.userData.image
    if(page!==undefined&&!textures.has(page))textures.set(page,image(parser,page,vehicleAtlas))
    const map=await textures.get(page)
    const result=Buffer.alloc(2*index.count)
    const base=new Vector3(),tint=new Vector3(),part=new Vector3()
    for(let j=0;j<index.count;j+=3){
      const a=index.getX(j),b=index.getX(j+1),c=index.getX(j+2)
      base.set(m.color.r,m.color.g,m.color.b)
      if(color){
        tint.fromBufferAttribute(color,a).add(part.fromBufferAttribute(color,b)).add(part.fromBufferAttribute(color,c))
        base.multiply(tint.multiplyScalar(1/3))
      }
      // The visiting vehicles use separate front and back atlas tiles
      // on a single surface. Store both sides in the same triangle order.
      const reverse=m.userData.reverseUV
      for(let side=0;side<2;side++){
        if(!side||reverse){
          tint.copy(base)
          if(map&&uv){
            const {data,info:{width,height}}=map
            const dx=side?reverse[0]:0,dy=side?reverse[1]:0
            tint.setScalar(0)
            for(const [i,k,l] of points){
              const u=uv.getX(a)*i+uv.getX(b)*k+uv.getX(c)*l+dx
              const v=uv.getY(a)*i+uv.getY(b)*k+uv.getY(c)*l+dy
              const p=3*(Math.floor((v-Math.floor(v))*height)*width+Math.floor((u-Math.floor(u))*width))
              tint.x+=linear[data[p]]
              tint.y+=linear[data[p+1]]
              tint.z+=linear[data[p+2]]
            }
            tint.multiply(base).divideScalar(points.length)
          }
          tint.clampScalar(0,1).multiplyScalar(255).round()
        }
        tint.toArray(result,2*j+3*side)
      }
    }
    return result
  }
}
