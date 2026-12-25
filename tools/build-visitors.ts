import {Document,NodeIO} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {meshopt,prune,weldPrimitive} from '@gltf-transform/functions'
import {MeshoptEncoder} from 'meshoptimizer'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import {Build,V} from './interior/mesh'
import {dragon,cygnus} from './vehicles/us'
import {russian} from './vehicles/russian'
import {ultraflex,panel,saveHardware} from './vehicles/shell'
import {visiting} from '../src/station/visitors'

const back=ultraflex(true)
const front=ultraflex(false)
panel(true)
panel(false)
await MeshoptEncoder.ready
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder})
const doc=new Document(),scene=doc.createScene('Visiting vehicles')
const buffer=doc.createBuffer()
const stream=fs.openSync('.work/visitors.bin','w')
const attr=(type:'VEC2'|'VEC3',values:number[])=>doc.createAccessor().setBuffer(buffer).setType(type).setArray(new Float32Array(values))
// Keep per-vehicle bounds. A close view of one capsule should not have
// to draw the windows and propulsion system of every docked vehicle.
for(const ship of visiting){
  const b=new Build()
  b.face(ship.origin,V(ship.axis),V(ship.vertical),()=>{
    if(ship.id==='dragon')dragon(b)
    else if(ship.id==='cygnus')cygnus(b)
    else russian(b,ship.id!=='soyuz',ship.tilt)
  })
  const mesh=doc.createMesh(ship.id)
  scene.addChild(doc.createNode(ship.id).setMesh(mesh).setExtras({craft:ship.id}))
  for(const [key,data] of b.batches){
    const fan=key==='hardware'&&ship.id==='cygnus'
    const name='craft-'+(fan?'fan':key==='hardware'?'cells':key)
    const material=doc.getRoot().listMaterials().find(m=>m.getName()===name)??
      doc.createMaterial(name).setDoubleSided(true)
        .setMetallicFactor(key==='metal'?.47:key==='visor'?.05:.081)
        .setRoughnessFactor(key==='soft'?.75:key==='visor'?.117:key==='metal'?.41:.68)
    if(fan)material.setExtras({reverseUV:[back[0]-front[0],back[1]-front[1]]})
    const prim=doc.createPrimitive().setMaterial(material)
      .setAttribute('POSITION',attr('VEC3',data.positions))
      .setAttribute('NORMAL',attr('VEC3',data.normals))
      .setAttribute('COLOR_0',attr('VEC3',data.colors))
      .setIndices(doc.createAccessor().setBuffer(buffer).setType('SCALAR').setArray(new Uint32Array(data.indices)))
    if(key==='print'||key==='hardware')prim.setAttribute('TEXCOORD_0',attr('VEC2',data.uv))
    weldPrimitive(prim)
    mesh.addPrimitive(prim)
    const pos=prim.getAttribute('POSITION')!,normal=prim.getAttribute('NORMAL')!,index=prim.getIndices()!
    console.log(ship.id,key,pos.getCount(),'vertices',index.getCount()/3,'triangles')
    for(const blob of [new Int32Array([pos.getCount(),index.getCount()]),pos.getArray()!,normal.getArray()!,new Uint32Array(index.getArray()!)])fs.writeSync(stream,blob)
  }
}
fs.closeSync(stream)
await saveHardware()
if(!process.argv.includes('--fast')){
  execFileSync(process.env.PYTHON||'.work/venv/bin/python',['tools/bake-ao.py','.work/visitors'],{stdio:'inherit'})
  const data=fs.readFileSync('.work/visitors.ao')
  let k=0
  for(const primitive of doc.getRoot().listMeshes().flatMap(mesh=>mesh.listPrimitives())){
    const color=primitive.getAttribute('COLOR_0')!.getArray()!
    for(let j=0;j<color.length;){
      const light=data[k++]/255
      for(let c=0;c<3;c++)color[j++]*=light
    }
  }
  if(k!==data.length)throw Error('Lighting count mismatch')
}
await doc.transform(prune({keepAttributes:true}),meshopt({encoder:MeshoptEncoder,level:'medium',quantizePosition:16,quantizeTexcoord:16,quantizeNormal:10,quantizeColor:8}))
await io.write('public/models/visitors.glb',doc)
