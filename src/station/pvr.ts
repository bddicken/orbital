import {Group,type Object3D} from 'three'

// PVR coordinates in the alpha joint frames. P4 and S4 mirror one
// another about Y. The outer modules each have a small truss cant.
export const coolers={
  P4:[-.35,-3.1827,-29.4643],P6:[-.35,-3.1889,-44.5422],
  S4:[.35,-3.1829,29.4637],S6:[.35,-3.1825,44.5366],
} as const
export type PVR=keyof typeof coolers
export const pvrPitch=1.84955,pvrTilt=10*Math.PI/180
export const perforation={x:-1.326,y:-.029}

export function installCoolers(
  banks:Map<string,Group>,details:Group,prepare:(o:Object3D)=>void,
){
  const groups=new Map<PVR,Group>()
  for(const id of Object.keys(coolers) as PVR[]){
    const pvr=new Group()
    const along=id.startsWith('P')?'PORT':'STBD'
    pvr.name=id+' photovoltaic radiator'
    pvr.userData.pvr=id
    pvr.position.fromArray(coolers[id])
    pvr.rotation.set(id.endsWith('6')?.000865:0,along==='STBD'?Math.PI:0,0)
    for(const name of ['Power radiator',id==='P4'?'Impact opening':'Third panel']){
      const part=details.children.find(o=>o.userData.part===name)!.clone()
      pvr.add(part)
      part.traverse(prepare)
    }
    banks.get(along)!.add(pvr)
    groups.set(id,pvr)
  }
  return groups
}
