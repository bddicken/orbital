import {daylight,lightBores,portLayout,transmitted,screenTransfer} from './interior/window-light'
import {volumeGrid} from './interior/volume'
import {receivesSun} from '../src/station/window-layout'
import {lightPoses} from '../src/station/cabin-assets'
import {selfLit,surface,transparent} from './interior/light-input'
import {pressureAssembly,inboardHatch} from './interior/crewlock'
import type {HatchPart} from '../src/station/quest'
import {poiskLeaf,poiskMotion,releaseKey} from './interior/fittings/poisk-hatch'
import {russianPlug} from './interior/docking'
import {hatchMotion} from './interior/fittings/ev-hatch'
import {quarterLeaf} from './interior/quarters'
import {prepareSuit} from './interior/emu'
import {Document,NodeIO,type Primitive} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {meshopt,prune,weldPrimitive} from '@gltf-transform/functions'
import {MeshoptEncoder,MeshoptSimplifier} from 'meshoptimizer'
import {beltLighting} from './interior/fittings/run-belt'
import {distantModel} from './interior/distant'
import {copyIllumination,illumination} from './interior/surface-pages'
import {sections} from './interior/sections'
import {separate} from './interior/layers'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {cabins,modules,type RoomId,type XYZ} from '../src/station/layout'
import {eggs} from '../src/discovery/eggs'
import {Build,Random,Y,Z} from './interior/mesh'
import type {Motion} from '../src/station/mechanisms'
import {cabin} from './interior/racks'
import {tunnel} from './interior/bulkheads'
import {cupola,shutterWheel} from './interior/cupola'
import {saveAtlas,mapLabels,paperwork} from './interior/atlas'

const fast=process.argv.includes('--fast'),rebake=process.argv.includes('--rebake')
const selected=process.argv.find(s=>s.startsWith('--rooms='))?.slice(8).split(',')
if(selected?.some(id=>!cabins.some(room=>id===room.id)))throw Error('Unknown room')
// Include the receivers when previewing edits to Node 3. For a single
// receiver we only need its neighbour and Cupola for the panes pass.
const fromNode3=new Set(['cupola','bishop','leonardo'])
if(selected?.includes('tranquility')){
  for(const id of fromNode3)if(!selected.includes(id))selected.push(id)
}
if(selected?.some(id=>id==='tranquility'||fromNode3.has(id))){
  for(const id of ['cupola','tranquility'])if(!selected.includes(id))selected.push(id)
}
const folder='.work/interior/'
const output=selected?folder+'sample/':process.argv.includes('--stage')?folder+'stage/':'public/interior/'
for(const dir of [folder,folder+'bays/',output,output+'detail/',output+'light/',output+'rooms/'])fs.mkdirSync(dir,{recursive:true})
await Promise.all([MeshoptEncoder.ready,MeshoptSimplifier.ready])
await prepareSuit()
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder})
const finishes=['metal','anodized','paint','soft','rubber','polymer','grip','lamp','print','screen','window','visor','braid','tracer','leaf','fruit','growLight','instrumentGlass','optical','film','oil','machined','laminate','spun','netting','tread','impeller']
function bundle(title:string){
  const doc=new Document(),scene=doc.createScene(title)
  const buffer=doc.createBuffer()
  const materials=finishes.map(k=>doc.createMaterial(k).setDoubleSided(true).setMetallicFactor(0).setRoughnessFactor(.72))
  function emit(b:Build,nodeName:string,extras:Record<string,unknown>){
    const mesh=doc.createMesh(nodeName)
    scene.addChild(doc.createNode(nodeName).setMesh(mesh).setExtras(extras))
    const prims:Primitive[]=[]
    for(const [key,batch] of b.batches){
      const attr=(type:'VEC2'|'VEC3',values:ArrayLike<number>)=>doc.createAccessor().setBuffer(buffer).setType(type).setArray(new Float32Array(values))
      if(!materials[finishes.indexOf(key)])throw Error('Unknown finish '+key)
      const p=doc.createPrimitive().setMaterial(materials[finishes.indexOf(key)])
        .setAttribute('POSITION',attr('VEC3',batch.positions))
        .setAttribute('COLOR_0',attr('VEC3',batch.colors))
        .setIndices(doc.createAccessor().setBuffer(buffer).setType('SCALAR').setArray(new Uint32Array(batch.indices)))
      if(batch.normals.length)p.setAttribute('NORMAL',attr('VEC3',batch.normals))
      if(key==='print'||key==='laminate'||key==='screen'||key==='braid'||key==='tracer'||key==='leaf'||key==='fruit'||key==='machined'||key==='spun'||key==='netting'||key==='lamp')p.setAttribute('TEXCOORD_0',attr('VEC2',batch.uv))
      const cloth=key==='soft'?batch.weave():undefined
      if(cloth)p.setAttribute('_SEWN',doc.createAccessor().setBuffer(buffer)
        .setType('VEC4').setArray(cloth).setNormalized(true))
      const sheets=batch.lining()
      if(sheets)p.setAttribute('_SHEET',attr('VEC3',sheets))
      weldPrimitive(p)
      mesh.addPrimitive(p)
      prims.push(p)
    }
    b.batches.clear()
    return prims
  }
  return {doc,emit}
}
async function save(doc:Document,out:string){
  await doc.transform(prune({keepAttributes:true}),meshopt({encoder:MeshoptEncoder,level:'medium',
    quantizePosition:16,quantizeTexcoord:16,quantizeNormal:8,quantizeColor:8}))
  if(!out.endsWith('cabins.glb'))sections(doc)
  await io.write(out,doc)
}
const distant=bundle('Through the hatches')
const prepared=new Map<RoomId,{base:Primitive[];hasDetail:boolean;doc:Document}>()
const leafParts:Primitive[]=[]
type LightingPose=Pick<Motion,'name'|'pivot'|'axis'|'angle'|'shift'|'behind'|'glazed'|'travel'>&{receivers?:[XYZ,XYZ]}
const movable=new Map<Primitive,LightingPose>()
const concealed=new Set<Primitive>()
const transit=new Set<Primitive>()
const taskLights=new Set<string>()
const signals=new Set<RoomId>()
const portables=new Set<RoomId>()
const glazing:RoomId[]=[]
const ports=new Set<RoomId>()
const consoles=new Set<RoomId>()
const triangles=(list:Primitive[])=>list.reduce((n,p)=>n+p.getIndices()!.getCount()/3,0)
// Only the light solver needs the sheet coordinates. Its result is an
// ordinary second UV set, so drop them before the models are written.
const linings=(prims:Primitive[])=>prims.flatMap(p=>{
  const count=p.getAttribute('POSITION')!.getCount()
  const sheets=p.getAttribute('_SHEET')?.getArray()
  p.setAttribute('_SHEET',null)
  if(transparent(p.getMaterial()!.getName()))return []
  return [sheets?new Float32Array(sheets):new Float32Array(3*count)]
})
const lights=(stream:number,colors:number,prims:Primitive[])=>{
  for(const p of prims){
    const key=p.getMaterial()!.getName()
    if(transparent(key))continue
    surface(stream,colors,key,p.getAttribute('POSITION')!.getArray()!,p.getAttribute('NORMAL')!.getArray()!,
      p.getIndices()!.getArray()!,p.getAttribute('COLOR_0')!.getArray()!)
  }
}

