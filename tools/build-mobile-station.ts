// node --import tsx tools/build-mobile-station.ts
// Run after building the exterior models, sheets and exterior-levels.bin.
// Use the same seam- and contact-preserving reductions as the running app.
// Compact only vertices unused by BOTH the close and distant draws.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {inflateSync,deflateSync} from 'node:zlib'
import {NodeIO,type Primitive} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer'
import sharp from 'sharp'
import {Mesh} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {meshKey,type Manifest,type Section,type IndexSet} from '../src/render/levels'

const root='public/models/',out=root+'mobile/'
await mkdir(out,{recursive:true})
const revisions:Record<string,string>={}
async function save(name:string,bytes:Uint8Array){
  revisions[name]=createHash('sha256').update(bytes).digest('hex').slice(0,12)
  await writeFile(out+name,bytes)
}
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready])
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder,
})
const packed=inflateSync(await readFile(root+'exterior-levels.bin'))
const start=4+packed.readUInt32LE()
const manifest:Manifest=JSON.parse(packed.subarray(4,start).toString())
const payload=packed.subarray(start)
const full:Uint8Array[]=[],changed=new Map<IndexSet,Uint8Array>()
let images=0,offset=0

// Meshopt may rotate the first index of a triangle when it encodes it.
// Always match the decoded GLBs on both sides, exactly as Three does.
async function keys(file:Uint8Array){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(parser=>{
    parser.json.materials=parser.json.materials.map(()=>({}))
    return {name:'geometryOnly'}
  })
  const {scene,parser}=await loader.parseAsync(new Uint8Array(file).buffer,'')
  const result=new Map<string,string>()
  scene.traverse(part=>{
    if(!(part instanceof Mesh))return
    const ref=parser.associations.get(part)!
    const id=ref.meshes+'/'+ref.primitives
    const key=meshKey(part.geometry)
    assert.ok(!result.has(id)||result.get(id)===key,'Conflicting primitive '+id)
    result.set(id,key)
  })
  return result
}

function readLevel(level:IndexSet){
  const indices=new Uint32Array(level.count)
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer),level.count,4,
    payload.subarray(level.offset,level.offset+level.bytes))
  return indices
}

function reduce(p:Primitive,parts:Section[],tolerance:number){
  // The active grip cutouts and support IDs address the original rails.
  if(p.getAttribute('_MOUNT')||p.getMaterial()?.getName()==='EVA handrail')return
  const source=p.getIndices()!.getArray()!
  const rows=parts.map(({levels,runs})=>{
    const pick=levels.findLastIndex(l=>l.error<=tolerance)
    if(pick!==-1)return {pick,indices:readLevel(levels[pick])}
    if(!runs.length)return {pick,indices:new Uint32Array(source)}
    const indices=new Uint32Array(runs.reduce((n,v,i)=>n+(i%2?v:0),0))
    for(let i=0,at=0;i<runs.length;i+=2){
      indices.set(source.subarray(runs[i],runs[i]+runs[i+1]),at)
      at+=runs[i+1]
    }
    return {pick,indices}
  })
  if(rows.every(r=>r.pick===-1))return
  const count=p.getAttribute('POSITION')!.getCount()
  const remap=new Int32Array(count).fill(-1)
  let vertices=0
  function reindex(indices:Uint32Array){
    for(let i=0;i<indices.length;i++){
      const old=indices[i]
      assert.ok(old<count)
      if(remap[old]===-1)remap[old]=vertices++
      indices[i]=remap[old]
    }
  }
  const indices=new Uint32Array(rows.reduce((size,row)=>size+row.indices.length,0))
  let cursor=0
  for(const [i,row] of rows.entries()){
    indices.set(row.indices,cursor)
    parts[i].runs=rows.length===1?[]:[cursor,row.indices.length]
    cursor+=row.indices.length
    parts[i].levels=parts[i].levels.slice(row.pick+1)
  }
  reindex(indices)
  for(const part of parts)for(const level of part.levels){
    const reduced=readLevel(level)
    reindex(reduced)
    const data=MeshoptEncoder.encodeIndexBuffer(new Uint8Array(reduced.buffer),reduced.length,4)
    changed.set(level,data)
  }
  p.setIndices(p.getIndices()!.clone().setArray(vertices>65535?indices:new Uint16Array(indices)))
  for(const semantic of p.listSemantics()){
    const attr=p.getAttribute(semantic)!,a=attr.getArray()!,size=attr.getElementSize()
    const next=a.slice(0,vertices*size)
    for(let i=0;i<count;i++)if(remap[i]!==-1){
      const target=remap[i]*size
      for(let j=0;j<size;j++)next[target+j]=a[i*size+j]
    }
    p.setAttribute(semantic,attr.clone().setArray(next))
  }
}

