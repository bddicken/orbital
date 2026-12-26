// node --import tsx tools/build-station-light.ts
// Bake the fixed shell at its actual scale. Rotating banks, thermal
// radiators, the arm and doors belong to the live shadow maps only.
import {execFileSync} from 'node:child_process'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {deflateSync} from 'node:zlib'
import {Mesh,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {center,grid,layers,spacing} from '../src/render/station-light'
import {workLamps,workMapSize,workSamples} from '../src/render/work-lights'

const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
loader.register(parser=>{
  parser.json.materials=parser.json.materials.map(({name}:{name:string})=>({name}))
  return {name:'geometryOnly'}
})
const chunks:Buffer[]=[]
let faces=0
const inputs=['station','worksites']
if(process.argv.includes('--stage-hardware'))inputs.push('hardware')
if(process.argv.includes('--stage-visitors'))inputs.push('visitors')
const stage=process.argv.includes('--stage')
const output=stage?'.work/':'public/models/'
for(const file of ['station','worksites','visitors','hardware']){
  const prefix=inputs.includes(file)?output:'public/models/'
  const bytes=await readFile(prefix+file+'.glb')
  const {scene}=await loader.parseAsync(new Uint8Array(bytes).buffer,'')
  scene.updateMatrixWorld(true)
  for(const part of scene.children){
    if(file==='station'&&!['habitat','Cupola'].includes(part.userData.joint))continue
    if(file==='worksites'&&(part.userData.layer!=='solid'||part.userData.joint))continue
    if(file==='hardware'&&part.userData.part!=='Crew lock')continue
    part.traverse(node=>{
      if(!(node instanceof Mesh)||node.material.name==='exterior-glazing')return
      const {index,attributes:{position}}=node.geometry
      const p=new Float32Array(3*position.count),v=new Vector3()
      for(let i=0;i<position.count;i++)
        v.fromBufferAttribute(position,i).applyMatrix4(node.matrixWorld).toArray(p,3*i)
      const idx=Uint32Array.from(index.array)
      const head=new Uint32Array([position.count,idx.length])
      chunks.push(Buffer.from(head.buffer),Buffer.from(p.buffer),Buffer.from(idx.buffer))
      faces+=idx.length/3
    })
  }
}
console.log(faces,'fixed triangles')
const base='.work/station-transfer'
await mkdir('.work',{recursive:true})
await writeFile(base+'.bin',Buffer.concat(chunks))
const lights=workLamps.map(({origin,basis,samples})=>[origin.toArray(),basis.elements,samples.map(p=>p.toArray())])
const only=process.argv.includes('--lights-only')
execFileSync(process.env.PYTHON??'.work/venv/bin/python',
  ['tools/bake-station-light.py',base,...[...grid,...center,spacing,workMapSize].map(String),
    JSON.stringify(lights),only?'lights':'all'],{stdio:'inherit'})
const beam=await readFile(base+'.lights')
if(beam.length!==4*workMapSize**2*workSamples)throw Error('Incomplete work light depths')
await writeFile(output+'work-lights.bin',deflateSync(beam,{level:9}))
if(only)process.exit(0)
const data=await readFile(base+'.raw')
if(data.length!==grid[0]*grid[1]*grid[2]*layers*4)throw Error('Incomplete transfer volume')
const packed=deflateSync(data,{level:9})
await writeFile(output+'station-light.bin',packed)
console.log(packed.length,'bytes compressed')
