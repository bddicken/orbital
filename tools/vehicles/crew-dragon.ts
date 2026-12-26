import {MathUtils} from 'three'
import {type Build,type Rect,palette as p} from '../interior/mesh'
import {Fairing,Opening,type Outline} from './fairing'
import {flag,plaque,radiusAt,type Profile} from './shell'

// The nose hinge faces local +Y. NASA Commercial Crew press kit p. 20,
// ISS063-E-021563 (end view), ISS067-E-066884 (hatch) and ISS065-E-281806
// (flanks). Positive z points from the adapter toward the heat shield.
const profile:Profile=[
  [.114,.792],[.22,1.022],[.56,1.13],[.98,1.293],[1.7,1.522],
  [2.34,1.689],[3.2,1.83],[3.6,1.841],[3.69,1.817],
]
const white=0xe6e7e2
const rows=[.114,.22,.39,.49,.61,.745,.88,.98,1.07,1.186,1.31,1.438,1.57,1.7,1.84,1.978,
  2.106,2.165,2.22,2.267,2.31,2.34,2.38,2.407,2.43,2.458,2.487,2.537,2.63,2.774,2.91,3.06,3.2,3.33,3.455,3.562,3.6,3.69]

// The four long shoulders are part of the capsule. A scallop cuts into
// the underside of each, leaving a pair of raised side cheeks.
function radius(a:number,z:number){
  const arc=Math.asin(Math.cos(2*a))*.5
  const d=Math.abs(arc),s=MathUtils.smoothstep
  const shoulder=(.04*s(z,.42,2.319)+.081*s(z,1.926,2.344))*(1-s(z,2.54,3.583))
  const half=.081+.108*s(z,2.072,2.461)
  const rise=(1-s(d,half-.047,half+.055))*shoulder
  const top=2.30+.084*(d/.124)**3
  const lip=.156+.053*s(z,2.44,3.59)
  const recess=(1-s(d,lip-.027,lip+.022))*s(z,top,top+.129)
  return radiusAt(profile,z)+rise*(1-recess)
}