for(const room of cabins){
  if(selected&&!selected.includes(room.id))continue
  const {doc,emit}=bundle(room.name)
  const b=new Build()
  paperwork(room.isRussian)
  if(room.kind==='dome'){
    cupola(b)
    tunnel(b,room,room.openings[0])
  }else cabin(b,room)
  const exits=room.id==='poisk'?[-1,1].map(side=>({side,panel:poiskLeaf(side),latch:releaseKey(side)})):[]
  for(const {panel,latch} of exits){
    separate(panel)
    separate(latch)
    b.moving.push(...panel.moving)
  }
  const {pairs,raised}=separate(b)
  if(pairs)console.log(room.id,'raised',raised,'flush faces')
  const hasDetail=b.bays.size>0
  const shutters=b.moving.filter(p=>!p.motion.behind&&!p.motion.travel&&!p.motion.blower).map(p=>p.motion.name)
  if(shutters.length>254||shutters.length!==new Set(shutters).size)throw Error('Ambiguous covers in '+room.id)
  if(b.lamps.some(l=>l.independent||l.rgb[1]<.24))taskLights.add(room.id)
  if(!fast&&b.signals.length){
    signals.add(room.id)
    fs.writeFileSync(folder+room.id+'.signals',JSON.stringify(b.signals))
  }
  const base=emit(b,room.id,{id:room.id,signals:signals.has(room.id),desk:b.desk,lamps:b.lamps,displays:b.displays,work:b.work,buttons:b.buttons,tanks:b.tanks,shutters,hasDetail,assemblies:b.assemblies.length,probe:!fast})
  for(const {mesh,motion,receivers} of b.moving){
    const group=emit(mesh,motion.name,{owner:room.id,motion})
    // The small rocker casts no moving shadow on the room. Keep its
    // light fixed, independent of the 16 positions of the UV window lid.
    if(!motion.blower)for(const primitive of group)movable.set(primitive,{...motion,receivers})
    base.push(...group)
  }
  for(const exit of exits){
    const {side}=exit
    for(const part of ['panel','latch'] as const){
      const pose=poiskMotion(side,part)
      const group=emit(exit[part],pose.name+' '+side,{poisk:{side,part}})
      for(const primitive of group)movable.set(primitive,pose)
      base.push(...group)
    }
  }
  if(room.id==='crewlock'){
    const attach=(mesh:Build,name:string,hatch:HatchPart)=>{
      const pose=hatchMotion(hatch),group=emit(mesh,name,{hatch})
      for(const p of group){
        movable.set(p,pose)
        if(typeof hatch==='object')concealed.add(p)
      }
      base.push(...group)
    }
    pressureAssembly(room,attach)
  }
  if(room.id==='crewlock'||room.id==='poisk'){
    const plug=new Build(room.id==='crewlock')
    if(room.id==='crewlock')inboardHatch(plug,room)
    else plug.face([0,0,-room.length*.5],Z,Y,()=>russianPlug(plug,new Random(5121)))
    // The inboard hatch is fitted only in the isolated airlock.
    // Register it separately so the open tunnel and occupant light
    // probes stay clear during ordinary cabin visits.
    for(const piece of [plug,...plug.bays.values()])for(const p of emit(piece,'Inboard hatch',{plug:room.id})){
      base.push(p)
      transit.add(p)
      concealed.add(p)
    }
  }
  if(room.id==='cupola'){
    const wheel=new Build()
    shutterWheel(wheel)
    leafParts.push(...emit(wheel,'Shutter knob',{wheel:true}))
  }
  if(room.id==='harmony')for(const leaf of [0,1]){
    const part=new Build()
    quarterLeaf(part,leaf)
    leafParts.push(...emit(part,'CQ door '+leaf,{leaf}))
  }
  fs.writeFileSync(folder+'bays/'+room.id+'.json',JSON.stringify(b.assemblies))
  const detailed=bundle(room.name+' fittings')
  const micro:Primitive[]=[]
  for(const [bay,group] of b.bays)micro.push(...detailed.emit(group,'Rack '+bay,{bay}))
  console.log(room.id,triangles(base),'triangles +',triangles(micro),'close up,',b.assemblies.length,'assemblies')
  prepared.set(room.id,{base,hasDetail,doc})
  const curved=linings([...base,...micro])
  if(!fast){
    const stream=fs.openSync(folder+room.id+'.bin','w')
    const colors=fs.openSync(folder+room.id+'.rgb','w')
    lights(stream,colors,base)
    lights(stream,colors,micro)
    fs.closeSync(stream)
    fs.closeSync(colors)
    fs.writeFileSync(folder+room.id+'.json',JSON.stringify(b.lamps))
    fs.writeFileSync(folder+room.id+'.sheets',curved.some(a=>a.some(v=>v>0))?Buffer.concat(curved.map(a=>Buffer.from(a.buffer))):'')
    fs.writeFileSync(folder+room.id+'.shell',JSON.stringify(b.shell??null))
    const parts=[]
    let first=0
    for(const p of base){
      if(transparent(p.getMaterial()!.getName()))continue
      const n=p.getAttribute('POSITION')!.getCount(),spec=movable.get(p)
      if(transit.has(p))parts.push({first,n,transit:true})
      if(spec)parts.push({first,n,pivot:spec.pivot,axis:spec.axis,angle:spec.angle,shift:spec.shift,
        inside:!!(spec.behind||spec.travel),cover:shutters.indexOf(spec.name)+1,receivers:spec.receivers,poses:lightPoses[room.id]})
      first+=n
    }
    fs.writeFileSync(folder+room.id+'.parts',JSON.stringify(parts))
    const adjacent=fromNode3.has(room.id)?[modules.tranquility]:[]
    fs.writeFileSync(folder+room.id+'.adjacent',JSON.stringify(adjacent.map(other=>({
      id:other.id,matrix:room.inverse.clone().multiply(other.transform).toArray(),
    }))))
  }
  // Each work lamp shares the transport used by the rectangular LCDs,
  // but its light is set directly by its own switch and battery.
  const areas=[...b.displays,...b.work]
  if(!fast&&b.work.length)portables.add(room.id)
  if(areas.length>16)throw Error('Too many area sources in '+room.id)
  if(!fast&&areas.length){
    consoles.add(room.id)
    fs.writeFileSync(folder+room.id+'.displays',JSON.stringify(areas))
  }
  const panes=daylight(room.id)
  if(!fast)volumeGrid(folder,room,areas.length,panes.length)
  if(!fast&&panes.length){
    glazing.push(room.id)
    fs.writeFileSync(folder+room.id+'.panes',JSON.stringify(panes))
    fs.writeFileSync(folder+room.id+'.apertures',JSON.stringify(lightBores(room.id)))
    const field=portLayout(room.id)
    if(field){
      ports.add(room.id)
      fs.writeFileSync(folder+room.id+'.ports',JSON.stringify(field))
    }
  }
  // Only keep one cabin's close-up mesh in memory. The light bake and
  // atlas packer need the complete set of fittings before export.
  if(hasDetail)await io.write(folder+'bays/'+room.id+'.glb',detailed.doc)
}
await saveAtlas([...Array.from(prepared.values(),entry=>entry.base).flat(),...leafParts],output)
if(process.argv.includes('--prepare'))process.exit(0)
if(!fast&&!process.argv.includes('--reuse-light')){
  execFileSync(process.env.PYTHON||'.work/venv/bin/python',['tools/interior/lighting.py',
    ...(rebake?['--rebake']:[]),...prepared.keys()],{stdio:'inherit'})
}
const drop=eggs.find(egg=>egg.model==='water')?.spots[0]
if(!fast&&drop?.room&&prepared.has(drop.room)){
  execFileSync(process.env.PYTHON||'.work/venv/bin/python',['tools/interior/probes.py',
    folder+drop.room+'.bin',output+'light/water.webp',...drop.at.map(String)],{stdio:'inherit'})
}
if(signals.size)execFileSync(process.env.PYTHON||'.work/venv/bin/python',
  ['tools/interior/signal_light.py',...(rebake?['--rebake']:[]),...signals],{stdio:'inherit'})
