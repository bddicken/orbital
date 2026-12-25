import {Document,NodeIO} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {meshopt,prune,weldPrimitive} from '@gltf-transform/functions'
import {MeshoptEncoder} from 'meshoptimizer'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import {padTravel,palmToBar} from '../src/station/rail-section'
import {pressureGlove} from './interior/pressure-glove'

const base=pressureGlove(.02),poses=[pressureGlove(.494),pressureGlove(1),pressureGlove(1,true)]
// Measure the inner envelope of the closed pressure glove at one degree
// intervals. Opposite rays share an entry on a centrosymmetric rail. A
// short low-pass filter suppresses fluctuations between knitted ridges.
function aperture(){
  const radius=new Float64Array(180).fill(.035)
  for(const {positions} of poses[1].batches.values())for(let i=0;i<positions.length;i+=3){
    const y=positions[i+1]+palmToBar.y,z=positions[i+2]+palmToBar.z
    const j=(Math.round(Math.atan2(z,y)*180/Math.PI)+180)%180
    radius[j]=Math.min(radius[j],Math.hypot(y,z))
  }
  const min=radius.map((r,i)=>Math.min(r,radius[(i+179)%180],radius[(i+1)%180]))
  return Array.from({length:60},(_,k)=>{
    let total=0,weight=0
    for(let j=-5;j<=5;j++){
      const w=Math.exp(-.5*(j/1.55)**2)
      total+=min[(3*k+j+180)%180]*w
      weight+=w
    }
    return Math.round(total*100000/weight)
  })
}

// The extra morph is additive. Expand/compress only the inside of the
// grasp, with a smooth falloff toward the knuckles and fixed wrist ring.
// The inverse transpose of the radial stretch also turns the pad normals.
function pressure(p:number[],n:number[]){
  const positions=new Array<number>(p.length).fill(0),normals=positions.slice()
  for(let i=0;i<p.length;i+=3){
    const y=p[i+1]+palmToBar.y,z=p[i+2]+palmToBar.z,r=Math.hypot(y,z)
    if(r>=.046||r<.0001)continue
    const a=y/r,b=z/r,t=Math.min(1,(.046-r)/.021)
    const amount=padTravel*t*t*(3-2*t)
    positions[i+1]=a*amount
    positions[i+2]=b*amount
    const inward=(n[i+1]*a+n[i+2]*b)*padTravel*6*t*(1-t)/.021
    const around=(n[i+1]*b-n[i+2]*a)*amount/r
    normals[i+1]=a*inward-b*around
    normals[i+2]=b*inward+a*around
  }
  return {positions,normals}
}

await MeshoptEncoder.ready
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder})
const doc=new Document(),scene=doc.createScene('Spacewalk glove')
const mesh=doc.createMesh('Pressure glove').setWeights([0,0,0,0])
scene.addChild(doc.createNode('Right glove').setMesh(mesh).setExtras({aperture:aperture()}))
const buffer=doc.createBuffer()
fs.mkdirSync('.work',{recursive:true})
fs.mkdirSync('public/models',{recursive:true})
const stream=fs.openSync('.work/eva-glove.bin','w')
for(const [key,data] of base.batches){
  const attr=(values:number[])=>doc.createAccessor().setBuffer(buffer).setType('VEC3').setArray(new Float32Array(values))
  const material=doc.createMaterial('glove-'+key).setDoubleSided(true).setMetallicFactor(key==='metal'?.58:.042)
    .setRoughnessFactor(key==='soft'||key==='print'?.93:key==='rubber'?.337:.42)
  const prim=doc.createPrimitive().setMaterial(material).setAttribute('POSITION',attr(data.positions))
    .setAttribute('NORMAL',attr(data.normals)).setAttribute('COLOR_0',attr(data.colors))
    .setIndices(doc.createAccessor().setBuffer(buffer).setType('SCALAR').setArray(new Uint32Array(data.indices)))
  if(key==='print')prim.setAttribute('TEXCOORD_0',doc.createAccessor().setBuffer(buffer).setType('VEC2').setArray(new Float32Array(data.uv)))
  for(const pose of poses){
    const alternate=pose.batches.get(key)!
    if(alternate.positions.length!==data.positions.length)throw Error('Mismatched pose')
    prim.addTarget(doc.createPrimitiveTarget()
      .setAttribute('POSITION',attr(alternate.positions.map((x,i)=>x-data.positions[i])))
      .setAttribute('NORMAL',attr(alternate.normals.map((x,i)=>x-data.normals[i]))))
  }
  const closed=poses[1].batches.get(key)!
  const pads=pressure(closed.positions,closed.normals)
  prim.addTarget(doc.createPrimitiveTarget()
    .setAttribute('POSITION',attr(pads.positions))
    .setAttribute('NORMAL',attr(pads.normals)))
  weldPrimitive(prim,{overwrite:true})
  mesh.addPrimitive(prim)
  const pos=prim.getAttribute('POSITION')!,normal=prim.getAttribute('NORMAL')!,index=prim.getIndices()!
  console.log(key,pos.getCount(),'vertices',index.getCount()/3,'triangles')
  // The general AO baker is calibrated for station hardware. Raising
  // the scale gives a ray offset of 0.25 mm and 93 mm of occlusion range.
  const enlarged=new Float32Array(pos.getArray()!).map(x=>x*28)
  for(const blob of [new Int32Array([pos.getCount(),index.getCount()]),enlarged,normal.getArray()!,new Uint32Array(index.getArray()!)])fs.writeSync(stream,blob)
}
fs.closeSync(stream)
execFileSync(process.env.PYTHON||'.work/venv/bin/python',['tools/bake-ao.py','.work/eva-glove'],{stdio:'inherit'})
const ao=fs.readFileSync('.work/eva-glove.ao')
let k=0
for(const primitive of mesh.listPrimitives()){
  const color=primitive.getAttribute('COLOR_0')!.getArray()!
  for(let j=0;j<color.length;){
    const light=ao[k++]/255
    for(let c=0;c<3;c++)color[j++]*=light
  }
}
if(k!==ao.length)throw Error('Glove lighting data mismatch')
await doc.transform(prune({keepAttributes:true}),meshopt({encoder:MeshoptEncoder,level:'medium',quantizePosition:16,quantizeNormal:12,quantizeColor:8}))
const out=process.argv.includes('--stage')?'.work':'public/models'
await io.write(out+'/eva-glove.glb',doc)

