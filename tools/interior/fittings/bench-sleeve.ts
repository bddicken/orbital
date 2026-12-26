import {Build,TAU,type XYZ} from '../mesh'
import {hole,sheet,stamp} from './punch'
import {annulus,ringBolts,turned} from './rings'
import {metal as m,screw} from './mechanical'
import {rim} from './shell'
import {legend} from './markings'
import {port} from './ports'

const pair=[-1,1]
const nickel=0xa3a3a2,porcelain=0xe3dfd3
const glove=0xf0efe6

// White elastomer left folded inside the collar. Each ring describes
// a cross section from the clamp, down the bag and back up through
// its gathered centre. Phase shifts carry the creases into the return.
function folds(b:Build,r:number,index:number,n:number){
  const a=index*2.791
  const profile=[
    // major, minor, lateral drift, depth, slack
    [1.016,1.016,0,0,0],[.986,.986,0,-.031,0],
    [.976,.96,.005,-.114,.17],[.96,.938,.016,-.22,.44],
    [.951,.827,.047,-.373,.67],[.868,.798,.061,-.434,.84],
    [.779,.624,.14,-.438,.92],[.744,.572,.168,-.39,1.18],
    [.718,.507,.209,-.285,.87],[.779,.474,.229,-.155,.88],
    [.797,.423,.212,-.107,1],[.704,.369,.18,-.064,1.07],
    [.681,.307,.151,-.081,.939],[.703,.252,.128,-.147,1],
    [.665,.226,.122,-.242,.743],[.58,.194,.093,-.313,.79],
    [.53,.147,.078,-.339,.78],[.452,.101,.054,-.31,.7],
    [.417,.071,.047,-.242,.604],[.289,.043,.038,-.217,.483],
    [.067,.013,.017,-.242,.178],[.001,.001,.014,-.253,0],
  ]
  const swing=index%2?.124:.308
  const rows=profile.map(([rx,ry,dy,z,slack],j)=>{
    const drift=.118*Math.sin(j*.312+a)
    return Array.from({length:n},(_,i):XYZ=>{
      const t=(i/n)*TAU
      const f=t+.127*j+.17*a
      const fold=Math.sin(f*5-drift*5)+.72*Math.sin(f*8-j*.736)+.337*Math.sin(f*14+j*.183)
      const bias=Math.cos(2*t+.17*j+a)
      const p=.041*fold+.018*bias
      const x=rx*Math.cos(t)*(1+slack*p)-.068*slack*Math.sin(j*.305+a)
      const y=ry*Math.sin(t)*(1+slack*p)+dy+slack*(.051*Math.cos(t*2+a)+.023*fold)
      const depth=z+slack*(.091*bias+.041*fold+.063*Math.cos(t-.073*j+a))
      return [r*(Math.cos(swing)*x-Math.sin(swing)*y),r*(Math.sin(swing)*x+Math.cos(swing)*y),r*depth]
    })
  })
  b.at([0,0,.002],()=>b.loft(rows,0xf6f6ec,'paint'),[0,0,.64*Math.sin(2.17*index)+index%2*Math.PI])
}

export function cuff(b:Build,r:number,index:number,n=44){
  const small=index>1
  const rise=small?.009:.023
  b.at([0,0,rise],()=>{
    turned(b,[0,0,0],[[r,-rise-.009],[r,-.003],[r-.003,0],[.861*r,0],
      [.84*r,-.003],[.84*r,-rise-.01]],nickel,'machined',n)
    annulus(b,[0,0,-.001],.849*r,.788*r,.022,porcelain,'rubber',36)
    annulus(b,[0,0,-.004],.794*r,.771*r,.008,glove,'soft',36)
    annulus(b,[0,0,-rise-.004],1.011*r,.988*r,.007,m.iron,'rubber',38)
    for(let i=0;i<4;i++){
      b.at([0,0,.0008],()=>{
        b.box([0,.927*r,0],[.043,.013,.004],0xc4bdb0,'metal')
        for(const k of pair)screw(b,.014*k,.922*r,.0016,.00292)
      },[0,0,i*TAU/4+.643])
    }
    b.at([0,0,-.006],()=>folds(b,r*.793,index,n))
  })
}