for(const name of ['station','worksites']){
  const file=await readFile(root+name+'.glb')
  const before=await keys(file)
  const doc=await io.readBinary(file),model=doc.getRoot()
  const matched=new Map<string,Section[]>()
  for(const [m,mesh] of model.listMeshes().entries())for(const [i,p] of mesh.listPrimitives().entries()){
    const id=m+'/'+i,key=before.get(id)!
    assert.ok(key,'Missing primitive '+id)
    const parts=manifest[key]
    if(!parts)continue
    delete manifest[key]
    matched.set(id,parts)
    // Kibo's straps are only 22 mm across and the raised alignment
    // marks are a few millimetres wide. Keep the first reduction at
    // arm's length. The more distant index sets are still available.
    const unit=mesh.getName()==='Kibo tool sockets solid'||mesh.getName()==='Kibo exchange units solid'
    reduce(p,parts,unit?.00073:name==='station'?.012:.006)
  }
  assert.ok(matched.size>10,'Stale exterior levels for '+name)
  for(const attr of model.listAccessors())if(attr.listParents().length===1)attr.dispose()
  for(const texture of model.listTextures()){
    const [w,h]=texture.getSize()!
    if(w*h<=512**2||/^(Truss|IROSA)_/.test(texture.getName()))continue
    const bytes=texture.getImage()!
    assert.equal(texture.getMimeType(),'image/webp')
    texture.setExtras({...texture.getExtras(),full:[images,bytes.length]})
    full.push(bytes)
    images+=bytes.length
    texture.setImage(await sharp(bytes).resize(w>>1,h>>1).webp({quality:92}).toBuffer())
  }
  const mobile=await io.writeBinary(doc)
  const after=await keys(mobile)
  assert.equal(after.size,before.size)
  for(const [id,parts] of matched){
    const key=after.get(id)!
    assert.ok(key&&!manifest[key])
    if(parts.length>1||parts[0].levels.length)manifest[key]=parts
  }
  await save(name+'.glb',mobile)
  console.log(name,file.length,'->',mobile.length,'bytes,',matched.size,'meshes with levels')
}

const blocks:Uint8Array[]=[]
for(const parts of Object.values(manifest))for(const part of parts)for(const level of part.levels){
  const data=changed.get(level)??payload.subarray(level.offset,level.offset+level.bytes)
  blocks.push(data)
  level.bytes=data.length
  level.offset=offset
  offset+=level.bytes
}
const header=Buffer.from(JSON.stringify(manifest)),size=Buffer.alloc(4)
size.writeUInt32LE(header.length)
await save('exterior-levels.bin',deflateSync(Buffer.concat([size,header,...blocks]),{level:9}))
await save('full.bin',Buffer.concat(full))

for(const name of ['hardware','markings','grain','plates','foil','insulation','node-shield','hull-print-small']){
  const input=sharp(root+name+'.webp')
  const {width,height}=await input.metadata()
  await save(name+'.webp',await input.resize(width>>1,height>>1).webp({quality:92}).toBuffer())
}
await writeFile('src/render/mobile-assets.json',JSON.stringify(revisions,null,2)+'\n')
