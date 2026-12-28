// node --import tsx tools/crew/shadows.ts [--stage]
// The light atlas sees the posed silhouette at 512 pixels per lamp.
// Reduce its triangle list on the final quantized vertices. The colour
// pass still has the full thread, hair, face and hand geometry.
import {mkdir,writeFile} from 'node:fs/promises'
import {deflateSync} from 'node:zlib'
import {MeshoptEncoder as encoder,MeshoptSimplifier as simplify} from 'meshoptimizer'
import {Vector3,type MeshStandardMaterial,type SkinnedMesh} from 'three'
import {CrewRig} from '../../src/crew/rig'
import type {CabinLevelManifest} from '../../src/render/cabin-levels'
import {meshKey} from '../../src/render/levels'
import {crewModel} from './load'

// Tighter than the fixed cabin mesh. A small fold can change the
// silhouette at a bent elbow even when it lies flat in the bind pose.
const tolerance=.00038
const root=process.argv.includes('--stage')?'.work/crew/':'public/models/crew/'
await mkdir(root,{recursive:true})
await Promise.all([encoder.ready,simplify.ready])

function reduce(mesh:SkinnedMesh){
  const g=mesh.geometry,{position,skinWeight,skinIndex}=g.attributes
  const morph=g.morphAttributes.position??[]
  if(morph.length&&!g.morphTargetsRelative)throw Error('Expected relative shape keys')
  const skin=(mesh.material as MeshStandardMaterial).name==='face'
  // The exposed skin includes both hands. A vertex on one cannot
  // collapse onto the other. Pair corresponding joints to stay within
  // Meshoptimizer's 32 attribute limit, retaining each finger segment.
  const joints=new Map<number,number>(),columns=new Map<string,number>()
  for(let i=0;i<position.count;i++)for(let j=0;j<4;j++){
    const bone=skinIndex.getComponent(i,j)
    if(!skinWeight.getComponent(i,j)||joints.has(bone))continue
    const name=mesh.skeleton.bones[bone].name
    const key=skin?name.replace(/[LR](?=\d*$)/,''):name
    if(!columns.has(key))columns.set(key,columns.size)
    joints.set(bone,columns.get(key)!)
  }
  // A change in blend weight matters in proportion to the length
  // of the joint. Keep each facial expression in its own channel.
  const weights:number[]=Array.from(columns.keys(),name=>name.startsWith('finger')?.044:.103)
  weights.push(...morph.map(()=>.72))
  const stride=weights.length,scale=mesh.matrixWorld.getMaxScaleOnAxis()
  if(stride>32)throw Error('Too many joints in '+mesh.name)
  const p=new Vector3(),pos=new Float32Array(position.count*3),attributes=new Float32Array(position.count*stride)
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i).multiplyScalar(scale).toArray(pos,i*3)
    const row=i*stride
    for(let j=0;j<4;j++){
      const w=skinWeight.getComponent(i,j)
      if(w)attributes[row+joints.get(skinIndex.getComponent(i,j))!]+=w
    }
    for(let j=0;j<morph.length;j++){
      attributes[row+columns.size+j]=p.fromBufferAttribute(morph[j],i).length()*scale
    }
  }
  const source=new Uint32Array(g.index!.array)
  return simplify.simplifyWithAttributes(source,pos,3,attributes,stride,weights,null,
    3,tolerance,['ErrorAbsolute','Permissive'])
}

for(const name of ['flight','rae','mina','lev'] as const)for(const compact of name==='flight'?[false]:[false,true]){
  const rig=new CrewRig(await crewModel(name,compact))
  rig.model.updateMatrixWorld(true)
  const manifest:CabinLevelManifest={version:1,tolerances:[tolerance],meshes:{}}
  const chunks:Uint8Array[]=[]
  let total=0,saved=0
  for(const mesh of rig.meshes){
    const g=mesh.geometry
    if(!mesh.castShadow||!g.index)continue
    const count=g.index.count
    total+=count
    if(count<1500)continue
    const [indices,error]=reduce(mesh)
    if(indices.length>=count*.91)continue
    const data=encoder.encodeIndexBuffer(new Uint8Array(indices.buffer,indices.byteOffset,indices.byteLength),indices.length,4)
    manifest.meshes[meshKey(g)]=[[0,indices.length,data.length,Math.ceil(error*1e6)]]
    chunks.push(data)
    saved+=count-indices.length
  }
  const size=Buffer.alloc(4),header=Buffer.from(JSON.stringify(manifest))
  size.writeUInt32LE(header.length)
  const data=deflateSync(Buffer.concat([size,header,...chunks]),{level:9})
  const file=root+name+(compact?'-compact':'')+'.levels.bin'
  await writeFile(file,data)
  console.log(file,total/3,'to',(total-saved)/3,'triangles,',Math.round(data.length/1024),'KiB')
}
