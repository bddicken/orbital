import {cleanSurfaces} from './surface-indices'
import {Document,NodeIO} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {joinPrimitives,meshopt,prune,weldPrimitive} from '@gltf-transform/functions'
import {MeshoptEncoder} from 'meshoptimizer'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import {V} from './interior/mesh'
import {Fixture,steel} from './worksites/machine'
import {cygnus} from './vehicles/cygnus'
import {ultraflex} from './vehicles/ultraflex'
import {dragon} from './vehicles/us'
import {emblems} from './vehicles/dragon-paint'
import {russian} from './vehicles/russian'
import {reflectorSheet} from './vehicles/rendezvous'
import {trunkCells,wingSheet,flag,saveHardware} from './vehicles/shell'
import {visiting} from '../src/station/visitors'

const output=process.argv.includes('--stage')?'.work/':'public/models/'
fs.mkdirSync('.work',{recursive:true})
const back=ultraflex(true)
const front=ultraflex(false)
trunkCells()
trunkCells(true)
const active=wingSheet(),foil=wingSheet(true)
emblems()
flag(true)
reflectorSheet()
await MeshoptEncoder.ready
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder})
const doc=new Document(),scene=doc.createScene('Visiting vehicles')
const buffer=doc.createBuffer()
const stream=fs.openSync('.work/visitors.bin','w')
// The same grapple head fits the truss and the aft end of Cygnus.
// On a vehicle its small parts travel with the rest of the hull.
class Vehicle extends Fixture {
  override detail(draw:()=>void){draw()}
  override bolt(x:number,y:number,z:number,r=.006){
    this.disc([x,y,z+.14*r],r,.42*r,steel,'metal',8)
  }
}
const finishes=new Map([['metal',1],['anodized',1],['machined',1],['paint',.5],['rubber',0]])
const attr=(type:'VEC2'|'VEC3',values:number[])=>doc.createAccessor().setBuffer(buffer).setType(type).setArray(new Float32Array(values))
// Keep per-vehicle bounds. A close view of one capsule should not have
// to draw the windows and propulsion system of every docked vehicle.
for(const ship of visiting){
  const b=new Vehicle(0)
  b.face(ship.origin,V(ship.axis),V(ship.vertical),()=>{
    if(ship.id==='dragon')dragon(b)
    else if(ship.id==='cygnus')cygnus(b)
    else russian(b,ship.id!=='soyuz',ship.tilt)
  })
  const mesh=doc.createMesh(ship.id)
  scene.addChild(doc.createNode(ship.id).setMesh(mesh).setExtras({craft:ship.id}))
  for(const [key,data] of b.batches){
    const array=key==='hardware'&&ship.id!=='dragon'
    const finish=finishes.get(key)
    const cover=ship.id==='cygnus'?'fan':'wing'
    const name='craft-'+(array?cover:key==='hardware'?'cells':finish===undefined?key:'hull')
    const material=doc.getRoot().listMaterials().find(m=>m.getName()===name)??
      doc.createMaterial(name).setDoubleSided(true)
        .setMetallicFactor(key==='visor'?.05:.081)
        .setRoughnessFactor(key==='soft'?.75:key==='visor'?.117:.68)
    if(array){
      const [a,b]=cover==='fan'?[front,back]:[active,foil]
      material.setExtras({reverseUV:[b[0]-a[0],b[1]-a[1]],...(cover==='wing'?{leafUV:a}:{})})
    }
    const prim=doc.createPrimitive().setMaterial(material)
      .setAttribute('POSITION',attr('VEC3',data.positions))
      .setAttribute('NORMAL',attr('VEC3',data.normals))
      .setAttribute('COLOR_0',attr('VEC3',data.colors))
      .setIndices(doc.createAccessor().setBuffer(buffer).setType('SCALAR').setArray(new Uint32Array(data.indices)))
    if(key==='print'||key==='hardware'||key==='shield')prim.setAttribute('TEXCOORD_0',attr('VEC2',data.uv))
    if(finish!==undefined){
      const color=prim.getAttribute('COLOR_0')!,rgb=color.getArray()!,rgba=new Float32Array(color.getCount()*4)
      for(let i=0,j=0;i<rgb.length;i+=3,j+=4){
        rgba[j]=rgb[i];rgba[j+1]=rgb[i+1];rgba[j+2]=rgb[i+2];rgba[j+3]=finish
      }
      color.setType('VEC4').setArray(rgba)
    }
    weldPrimitive(prim)
    mesh.addPrimitive(prim)
    const pos=prim.getAttribute('POSITION')!,normal=prim.getAttribute('NORMAL')!,index=prim.getIndices()!
    console.log(ship.id,key,pos.getCount(),'vertices',index.getCount()/3,'triangles')
    for(const blob of [new Int32Array([pos.getCount(),index.getCount()]),pos.getArray()!,normal.getArray()!,new Uint32Array(index.getArray()!)])fs.writeSync(stream,blob)
  }
}
fs.closeSync(stream)
await saveHardware(output+'hardware.webp')
if(!process.argv.includes('--fast')){
  execFileSync(process.env.PYTHON||'.work/venv/bin/python',['tools/bake-ao.py','.work/visitors'],{stdio:'inherit'})
  const data=fs.readFileSync('.work/visitors.ao')
  let k=0
  for(const primitive of doc.getRoot().listMeshes().flatMap(mesh=>mesh.listPrimitives())){
    const attribute=primitive.getAttribute('COLOR_0')!,color=attribute.getArray()!
    for(let j=0;j<color.length;j+=attribute.getElementSize()){
      const light=data[k++]/255
      for(let c=0;c<3;c++)color[j+c]*=light
    }
  }
  if(k!==data.length)throw Error('Lighting count mismatch')
}
// The paint, metal and rubber use the same shader with a per-corner
// finish. Draw one opaque hull and simplify its joints together.
for(const mesh of doc.getRoot().listMeshes()){
  const hull=mesh.listPrimitives().filter(p=>p.getMaterial()?.getName()==='craft-hull')
  if(hull.length<2)continue
  mesh.addPrimitive(joinPrimitives(hull))
  for(const primitive of hull)primitive.dispose()
}
await doc.transform(prune({keepAttributes:true}),meshopt({encoder:MeshoptEncoder,level:'medium',quantizePosition:16,quantizeTexcoord:16,quantizeNormal:10,quantizeColor:8}))
await cleanSurfaces(doc)
await io.write(output+'visitors.glb',doc)
