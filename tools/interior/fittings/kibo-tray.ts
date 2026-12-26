import {Build,type XYZ} from '../mesh'
import {cover,led,metal as m,screw} from './mechanical'
import {fasteners,perforated} from './closeout'
import {legend,stock,warning} from './markings'
import {rim} from './shell'
import {port,toggle} from './ports'
import {line} from './lines'

const pair=[-1,1],blue=0x1f6aa6,deep=0x174e7e

// Flush stainless catch. The finger well is a real recess in the plate.
function catchPlate(b:Build,p:XYZ,turned=false){
  b.at(p,()=>{
    rim(b,[0,0,.0032],.066,.052,.006,.008,.0046,m.silver,'metal',3)
    b.box([0,0,-.0008],[.052,.038,.0012],0x2b2f33,'metal')
    b.box([0,.0055,.0026],[.041,.021,.0042],m.aluminum,'metal',.0018)
    b.rod([-.019,-.0065,.0022],[.019,-.0065,.0022],.0033,m.silver,'metal',9)
    b.detail(()=>{for(const s of pair)for(const t of pair)screw(b,s*.0287,t*.0217,.0032,.0024)})
  },[0,0,turned?Math.PI/2:0])
}

// Kibo's utility runs hide behind blue anodized covers along the deck.
// Plates are 0.37 m wide, with intake perforation or crew outlets cut in.
export function utilityCover(b:Build,w:number,h:number,serial:number,inward:number){
  const kind=serial%4,z=.0705
  b.fitting('Utility cover',[0,0,0],w,h,()=>{
    cover(b,[0,0,z-.004],w+.006,h+.006,.024,deep,'metal',.006)
    const split=kind===1?0:kind===2?.12*h:-.1*h
    const parts:[number,number][]=kind===1?[[0,h]]:[[(split+h*.5)*.5,h*.5-split],[(split-h*.5)*.5,h*.5+split]]
    for(const [y,ph] of parts)b.at([0,y,z],()=>{
      cover(b,[0,0,0],w-.003,ph-.004,.012,blue,'metal',.009)
      fasteners(b,w-.003,ph-.004,0,.082,.013,.0052)
    })
    const label=(x:number,y:number,text:string,angle=0)=>b.at([x,y,z],()=>{
      b.box([0,0,.0004],[.086,.031,.0008],0xe9e8e0,'soft')
      legend(b,[0,0,.0012],.08,.0165,text)
    },[0,0,angle])
    if(kind===0){
      // Crew outlet: four protected feeds with lamps and ground-fault keys.
      b.at([0,h*.2,z],()=>{
        cover(b,[0,0,.017],w*.86,h*.39,.021,0xe3e0d4,'paint',.012)
        fasteners(b,w*.86,h*.39,.017,.11,.012,.004)
        for(let i=0;i<4;i++){
          const x=(i-1.5)*.068
          port(b,[x,-.055,.017],.0195,i===inward||i===2?'plug':'blank',i%2?1:-1)
          cover(b,[x,.041,.0195],.043,.058,.006,m.gun,'rubber',.004)
          toggle(b,[x,.034,.0195],.0058,i!==3,false)
          led(b,x,.059,.0195,i!==3,0x57e06a,.0044)
          b.detail(()=>legend(b,[x,-.022,.0176],.035,.0105,'J'+(i+1),'foil'))
        }
        legend(b,[-.045,h*.195-.021,.0176],.155,.0175,'UTILITY OUTLET')
        warning(b,[.1,h*.195-.024,.0176],.066,'power')
        warning(b,[-.09,-h*.195+.028,.0176],.072,'power')
        stock(b,[.075,-h*.195+.026,.0176],.072,serial+9)
      })
      catchPlate(b,[-w*.24,-h*.28,z]);catchPlate(b,[w*.24,-h*.28,z])
      label(0,-h*.4,'JPM UOP '+(serial%7+1))
    }else if(kind===1){
      perforated(b,[0,h*.14,z],w*.74,h*.52,deep,0x07131f,.0125)
      for(const s of pair)catchPlate(b,[s*w*.25,-h*.24,z],true)
      label(-w*.12,-h*.36,'AIR RETURN')
      label(w*.2,-h*.44,'P/N 4417')
    }else if(kind===2){
      perforated(b,[0,-h*.2,z],w*.74,h*.38,deep,0x07131f,.0125)
      for(const s of pair)catchPlate(b,[s*w*.22,h*.36,z])
      label(-w*.17,h*.22,'TCS LOOP B',.02)
      stock(b,[w*.22,h*.22,z+.0006],.07,serial)
      // A short umbilical crosses from the standoff to the rack.
      port(b,[w*.31,h*.08,z],.019,'hose')
      line(b,[[w*.31,h*.08,z+.05],[w*.29,h*.05,z+.082],[w*.1,-h*.04,z+.064],[-w*.2,-h*.02,z+.07],[-w*.31,h*.07,z+.052],[-w*.33,h*.07,z+.02]],
        .0098,{jacket:'braid',ties:[.35,.7],tags:[[.52,'MTL']]})
      cover(b,[-w*.33,h*.07,z+.021],.044,.05,.022,m.nickel,'metal')
    }else{
      for(const s of pair)for(const t of [.33,-.33])catchPlate(b,[s*w*.24,t*h,z],true)
      cover(b,[0,h*.08,z+.006],w*.52,h*.19,.008,0xd7d6cc,'paint',.008)
      fasteners(b,w*.52,h*.19,z+.006,.09,.011,.0038)
      legend(b,[0,h*.13,z+.0066],.13,.016,'SMOKE DETECTOR 2')
      rim(b,[-w*.12,h*.065,z+.013],.074,.066,.03,.008,.012,m.nickel,'metal',5)
      b.disc([-w*.12,h*.065,z+.009],.03,.006,m.gun,'rubber',22)
      led(b,w*.1,h*.07,z+.006,true)
      port(b,[w*.17,h*.055,z+.006],.0145,'plug')
      label(-w*.05,-h*.17,'JPM 1D'+(serial%6+1))
      stock(b,[w*.1,-h*.23,z+.0006],.07,serial+5)
    }
  })
}
