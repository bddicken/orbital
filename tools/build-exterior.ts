import {Document,NodeIO} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {meshopt,prune,weldPrimitive} from '@gltf-transform/functions'
import {MeshoptEncoder} from 'meshoptimizer'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import {Build} from './interior/mesh'
import {Fixture} from './worksites/machine'
import {saveExteriorLabels} from './exterior/graphics'
import {crewBarrel,thermalCover} from './exterior/quest'
import {effector,footPlate} from './exterior/lee'
import {boom} from './exterior/boom'
import {knuckle} from './exterior/joints'
import {armature} from '../src/station/canadarm'
import {cupolaExterior,Observatory} from './exterior/cupola'
import {lockLight} from './exterior/lock-light'
import {domeLight} from './exterior/dome-light'
import {serviceWings} from './exterior/russian-arrays'
import {powerRadiators} from './exterior/power-radiator'
import {cooling} from './exterior/cooling'
import {mast,fittings} from './exterior/mast'
import {blanketLid,lidFittings} from './exterior/blanket-box'
import {blanketBase,baseFittings} from './exterior/array-base'
import {rolloutBeam,beamFittings,jumpers} from './exterior/rollout-beam'
import {drumArms,drumFittings} from './exterior/rollout-drum'
import {tetherParts} from './exterior/tether'
import {rider} from './exterior/rider'

const objects=new Map<string,Build>()
function add(name:string,build:(b:Build)=>void){
  const b=new Build()
  build(b)
  objects.set(name,b)
}
const crew=new Fixture(0)
crewBarrel(crew)
objects.set('Crew lock',crew)
const cover=new Fixture(0)
thermalCover(cover)
objects.set('Thermal cover',cover)
const rails=new Map<string,number[][]>()
for(const [i,joint] of armature.entries()){
  const spans:number[][]=[]
  add(joint.name,b=>{
    if(i===0||i===7)effector(b,i===7,spans)
    else if(i===3||i===4)boom(b,i)
    else knuckle(b,i)
  })
  if(spans.length)rails.set(joint.name,spans)
}
add('Boot plate',footPlate)
await MeshoptEncoder.ready
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder})
const output=process.argv.includes('--stage')?'.work':'public/models'
async function exportModel(objects:Map<string,Build>,name:string) {
const doc=new Document()
const scene=doc.createScene('EVA hardware')
const buffer=doc.createBuffer()
const prefix='.work/'+name
fs.mkdirSync('.work',{recursive:true})
fs.mkdirSync('public/models',{recursive:true})
const hatch=name==='hardware'&&!process.argv.includes('--fast')?lockLight(crew,cover):undefined
const stream=fs.openSync(prefix+'.bin','w')
for(const [name,b] of objects){
  const mesh=doc.createMesh(name)
  const cabin=b instanceof Observatory?domeLight(b):undefined
  const fittings=b instanceof Fixture&&b.seats.length?b.seats:undefined
  scene.addChild(doc.createNode(name).setMesh(mesh).setExtras({part:name,spans:rails.get(name),fittings}))
  let count=0
  for(const [key,data] of b.batches){
    const attr=(type:'VEC2'|'VEC3',values:number[])=>doc.createAccessor().setBuffer(buffer).setType(type).setArray(new Float32Array(values))
    // Decals on the machined release arms lie flat. Cloth grain is
    // reserved for the soft panels printed on the suit and robot arm.
    const surface=key==='print'&&(name.startsWith('Roll-out')||name==='Blanket base fittings')?'stencil':key
    const material=doc.createMaterial('exterior-'+surface).setDoubleSided(true)
      .setMetallicFactor(key==='metal'?.63:key==='paint'||key==='mullion'?.24:key==='visor'?.77:.065)
      .setRoughnessFactor(key==='soft'?.88:key==='visor'?.115:key==='metal'?.387:.594)
    const prim=doc.createPrimitive().setMaterial(material)
      .setAttribute('POSITION',attr('VEC3',data.positions))
      .setAttribute('NORMAL',attr('VEC3',data.normals))
      .setAttribute('COLOR_0',attr('VEC3',data.colors))
      .setIndices(doc.createAccessor().setBuffer(buffer).setType('SCALAR').setArray(new Uint32Array(data.indices)))
    if(['print','ceramic','core','peeled','pvr','service','laminate','shield'].includes(key))prim.setAttribute('TEXCOORD_0',attr('VEC2',data.uv))
    const light=cabin?.(data)
    if(light)prim.setAttribute('_CABIN',doc.createAccessor().setBuffer(buffer).setType('VEC2').setArray(light).setNormalized(true))
    const spill=hatch?.(data)
    if(spill)prim.setAttribute('_HATCH',doc.createAccessor().setBuffer(buffer).setType('VEC4').setArray(spill).setNormalized(true))
    weldPrimitive(prim,{overwrite:true})
    mesh.addPrimitive(prim)
    const pos=prim.getAttribute('POSITION')!,normal=prim.getAttribute('NORMAL')!,index=prim.getIndices()!
    count+=index.getCount()/3
    // Duplicate, undamaged skins are alternate states. Keep them out
    // of the AO rays for the two exposed cores during the bake.
    const alt=name==='Third panel'||name==='Port panel'
    // Independent wings share a local hinge frame in the file.
    const shift=name==='Waist hook'?-600:name==='Station hook'?600:name==='Ring'?900:alt?600:name==='Zarya'||name==='Nadir lid'?-600:name==='Nauka'||name==='Trapezoidal lid'?600:name.startsWith('Lid ')?900+Number(name.slice(-1))*40:0
    // Transparent glazing does not occlude the camera wells.
    const transparent=key==='glazing'
    const placement=transparent?1800:name.startsWith('Blanket lid')?-600:name.startsWith('Blanket base')?600:
      name.startsWith('Roll-out drum')?1200:name.startsWith('Roll-out')?-1200:shift
    const enlarged=new Float32Array(pos.getArray()!).map((x,k)=>x*6+(k%3===0?placement:0))
    for(const blob of [new Int32Array([pos.getCount(),index.getCount()]),enlarged,normal.getArray()!,new Uint32Array(index.getArray()!)])fs.writeSync(stream,blob)
  }
  console.log(name,count,'triangles')
}
fs.closeSync(stream)
if(!process.argv.includes('--fast')){
  execFileSync(process.env.PYTHON||'.work/venv/bin/python',['tools/bake-ao.py',prefix],{stdio:'inherit'})
  const data=fs.readFileSync(prefix+'.ao')
  let k=0
  for(const mesh of doc.getRoot().listMeshes())for(const primitive of mesh.listPrimitives()){
    const color=primitive.getAttribute('COLOR_0')!.getArray()!
    const strength=mesh.getName()==='Thermal cover'?.51:mesh.getName()==='Port panel'||mesh.getName().startsWith('Lid ')?0:.88
    for(let j=0;j<color.length;){
      const light=1-(1-data[k++]/255)*strength
      for(let c=0;c<3;c++)color[j++]*=light
    }
  }
  if(k!==data.length)throw Error('Exterior AO count mismatch')
}
await doc.transform(prune({keepAttributes:true}),meshopt({encoder:MeshoptEncoder,level:'medium',quantizePosition:16,quantizeTexcoord:16,quantizeNormal:10,quantizeColor:8}))
await io.write(output+'/'+name+'.glb',doc)
}

