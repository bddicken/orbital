import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {Document,NodeIO,type Node,type TypedArray} from '@gltf-transform/core'
import {ALL_EXTENSIONS,EXTTextureWebP} from '@gltf-transform/extensions'
import {meshopt,weldPrimitive} from '@gltf-transform/functions'
import {MeshoptEncoder} from 'meshoptimizer'
import {Garment,skeleton} from './emu/assembly'
import {drawPatches,art} from './emu/insignia'
import {sleeves} from './emu/sleeves'
import {lower} from './emu/lower'
import {torso} from './emu/torso'
import {helmet} from './emu/helmet'
import {lifeSupport} from './emu/pack'
import {orlan} from './orlan/suit'

const suit=new Garment()
const housing=new Garment()
const russian=process.argv.includes('--orlan')
const id=russian?'orlan':'emu'
const name=russian?'Orlan-MKS':'EMU'
fs.mkdirSync('.work',{recursive:true})
if(russian)orlan(suit,housing)
else{
  await drawPatches()
  housing.add('HUT',lifeSupport)
  housing.add('HUT',helmet)
  torso(suit)
  lower(suit)
  sleeves(suit)
}

await MeshoptEncoder.ready
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder})
const doc=new Document()
const scene=doc.createScene(name)
const buffer=doc.createBuffer()
const texture=doc.createTexture('Flight markings').setMimeType('image/webp').setImage(await art(id))
doc.createExtension(EXTTextureWebP).setRequired(true)
const skeletonNodes=new Map<string,Node>()
const matrices:number[]=[]
const skin=doc.createSkin(name+' joints')
for(const [name,parent,origin] of skeleton){
  const bone=doc.createNode(name)
  if(parent){
    const [x,y,z]=skeleton.find(([joint])=>joint===parent)![2]
    bone.setTranslation([origin[0]-x,origin[1]-y,origin[2]-z])
    skeletonNodes.get(parent)!.addChild(bone)
  }else{
    bone.setTranslation(origin)
    skin.setSkeleton(bone)
    scene.addChild(bone)
  }
  skeletonNodes.set(name,bone)
  skin.addJoint(bone)
  matrices.push(1,0,0,0, 0,1,0,0, 0,0,1,0,-origin[0],-origin[1],-origin[2],1)
}
const attr=(type:'VEC2'|'VEC3'|'VEC4'|'SCALAR'|'MAT4',array:TypedArray)=>
  doc.createAccessor().setBuffer(buffer).setType(type).setArray(array)
skin.setInverseBindMatrices(attr('MAT4',new Float32Array(matrices)))
const stream=fs.openSync('.work/'+id+'.bin','w')
let count=0
// The wearer and the chase camera share one skeleton. Hide the outer
// bubble and life support pack from the eyes alone, keeping them in the solar depth pass.
for(const [name,pieces] of [['FlightSuit',suit],['HelmetAndPack',housing]] as const){
  const mesh=doc.createMesh(name)
  scene.addChild(doc.createNode(name).setSkin(skin).setMesh(mesh))
  for(const [key,data] of pieces.b.batches){
    const m=doc.createMaterial('emu-'+key).setDoubleSided(true)
      .setMetallicFactor(key==='metal'?.66:key==='visor'?.9:key==='paint'?.145:.021)
      .setRoughnessFactor(key==='soft'?.9:key==='print'?.83:key==='metal'?.312:key==='visor'?.092:.446)
    const {weights,joints}=pieces.skin(data)
    const prim=doc.createPrimitive().setMaterial(m)
      .setAttribute('POSITION',attr('VEC3',new Float32Array(data.positions)))
      .setAttribute('NORMAL',attr('VEC3',new Float32Array(data.normals)))
      .setAttribute('COLOR_0',attr('VEC3',new Float32Array(data.colors)))
      .setAttribute('JOINTS_0',attr('VEC4',joints)).setAttribute('WEIGHTS_0',attr('VEC4',weights))
      .setIndices(attr('SCALAR',new Uint32Array(data.indices)))
    if(key==='print'){
      m.setBaseColorTexture(texture)
      prim.setAttribute('TEXCOORD_0',attr('VEC2',new Float32Array(data.uv)))
    }
    weldPrimitive(prim,{overwrite:true})
    mesh.addPrimitive(prim)
    const pos=prim.getAttribute('POSITION')!,normal=prim.getAttribute('NORMAL')!,index=prim.getIndices()!
    console.log(key,pos.getCount(),'vertices',index.getCount()/3,'faces')
    count+=index.getCount()/3
    const scaled=new Float32Array(pos.getArray()!).map(x=>x*16)
    for(const blob of [new Int32Array([pos.getCount(),index.getCount()]),scaled,normal.getArray()!,new Uint32Array(index.getArray()!)])fs.writeSync(stream,blob)
  }
}
fs.closeSync(stream)
if(!process.argv.includes('--fast')){
  execFileSync(process.env.PYTHON||'.work/venv/bin/python',['tools/bake-ao.py','.work/'+id])
  const ao=fs.readFileSync('.work/'+id+'.ao')
  let k=0
  for(const mesh of doc.getRoot().listMeshes())for(const prim of mesh.listPrimitives()){
    const color=prim.getAttribute('COLOR_0')!.getArray()!
    const key=prim.getMaterial()!.getName()
    const weight=key==='emu-visor'||key==='emu-lamp'?0:key==='emu-print'?.64:.981
    for(let j=0;j<color.length;){
      const light=1-weight*(1-ao[k++]/255)
      for(let c=0;c<3;c++)color[j++]*=light
    }
  }
  if(k!==ao.length)throw Error(name+' AO count mismatch')
}
await doc.transform(meshopt({encoder:MeshoptEncoder,level:'medium',quantizationVolume:'scene',
  quantizePosition:16,quantizeNormal:12,quantizeColor:8,quantizeWeight:8,quantizeTexcoord:15}))
const out=(process.argv.includes('--stage')?'.work/':'public/models/crew/')+id+'.glb'
fs.mkdirSync('public/models/crew',{recursive:true})
await io.write(out,doc)
console.log(out,count,'triangles',Math.round(fs.statSync(out).size/1024),'KiB')
