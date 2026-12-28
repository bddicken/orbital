// node --import tsx tools/build-interior-levels.ts [--stage] [room ...]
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
import {MeshBVH,ExtendedTriangle} from 'three-mesh-bvh'
import {Box3,Triangle,type Group,Mesh,Vector3,type BufferAttribute,type BufferGeometry} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {MeshoptEncoder as encoder,MeshoptSimplifier as simplify} from 'meshoptimizer'
import {strict as assert} from 'node:assert'
import {meshKey} from '../src/render/levels'
import {levelTolerances,minLevelIndices,type CabinLevelManifest} from '../src/render/cabin-levels'
import {deckWindows,type RoomId} from '../src/station/layout'
import {kiboGlass,windowsOf} from '../src/station/window-layout'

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

// Small movements of a panel can put the markings on its back. A
// room's labels and their backing may be in different streams.
function printed(mesh:Mesh){
  return !Array.isArray(mesh.material)&&['print','laminate','screen'].includes(mesh.material.name)
}

const clearance=.0005
const margin=levelTolerances.at(-1)!+clearance
function marks(scenes:Group[]){
  const areas:{box:Box3;triangle:Triangle}[]=[]
  for(const scene of scenes)scene.traverse(o=>{
    if(!(o instanceof Mesh)||!o.geometry.index||!printed(o))return
    const {index,attributes}=o.geometry
    for(let i=0;i<index.count;i+=3){
      const triangle=new Triangle().setFromAttributeAndIndices(attributes.position,index.getX(i),index.getX(i+1),index.getX(i+2))
      triangle.a.applyMatrix4(o.matrixWorld)
      triangle.b.applyMatrix4(o.matrixWorld)
      triangle.c.applyMatrix4(o.matrixWorld)
      const box=new Box3().setFromPoints([triangle.a,triangle.b,triangle.c]).expandByScalar(margin)
      areas.push({box,triangle})
    }
  })
  return areas
}

// The plate may be behind a print, or the lip of an instrument in
// front of it. A reduced triangle joining distant points on a circular
// bezel can slice straight through the dial. Pin both sides within the
// permitted displacement of each tier, plus half a millimetre of relief.
// Do this offline, in the packed mesh coordinates. The indirect tree
// leaves the original index order and the section ranges untouched.
function backing(mesh:Mesh,areas:ReturnType<typeof marks>,locks:Uint8Array[]){
  const geometry:BufferGeometry=mesh.geometry,index=geometry.index!
  if(!geometry.boundingBox)geometry.computeBoundingBox()
  const bounds=geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld)
  const local=mesh.matrixWorld.clone().invert()
  let tree:MeshBVH|undefined
  const rect=new Box3(),ink=new ExtendedTriangle(),scale=mesh.matrixWorld.getMaxScaleOnAxis()
  const visit={
    intersectsBounds:(b:Box3)=>rect.intersectsBox(b),
    intersectsTriangle:(triangle:ExtendedTriangle,i:number)=>{
      if(!rect.intersectsTriangle(triangle))return false
      const gap=triangle.distanceToTriangle(ink)*scale
      for(let t=0;t<locks.length;t++)if(gap<=levelTolerances[t]+clearance){
        const lock=locks[t]
        lock[index.getX(3*i)]=lock[index.getX(3*i+1)]=lock[index.getX(3*i+2)]=1
      }
      return false
    },
  }
  for(const {box,triangle} of areas){
    if(!box.intersectsBox(bounds))continue
    tree??=new MeshBVH(geometry,{indirect:true,maxDepth:52})
    rect.copy(box).applyMatrix4(local)
    ink.a.copy(triangle.a).applyMatrix4(local)
    ink.b.copy(triangle.b).applyMatrix4(local)
    ink.c.copy(triangle.c).applyMatrix4(local)
    ink.needsUpdate=true
    tree.shapecast(visit)
  }
}

