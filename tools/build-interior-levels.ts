// node --import tsx tools/build-interior-levels.ts [room ...]
// Reduced index buffers for the cabins and their fittings. A lab is a
// million and a half triangles, most of them smaller than a pixel from
// the far end of the module. Every reduction reuses the vertices of the
// packed GLB, so the baked light, colours and maps stay where they are and
// only an alternate triangle list is added, one per draw section.
//
// Run this after any rebuild of public/interior/rooms or detail. A file
// that no longer matches its GLB is ignored, and the room draws in full.
import {readFile,readdir,writeFile} from 'node:fs/promises'
import {deflateSync} from 'node:zlib'
import {Mesh,Vector3,type BufferAttribute,type BufferGeometry} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {MeshoptEncoder as encoder,MeshoptSimplifier as simplify} from 'meshoptimizer'
import {strict as assert} from 'node:assert'
import {meshKey} from '../src/render/levels'
import {levelTolerances,minLevelIndices,type CabinLevelManifest} from '../src/render/cabin-levels'

const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
loader.register(parser=>{
  // Geometry only. The surface maps are not needed to measure a deviation.
  parser.json.materials=parser.json.materials?.map((m:{name:string})=>({name:m.name}))
  delete parser.json.textures
  delete parser.json.images
  return {name:'geometryOnly'}
})
await Promise.all([simplify.ready,encoder.ready])

// A change of one in each of these counts as this many metres. The light
// solved into the vertices and their colour are what a visitor sees first.
// Weighed like the normals, a flat panel took on the shade under its own
// switches and connector pins lost their gold, at a deviation far under a
// pixel. At these weights 0.2% of the pixels of a still room differ by
// more than 8 in 255 between the full and the reduced picture, all of
// them on edges. The second texture coordinate addresses the fine light
// map, where a millimetre is about two texels.
const weights={normal:.056,color:1.28,_irradiance:1.76,uv1:.9,uv:.9}
const flags=['ErrorAbsolute','Sparse','Permissive'] as ('ErrorAbsolute'|'Sparse'|'Permissive')[]
const v=new Vector3()

function build(mesh:Mesh){
  const geometry:BufferGeometry=mesh.geometry
  const p=geometry.attributes.position
  const index=new Uint32Array(geometry.index!.array)
  const scale=mesh.matrixWorld.getMaxScaleOnAxis()
  const pos=new Float32Array(p.count*3)
  for(let j=0;j<p.count;j++)v.fromBufferAttribute(p,j).multiplyScalar(scale).toArray(pos,3*j)
  const fields=(Object.keys(weights) as (keyof typeof weights)[]).filter(name=>geometry.attributes[name])
  const stride=fields.reduce((n,name)=>n+Math.min(4,geometry.attributes[name].itemSize),0)
  const attrs=new Float32Array(p.count*stride),weight:number[]=[]
  let at=0
  for(const name of fields){
    const a=geometry.attributes[name] as BufferAttribute,size=Math.min(4,a.itemSize)
    for(let j=0;j<p.count;j++)for(let k=0;k<size;k++)attrs[j*stride+at+k]=a.getComponent(j,k)
    for(let k=0;k<size;k++)weight.push(weights[name])
    at+=size
  }
  const parts=geometry.userData.sections as number[]|undefined
  const ranges:{start:number;count:number}[]=[]
  if(parts){
    let start=0
    for(let i=0;i<parts.length;i+=7){
      ranges.push({start,count:parts[i]})
      start+=parts[i]
    }
    assert.equal(start,index.length,'Bad draw ranges in '+mesh.name)
  }else ranges.push({start:0,count:index.length})
  // Two sections can change level independently. A vertex they share
  // must stay in both, or a crack opens along the seam between them.
  const lock=new Uint8Array(p.count)
  if(ranges.length>1){
    const owner=new Int32Array(p.count).fill(-1)
    ranges.forEach(({start,count},r)=>{
      for(let i=start;i<start+count;i++){
        const k=index[i]
        if(owner[k]===-1)owner[k]=r
        else if(owner[k]!==r)lock[k]=1
      }
    })
  }
  const out:{rows:number[][];data:Buffer[];full:number;kept:number[];reduced:boolean}=
    {rows:[],data:[],full:index.length,kept:levelTolerances.map(()=>0),reduced:false}
  for(const {start,count} of ranges){
    const row:number[]=[]
    const source=index.subarray(start,start+count)
    // Every section has a list at every reduction, so that a far wall is
    // one unbroken run of its coarsest one. Where a reduction saves
    // little, the list is a copy of the finer one before it.
    let list:Uint32Array=source,deviation=0
    levelTolerances.forEach((tolerance,tier)=>{
      if(count>=minLevelIndices){
        const [reduced,error]=simplify.simplifyWithAttributes(source,pos,3,attrs,stride,weight,lock,3,tolerance,flags)
        if(reduced.length&&reduced.length<=list.length*.78){
          for(const k of reduced)assert.ok(k<p.count)
          assert.equal(reduced.length%3,0)
          list=reduced
          deviation=Math.max(1,Math.ceil(error*1e6))
          out.reduced=true
        }
      }
      out.kept[tier]+=list.length
      const bytes=encoder.encodeIndexBuffer(new Uint8Array(list.buffer,list.byteOffset,list.byteLength),list.length,4)
      row.push(tier,list.length,bytes.byteLength,deviation)
      out.data.push(Buffer.from(bytes))
    })
    out.rows.push(row)
  }
  return out
}