if(consoles.size)execFileSync(process.env.PYTHON||'.work/venv/bin/python',
  ['tools/interior/screen_light.py',...(rebake?['--rebake']:[]),...consoles],{stdio:'inherit'})
if(portables.size)execFileSync(process.env.PYTHON||'.work/venv/bin/python',
  ['tools/interior/work_light.py',...(rebake?['--rebake']:[]),...portables],{stdio:'inherit'})
if(glazing.length)execFileSync(process.env.PYTHON||'.work/venv/bin/python',
  ['tools/interior/sky.py',...(rebake?['--rebake']:[]),...glazing],{stdio:'inherit'})
if(ports.size){
  execFileSync(process.env.PYTHON||'.work/venv/bin/python',
    ['tools/interior/port_field.py',...(rebake?['--rebake']:[]),...ports],{stdio:'inherit'})
  fs.mkdirSync(output+'optics/',{recursive:true})
  for(const id of ports)fs.copyFileSync(folder+id+'.port.webp',output+'optics/'+id+'.webp')
}
if(!fast)execFileSync(process.env.PYTHON||'.work/venv/bin/python',
  ['tools/interior/probe_volume.py',...(rebake?['--rebake']:[]),...prepared.keys()],{stdio:'inherit'})
if(!fast)execFileSync(process.env.PYTHON||'.work/venv/bin/python',
  ['tools/interior/panel_light.py',...(rebake?['--rebake']:[]),...prepared.keys()],{stdio:'inherit'})
