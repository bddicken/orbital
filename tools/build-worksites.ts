// Rebuild with node --import tsx tools/build-worksites.ts after the station
// export. The main meshes are always present for picking, contact and depth.
// Finer fittings and printed markings are independent of contact.
import {cleanSurfaces} from './surface-indices'
import {Document,NodeIO,type Primitive} from '@gltf-transform/core'
import {ALL_EXTENSIONS,EXTTextureWebP} from '@gltf-transform/extensions'
import {meshopt,prune,weldPrimitive} from '@gltf-transform/functions'
import {MeshoptEncoder} from 'meshoptimizer'
import {execFileSync} from 'node:child_process'
import {readFileSync,mkdirSync,openSync,writeSync,closeSync} from 'node:fs'
import {saveTags} from './worksites/markings'
import {Worksite} from './worksites/machine'
import {carriage,trussMounts} from './worksites/carriage'
import {insulation} from './worksites/insulation'
import {Box3,Matrix4,Vector3} from 'three'
import {grapple,grappleFixtures,type Mount} from './worksites/grapple'
import {avionics} from './worksites/avionics'
import {kibo} from './worksites/jemrms'
import {gasTanks} from './worksites/quest-tanks'
import {equipmentLock} from './worksites/equipment-lock'
import {exitRail} from './worksites/exit-rail'
import {covers} from './worksites/port-cover'
import {receptacles} from './worksites/receptacles'
import {umbilicals,forwardBank} from './worksites/umbilicals'
import {antennas} from './worksites/antennas'
import {stowage} from './worksites/stowage'
import {zvezda} from './worksites/zvezda'
import {nauka} from './worksites/nauka'
import {zarya} from './worksites/zarya'
import {bays} from './worksites/bays'
import {porch} from './worksites/porch'
import {zenith} from './worksites/zenith'
import {poisk} from './worksites/poisk'
import {poiskEquipment} from './worksites/poisk-equipment'
import {poiskRails} from './worksites/poisk-rails'
import {strela} from './worksites/strela'
import {labHarness} from './worksites/lab-harness'
import {labWindow} from './worksites/worf'
import {worf} from '../src/station/worf'
import {jemPanels} from './worksites/jem-panels'
import {jemAirlock} from './worksites/jem-airlock'
import {jemWindows} from './worksites/jem-window'
import {exchangeUnits,toolSockets} from './worksites/jem-oru'
import {jemPorts} from '../src/station/kibo-shutters'

const jemLids=new Map(jemPorts.map(({lid},i)=>[lid,i]))
const work=[grapple(),umbilicals(),carriage(false),carriage(true),trussMounts(),forwardBank(),
  ...insulation(),avionics(1),avionics(-1),...receptacles(),...covers(),exitRail(),...zenith(),...porch(),...antennas(),...stowage(),...zvezda(),...nauka(),...zarya(),...bays(),...poisk(),poiskEquipment(),poiskRails(),...strela(),equipmentLock(),gasTanks(),...kibo(),...labWindow(),labHarness(),
  jemAirlock(),...jemWindows(),jemPanels(),exchangeUnits()]
const prefix='.work/worksites'
const destination=process.argv.includes('--stage')?'.work':'public/models'
mkdirSync('.work',{recursive:true})
await saveTags(prefix+'.webp')
await MeshoptEncoder.ready
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder})
const doc=new Document()
const scene=doc.createScene('ISS exterior fittings'),buffer=doc.createBuffer()
const sheet=doc.createTexture('EVA markings').setImage(readFileSync(prefix+'.webp')).setMimeType('image/webp')
doc.createExtension(EXTTextureWebP).setRequired(true)
const style=doc.createMaterial('EVA fittings').setDoubleSided(true)
const decal=doc.createMaterial('EVA stencil').setBaseColorTexture(sheet).setDoubleSided(true).setMetallicFactor(.08).setRoughnessFactor(.59)
const surfaces=new Map<string,[number,number]>([
  ['metal',[.354,.76]],['machined',[.261,.84]],['paint',[.538,.25]],
  ['anodized',[.459,.59]],['soft',[.779,.025]],['rubber',[.605,.046]],
  ['braid',[.593,.26]],['print',[.59,.08]],['tape',[.779,.028]],
  ['taut',[.739,.025]],['tautTape',[.739,.028]],
  ['window',[.104,.061]],
])

const occluders:{prim:Primitive;copies:number}[]=[]
const stream=openSync(prefix+'.bin','w')