function same(a:BufferGeometry,b:BufferGeometry){
  const equal=(x:ArrayLike<number>,y:ArrayLike<number>)=>{
    if(x.length!==y.length)return false
    for(let i=0;i<x.length;i++)if(x[i]!==y[i])return false
    return true
  }
  return equal(a.index!.array,b.index!.array)&&equal(a.attributes.position.array,b.attributes.position.array)
}
const only=process.argv.slice(2)
let grand=0,grandBytes=0
for(const folder of ['rooms','detail']){
  const names=(await readdir('public/interior/'+folder)).filter(name=>name.endsWith('.glb')).map(name=>name.slice(0,-4)).sort()
  for(const name of names){
    if(only.length&&!only.includes(name))continue
    const {scene}=await loader.parseAsync(new Uint8Array(await readFile('public/interior/'+folder+'/'+name+'.glb')).buffer,'')
    scene.updateMatrixWorld()
    const manifest:CabinLevelManifest={version:1,tolerances:[...levelTolerances],meshes:{}}
    const chunks:Buffer[]=[]
    const seen=new Set<BufferGeometry>()
    const sources=new Map<string,BufferGeometry>(),collided=new Set<string>()
    const built=new Map<string,ReturnType<typeof build>>()
    let full=0,all=0
    const kept=levelTolerances.map(()=>0)
    scene.traverse(o=>{
      if(!(o instanceof Mesh)||!o.geometry.index||seen.has(o.geometry))return
      seen.add(o.geometry)
      const count=o.geometry.index.count
      all+=count
      // Glass and films sort by depth and draw without it. Leave them whole.
      if(count<minLevelIndices||['window','optical','film','instrumentGlass','oil'].includes(o.material.name)){
        kept.forEach((_,i)=>kept[i]+=count)
        return
      }
      const key=meshKey(o.geometry)
      // Copies of one part share a key, and one set of lists serves them
      // all. Two different meshes under one key would draw each other's
      // triangles, so neither gets any.
      const first=sources.get(key)
      if(first){
        if(!same(first,o.geometry)&&!collided.has(key)){
          collided.add(key)
          console.warn('Two meshes share the key '+key+' in '+name+'. Both stay whole.')
        }
        kept.forEach((_,i)=>kept[i]+=count)
        return
      }
      sources.set(key,o.geometry)
      const result=build(o)
      result.kept.forEach((n,i)=>kept[i]+=n)
      full+=result.full
      if(!result.reduced)return
      built.set(key,result)
    })
    for(const [key,result] of built){
      if(collided.has(key))continue
      manifest.meshes[key]=result.rows
      chunks.push(...result.data)
    }
    const header=Buffer.from(JSON.stringify(manifest))
    const size=Buffer.alloc(4)
    size.writeUInt32LE(header.byteLength)
    const packed=deflateSync(Buffer.concat([size,header,...chunks]),{level:9})
    await writeFile('public/interior/'+folder+'/'+name+'.levels.bin',packed)
    grand+=all
    grandBytes+=packed.byteLength
    console.log((folder+'/'+name).padEnd(22),'triangles',String(Math.round(all/3000)).padStart(5)+'k',
      'kept',kept.map(n=>Math.round(100*n/all)+'%').join(' '),'file',Math.round(packed.byteLength/1024)+' kB')
  }
}
console.log({triangles:Math.round(grand/3),bytes:grandBytes})
