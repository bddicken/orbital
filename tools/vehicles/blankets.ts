import {MathUtils} from 'three'
import {type Build,palette as p,TAU} from '../interior/mesh'
import {Fairing,Opening} from './fairing'
import {agency,flag,nameTape,polar,radial,radiusAt,shell,type Profile} from './shell'

// Soyuz MS-29 (ISS075-E-0253820), ISS074-E-0825704, Progress
// (ISS075-E-0279527, ISS075-E-0145003). The two blankets have different
// patterns and closures. +Z runs from the docking collar to the engine.
const orbital:Profile=[
  [.439,.72],[.599,.819],[.8,.991],[1.066,1.091],[1.399,1.138],
  [1.67,1.112],[1.901,1.032],[2.137,.865],[2.34,.544],[2.394,.493],
]
const freight:Profile=[
  [.439,.705],[.601,.875],[.792,.983],[1.13,1.065],[1.51,1.107],
  [1.798,1.127],[2.113,1.102],[2.49,1.019],[2.675,.965],[2.929,.977],
]
const ash=0x4a4b4e,slate=0x343439

export function blanket(b:Build,profile:Profile,rows:number[],columns=96,gather=.006){
  const s=MathUtils.smoothstep
  const start=profile[0][0],end=profile.at(-1)![0]
  function radius(a:number,z:number){
    const freedom=s(z,start,start+.14)*(1-s(z,end-.1,end))
    // Pull the foil into uneven longitudinal folds. Keep both end
    // rings circular and evaluate the seams and flanges on the same skin.
    const t=a+.023*Math.sin(3*a+2.7*z)
    const fold=.49*Math.sin(17*t+z)+.41*Math.sin(26*a-2*t+2.5*z)+.37*Math.cos(41*t-1.4*z)
    return radiusAt(profile,z)+gather*freedom*fold
  }
  return new Fairing(b,columns,rows,radius,{cloth:true})
}

export function windowPort(body:Fairing,column:number,z:number,top:number,bottom:number,slope:number,color=ash){
  const frame=body.cut(column-4,column+4,top,bottom)
  const rim=new Opening(body,frame,column*body.step,z)
  rim.rim(.233,.233,0,color,'soft',true)
  rim.plane(slope)
  rim.rim(.198,.198,-.008,0x4c4a48,'soft')
  rim.rim(.173,.173,.028,0x494849,'soft')
  rim.rim(.167,.167,.033,0x918c82,'metal')
  rim.rim(.154,.154,.034,0x615a53,'metal')
  rim.rim(.148,.148,.025,0x26272b,'rubber')
  rim.rim(.141,.141,.004,0x37383c,'metal')
  rim.rim(.135,.135,.001,0x141719,'rubber')
  rim.close(.001,0x112237,'visor')
}

function hatch(b:Build,body:Fairing,center:number,cargo:boolean,upper=false){
  const a=center*body.step
  const z=!cargo?1.896:upper?1.264:2.282
  const slope=!cargo?-.535:upper?.133:-.264
  const from=!cargo?1.528:upper?.897:1.91
  const to=!cargo?2.258:upper?1.633:2.661
  const base=body.radius(a,z),r=.32
  const opening=new Opening(body,body.cut(center-6,center+6,from,to),a,z)
  opening.rim(.386,.35,0,cargo?slate:ash,'soft',true)
  opening.plane(slope)
  opening.rim(.345,.345,-.018,cargo?slate:ash,'soft')
  opening.rim(.334,.334,.012,0x3c3838,'soft')
  opening.rim(r,r,.02,0x6a6862,'metal')
  opening.rim(.297,.297,.02,cargo?0xbe924c:0xb8b5ad,'metal')
  opening.rim(.288,.288,.01,0x635c54,'metal')
  opening.rim(.282,.282,-.007,0x1e1d1c,'rubber')
  if(upper){
    const patch=new Opening(body,opening.edge,a,z,10).plane(slope)
    patch.rim(.224,.156,-.007,slate,'soft')
    patch.rim(.216,.148,.002,0xb8b1a5,'soft')
    patch.print(.002,.432,.296,flag())
  }else{
    opening.rim(.224,.224,-.002,cargo?0x292932:0x3d3d3e,'soft')
    opening.close(-.01,cargo?0x242429:0x474648,'soft')
  }
  radial(b,base,a,z,()=>{
    for(let i=0;i<10;i++){
      const angle=TAU*(i+.5)/10
      b.disc(polar(.309,angle,.019*Math.cos(Math.atan(slope))),.007,.008,p.bolt,'metal',6)
    }
    if(!upper){
      for(const side of [-1,1]){
        b.box([side*.238,.22,.032],[.078,.058,.069],0x474443,'soft')
        b.box([side*.238,.218,.069],[.042,.037,.01],p.gray,'metal')
      }
      if(!cargo){
        b.box([0,-.02,.001],[.092,.116,.024],0x343434,'soft')
        b.box([0,-.063,.016],[.061,.019,.013],0x555354,'soft')
        b.disc([0,-.316,.019],.026,.049,p.alum,'metal',12)
      }
    }
  },Math.atan(slope))
}

