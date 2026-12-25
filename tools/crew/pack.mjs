// Wearable models use one metre scale, +Y headward, +Z anterior, +X left.
// All bones have identity rotation in the fitted pose. Preserve this basis
// so the flight solver can use the same rig for people of different heights.
import { readFileSync, mkdirSync, statSync } from 'node:fs'
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions'
import { meshopt } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'

const name = process.argv[2] ?? 'flight'
const compact = process.argv.includes('--compact')
const folder = `.work/crew/${name}`
const { bones, meshes } = JSON.parse(readFileSync(`${folder}/model.json`))
const raw = readFileSync(`${folder}/surfaces.bin`)
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder':MeshoptEncoder })
const doc = new Document()
doc.createExtension(EXTTextureWebP).setRequired(true)
const buffer = doc.createBuffer()
const scene = doc.createScene('Station flight crew')
const skin = doc.createSkin('Flight rig')
const nodes = new Map()
const binds = []
for (const {name, parent, p, end} of bones) {
  const base = nodes.get(parent)
  const joint = doc.createNode(name)
    .setTranslation(p.map((v,i)=>v-(base?.p[i]??0)))
    .setExtras({tip:end.map((v,i)=>v-p[i])})
  nodes.set(name,{joint,p})
  if(base)base.joint.addChild(joint)
  else {
    scene.addChild(joint)
    skin.setSkeleton(joint)
  }
  skin.addJoint(joint)
  binds.push(1,0,0,0, 0,1,0,0, 0,0,1,0, -p[0],-p[1],-p[2],1)
}
const access=(type,values)=>doc.createAccessor().setType(type).setBuffer(buffer).setArray(values)
const attrib=([shape,format,offset,size])=>{
  const ctor = {'<f4':Float32Array,'<u4':Uint32Array,'<u2':Uint16Array}[format]
  return access(shape,new ctor(raw.buffer,raw.byteOffset+offset,size))
}
skin.setInverseBindMatrices(access('MAT4',new Float32Array(binds)))
// The lower-memory renderer uses the fitted hair shell. Preserve the
// same skinning and hand geometry on both targets so reach is identical.
const texture = async id=>{
  let bytes=readFileSync(`${folder}/${id}`)
  if(compact){
    const {default:sharp}=await import('sharp')
    const image=sharp(bytes)
    const {width,height}=await image.metadata()
    if(Math.max(width,height)>768){
      bytes=await image.resize(768,768,{fit:'inside'}).webp({quality:88,alphaQuality:94}).toBuffer()
    }
  }
  return doc.createTexture(id).setMimeType('image/webp').setImage(bytes)
}

for(const { name, attributes, indices, targets, material:mat } of meshes){
  if(compact&&name==='strands')continue
  const surface = doc.createMaterial(name).setDoubleSided(!!mat.two)
    .setMetallicFactor(mat.metal??0).setRoughnessFactor(mat.rough)
  if(mat.map)surface.setBaseColorTexture(await texture(mat.map))
  if(mat.normal)surface.setNormalTexture(await texture(mat.normal)).setNormalScale(mat.strength??1)
  if(mat.blend)surface.setAlphaMode('BLEND')
  else if(mat.alpha)surface.setAlphaMode('MASK').setAlphaCutoff(mat.alpha)
  const prim=doc.createPrimitive().setIndices(attrib(indices)).setMaterial(surface)
  for(const [key,desc] of Object.entries(attributes))prim.setAttribute(key,attrib(desc))
  const targetNames = Object.keys(targets)
  for(const id of targetNames){
    // The glTF writer derives extras.targetNames from these objects.
    // A name only on the mesh itself would be overwritten at export.
    const morph = doc.createPrimitiveTarget(id)
    for(const [key,desc] of Object.entries(targets[id]))morph.setAttribute(key,attrib(desc))
    prim.addTarget(morph)
  }
  const mesh=doc.createMesh(name).addPrimitive(prim)
  if(targetNames.length)mesh.setWeights(targetNames.map(()=>0))
  scene.addChild(doc.createNode('fabric_'+name).setMesh(mesh).setSkin(skin))
}

await doc.transform(meshopt({
  encoder:MeshoptEncoder,level:'medium',quantizationVolume:'scene',quantizePosition:16,
  quantizeNormal:12,quantizeWeight:8,quantizeTexcoord:15,quantizeColor:8,
}))
mkdirSync('public/models/crew',{recursive:true})
const out = process.argv.slice(3).find(arg=>!arg.startsWith('--')) ??
  `public/models/crew/${name}${compact?'-compact':''}.glb`
await io.write(out,doc)
console.log(`${out} · ${bones.length} bones • ${Math.round(statSync(out).size/1024)} KiB`)

