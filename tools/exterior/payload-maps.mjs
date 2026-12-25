import { createHash } from 'node:crypto'
import { mkdirSync,writeFileSync } from 'node:fs'
import sharp from 'sharp'

// Keep a complete, filtered map in the station. Most experiments are a
// few pixels wide in orbit. Their source-resolution images are optional.
const payloads=new Map([
  ['AMS',512],['GITAI',512],['BishopMaterial',640],['ColKa',512],
  ['Columbus.Payloads_01',512],['m_NLP',512],['STPH7',512],
  ['AWE',512],['EMIT',512],['JEM_EF_Diffuse',640],['ISS_iSEEP2',512],
  ['JEM_EF_Payload03',512],['STP-H8',512],['STP-H9',512],
  ['Russian Docking Module',768],['ELC4_Payloads',512],
  ...[1,2,3,4].map(i=>['ELC_Payloads_0'+i,512]),
])

// Store one box per original payload, before diffuse material batching.
// This prevents a long batch on opposite sides of the truss from appearing
// close to every camera between them. These are all fixed LVLH parts.
export class PayloadMaps {
  boxes=new Map()
  measure(p,joint){
    const name=p.getMaterial()?.getName()
    if(!payloads.has(name))return
    if(joint!=='habitat')throw Error('Untracked articulated payload '+name)
    const pos=p.getAttribute('POSITION')
    const lo=pos.getMin([]),hi=pos.getMax([])
    const box=lo.map(v=>Math.floor(100*v)/100).concat(hi.map(v=>Math.ceil(100*v)/100))
    if(!this.boxes.has(name))this.boxes.set(name,[])
    this.boxes.get(name).push(box)
  }
  async build(materials,stage){
    const folder=(stage?'.work':'public/models')+'/near'
    mkdirSync(folder,{recursive:true})
    const written=new Map()
    for(const m of materials){
      const name=m.getName(),base=payloads.get(name)
      if(!base)continue
      const boxes=this.boxes.get(name),tex=m.getBaseColorTexture()
      if(!boxes?.length||!tex)throw Error('Missing texture bounds for '+name)
      let record=written.get(tex)
      if(!record){
        // The 4K sources are small instruments. Keep the largest upload
        // at 2048 on desktop and 1024 on memory-limited devices.
        const source=sharp(tex.getImage())
        const {width,height}=await source.metadata()
        if(width!==height||width<1024)throw Error('Unexpected payload dimensions '+name)
        const size=Math.min(width,2048)
        const stem=name.toLowerCase().replace(/[^a-z0-9]+/g,'-')
        const save=async side=>{
          const image=await source.clone().resize(side).webp({quality:95,effort:4,smartSubsample:true}).toBuffer()
          const rev=createHash('sha256').update(image).digest('hex').slice(0,10)
          const file=stem+'-'+side+'.webp'
          writeFileSync(folder+'/'+file,image)
          return file+'?rev='+rev
        }
        record={size,url:await save(size),small:size>1024?await save(1024):undefined}
        written.set(tex,record)
      }
      const {size,url,small}=record
      m.setExtras({...m.getExtras(),closeup:{size,url,small,boxes}})
    }
    console.log('Optional close-up textures',written.size)
    return new Map(materials.filter(m=>payloads.has(m.getName())).map(m=>
      [m.getBaseColorTexture(),payloads.get(m.getName())]))
  }
}