// A triangular foil insert with a folded retaining lip and a pair
// of leads, just outboard of the lower cargo hatch (ISS075-E-0279527).
function triangle(b:Build,body:Fairing,center:number){
  const a=center*body.step,z=2.331,slope=-.25
  const frame=body.cut(center-5,center+5,1.91,2.661)
  const edge=(size:number,depth:number)=>frame.map(([angle,t])=>{
    const x=(angle-a)/(5*body.step),y=(t-1.91)/.751
    const u=x*(.46+.54*y),v=t===2.661?1:Math.abs(u)
    return body.planar(a,z,slope,size*.282*u,size*(.522*v-.305),depth)
  })
  const skirt=body.strip(frame,edge(1,-.013),slate,'soft')
  const rim=body.strip(skirt,edge(.96,.027),0x3e3c39,'soft')
  const lip=body.strip(rim,edge(.866,.031),0x928c7e,'metal')
  const foil=body.strip(lip,edge(.834,.017),0x58544e,'metal')
  body.close(foil,[a,z,.033],0xbfc0b9,'soft')
  radial(b,body.radius(a,z),a,z,()=>{
    for(const side of [-1,1]){
      b.disc([.235*side,-.182,.033],.018,.024,p.alum,'metal',8)
      b.rod([.235*side,-.18,.043],[0,.243,.042],.006,p.gray,'metal',5)
    }
    b.disc([0,.251,.033],.02,.028,p.bolt,'metal',8)
    b.cable([[0,.25,.04],[.005,.01,.068],[.015,-.176,.048],[.012,-.228,.028],[0,-.265,-.038]],.007,p.silver,'metal',9,5)
  },Math.atan(slope))
}

function markings(b:Build,body:Fairing,center:number,cargo:boolean){
  // Replace faces of the blanket, including the print on the round
  // cover of Progress. No label is layered over another material.
  const lo=cargo?6:3,hi=lo+6,top=cargo?1.248:.948,end=cargo?1.533:1.238
  const name=nameTape(cargo)
  body.tile(center-hi,center-lo,top,end,.005,.011,0xffffff,agency('rkk'))
  body.tile(center+lo,center+hi,top,end,.005,.011,0xffffff,agency('roscosmos'))
  if(cargo){
    hatch(b,body,center,true,true)
    body.tile(center-8,center+8,1.633,1.91,.006,.012,0xffffff,name)
  }else{
    body.tile(center-3,center+3,top,end,.006,.01,0xffffff,flag())
    body.tile(center-5,center+5,1.263,1.514,.006,.012,0xffffff,name)
  }
  hatch(b,body,center,cargo)
}


function tracking(b:Build,body:Fairing,cargo:boolean){
  function socket(angle:number,z:number,lean:number,fn:()=>void){
    radial(b,body.radius(angle,z),angle,z,fn,lean)
  }
  // A pair of foil shrouds, the round gold head, white covered head,
  // and the square lamp with sixteen individual lenses.
  for(const [angle,r,gold] of [[1.228,.137,1],[2.468,.124,0]]){
    socket(angle,.713,.967,()=>{
      shell(b,[[-.112,r+.02],[.043,r+.037],[.082,r+.023],[.127,r+.019],[.149,r]],0x454448,'soft',18,.048,6)
      b.disc([0,0,.132],r+.003,.046,0x555151,'metal',22)
      b.disc([0,0,.157],r-.007,.013,gold?0xc9af7a:0xc9cbc9,gold?'metal':'soft',24)
      for(let i=0;i<8;i++)
        b.disc(polar(r-.017,i*TAU/8,.165),.005,.004,p.gray,'metal',5)
    })
  }
  socket(.766,.685,.962,()=>{
    b.box([0,0,.047],[.221,.206,.216],0x393838,'soft',.029)
    b.box([0,0,.144],[.196,.191,.063],p.bolt,'metal')
    b.box([0,0,.175],[.171,.166,.023],0xa08e6c,'metal')
    for(const x of [-3,-1,1,3])for(const y of [-3,-1,1,3])
      b.box([x*.019,y*.019,.188],[.031,.033,.011],0xeee8cc)
  })
  socket(1.927,.702,.782,()=>{
    shell(b,[[-.092,.166],[.088,.149],[.14,.101],[.163,.039]],0x333335,'soft',14,.069,4)
    b.box([0,.016,.158],[.097,.084,.062],0x292929,'soft')
  })
  if(!cargo)socket(Math.PI,.864,.813,()=>{
    shell(b,[[-.113,.191],[.03,.201],[.163,.181],[.17,.155]],0x363636,'soft',24,.029,12)
    shell(b,[[.17,.155],[.189,.137],[.189,.108],[.155,.093]],0x888984,'metal',24)
    b.disc([0,0,.148],.098,.025,0x181d25,'rubber',24)
  })
}

export function orbitalModule(b:Build,cargo:boolean){
  const profile=cargo?freight:orbital
  const rows=cargo?
    [.439,.601,.792,.897,1.062,1.248,1.391,1.533,1.633,1.798,1.91,2.113,2.282,2.49,2.661,2.792,2.929]:
    [.439,.599,.8,.948,1.066,1.238,1.263,1.399,1.514,1.528,1.67,1.901,2.137,2.258,2.34,2.394]
  const body=blanket(b,profile,rows)
  for(const center of [-24,24])markings(b,body,center,cargo)
  if(cargo)triangle(b,body,13)
  for(const side of [0,48]){
    if(!cargo)windowPort(body,side,1.353,1.066,1.67,.033)
    // Reinforced squares and tie points just outside the sign.
    for(const j of [-1,1]){
      const x=side+j*11
      body.seam(side+j*(cargo?7:8),cargo?slate:ash)
      if(cargo)body.tile(x-1,x+1,1.798,1.91,.016,.021,0x252529)
      else body.tile(x-1,x+1,1.399,1.514,.014,.022,0x424345)
    }
  }
  body.cover(cargo?slate:ash)
  tracking(b,body,cargo)
}
