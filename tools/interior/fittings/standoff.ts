import type {Room} from '../../../src/station/layout'
import {Build,palette as p} from '../mesh'
import {vent} from './mechanical'
import {warning} from './markings'
import {closeout,perforated,seatTrack,stowageCard} from './closeout'
import {handrail} from './handrail'
import {extinguisher,maskBag,doorLamp} from './emergency'
import {cargoBag} from './cargo-bag'
import {page} from './pages'
import {patch} from './lines'
import {plate} from '../instruments'

const pair=[-1,1]
const tints:Record<string,[number,number]>={destiny:[0xd9dbda,0xe0ddd2],columbus:[0xdddbd1,0xd4d7d6],kibo:[0x86a9cc,0x7d9fc4]}

// The short walls between the first rack and the end cone. They hold the
// things a crew needs on the way through a hatch: mask, extinguisher,
// lamp, intercom. The span runs along the cabin, the height across racks.
export function standoffWall(b:Build,room:Room,side:number,front:boolean,span:number,height:number,camera:boolean){
  const [tint,other]=tints[room.id],z=.066,code=room.code+(front?'2':'1')+(side>0?'P':'S')
  const wide=span>.7,seed=(front?50:10)+side*7+room.id.length
  b.fitting('End cone wall',[0,0,0],span,height,()=>{
    b.box([0,0,.025],[span-.006,height-.006,.05],0x73797a,'metal')
    const inner=span-.05,cols=wide?2:1,cw=inner/cols
    const rows:[number,number][]=[[height*.345,height*.29],[height*.012,height*.365],[-height*.335,height*.315]]
    // Where the gear below will hang, so that no card ends up behind it.
    const gear:[number,number,number,number][]=camera?[[0,.2,.43,.72],[0,-.42,.42,.31],[-.06,-.64,.3,.3],[.02,.59,.1,.1],[.15,-.765,.2,.26]]:[
      [wide?-.2:.0,.3,.32,.56],[wide?-.2:0,-.2,.31,.36],[wide?-.2:0,-.629,.37,.21],[wide?.13:inner*.33,wide?-.24:.12,.07,.34],[.2,.3,.24,.34],[.19,-.6,.33,.34]]
    for(let i=0;i<cols;i++)for(const [j,[y,rh]] of rows.entries()){
      const x=(i-(cols-1)*.5)*cw
      closeout(b,[x,y,z],cw-.005,rh-.005,{code:code+'_'+'AB'[i]+(j+1),seed:seed+i*3+j,
        tint:(i+j)%2?tint:other,cards:wide&&i===(side>0?1:0)?2:1,pads:3,flags:j!==1,hinge:j===0&&i===0?1:undefined,
        avoid:gear.map(([gx,gy,gw,gh])=>[gx-x,gy-y,gw,gh]),
        port:j===2&&i===cols-1&&(!wide||camera)?[wide?cw*.18:-.02,-rh*.36]:undefined})
    }
    if(!camera){
      if(room.id==='kibo'){
        cargoBag(b,[wide?-.2:0,.33,z],Math.min(.33,inner*.8),.4,.19,{seed,marks:['Crew towels'],angle:.03})
        maskBag(b,[wide?-.2:0,-.16,z],.27,.3)
        doorLamp(b,[wide?.24:inner*.33,.12,z],.02)
      }else{
        extinguisher(b,[wide?-.2:.03,.3,z],0)
        maskBag(b,[wide?-.2:.0,-.2,z],Math.min(.28,inner*.7),.29)
        if(wide){
          doorLamp(b,[.13,-.24,z],-.02)
          page(b,[.2,.3,z+.001],'timeline',{w:.215,angle:-.02,hold:'clip',spare:2})
          cargoBag(b,[.19,-.6,z],.3,.3,.13,{seed:seed+2,marks:['Wipes'],angle:-.04})
        }
      }
      plate(b,'comms',[wide?-.2:0,-.629,z+.012],Math.min(.36,inner*.82),.198)
    }else if(wide){
      page(b,[.15,-.765,z+.001],room.id==='columbus'?'notes':'activation',{w:.165,angle:.03,hold:'tape',curl:.02})
    }
  })
}

// Matching deck and overhead closeouts across the same gap.
export function standoffSlab(b:Build,room:Room,w:number,h:number,top:boolean,front:boolean){
  const [tint,other]=tints[room.id],z=.066,code=room.code+(front?'2':'1')+(top?'O':'D'),seed=(front?31:3)+(top?9:0)+room.id.length
  const deep=h>.7
  b.fitting('End cone closeout',[0,0,0],w,h,()=>{
    b.box([0,0,.025],[w-.006,h-.006,.05],0x73797a,'metal')
    for(const s of pair)b.box([s*(w*.5-.016),0,.05],[.024,h-.02,.036],p.alum,'metal')
    const inner=w-.07,shares=top?[.27,.46,.27]:deep?[.5,.5]:[.36,.28,.36]
    let x=-inner*.5
    for(const [i,share] of shares.entries()){
      const pw=inner*share,cx=x+pw*.5;x+=pw
      closeout(b,[cx,0,z],pw-.005,h-.03,{code:code+'_'+'ABC'[i],seed:seed+i*5,tint:i%2?other:tint,cards:deep?3:1,pads:deep?4:2,
        port:!top&&i===shares.length-1?[pw*.2,Math.max(-h*.33,-h*.5+.064)]:undefined,hinge:deep&&i===0?1:undefined,
        avoid:top?[...pair.map((s):[number,number,number,number]=>[s*w*.352-cx,-h*.09,w*.18,h*.7]),[-cx,h*.2,.76,.06],[-cx,-h*.12-.06,w*.46,.2]]:[[-w*.4-cx,-h*.3,.12,.09]]})
    }
    if(top){
      for(const s of pair){
        vent(b,[s*w*.352,h*.02,z],w*.16,Math.min(h*.48,.26),true)
        warning(b,[s*w*.352,-h*.36,z+.0007],.072,'vent')
      }
      // The jumper bridges two outlets, with slack for a rack to tilt.
      const y=-h*.12
      patch(b,[-w*.2,y,z],[w*.21,y+.03,z],[[-w*.2,y-.02,z+.07],[-w*.12,y-.09,z+.088],[.03,y-.12,z+.075],[w*.15,y-.06,z+.09],[w*.21,y+.02,z+.065]],
        .0082,{jacket:'tracer',ties:[.26,.55,.8],tags:[[.42,'J 118']]})
      handrail(b,[0,h*.2,z],.71)
    }else{
      // The end of the last rack already has a rail. On Destiny's short
      // aft strip leave the hand clearance between that rail and the hatch.
      if(h>.24)handrail(b,[deep?-w*.21:0,deep?h*.18:0,z],deep?.56:.7)
      if(deep){
        perforated(b,[w*.24,h*.24,z+.0005],w*.27,.16,0xb4b7b3)
        seatTrack(b,[w*.02,-h*.29,z+.004],.36)
      }
      stowageCard(b,[-w*.4,Math.max(-h*.3,-h*.5+.066),z],seed*3,.02)
    }
  })
}