const sunrooms=glazing.filter(receivesSun)
if(sunrooms.length)execFileSync(process.env.PYTHON||'.work/venv/bin/python',
  ['tools/interior/occupant_sun.py',...(rebake?['--rebake']:[]),...sunrooms],{stdio:'inherit'})
for(const [room,{base,hasDetail,doc}] of prepared){
  const fine=hasDetail?await io.read(folder+'bays/'+room+'.glb'):undefined
  const micro=fine?.getRoot().listMeshes().flatMap(mesh=>mesh.listPrimitives())??[]
  mapLabels(micro)
  let pages:ReturnType<typeof illumination>|undefined
  if(!fast){
    const height=await copyIllumination(folder,output+'light/',room,portables.has(room))
    if(signals.has(room))for(const suffix of ['.signals.webp','.signals-small.webp']){
      fs.copyFileSync(folder+room+suffix,output+'light/'+room+suffix)
    }
    fs.copyFileSync(folder+room+'.volume',output+'light/'+room+'.volume')
    if(fs.existsSync(folder+room+'.lamps.webp'))
      fs.copyFileSync(folder+room+'.lamps.webp',output+'light/'+room+'.lamps.webp')
    if(receivesSun(room))fs.copyFileSync(folder+room+'.fill',output+'light/'+room+'.fill')
    pages=illumination(folder,room,height)
    const bytes=fs.readFileSync(folder+room+'.ao')
    const through=transmitted(folder,room,bytes.length/3,output)
    const screens=consoles.has(room)?screenTransfer(folder,room,bytes.length/3):undefined
    const open=base.some(p=>movable.has(p))?fs.readFileSync(folder+room+'.open'):undefined
    const exposed=open?fs.readFileSync(folder+room+'.exposed'):undefined
    const powered=taskLights.has(room)?fs.readFileSync(folder+room+'.powered'):undefined
    const litOpen=powered&&open?fs.readFileSync(folder+room+'.powered-open'):undefined
    if(powered&&powered.byteLength!==bytes.byteLength||litOpen&&litOpen.byteLength!==bytes.byteLength)
      throw Error('Independent light field size mismatch '+room)
    const primitives=new Set(base)
    let offset=0,extended=0
    for(const p of [...base,...micro]){
      const name=p.getMaterial()!.getName()
      if(transparent(name))continue
      const colors=p.getAttribute('COLOR_0')!.getArray()!
      if(movable.has(p)&&open){
        if(!selfLit(name)){
          const values=new Uint8Array(colors.length)
          values.set(open.subarray(extended,extended+colors.length))
          p.setAttribute('COLOR_1',doc.createAccessor().setBuffer(doc.getRoot().listBuffers()[0])
            .setType('VEC3').setArray(values).setNormalized(true))
        }
        extended+=colors.length
      }else if(exposed&&!selfLit(name)){
        // Only fixed surfaces inside a moving cover have a second
        // light sample. Alpha indexes the cover within this cabin.
        const count=colors.length/3
        let changed:Uint8Array<ArrayBuffer>|undefined
        for(let i=0;i<count;i++){
          const src=(offset/3+i)*4,owner=exposed[src+3]
          if(!owner)continue
          changed??=new Uint8Array(count*4)
          changed[4*i+3]=owner
          for(let k=0;k<3;k++)changed[4*i+k]=exposed[src+k]
        }
        if(changed){
          const output=primitives.has(p)?doc:fine!
          p.setAttribute('COLOR_1',output.createAccessor().setBuffer(output.getRoot().listBuffers()[0])
            .setType('VEC4').setArray(changed).setNormalized(true))
        }
      }
      // Retain the surface's true reflectance in COLOR_0. This field
      // holds the light striking it and can change with the cover pose.
      if(!selfLit(name)){
        const target=primitives.has(p)?doc:fine!
        through?.(target,p,offset/3,colors.length/3)
        screens?.(target,p,offset/3,colors.length/3)
        const values=new Uint8Array(bytes.subarray(offset,offset+colors.length))
        p.setAttribute('_IRRADIANCE',target.createAccessor().setBuffer(target.getRoot().listBuffers()[0])
          .setType('VEC3').setArray(values).setNormalized(true))
        if(powered){
          const atRest=powered.subarray(offset,offset+colors.length)
          const active=p.getAttribute('COLOR_1')&&litOpen?litOpen.subarray(offset,offset+colors.length):null
          const put=(name:string,src:Uint8Array)=>p.setAttribute(name,
            target.createAccessor().setBuffer(target.getRoot().listBuffers()[0])
              .setType('VEC3').setArray(new Uint8Array(src)).setNormalized(true))
          if(atRest.some(v=>v>0)||active?.some(v=>v>0)){
            put('_POWERED',atRest)
            if(active)put('_POWERED_1',active)
          }
        }
      }
      offset+=colors.length
    }
    if(offset!==bytes.length||open&&open.length!==extended)throw Error('Lighting data mismatch '+room)
  }
  // Split the vertices for lightmap charts only after reducing the
  // through-hatch view. Those chart seams are not physical edges.
  const visible=base.filter(p=>{
    const motion=movable.get(p)
    return !concealed.has(p)&&(!motion?.behind||motion.glazed)&&!motion?.travel
  })
  distant.emit(distantModel(visible,modules[room]),room,{id:room})
  if(pages){
    for(const p of base){
      const name=p.getMaterial()!.getName()
      if(transparent(name))continue
      if(name==='tread')beltLighting(p)
      pages.apply(doc,p,name!=='tread')
    }
    for(const p of micro)if(!transparent(p.getMaterial()!.getName()))pages.apply(fine!,p)
    pages.check()
  }
  if(fine)await save(fine,output+'detail/'+room+'.glb')
  await save(doc,output+'rooms/'+room+'.glb')
}
await save(distant.doc,output+'cabins.glb')
