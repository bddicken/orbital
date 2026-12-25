// Small props for the Easter eggs. They are separate from the cabin files
// because the light bake never sees them: node --import tsx tools/build-keepsakes.ts
import fs from 'node:fs'
import {Build,Random} from './interior/mesh'
import {prepareSuit} from './interior/emu'
import {orlan} from './interior/orlan'
import {gorilla,plush} from './keepsakes/creatures'
import {bell,bricks,chess,guitar,intBall,spatula,stockings,tomatoes,toolbag} from './keepsakes/objects'
import {save,type Part} from './keepsakes/export'

async function suitsat():Promise<Part[]>{
  await prepareSuit()
  const b=new Build(true)
  orlan(b,new Random(2006),0)
  // Printed labels need the cabin's texture atlas. The suit flew without
  // most of them anyway. Keep the shell and add the helmet aerial.
  b.batches.delete('print')
  b.at([0,.7,.02],()=>{
    b.box([0,0,0],[.1,.05,.085],0x22262a,'metal',.008)
    b.rod([.02,.02,0],[.05,.44,-.03],.0042,0xc9cdcc,'metal',8)
    b.box([-.03,.03,.01],[.022,.018,.022],0xb89545,'metal',.003)
  })
  return [{name:'suit',build:b}]
}
const models:Record<string,[()=>Part[]|Promise<Part[]>,number]>={
  gorilla:[gorilla,.1],guitar:[guitar,.1],bell:[bell,.05],tomatoes:[tomatoes,.02],'int-ball':[intBall,.03],bricks:[bricks,.03],
  chess:[chess,.02],plush:[plush,.05],spatula:[spatula,.04],toolbag:[toolbag,.12],suitsat:[suitsat,.25],stockings:[stockings,.05],
}
const only=process.argv.slice(2)
const output='public/interior/keepsakes/'
fs.mkdirSync(output,{recursive:true})
for(const [name,[draw,reach]] of Object.entries(models)){
  if(only.length&&!only.includes(name))continue
  const triangles=await save(output+name+'.glb',await draw(),reach)
  console.log(name,triangles,'triangles',Math.round(fs.statSync(output+name+'.glb').size/1024)+' KiB')
}