let prototypes=0
function assemble(site:Worksite,layer:'solid'|'trim'|'lettering',placements?:Omit<Mount,'powered'>[],mounted=false){
  const positions:number[]=[],normals:number[]=[],colors:number[]=[],index:number[]=[],ids:number[]=[],uv:number[]=[]
  const print=layer==='lettering'
  for(const b of site.fixtures){
    const batches=layer==='trim'?b.trim.batches:b.batches
    // A shared fixture is one rigid object. Its bevels and guides
    // reduce together, with the little studs still drawn separately.
    const all=placements?[...batches,...b.trim.batches]:batches
    for(const [type,part] of all){
      if((type==='print')!==print)continue
      const start=positions.length/3
      const property=surfaces.get(type)
      if(!property)throw Error('Unknown finish '+type)
      for(const i of part.indices)index.push(start+i)
      for(let j=0;j<part.positions.length;j+=3){
        const i=j/3
        positions.push(part.positions[j],part.positions[j+1],part.positions[j+2])
        normals.push(part.normals[j],part.normals[j+1],part.normals[j+2])
        colors.push(part.colors[j],part.colors[j+1],part.colors[j+2],1)
        ids.push(b.element+1)
        if(print)uv.push(part.uv[i*2],part.uv[i*2+1])
        else uv.push(...property)
      }
    }
  }
  if(!index.length)return
  const name=site.name+' '+layer
  if(![positions,normals,colors,uv].every(v=>v.every(Number.isFinite)))throw Error('Invalid '+name)
  const attr=(type:'VEC2'|'VEC3'|'VEC4'|'SCALAR',array:Float32Array<ArrayBuffer>|Uint16Array<ArrayBuffer>|Uint32Array<ArrayBuffer>)=>
    doc.createAccessor().setType(type).setBuffer(buffer).setArray(array)
  const prim=doc.createPrimitive().setMaterial(print?decal:style)
    .setAttribute('POSITION',attr('VEC3',new Float32Array(positions)))
    .setAttribute('NORMAL',attr('VEC3',new Float32Array(normals)))
    .setAttribute('COLOR_0',attr('VEC4',new Float32Array(colors)))
    .setAttribute('TEXCOORD_0',attr('VEC2',new Float32Array(uv)))
    .setIndices(attr('SCALAR',new Uint32Array(index)))
  if(!placements)prim.setAttribute('_ELEMENT',attr('SCALAR',new Uint16Array(ids)))
  weldPrimitive(prim,{overwrite:true})
  const fittings=layer==='solid'?site.fixtures.flatMap(b=>b.seats):undefined
  const mesh=doc.createMesh(name).addPrimitive(prim)
  if(placements){
    for(const {id,joint,matrix} of placements){
      const pose=new Matrix4().fromArray(matrix)
      const seats=fittings!.map(row=>{
        const p=new Vector3().fromArray(row).multiplyScalar(.0001).applyMatrix4(pose)
        const n=new Vector3().fromArray(row,3).transformDirection(pose)
        return [...[...p,...n].map(q=>Math.round(q*10000)),row[6]]
      })
      scene.addChild(doc.createNode(name+' '+id).setMatrix(pose.elements).setMesh(mesh)
        .setExtras({worksite:site.name,layer,fittings:seats,sourceElement:id,joint}))
    }
  }else{
    const runs=layer==='solid'?site.fixtures.flatMap(b=>b.spans):[]
    const axes=layer==='solid'?[...site.fixtures.flatMap(b=>b.gripAxes),...site.fixtures.flatMap(b=>b.pathAxes)]:[]
    const curves=layer==='solid'?site.fixtures.flatMap(b=>b.gripPaths):[]
    scene.addChild(doc.createNode(name).setMesh(mesh).setExtras({worksite:site.name,layer,fittings,poiskSide:site.poiskSide,
      shutterCover:site.name===worf.lid||undefined,jemPane:jemLids.get(site.name),
      spans:runs.length?runs:undefined,gripAxes:axes.some(Boolean)?axes:undefined,
      gripPaths:curves.length?curves:undefined}))
  }
  const pos=prim.getAttribute('POSITION')!,normal=prim.getAttribute('NORMAL')!,idx=prim.getIndices()!
  console.log(name,idx.getCount()/3,'triangles',fittings?.length??0,'sockets')
  if(!print){
    // Resolve creases and the shadow beneath washers at a finer scale
    // than on the full assembly. Alpha stores visibility independently
    // of the metal's colour and the shadow from the directional light.
    // The Kibo sockets are mounted on the covers in this same file.
    // Trace all sixteen in place, then average the samples in local
    // vertex order. The cloth keeps the individual contact shadows.
    const poses=mounted?placements:undefined
    occluders.push({prim,copies:poses?.length??1})
    // The grapple bases are in a different file. Bake those prototypes
    // in isolation, away from the model and from one another.
    const shift=placements&&!poses?36+4*prototypes++:0
    // Tape lies within a millimetre or two of the cloth and must not shade it.
    const finish=prim.getAttribute('TEXCOORD_0')!.getArray()!,flat=surfaces.get('tape')![1]
    const enlarged=Float32Array.from(pos.getArray()!,(x,i)=>(x+(i%3===0?shift+(Math.abs(finish[2*(i/3|0)+1]-flat)<.0005?900:0):0))*10)
    const header=new Int32Array([pos.getCount(),idx.getCount()]),faces=Uint32Array.from(idx.getArray()!)
    const vectors=normal.getArray()! as Float32Array
    if(poses){
      const point=new Vector3(),xyz=new Float32Array(enlarged.length),n=new Float32Array(vectors.length)
      for(const {matrix} of poses){
        const pose=new Matrix4().fromArray(matrix)
        pose.setPosition(point.setFromMatrixPosition(pose).multiplyScalar(10))
        for(let i=0;i<xyz.length;i+=3){
          point.fromArray(enlarged,i).applyMatrix4(pose).toArray(xyz,i)
          point.fromArray(vectors,i).transformDirection(pose).toArray(n,i)
        }
        for(const v of [header,xyz,n,faces])writeSync(stream,v)
      }
    }else for(const v of [header,enlarged,vectors,faces])writeSync(stream,v)
  }
}
// Combine nearby trim and ink, keeping the source IDs on each triangle.
// Sixteen-bit positions across the entire station can round a stencil
// through its backing. Limit each coordinate step to about 0.3 mm.
const groups:{box:Box3;site:Worksite}[]=[]
const point=new Vector3(),span=new Box3()
for(const area of work){
  assemble(area,'solid')
  // Keep the trim and ink on each moving part in its own frame.
  if(area.poiskSide||area.name===worf.lid||jemLids.has(area.name)){
    assemble(area,'trim')
    assemble(area,'lettering')
    continue
  }
  const box=new Box3()
  for(const b of area.fixtures){
    for(const batch of [...b.trim.batches.values(),b.batches.get('print')]){
      if(batch)box.union(span.setFromArray(batch.positions))
    }
  }
  if(box.isEmpty())continue
  let group=groups.find(g=>{
    span.copy(g.box).union(box).getSize(point)
    return Math.max(point.x,point.y,point.z)<=19.5
  })
  if(!group){
    group={box:new Box3(),site:new Worksite('Station '+groups.length)}
    groups.push(group)
  }
  group.box.union(box)
  group.site.fixtures.push(...area.fixtures)
}
for(const {site} of groups){
  assemble(site,'trim')
  assemble(site,'lettering')
}
for(const {site,placements} of grappleFixtures())assemble(site,'solid',placements)
const sockets=toolSockets()
assemble(sockets.site,'solid',sockets.placements,true)
closeSync(stream)
if(!process.argv.includes('--fast')){
  execFileSync(process.env.PYTHON||'.work/venv/bin/python',['tools/bake-ao.py',prefix],{
    stdio:'inherit',env:{AO_SAMPLES:'128',...process.env},
  })
  const ao=readFileSync(prefix+'.ao')
  let cursor=0
  for(const {prim,copies} of occluders){
    const color=prim.getAttribute('COLOR_0')!,tint=color.getArray()!,stride=color.getCount()
    for(let i=0;i<stride;i++){
      let sum=0
      for(let j=0;j<copies;j++)sum+=ao[cursor+i+j*stride]
      tint[i*4+3]=sum/(255*copies)
    }
    cursor+=stride*copies
  }
  if(cursor!==ao.length)throw Error('Incorrect hardware occlusion size')
}
await doc.transform(prune({keepAttributes:true}),meshopt({encoder:MeshoptEncoder,level:'medium',
  quantizePosition:16,quantizeNormal:10,quantizeColor:8,quantizeTexcoord:15}))
await cleanSurfaces(doc)
await io.write(destination+'/worksites.glb',doc)
