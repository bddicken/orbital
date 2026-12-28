import {Document,NodeIO} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {meshopt,prune,weldPrimitive} from '@gltf-transform/functions'
import {MeshoptEncoder} from 'meshoptimizer'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import {padTravel,palmToBar} from '../src/station/rail-section'
import {pressureGlove} from './interior/pressure-glove'
import {orlanCuff} from './orlan/cuff'

const orlan=process.argv.includes('--orlan')
const file=orlan?'orlan-glove':'eva-glove'
const glove=(grasp:number,open=false)=>pressureGlove(grasp,open,orlan?orlanCuff:undefined)
const base=glove(.02),poses=[glove(.494),glove(1),glove(1,true)]
// Intersect each diameter with the actual edges of the closed glove.
// A nearest-vertex estimate changes when the rib pitch or the number
// of samples around a finger changes. Opposite ray directions share
// an entry because the handrail has twofold rotational symmetry.
function aperture(){
  const n=60
  return Array.from({length:n},(_,k)=>{
    const c=Math.cos(k*Math.PI/n),s=Math.sin(k*Math.PI/n)
    let radius=.035
    for(const {positions:p,indices} of poses[1].batches.values()){
      for(let j=0;j<indices.length;j++){
        const a=3*indices[j],b=3*indices[j%3===2?j-2:j+1]
        const y=p[a+1]+palmToBar.y,z=p[a+2]+palmToBar.z
        const u=p[b+1]+palmToBar.y,v=p[b+2]+palmToBar.z
        const d=c*z-s*y,e=c*v-s*u
        if(d*e>0||d===e)continue
        radius=Math.min(radius,Math.abs((y*v-z*u)/(e-d)))
      }
    }
    return Math.round(radius*100000)
  })
}

// For the wrist solver, project the closed hand along the shaft. The
// forearm has its own obstruction test beyond the leading part of the
// cuff. Keep the extremal points for a turn about the contact centre.
function outline(){
  const rim:number[][]=[]
  for(let i=0;i<72;i++){
    const a=Math.PI*i/36,c=Math.cos(a),s=Math.sin(a)
    let h=0,d=0
    for(const {positions:p} of poses[1].batches.values())for(let j=0;j<p.length;j+=3){
      const y=p[j+1]+palmToBar.y,z=p[j+2]+palmToBar.z
      if(z<.16&&y*c+z*s>h*c+d*s){h=y;d=z}
    }
    if(!rim.some(([y,z])=>Math.hypot(h-y,d-z)<.0005))
      rim.push([Math.round(h*1e4)/1e4,Math.round(d*1e4)/1e4])
  }
  return rim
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
scene.addChild(doc.createNode('Right glove').setMesh(mesh).setExtras({aperture:aperture(),outline:outline()}))
const buffer=doc.createBuffer()
fs.mkdirSync('.work',{recursive:true})
fs.mkdirSync('public/models',{recursive:true})
const stream=fs.openSync('.work/'+file+'.bin','w')
for(const [key,data] of base.batches){
  const attr=(values:number[])=>doc.createAccessor().setBuffer(buffer).setType('VEC3').setArray(new Float32Array(values))
  const material=doc.createMaterial('glove-'+key).setDoubleSided(true).setMetallicFactor(key==='optical'?.96:key==='metal'?.58:key==='rubber'?0:.042)
    .setRoughnessFactor(key==='optical'?.09:key==='soft'||key==='print'?.93:key==='rubber'?.337:.42)
  if(!orlan&&(key==='braid'||key==='optical'))material.setExtras({rightHand:true})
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
execFileSync(process.env.PYTHON||'.work/venv/bin/python',['tools/bake-ao.py','.work/'+file],{stdio:'inherit'})
const ao=fs.readFileSync('.work/'+file+'.ao')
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
await io.write(out+'/'+file+'.glb',doc)