function windowPane(body:Fairing,center:number){
  const rim=new Opening(body,body.cut(center-5,center+5,1.31,2.106),center*body.step,1.742,2.28)
  rim.rim(.219,.316,0,white,'paint',true)
  rim.rim(.211,.308,-.004,0xc4c5be)
  rim.rim(.204,.301,-.016,0x858683,'metal')
  rim.rim(.201,.298,-.039,0x454545,'rubber')
  rim.rim(.191,.288,-.041,0x9b9d96,'metal')
  rim.rim(.186,.283,-.053,0x4d4f52,'metal')
  rim.rim(.175,.272,-.054,0x181a1d,'rubber')
  rim.rim(.169,.266,-.069,0x292b30,'rubber')
  rim.rim(.093,.147,-.075,0x23303b,'visor',true)
  rim.close(-.077,0x23303b,'visor',true)
}
function sideHatch(body:Fairing){
  const a=-Math.PI/2
  const hatch=new Opening(body,body.cut(-58,-38,1.07,2.34),a,1.711,7)
  hatch.rim(.467,.596,0,white,'paint',true)
  hatch.rim(.458,.586,-.007,0xc1bdb4,'metal')
  hatch.rim(.449,.576,-.012,0x645950,'rubber')
  hatch.rim(.443,.57,.001,0xb4afa6)
  hatch.rim(.435,.562,.003,white)
  // Small inset release on the door, offset toward the starboard jamb.
  const latch=new Opening(body,hatch.edge,a-.196,1.743,4)
  latch.rim(.077,.119,.003,white,'paint',true)
  latch.rim(.071,.113,-.002,0xaaa7a1,'metal')
  latch.rim(.065,.107,.005,0xd5d4cf)
  latch.rim(.041,.065,.005,white)
  latch.rim(.034,.058,-.003,p.gray,'metal')
  latch.rim(.029,.052,-.027,p.dark,'metal')
  latch.rim(.016,.032,-.027,0x17171b,'rubber')
  latch.rim(.013,.029,-.008,p.gray,'metal')
  latch.rim(.01,.026,-.005,p.silver,'metal')
  latch.close(-.005,p.dark,'metal')
}
// One recessed perimeter around the pair of canted nozzles. Split
// the panel internally at the shared row, without a seam between them.
function surround(body:Fairing,column:number,from:number,to:number){
  const lo=column-3,hi=column+3
  const edge=body.cut(lo,hi,from,to)
  const inset=(d:number,z:number)=>edge.map(([a,t]):Outline[number]=>[
    a+(a===lo*body.step?d:a===hi*body.step?-d:0)/body.radius(a,t),
    t+(t===from?d:t===to?-d:0),z])
  const valley=body.strip(edge,inset(.003,-.0017),0xa3a29e,'metal')
  return body.strip(valley,inset(.006,0),0xd2d1cc)
}
function jets(body:Fairing,face:number,side:number){
  const center=face+14*side,axis=center*body.step
  const port=(edge:Outline,z:number,x:number,angle:number,w:number,h:number)=>{
    const bore=new Opening(body,edge,axis+x*side,z,2,angle*side)
    bore.rim(w+.009,h+.009,0,white,'paint',true)
    bore.rim(w+.006,h+.006,-.003,0x979690,'metal')
    bore.rim(w,h,-.009,0x403637,'metal')
    bore.rim(.94*w,.94*h,-.018,0x807362,'metal')
    bore.rim(.71*w,.71*h,-.042,0x564336,'metal')
    bore.rim(.53*w,.53*h,-.05,0xba9969,'metal')
    bore.rim(.46*w,.46*h,-.055,0x534738,'metal')
    bore.close(-.099,0x14151a,'rubber')
  }
  const both=surround(body,center,2.31,2.774)
  const right=both.findIndex(([,z])=>z===2.537),left=both.findLastIndex(([,z])=>z===2.537)
  const chord:Outline=[-2,-1,0,1,2].map(i=>[(center+i)*body.step,2.537,0])
  port([...both.slice(0,right+1),...chord.slice().reverse(),...both.slice(left)],2.439,-.012,-.71,.106,.056)
  port([...chord,...both.slice(right,left+1)],2.635,-.022,.654,.108,.056)
  port(surround(body,center+side,2.774,3.06),2.906,.017+body.step,-.131,.056,.093)
  const end=new Opening(body,surround(body,center,.49,.88),axis,.653)
  end.rim(.072,.088,0,white,'paint',true)
  end.rim(.062,.078,-.008,0x77726b,'metal')
  end.rim(.053,.069,-.033,0x4f4744,'metal')
  end.close(-.046,p.black,'rubber')
}
function shoulder(body:Fairing,center:number){
  // Two circular ports in the roof of the arched fairing.
  for(const sign of [-1,1]){
    const left=sign<0?center-4:center
    const cap=new Opening(body,body.cut(left,left+4,2.537,2.774),(center+sign*1.92)*body.step,2.651)
    cap.rim(.09,.096,0,white,'paint',true)
    cap.rim(.084,.09,-.005,0xbbb6ad,'metal')
    cap.rim(.079,.085,.001,0xb0aaa0)
    cap.close(.002,0xdcd9d0,'paint',true)
  }
}
// The pale fasteners are raised through the thermal protection panels.
// Tuck their rims into the same paint mesh so they can simplify away
// with distance without a field of tiny independent depth layers.
function fasteners(body:Fairing){
  function cap(column:number,from:number,to:number){
    const cut=body.cut(column,column+1,from,to)
    const head=new Opening(body,cut,(column+.5)*body.step,(from+to)*.5)
    head.rim(.012,.012,0,white,'paint',true)
    head.close(.004,0xdcdcd7)
  }
  for(let col=-96;col<96;col+=2)cap(col,3.455,3.562)
  for(const face of [-48,48])for(const sign of [-1,1]){
    const side=(n:number)=>face+(sign>0?n:-n-1)
    for(const z of [2.34,2.537,2.774,3.06,3.33]){
      const from=rows.indexOf(z)
      cap(side(9),z,rows[from+1])
    }
    for(const n of [0,2,4,6]){
      cap(side(n),2.63,2.774)
      if(face>0){
        cap(side(n),1.84,1.978)
        cap(side(n),2.106,2.165)
      }
    }
  }
}

export function pressureShell(b:Build,badge:Rect){
  const body=new Fairing(b,192,rows,radius,{refine:a=>Math.abs(Math.cos(2*a))<.445})
  sideHatch(body)
  fasteners(body)
  for(const sign of [-1,1]){
    windowPane(body,-48+15*sign)
    for(const face of [-48,48])jets(body,face,sign)
  }
  for(const center of [-72,-24,24,72])shoulder(body,center)
  const name=plaque('D R A G O N','#1a2738','#fff')
  body.print(-54,-42,3.2,3.33,name,white)
  for(const center of [-22,74])body.print(center-5,center+5,1.57,1.84,flag(true))
  for(const center of [24,-72])body.print(center-4,center+4,1.57,1.978,badge,white)
  body.cover(white)
}
