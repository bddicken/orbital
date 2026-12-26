// Small props for the Easter eggs. They are separate from the cabin files
// because the light bake never sees them: node --import tsx tools/build-keepsakes.ts
import fs from 'node:fs'
import {gorilla,plush} from './keepsakes/creatures'
import {bell,bricks,chess,guitar,intBall,spatula,stockings,tomatoes} from './keepsakes/objects'
import {save,type Part} from './keepsakes/export'

const models:Record<string,[()=>Part[]|Promise<Part[]>,number]>={
  gorilla:[gorilla,.1],guitar:[guitar,.1],bell:[bell,.05],tomatoes:[tomatoes,.02],'int-ball':[intBall,.03],bricks:[bricks,.03],
  chess:[chess,.02],plush:[plush,.05],spatula:[spatula,.04],stockings:[stockings,.05],
}
const only=process.argv.slice(2)
const output='public/interior/keepsakes/'
fs.mkdirSync(output,{recursive:true})
for(const [name,[draw,reach]] of Object.entries(models)){
  if(only.length&&!only.includes(name))continue
  const triangles=await save(output+name+'.glb',await draw(),reach)
  console.log(name,triangles,'triangles',Math.round(fs.statSync(output+name+'.glb').size/1024)+' KiB')
}
