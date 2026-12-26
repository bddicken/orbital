// node tools/list-station-parts.mjs <node ids|x,y,z,r> [min size]
// Lists the connected pieces of the source assembly in station metres, with
// the numbers that worksites/replace.mjs expects.
import {NodeIO} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {compactPrimitive,transformPrimitive} from '@gltf-transform/functions'
import draco3d from 'draco3dgltf'
import {components} from './islands.mjs'
const [,,what,smallest='0']=process.argv
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder':await draco3d.createDecoderModule()})
const doc=await io.read('.work/raw/igoal-git.glb')
doc.getRoot().listScenes()[0].listChildren()[0].setScale([.0254,-.0254,-.0254])
const v=what.split(',').map(Number),sphere=what.includes('@')
const near=sphere&&what.replace('@','').split(',').map(Number)
for(const [id,node] of doc.getRoot().listNodes().entries()){
  if(!node.getMesh()||!sphere&&!v.includes(id))continue
  for(const p of node.getMesh().listPrimitives()){
    compactPrimitive(p);transformPrimitive(p,node.getWorldMatrix())
    const list=[...components(p)],rows=[]
    list.forEach(({lo,hi,vertices},i)=>{
      const size=hi.map((x,k)=>x-lo[k])
      if(Math.max(...size)<+smallest)return
      if(near&&Math.hypot(...lo.map((x,k)=>Math.max(x-near[k],0,near[k]-hi[k])))>near[3])return
      rows.push(`  ${i} tris ${vertices.length/3} at ${lo.map((x,k)=>((x+hi[k])/2).toFixed(3))} size ${size.map(x=>x.toFixed(3))}`)
    })
    if(rows.length)console.log(id,node.getName(),p.getMaterial()?.getName(),'pieces',list.length,'triangles',p.getIndices().getCount()/3+'\n'+rows.join('\n'))
  }
}
