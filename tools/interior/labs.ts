import type {Room} from '../../src/station/layout'
import {Build, Random, palette as p} from './mesh'
import {label} from './atlas'
import {rackSides} from './fittings/shell'
import {softStowage} from './fittings/soft-stowage'
import {drawerRack} from './fittings/drawer-rack'
import {mares} from './fittings/mares'
import {jemRobot,jemWorkstation} from './fittings/jem-console'
import {biolab} from './fittings/biolab'
import {physiology} from './fittings/physiology'
import {hrf} from './fittings/human-research'
import {zsr} from './fittings/soft-rack'
import {cevis} from './cevis'
import {veggie} from './veggie'
import {plantHabitat} from './fittings/plant-habitat'
import {kobairo} from './fittings/kobairo'
import {ryutai} from './fittings/ryutai'
import {saibo} from './fittings/saibo'
import {mspr} from './fittings/mspr'
import {cooling} from './fittings/cooling'
import {combustion} from './fittings/combustion'
import {freezer} from './fittings/freezer'
import {glovebox} from './fittings/glovebox'
import {lifeSupport} from './fittings/life-support'
import {operations} from './fittings/operations'
import {robotDesk} from './fittings/robotics'
import {expressRack} from './fittings/express-rack'
import {microscope} from './fittings/microscope'

// Reading from the entrance towards the far endcap. Locations are based
// on NASA's facilities diagram and later on-orbit photography, with a
// representative mix of different payload manifests.
const layouts={
  destiny:[
    ['THERMAL CONTROL','PAYLOAD OPS','FIR','CIR','MSG','MELFI'],
    ['LAB SYSTEMS','WORKSTATION','EXPRESS 8','CEVIS','EXPRESS 7','LSR'],
  ],
  kibo:[
    ['EXPRESS 5','MSPR 2','KOBAIRO','JPM WORKSTATION','EXPRESS 4','PAYLOAD STORAGE'],
    ['MELFI','SAIBO','RYUTAI','MSPR','ZSR','JEMRMS'],
  ],
  columbus:[
    ['HRF 2','EPM','BIOLAB','EXPRESS 3'],
    ['HRF 1','MARES','PAYLOAD STORAGE','EDR'],
  ],
} as const

export function frame(b:Build,w:number,h:number,name:string,location:string,recess=0,note=-.205*w){
  if(recess)rackSides(b,w,h,recess)
  b.box([0,0,.017-recess],[w-.013,h-.008,.055],0x363b40,'rubber')
  b.box([0,0,.045-recess],[w-.069,h-.074,.031],0x565d60,'metal')
  for(const s of [-1,1]){
    const x=s*(w*.5-.038)
    b.box([x,0,.069],[.075,h-.007,.127],0x92928e,'metal')
    b.box([x,0,.134],[.047,h-.018,.009],0x44423e,'metal')
    b.box([x+s*.017,0,.142],[.012,h-.026,.01],0xbebbb0,'metal')
    for(let i=0;i<22;i++){
      const y=(i-10.5)*h/22
      b.disc([x-.007*s,y,.141],.007,.008,0x8c8b81,'metal',8)
      b.disc([x-.007*s,y,.146],.0041,.004,0x292722,'rubber',6)
    }
    b.box([0,s*(h/2-.049),.086],[w-.143,.086,.071],p.cream,'paint',.006)
    b.box([0,s*(h/2-.088),.127],[w-.146,.008,.011],p.alum,'metal')
    for(let k=-1;k<2;k++)b.disc([k*w*.37,s*(h/2-.041),.125],.007,.012,p.gray,'metal',6)
  }
  b.decal([-.195*w,h*.5-.045,.126],Math.min(.475,w*.475),.055,label(name,'#eae5d8','#251f1f'))
  b.decal([.237*w,h*.5-.045,.126],.203,.04,label(location,'#eae7df','#242434',196,38))
  b.decal([note,-h*.5+.05,.126],.197,.032,label('CLOSE / STOW','#e4bf55','#121f2a',160,32))
}
// Depth of the service volume set back from the supporting rails.
const recesses:Partial<Record<typeof layouts[keyof typeof layouts][number][number],number>>={
  'HRF 1':.46,'HRF 2':.237,BIOLAB:.335,MARES:.426,EDR:.558,
  'THERMAL CONTROL':.312,'LAB SYSTEMS':.312,KOBAIRO:.823,'EXPRESS 5':.534,
  RYUTAI:.558,SAIBO:.591,MSPR:.742,'MSPR 2':.742,MSG:.224,MELFI:.624,'EXPRESS 8':.46,
}

