import fs from 'node:fs'
import {fitSupports} from './rail-mounts.mjs'
import {execFileSync} from 'node:child_process'

// Work on the original triangles in metres, before any mesh reduction.
export function separateRails(doc, parts, slices) {
  const stream=fs.openSync('.work/rails.bin','w')
  const jobs=[]
  for(const {group,node,prim} of slices){
    const pos=prim.getAttribute('POSITION')
    const idx=prim.getIndices()
    for(const data of [new Int32Array([pos.getCount(),idx.getCount()]),new Float32Array(pos.getArray()),new Uint32Array(idx.getArray())]){
      fs.writeSync(stream,data)
    }
    jobs.push([group,/^(FGB|MRM|SM_|MLM|Russian)/.test(node),node==='IROSA'])
  }
  fs.closeSync(stream)
  fs.writeFileSync('.work/rail-parts.json',JSON.stringify(jobs))
  execFileSync(process.env.PYTHON||'.work/venv/bin/python',['tools/handrails.py'],{stdio:'inherit'})
  const masks=fs.readFileSync('.work/rail-groups.bin')
  const rails=doc.createMaterial('EVA handrail').setBaseColorFactor([.8,.456,.125,1])
    .setMetallicFactor(.71).setRoughnessFactor(.33).setDoubleSided(true)
  const cuts=[]
  let m=0
  for(const {prim,group} of slices){
    const rest=[],grip=[]
    const attr=prim.getIndices()
    const array=attr.getArray()
    for(let i=0;i<array.length;i+=3){
      const batch=masks[m++]?grip:rest
      batch.push(array[i],array[i+1],array[i+2])
    }
    if(!grip.length)continue
    const cut=doc.createPrimitive().setMaterial(rails)
    for(const name of ['POSITION','NORMAL','_ELEMENT'])cut.setAttribute(name,prim.getAttribute(name))
    cut.setIndices(attr.clone().setArray(new Uint32Array(grip)))
    prim.setIndices(attr.clone().setArray(new Uint32Array(rest)))
    cuts.push({prim,cut,group})
    const batches=parts.get(group)
    if(!batches.has('Grips'))batches.set('Grips',[])
    batches.get('Grips').push(cut)
  }
  if(m!==masks.length)throw Error('Rail extraction count mismatch')
  const paths=JSON.parse(fs.readFileSync('.work/rail-paths.json','utf8'))
  const {mounts,...wells}=fitSupports(doc,parts,cuts,paths)
  fs.writeFileSync('.work/rail-wells.json',JSON.stringify(wells))
  fs.writeFileSync('.work/rail-paths.json',JSON.stringify(paths))
  return {spans:paths,mounts}
}