// Material, normal and UV splits can give one physical edge several
// indices. Two sections or finishes simplify independently, so keep
// the vertices at their common seams. Quantised primitives under one
// transform use the same signed 16-bit position grid.
function jointLocks(scene:Group){
  const groups=new Map<string,Set<BufferGeometry>>()
  scene.traverse(o=>{
    if(!(o instanceof Mesh)||!o.geometry.index)return
    const position=o.geometry.attributes.position
    if(!position.normalized||!(position.array instanceof Int16Array))return
    const frame=o.matrixWorld.elements.join()
    if(!groups.has(frame))groups.set(frame,new Set())
    groups.get(frame)!.add(o.geometry)
  })
  const result=new Map<BufferGeometry,Uint8Array>()
  for(const group of groups.values()){
    const [first]=group
    if(group.size===1&&!first.userData.sections)continue
    const seen=new Map<number,number>()
    let owner=0
    for(const g of group){
      const p=g.attributes.position,index=g.index!,ranges=g.userData.sections
      const n=ranges?ranges.length/7:1
      let offset=0
      for(let i=0;i<n;i++){
        owner++
        const end=offset+(ranges?ranges[7*i]:index.count)
        for(;offset<end;offset++){
          const k=index.getX(offset),key=address(p,k)
          const prior=seen.get(key)
          if(!prior)seen.set(key,owner)
          else if(prior!==owner&&prior!==-1)seen.set(key,-1)
        }
      }
    }
    for(const g of group){
      if(g.index!.count<minLevelIndices)continue
      const p=g.attributes.position
      let lock=result.get(g)
      if(!lock)result.set(g,lock=new Uint8Array(p.count))
      for(let k=0;k<p.count;k++)if(seen.get(address(p,k))===-1)lock[k]=1
    }
  }
  return result
}

// Even if the pane itself is never simplified, an edge collapse on a
// flange further up the barrel can draw a chord across the clear bore.
// Keep only the narrow band along the optical path at full resolution.
function protectBore(scene:Group,id:RoomId,joints:ReturnType<typeof jointLocks>){
  const deck=deckWindows[id]
  if(!deck&&id!=='kibo')return
  // Include the retainers behind the scratch pane. An edge collapse
  // there can swing a long triangle in front of the glass even when
  // every vertex on the cabin side of it is locked.
  const back=(deck?.sleeve??0)+margin
  for(const {center,outward,depth,height} of windowsOf(id)){
    // Protect both walls of Kibo's folded seal. On a coarse mesh the
    // back runs of rubber can form chords across the clear diameter.
    const radius=height*.5+margin+(id==='kibo'?kiboGlass.seal:0)
    const mouth=center.clone().addScaledVector(outward,-depth)
    const bounds=new Box3().expandByPoint(mouth).expandByPoint(center).expandByScalar(radius+back)
    scene.traverse(o=>{
      if(!(o instanceof Mesh)||!o.geometry.index||o.geometry.index.count<minLevelIndices)return
      const g:BufferGeometry=o.geometry,p=g.attributes.position
      if(!g.boundingBox)g.computeBoundingBox()
      if(!bounds.intersectsBox(g.boundingBox!.clone().applyMatrix4(o.matrixWorld)))return
      let lock=joints.get(g)
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).sub(center)
        const axial=v.dot(outward)
        if(axial>back||axial< -depth-margin||v.lengthSq()-axial*axial>radius*radius)continue
        if(!lock)joints.set(g,lock=new Uint8Array(p.count))
        lock[i]=1
      }
    })
  }
}

function address(p:BufferGeometry['attributes'][string],k:number){
  // Three signed grid coordinates fit exactly in 48 bits.
  const x=Math.round(p.getX(k)*32767),y=Math.round(p.getY(k)*32767),z=Math.round(p.getZ(k)*32767)
  return x+65536*(y+65536*z)
}

