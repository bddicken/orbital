import {Document,NodeIO} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {meshopt,prune,weldPrimitive} from '@gltf-transform/functions'
import {MeshoptEncoder} from 'meshoptimizer'
import {BufferAttribute,BufferGeometry,DoubleSide,Ray,Vector3} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {Build,Random,type Batch,type XYZ} from '../interior/mesh'

export interface Part {
  name:string
  build:Build
  /** Moves at runtime around this point. */
  pivot?:XYZ
  /** Clear or glowing parts neither cast nor receive baked contact. */
  repeated?:boolean
}
const open=new Set(['film','glow','window','instrumentGlass','lamp'])

// Contact shading for the small objects. The cabin supplies direct and
// bounced light at runtime, so only the shape's own creases are baked.
function contact(parts:Part[],reach:number){
  const solid=parts.flatMap(p=>p.repeated?[]:[...p.build.batches.values()]).filter(b=>!open.has(b.finish))
  const shade=(targets:Batch[],casters:Batch[])=>{
    const positions=casters.flatMap(b=>b.positions)
    if(!positions.length)return
    const index:number[]=[]
    let base=0
    for(const b of casters){
      for(const i of b.indices)index.push(i+base)
      base+=b.positions.length/3
    }
    const g=new BufferGeometry()
    g.setAttribute('position',new BufferAttribute(new Float32Array(positions),3))
    g.setIndex(index)
    const tree=new MeshBVH(g),ray=new Ray(),n=new Vector3(),dir=new Vector3()
    const random=new Random(77)
    for(const b of targets)for(let i=0;i<b.positions.length;i+=3){
      n.set(b.normals[i],b.normals[i+1],b.normals[i+2]).normalize()
      let light=0
      const rays=40
      for(let k=0;k<rays;k++){
        // Cosine-weighted directions around the normal.
        const z=random.range(-1,1),a=random.range(0,2*Math.PI),r=Math.sqrt(1-z*z)
        dir.set(r*Math.cos(a),r*Math.sin(a),z).add(n)
        if(dir.lengthSq()<1e-6)dir.copy(n)
        dir.normalize()
        ray.origin.set(b.positions[i],b.positions[i+1],b.positions[i+2]).addScaledVector(n,reach*.012)
        ray.direction.copy(dir)
        const hit=tree.raycastFirst(ray,DoubleSide,0,reach)
        light+=hit?.18+.82*(hit.distance/reach)**.8:1
      }
      const k=(light/rays)**1.35
      b.colors[i]*=k;b.colors[i+1]*=k;b.colors[i+2]*=k
    }
  }
  shade(solid,solid)
  for(const part of parts)if(part.repeated){
    const own=[...part.build.batches.values()].filter(b=>!open.has(b.finish))
    shade(own,own)
  }
}

export async function save(path:string,parts:Part[],reach:number,skip=false){
  if(!skip)contact(parts,reach)
  await MeshoptEncoder.ready
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder})
  const doc=new Document(),scene=doc.createScene(),buffer=doc.createBuffer()
  const materials=new Map<string,ReturnType<Document['createMaterial']>>()
  let triangles=0
  for(const {name,build,pivot} of parts){
    const mesh=doc.createMesh(name)
    scene.addChild(doc.createNode(name).setMesh(mesh).setExtras(pivot?{pivot}:{}))
    for(const [key,batch] of build.batches){
      if(!batch.indices.length)continue
      if(!materials.has(key))materials.set(key,doc.createMaterial(key).setDoubleSided(true))
      const attr=(values:number[])=>doc.createAccessor().setBuffer(buffer).setType('VEC3').setArray(new Float32Array(values))
      const primitive=doc.createPrimitive().setMaterial(materials.get(key)!)
        .setAttribute('POSITION',attr(batch.positions)).setAttribute('NORMAL',attr(batch.normals))
        .setAttribute('COLOR_0',attr(batch.colors))
        .setIndices(doc.createAccessor().setBuffer(buffer).setType('SCALAR').setArray(new Uint32Array(batch.indices)))
      weldPrimitive(primitive)
      mesh.addPrimitive(primitive)
      triangles+=batch.indices.length/3
    }
  }
  await doc.transform(prune({keepAttributes:true}),meshopt({encoder:MeshoptEncoder,level:'medium',
    quantizePosition:14,quantizeNormal:8,quantizeColor:8}))
  await io.write(path,doc)
  return triangles
}
