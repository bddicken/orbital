// node --import tsx tools/build-station-light.ts
// Bake the fixed shell at its actual scale. Rotating banks, thermal
// radiators, the arm and doors belong to the live shadow maps only.
import {execFileSync} from 'node:child_process'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {deflateSync} from 'node:zlib'
import {Group,Matrix4,Mesh,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {compactGrid,grid,incident,layers,probeBox} from '../src/render/station-light'
import {workLamps,workMapSize,workSamples} from '../src/render/work-lights'
import {sightlines} from '../src/station/daylight'
import {openingArc,Shutters} from '../src/station/cupola'
import {modules} from '../src/station/layout'
import type {Motion} from '../src/station/mechanisms'
import {positionWorf,worf,worfPin} from '../src/station/worf'
import {jemPorts,jemShield,positionJem} from '../src/station/kibo-shutters'
import {stationWindows} from '../src/station/window-layout'
import {windowCut} from '../src/render/window-clip'
import {lidBytes,lidSteps,paneBytes,transferSide,windowRooms} from '../src/render/window-transfer'
import {reflectance,surfaces} from './exterior/reflectance'

const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(surfaces)
const only=process.argv.includes('--lights-only')
const windows=process.argv.includes('--windows-only')
const chunks:Buffer[]=[]
const shells:(string|null)[]=[],colors:Promise<Buffer>[]=[]
let faces=0
const inputs=['station','worksites']
if(process.argv.includes('--stage-hardware'))inputs.push('hardware')
if(process.argv.includes('--stage-visitors'))inputs.push('visitors')
const stage=process.argv.includes('--stage')
const output=stage?'.work/':'public/models/'

function geometry(node:Mesh){
  const {index,attributes:{position}}=node.geometry
  const p=new Float32Array(3*position.count),v=new Vector3()
  for(let i=0;i<position.count;i++)
    v.fromBufferAttribute(position,i).applyMatrix4(node.matrixWorld).toArray(p,3*i)
  const idx=Uint32Array.from(index!.array)
  const head=new Uint32Array([position.count,idx.length])
  return Buffer.concat([Buffer.from(head.buffer),Buffer.from(p.buffer),Buffer.from(idx.buffer)])
}

// The six side lids repeat in their own window coordinates. The large
// circular lid can also cross the sightlines of the two adjacent panes.
const labCover=new Group()
const jemCovers=jemPorts.map(()=>new Group())
async function serviceCover(parts:Buffer[],index:number){
  // The inboard cover travels with the cabin. Use the packed geometry,
  // pivot and travel seen by the pilot, including the lip and pull.
  const root=process.argv.includes('--stage-interior')?'.work/interior/stage/':'public/interior/'
  const bytes=await readFile(root+'rooms/zvezda.glb')
  const {scene}=await loader.parseAsync(new Uint8Array(bytes).buffer,'')
  const lid=scene.children.find(o=>o.userData.motion?.shade===0)
  if(!lid||index<0)throw Error('Missing Zvezda window cover')
  const {pivot,axis,angle}=lid.userData.motion as Motion
  const pin=new Vector3(...pivot),dir=new Vector3(...axis)
  const close=new Matrix4().makeRotationAxis(dir,angle)
  close.setPosition(pin.clone().applyMatrix4(close).negate().add(pin))
  const {transform}=modules.zvezda
  lid.applyMatrix4(close.premultiply(transform))
  lid.updateMatrixWorld(true)
  const start=parts.length
  lid.traverse(o=>{if(o instanceof Mesh)parts.push(geometry(o))})
  if(parts.length===start)throw Error('Empty Zvezda window cover')
  return {pin:pin.applyMatrix4(transform).toArray(),axis:dir.transformDirection(transform).negate().toArray(),
    count:parts.length-start,ports:[index],arc:angle,inward:true}
}
async function windowLids(base:string,panes:{id:string}[]){
  const bytes=await readFile('public/models/cupola.glb')
  const {scene}=await loader.parseAsync(new Uint8Array(bytes).buffer,'')
  const dome=new Shutters(),station=new Group()
  dome.install(station,scene,()=>{})
  dome.all(0,true)
  station.updateMatrixWorld(true)
  const parts:Buffer[]=[]
  const lids=[0,6].map(i=>{
    const hinge=dome.hinges[i],start=parts.length
    hinge.traverse(o=>{if(o instanceof Mesh)parts.push(geometry(o))})
    const pin=new Vector3().setFromMatrixPosition(hinge.matrixWorld)
    const axis=new Vector3(0,1,0).transformDirection(hinge.matrixWorld)
    return {pin:pin.toArray(),axis:axis.toArray(),count:parts.length-start,ports:i===0?[0]:[6,2,3],arc:openingArc}
  })
  const start=parts.length,labIndex=panes.findIndex(p=>p.id==='destiny')
  positionWorf(labCover,1)
  labCover.traverse(o=>{if(o instanceof Mesh)parts.push(geometry(o))})
  if(parts.length===start||labIndex<0)throw Error('Missing Destiny shutter')
  lids.push({pin:worfPin.toArray(),axis:[0,0,-1],count:parts.length-start,ports:[labIndex],arc:worf.arc})
  lids.push(await serviceCover(parts,panes.findIndex(p=>p.id==='zvezda')))
  const kibo=panes.findIndex(p=>p.id==='kibo')
  for(const [pane,cover] of jemCovers.entries()){
    const {pin,axis,lid}=jemPorts[pane],start=parts.length
    positionJem(cover,pane,1)
    cover.traverse(o=>{if(o instanceof Mesh)parts.push(geometry(o))})
    if(parts.length===start||kibo<0||panes[kibo+pane]?.id!=='kibo')throw Error('Missing '+lid)
    lids.push({pin:pin.toArray(),axis:axis.toArray(),count:parts.length-start,ports:[kibo+pane],arc:jemShield.arc})
  }
  await writeFile(base+'.lids',Buffer.concat(parts))
  return {lids,steps:lidSteps}
}
for(const file of ['station','worksites','visitors','hardware']){
  const prefix=inputs.includes(file)?output:'public/models/'
  const bytes=await readFile(prefix+file+'.glb')
  const {scene,parser}=await loader.parseAsync(new Uint8Array(bytes).buffer,'')
  // The vehicle UVs and hardware sheet are generated as a pair, also
  // when a staged visitor model is being evaluated before publication.
  const paint=reflectance(parser,prefix+'hardware.webp')
  scene.updateMatrixWorld(true)
  for(const part of [...scene.children]){
    if(file==='station'&&!['habitat','Cupola'].includes(part.userData.joint))continue
    if(file==='worksites'&&(part.userData.layer!=='solid'||part.userData.joint))continue
    if(file==='worksites'&&(part.userData.shutterCover||part.userData.jemPane!==undefined)){
      const pane=part.userData.jemPane
      const cover=pane===undefined?labCover:jemCovers[pane]
      cover.add(part)
      continue
    }
    if(file==='hardware'&&part.userData.part!=='Crew lock')continue
    part.traverse(node=>{
      if(!(node instanceof Mesh)||node.material.name==='exterior-glazing')return
      chunks.push(geometry(node))
      if(!only){
        colors.push(paint(node))
        shells.push(part.userData.joint==='Cupola'?'cupola':part.userData.worksite==='Poisk viewports'?'poisk':null)
      }
      faces+=node.geometry.index!.count/3
    })
  }
}
console.log(faces,'fixed triangles')
const base='.work/station-transfer'
await mkdir('.work',{recursive:true})
await writeFile(base+'.bin',Buffer.concat(chunks))
const panes=windowRooms.flatMap(id=>stationWindows(id).map(p=>{
  const {center,outward,right,up,round,height,depth,bottom,top}=p
  const cut=windowCut(id)[0]
  return {id,center:center.toArray(),axes:[right.toArray(),up.toArray(),outward.toArray()],
    cut:cut?Math.max(0,-cut.distanceToPoint(center)):0,round,height,depth,bottom,top,rays:Array.from(sightlines(p))}
}))
if(!only){
  await writeFile(base+'.rgb',Buffer.concat(await Promise.all(colors)))
  const covers=await windowLids(base,panes)
  await writeFile(base+'.ports',JSON.stringify({panes,shells,side:transferSide,covers}))
}
const lights=workLamps.map(({origin,basis,samples,bounds})=>
  [origin.toArray(),basis.elements,samples.map(p=>p.toArray()),bounds.toArray()])
const layout={grid,compactGrid,probeBox,sun:incident.map(v=>v.toArray()),workMapSize,lights}
execFileSync(process.env.PYTHON??'.work/venv/bin/python',
  ['tools/bake-station-light.py',base,JSON.stringify(layout),only?'lights':windows?'windows':'all'],{stdio:'inherit'})
if(!only){
  const field=await readFile(base+'.windows')
  if(field.length!==panes.length*paneBytes+lidBytes)throw Error('Incomplete window light field')
  if(!stage)await mkdir('public/interior/light',{recursive:true})
  await writeFile(stage?'.work/exterior.bin':'public/interior/light/exterior.bin',deflateSync(field,{level:9}))
  if(windows)process.exit(0)
}
const beam=await readFile(base+'.lights')
if(beam.length!==4*workMapSize**2*workSamples)throw Error('Incomplete work light depths')
await writeFile(output+'work-lights.bin',deflateSync(beam,{level:9}))
if(only)process.exit(0)
for(const [suffix,[w,h,d]] of [['',grid],['-small',compactGrid]] as const){
  const data=await readFile(base+suffix+'.raw')
  if(data.length!==w*h*d*layers*4)throw Error('Incomplete transfer volume')
  const packed=deflateSync(data,{level:9})
  await writeFile(output+'station-light'+suffix+'.bin',packed)
  console.log(w,h,d,packed.length,'bytes compressed')
}