// A zero light coordinate selects per-vertex lighting. A positive one
// addresses a particular chart, sometimes with a second exposure on
// the other half of the sheet. Interpolating across either boundary
// reads unrelated texels. Two pieces can share a coordinate at a seam
// and then diverge, as on the narrow hem around Poisk's hatches. Keep
// those splits too. A sewn panel similarly switches between a measured
// sheet and room-space cloth. The simplifier can still slide along the
// seam and merge ordinary normal splits on vertex-lit equipment.
function protectCharts(copies:Mesh[],pos:Float32Array,lock:Uint8Array){
  let first:Uint32Array|undefined
  for(const copy of copies){
    const {uv1:uv,_sewn:sewn}=copy.geometry.attributes
    if(!uv&&!sewn)continue
    first??=simplify.generatePositionRemap(pos,3)
    for(let i=0;i<first.length;i++){
      const j=first[i]
      if(i===j)continue
      if((uv&&(uv.getX(i)>0||uv.getX(j)>0))||(sewn&&(sewn.getZ(i)>0||sewn.getZ(j)>0)))lock[j]|=2
    }
  }
  if(first)for(let i=0;i<first.length;i++)lock[i]|=lock[first[i]]&2
}

function build(copies:Mesh[],areas:ReturnType<typeof marks>,joints:ReturnType<typeof jointLocks>,rounded:Set<number>){
  const mesh=copies[0],geometry:BufferGeometry=mesh.geometry
  const p=geometry.attributes.position
  const index=new Uint32Array(geometry.index!.array)
  const scale=Math.max(...copies.map(copy=>copy.matrixWorld.getMaxScaleOnAxis()))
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
  const lock=new Uint8Array(p.count)
  // For an unquantised mesh we can still detect indices shared
  // between sections, even without the common position grid.
  if(!joints.has(geometry)&&ranges.length>1){
    const owner=new Int32Array(p.count).fill(-1)
    ranges.forEach(({start,count},r)=>{
      for(let i=start;i<start+count;i++){
        const k=index[i]
        if(owner[k]===-1)owner[k]=r
        else if(owner[k]!==r)lock[k]=1
      }
    })
  }
  for(const copy of copies){
    const bits=joints.get(copy.geometry)
    if(bits)for(let i=0;i<bits.length;i++)lock[i]|=bits[i]
  }
  // Bound the displacement of both surfaces (source and reduction)
  // relative to the first copy. Keep the incident faces too, since a
  // locked vertex can disappear if the opposite edge collapses.
  if(rounded.size)for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2]
    if(rounded.has(a)||rounded.has(b)||rounded.has(c))lock[a]=lock[b]=lock[c]=1
  }
  const allowance=rounded.size?2*scale/32767:0
  protectCharts(copies,pos,lock)
  const locks=levelTolerances.map(()=>lock.slice())
  for(const copy of copies)backing(copy,areas,locks)
  const out:{rows:number[][];data:Buffer[];kept:number[];reduced:boolean}=
    {rows:[],data:[],kept:levelTolerances.map(()=>0),reduced:false}
  for(const {start,count} of ranges){
    const row:number[]=[]
    const source=index.subarray(start,start+count)
    // Every section has a list at every reduction, so that a far wall is
    // one unbroken run of its coarsest one. Where a reduction saves
    // little, the list is a copy of the finer one before it.
    let list:Uint32Array=source,deviation=0
    levelTolerances.forEach((tolerance,tier)=>{
      if(count>=minLevelIndices&&tolerance>allowance){
        const [reduced,error]=simplify.simplifyWithAttributes(source,pos,3,attrs,stride,weight,locks[tier],3,tolerance-allowance,flags)
        if(reduced.length&&reduced.length<=list.length*0.91){
          for(const k of reduced)assert.ok(k<p.count)
          assert.equal(reduced.length%3,0)
          list=reduced
          deviation=Math.max(1,Math.ceil((error+allowance)*1e6))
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

function equal(x:ArrayLike<number>,y:ArrayLike<number>){
  if(x.length!==y.length)return false
  for(let i=0;i<x.length;i++)if(x[i]!==y[i])return false
  return true
}

// Translation before packing can round a few vertices of identical
// drawers to the next grid point. Only accept a single step along one
// axis, with identical topology. Read through the attribute because the
// packed positions have a fourth padding word in each stride.
function compatible(a:BufferGeometry,b:BufferGeometry,rounded:Set<number>){
  if(a===b)return true
  if(!equal(a.index!.array,b.index!.array))return false
  const first=a.userData.sections,second=b.userData.sections
  if(first?.length!==second?.length)return false
  if(first)for(let i=0;i<first.length;i+=7)if(first[i]!==second[i])return false
  const p=a.attributes.position,q=b.attributes.position
  if(p.count!==q.count||p.itemSize!==3||q.itemSize!==3||p.normalized!==q.normalized)return false
  const quantized=p.normalized&&p.array instanceof Int16Array&&q.array instanceof Int16Array
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)-q.getX(i),y=p.getY(i)-q.getY(i),z=p.getZ(i)-q.getZ(i)
    if(x===0&&y===0&&z===0)continue
    if(!quantized||Math.round((x*x+y*y+z*z)*32767**2)!==1)return false
    rounded.add(i)
  }
  return true
}
const only=process.argv.slice(2).filter(s=>s!=='--stage')
const root=process.argv.includes('--stage')?'.work/interior/stage/':'public/interior/'
let grand=0,grandBytes=0
const files=new Map<string,string[]>()
for(const folder of ['rooms','detail']){
  for(const file of (await readdir(root+folder)).sort()){
    if(!file.endsWith('.glb'))continue
    const name=file.slice(0,-4)
    if(only.length&&!only.includes(name))continue
    if(!files.has(name))files.set(name,[])
    files.get(name)!.push(folder)
  }
}
for(const [name,folders] of files){
  const models=await Promise.all(folders.map(async folder=>{
    const {scene}=await loader.parseAsync(new Uint8Array(await readFile(root+folder+'/'+name+'.glb')).buffer,'')
    scene.updateMatrixWorld()
    return {folder,scene}
  }))
  const areas=marks(models.map(m=>m.scene))
  for(const {folder,scene} of models){
    const manifest:CabinLevelManifest={version:1,tolerances:[...levelTolerances],meshes:{}}
    const chunks:Buffer[]=[]
    const joints=jointLocks(scene)
    protectBore(scene,name as RoomId,joints)
    const sources=new Map<string,Mesh[]>()
    let all=0
    const kept=levelTolerances.map(()=>0)
    scene.traverse(o=>{
      if(!(o instanceof Mesh)||!o.geometry.index)return
      const count=o.geometry.index.count
      all+=count
      if(count<minLevelIndices){
        kept.forEach((_,i)=>kept[i]+=count)
        return
      }
      const key=meshKey(o.geometry)
      if(!sources.has(key))sources.set(key,[])
      sources.get(key)!.push(o)
    })
    for(const [key,copies] of sources){
      const first=copies[0].geometry
      // One set of lists serves every copy, with support locks from
      // every placement. Keep films and printed artwork whole. A key
      // shared by different meshes must never pick up the wrong list.
      const rounded=new Set<number>()
      const collision=copies.some(o=>!compatible(first,o.geometry,rounded))
      if(collision)console.warn('Two meshes share the key '+key+' in '+name+'. Both stay whole.')
      // Simplifying the repeating tread independently would swap
      // bevels and fasteners each time the drive advances by a slat.
      if(collision||copies.some(o=>Array.isArray(o.material)||printed(o)||
        ['window','optical','film','instrumentGlass','oil','tread','impeller'].includes(o.material.name))){
        const count=copies.reduce((s,o)=>s+o.geometry.index!.count,0)
        kept.forEach((_,i)=>kept[i]+=count)
        continue
      }
      const result=build(copies,areas,joints,rounded)
      result.kept.forEach((n,i)=>kept[i]+=n*copies.length)
      if(!result.reduced)continue
      manifest.meshes[key]=result.rows
      chunks.push(...result.data)
    }
    const header=Buffer.from(JSON.stringify(manifest))
    const size=Buffer.alloc(4)
    size.writeUInt32LE(header.byteLength)
    const packed=deflateSync(Buffer.concat([size,header,...chunks]),{level:9})
    await writeFile(root+folder+'/'+name+'.levels.bin',packed)
    grand+=all
    grandBytes+=packed.byteLength
    console.log((folder+'/'+name).padEnd(22),'triangles',String(Math.round(all/3000)).padStart(5)+'k',
      'kept',kept.map(n=>Math.round(100*n/all)+'%').join(' '),'file',Math.round(packed.byteLength/1024)+' kB')
  }
}
console.log({triangles:Math.round(grand/3),bytes:grandBytes})