export function benchSide(b:Build,s:number,h:number,upper:boolean){
  const r=upper?.118:.094
  b.at([s*.179,0,-.236],()=>{
    const side=sheet(.488,h-.003,.007)
    const x=-s*.09
    hole(side,x,0,r*.894)
    stamp(b,side,0,.009,m.ceramic,'paint',20)
    b.at([x,0,0],()=>cuff(b,r,(upper?2:4)+(s>0?1:0)))
    for(const k of pair){
      b.box([0,k*(h*.5-.009),.005],[.483,.015,.014],m.aluminum,'metal')
      for(let i=-4;i<=4;i++)screw(b,i*.052,k*(h*.5-.009),.012,.0031)
      b.box([k*.234,0,.001],[.014,h-.02,.005],porcelain)
      for(let j=-3;j<4;j++)screw(b,k*.234,j*(h*.116),.003,.0031)
    }
    const y=h*.5-.066
    for(const k of [0,.104]){
      const u=(k-.092)*s
      b.disc([u,y,.003],.022,.006,m.aluminum,'metal',14)
      b.disc([u,y,.006],.018,.003,m.gun,'rubber',12)
      for(const q of [-1,0,1])b.box([u,y+q*.007,.009],[.027,.0026,.004],m.nickel,'metal')
    }
    b.box([s*.144,.02,.003],[.113,h*.638,.008],m.shell)
    legend(b,[s*.144,.059,.008],.095,.017,upper?'OPERATION':'DISINFECTION')
    for(let i=0;i<6;i++)b.box([s*.141,.026-i*.015,.009],[.073,.005,.004],m.nickel,'metal')
    if(upper)b.at([s*-.158,.136,.001],()=>legend(b,[0,0,0],.062,.013,'CB  /  OC','foil'))
  },[0,s*Math.PI/2,0])
}

export function benchFront(b:Build,h:number,upper:boolean){
  const w=.394,y=upper?.012:0,r=upper?.116:.1,x=upper?.019:.004
  const pane=sheet(w-.038,h-.035,.029)
  hole(pane,x,y,r*.911)
  stamp(b,pane,.021,.007,0xb1c7fd,'instrumentGlass',20)
  rim(b,[0,0,.018],w-.01,h-.004,.043,.025,.035,upper?nickel:m.ceramic,'metal',4)
  rim(b,[0,0,.025],w-.04,h-.037,.033,.007,.016,upper?0x292a41:m.tungsten,'rubber',4)
  rim(b,[0,0,.032],w-.014,h-.008,.043,.014,.015,upper?0xb8b5b2:m.ceramic,'metal',4)
  for(const s of pair){
    for(let i=-3;i<=3;i++){
      screw(b,.181*s,.111*i*h,.032,.0043)
      screw(b,.043*i,s*(h*.5-.011),.032,.0043)
    }
    for(const k of pair){
      const py=(h*.5-.057)*k
      b.box([s*.186,py,.017],[.027,.068,.032],m.aluminum,'metal')
      for(const j of pair)screw(b,s*.192,py+.024*j,.034,.004)
      b.rod([s*.199,py-.019,.032],[s*.199,py+.019,.032],.0053,nickel,'metal',10)
    }
  }
  b.at([x,y,.021],()=>cuff(b,r,upper?0:1))
  const corner=h*.5-.079
  const px=upper?.093:.112
  b.box([px,corner,.017],[.071,.067,.014],m.aluminum,'metal')
  port(b,[px,corner,.026],upper?.023:.018,'blank')
  if(upper){
    const py=-h*.5+.063
    b.box([-.009,py,.016],[.183,.086,.018],m.tungsten,'metal')
    for(const s of pair){
      const x=.046*s-.009
      b.disc([x,py,.027],.041,.023,0x777673,'metal',22)
      b.disc([x,py,.042],.038,.012,m.aluminum,'machined',24)
      ringBolts(b,[x,py,.048],.032,6,.0024)
      if(s<0)annulus(b,[x,py,.049],.025,.019,.003,m.red,'paint',20)
    }
    b.box([.011,py+.049,.038],[.187,.021,.034],nickel,'metal')
    legend(b,[.011,py+.049,.0557],.127,.013,'CAUTION','yellow')
    for(const s of pair){
      b.box([s*.102,py+.053,.026],[.038,.018,.017],m.nickel,'metal')
      b.rod([s*.123,py+.053,.039],[s*.076,py+.053,.039],.0071,m.silver,'metal',11)
    }
    b.box([-.036,h*.5-.037,.024],[.213,.016,.008],m.shell,'paint')
    legend(b,[-.036,h*.5-.037,.029],.205,.012,'CB OPERATION CHAMBER (OC)')
  }
}