export function labRack(b:Build,r:Random,total:number,height:number,section:number,side:number,room:Room){
  const layer=layouts[room.id as keyof typeof layouts]
  if(!layer)return false
  const title=layer[side===1?1:0][section]
  if(!title)return false
  const loc=room.code+'1'+(room.id==='destiny'?(side===1?'P':'S'):room.id==='kibo'?(side===1?'A':'F'):side>0?'F':'A')+
    (room.id==='destiny'?6-section:1+section)
  const w=total-.149,h=height-.191
  // The MSG work volume extends behind the normal rack face.
  const thermal=title==='THERMAL CONTROL'||title==='LAB SYSTEMS'
  const recess=recesses[title]??0
  b.box([0,0,-.026-recess],[total,height,.052],p.dark,'metal')
  // The brackets of the raceway below stand at their own pitch. Put the
  // printed note where none of them covers it.
  const bay=room.length/Math.ceil(room.length/.947)
  const gap=(x:number)=>Math.abs(((b.point([x,0,0]).z+room.length/2)%bay)-bay/2)
  const note=[-.205,0,.205].map(k=>k*total).sort((p,q)=>gap(q)-gap(p))[0]
  frame(b,total,height,title,loc,recess,note)
  if(thermal)cooling(b,w,h,title==='LAB SYSTEMS')
  else if(title==='MSPR'||title==='MSPR 2')mspr(b,w,h,title==='MSPR'?1:2)
  else if(title==='EXPRESS 5')plantHabitat(b,w,h)
  else if(title==='KOBAIRO')kobairo(b,w,h)
  else if(title==='RYUTAI')ryutai(b,w,h)
  else if(title==='SAIBO')saibo(b,w,h)
  else if(title==='MARES')mares(b,w,h)
  else if(title==='EDR')drawerRack(b,w,h)
  else if(title==='BIOLAB')biolab(b,w,h)
  else if(title==='EPM')physiology(b,w,h)
  else if(title==='HRF 1'||title==='HRF 2')hrf(b,w,h,title==='HRF 1'?1:2)
  else if(title==='JEMRMS')jemRobot(b,w,h)
  else if(title==='JPM WORKSTATION')jemWorkstation(b,w,h)
  else if(title==='ZSR')zsr(b,w,h)
  else if(title==='CEVIS')cevis(b,r,w,h)
  else if(title==='LSR')lifeSupport(b,w,h)
  else if(title==='PAYLOAD OPS')operations(b,w,h)
  else if(title==='WORKSTATION')robotDesk(b,w,h)
  else if(title==='FIR')microscope(b,w,h)
  else if(title==='CIR')combustion(b,w,h)
  else if(title==='EXPRESS 3')veggie(b,r,w,h)
  else if(title==='MSG')glovebox(b,w,h)
  else if(title==='MELFI')freezer(b,w,h,room.id==='destiny'?3:2)
  else if(title==='EXPRESS 4'||title==='EXPRESS 7'||title==='EXPRESS 8')
    expressRack(b,w,h,title==='EXPRESS 4'?4:title==='EXPRESS 7'?7:8)
  else if(title==='PAYLOAD STORAGE')softStowage(b,w,h,room.id==='kibo')
  else{
    const missing:never=title
    throw Error('Missing rack '+missing)
  }
  return true
}