if(process.argv.includes('--hardware-only')){
  await exportModel(objects,'hardware')
  process.exit(0)
}
const dome=cupolaExterior()
const suit=new Build()
rider(suit)
if(process.argv.includes('--tether-only')){
  await exportModel(tetherParts(),'tether')
  await saveExteriorLabels(output)
  process.exit(0)
}
if(!['--suit-only','--truss-only','--cooling-only','--service-only'].some(flag=>process.argv.includes(flag))){
  await exportModel(dome,'cupola')
}
if(process.argv.includes('--cupola-only')){
  await saveExteriorLabels(output)
  process.exit(0)
}
if(!['--suit-only','--truss-only','--cooling-only'].some(flag=>process.argv.includes(flag)))
  await exportModel(serviceWings(),'service')
if(process.argv.includes('--service-only'))process.exit(0)
if(!process.argv.includes('--suit-only')&&!process.argv.includes('--truss-only')){
  await exportModel(cooling(),'cooling')
  await exportModel(powerRadiators(),'pvr')
}
if(process.argv.includes('--cooling-only'))process.exit(0)
if(!process.argv.includes('--suit-only')){
  const lattice=new Build(),joints=new Build()
  mast(lattice)
  fittings(joints)
  await exportModel(new Map([
    ['FAST mast',lattice],['FAST fittings',joints],['Blanket lid',blanketLid()],
    ['Blanket lid fittings',lidFittings()],['Blanket base',blanketBase()],['Blanket base fittings',baseFittings()],
    ['Roll-out beam',rolloutBeam()],['Roll-out beam fittings',beamFittings()],['Roll-out jumpers',jumpers()],
    ['Roll-out drum',drumArms()],['Roll-out drum fittings',drumFittings()],
  ]),'truss')
}
if(process.argv.includes('--truss-only')){
  await saveExteriorLabels(output)
  process.exit(0)
}
await exportModel(tetherParts(),'tether')
await saveExteriorLabels(output)
if(!process.argv.includes('--suit-only'))await exportModel(objects,'hardware')
await exportModel(new Map([['Lower torso assembly',suit]]),'rider')
