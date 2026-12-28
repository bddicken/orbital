import {Build,type XYZ} from '../mesh'
import type {Plates} from './columbus-plates'
import {cover,grab,led,metal as m,screw,studs} from './mechanical'
import {fasteners,seatTrack} from './closeout'
import {legend,stock} from './markings'
import {midDeck} from './express-rack'
import {port,toggle} from './ports'
import {line} from './lines'

const pair=[-1,1],china=0xe5e4df,ivory=0xd6d4ca
const width=.94,pitch=.306,top=.481,base=-.684
const water=[-.054,.043],data=(i:number)=>-.337+i*.062
const bus=(i:number)=>(i-3.5)*.058
const powered=[2,4,5,7]

// Unshielded modular jack with an inset tongue, eight sprung pins and
// the key slot for the latch. A mated cable leaves a short rubber boot.
function ethernet(b:Build,p:XYZ,connected=false){
  b.at(p,()=>{
    b.box([0,0,.002],[.022,.019,.005],m.nickel,'metal')
    b.box([0,0,.0044],[.017,.013,.002],m.black,'rubber')
    b.box([0,.006,.0044],[.007,.005,.002],m.black,'rubber')
    if(connected){
      b.box([0,0,.01],[.015,.011,.016],m.bone,'paint')
      b.box([0,0,.022],[.014,.012,.018],m.ceramic,'rubber',.002)
      b.detail(()=>b.box([0,.007,.016],[.006,.002,.016],m.silver,'paint'))
    }else b.detail(()=>{
      for(let i=0;i<8;i++)b.box([.00165*(i-3.5),-.002,.0054],[.00089,.005,.0013],0xbf9e51,'metal')
    })
  })
}

// The basic rack has its utilities above and below all eight positions.
// There is no service strip between the upper and lower pairs of lockers.
function services(b:Build,p:Plates){
  cover(b,[0,.731,-.003],width,.18,.05,china)
  b.decal([-.335,.789,-.0023],.196,.032,p.rack)
  b.decal([.353,.789,-.0023],.077,.021,p.express)
  b.box([.033,.789,-.002],[.492,.005,.003],m.iron,'metal')
  b.box([0,.762,.001],[width,.008,.014],m.aluminum,'metal')
  for(let i=0;i<4;i++)port(b,[data(i),.714,-.003],.016,'plug')
  port(b,[-.408,.714,-.003],.017,'blank')
  for(const [j,x] of water.entries()){
    b.disc([x,.714,0],.037,.009,m.iron,'metal',14)
    port(b,[x,.714,.004],.025,'hose')
    b.detail(()=>b.decal([x,.663,-.0024],.088,.015,j?p.coolant:p.supply))
  }
  cover(b,[.27,.713,.001],.369,.066,.012,ivory)
  for(let i=0;i<10;i++)ethernet(b,[.108+.036*i,.714,.001],i===6)
  for(const s of pair){
    for(let i=-2;i<=2;i++){
      const x=i*.181,y=s===1?.649:-.588
      b.box([x,y,.004],[.022,.024,.01],0x206652,'metal')
      screw(b,x,y,.009,.0042)
    }
  }
  for(const s of pair){
    b.box([s*.461,.037,-.034],[.015,1.238,.086],m.nickel,'metal')
    seatTrack(b,[s*.48,.029,.016],1.56,true,.022)
  }
  b.at([0,base,0],()=>{
    cover(b,[0,0,-.003],width,.207,.058,china,'paint',.017)
    cover(b,[.018,.005,.001],.742,.154,.009,m.nickel,'metal')
    cover(b,[.018,.005,.003],.733,.149,.006,ivory)
    for(let i=0;i<8;i++){
      const x=bus(i),live=i===0||powered.includes(i)
      port(b,[x,.04,.003],.016,live?'plug':'power')
      toggle(b,[x,-.028,.003],.0074,live)
      led(b,x,.002,.003,live,0x6fb968,.0023)
    }
    for(const s of pair){
      port(b,[.281*s,.036,.003],.015,s<0?'blank':'power')
      toggle(b,[s*.281,-.025,.003],.007,s<0)
      b.disc([s*.401,0,-.001],.016,.006,s<0?m.red:m.iron,'paint',12)
    }
    legend(b,[-.282,.006,.0037],.047,.013,'PWR')
    legend(b,[.282,.006,.0037],.047,.013,'AUX')
    fasteners(b,.741,.153,.003,.121,.009,.0037)
    stock(b,[.33,-.086,-.0023],.073,19)
  })
  cover(b,[0,-.809,-.026],width,.037,.062,m.nickel,'metal')
  for(const s of pair){
    b.disc([s*.293,-.809,-.018],.016,.022,m.iron,'metal',11)
    b.box([s*.293,-.809,-.001],[.049,.009,.016],m.aluminum,'metal')
  }
}

// Each SBC-2 front spans two positions. The row of data jacks, fold-down
// seam, draw latches and staggered water unions are visible in ISS065-E-009492.
const fluidX=[.289,.35],fluidY=[.031,-.02],powerX=.426
const powerY=[.036,-.034],lanY=(i:number)=>.048-i*.027
function computer(b:Build,p:Plates){
  cover(b,[0,0,-.004],.926,pitch-.004,.041,m.nickel,'metal')
  cover(b,[0,.058,0],.918,.18,.011,china,'paint',.004)
  cover(b,[0,-.091,.0005],.918,.115,.012,0xdbdcd8,'paint',.004)
  b.decal([-.331,.116,.0008],.122,.026,p.computer)
  // The turquoise detail is a raised, open rectangular trim. Its top
  // and bottom edges pick up the ceiling lights at different angles.
  for(const s of pair){
    b.box([-.021,.066+s*.019,.002],[.156,.009,.0045],0x019c8c,'metal')
    b.box([-.021+s*.073,.066,.002],[.01,.03,.0045],0x019c8c,'metal')
    const x=s*.24
    cover(b,[x,-.032,.003],.029,.076,.008,m.nickel,'metal',.005)
    b.box([x,-.021,.006],[.032,.03,.006],m.aluminum,'metal')
    b.rod([x-.015,-.005,.01],[x+.015,-.005,.01],.004,m.nickel,'metal',8)
    b.disc([x,-.027,.011],.011,.012,m.tungsten,'metal',10)
    b.at([x,-.027,.018],()=>b.box([0,0,0],[.024,.006,.004],m.nickel,'metal'),[0,0,-s*.628])
    b.detail(()=>{
      for(const y of [-.062,-.001])screw(b,x,y,.003,.0028)
      for(let i=-3;i<=3;i++){
        const end=.086*i
        b.rod([end-.027,.147*s,.0002],[end+.027,.147*s,.0002],.003,m.nickel,'metal',7)
        screw(b,end+.037,.137*s,.001,.0033,true)
      }
    })
    b.disc([powerX,s*.092,.009],.013,.024,m.gun,'rubber',10)
    b.disc([powerX,s*.092,.024],.011,.01,m.black,'rubber',11)
    b.detail(()=>{
      b.box([powerX,s*.092,.029],[.014,.002,.0012],m.nickel,'metal')
      b.cable([[.424,s*.092,.026],[.405,s*.107,.035],[.393,s*.083,.026],[.4,s*.075,.002]],.0012,m.black,'rubber',8,4)
    })
    screw(b,.399,s*.124,0,.0043)
  }
  grab(b,[-.447,0,0],.213,.046,.005,m.aluminum,true)
  b.box([-.411,.007,.001],[.033,.113,.003],m.iron,'metal')
  for(let i=0;i<4;i++){
    ethernet(b,[-.411,lanY(i),.003],i<2)
    b.decal([-.347,lanY(i),.0012],.078,.016,p.data[i])
  }
  cover(b,[.318,.005,.004],.127,.116,.008,m.ceramic)
  for(let i=0;i<2;i++){
    const x=fluidX[i],y=fluidY[i]
    b.disc([x,y,.012],.03,.019,m.iron,'metal',16)
    port(b,[x,y,.02],.02,'hose')
    port(b,[powerX,powerY[i],.001],.012,'plug')
    legend(b,[.393,powerY[i],.0011],.023,.013,'J'+(i+5))
  }
  b.detail(()=>{
    legend(b,[.295,.073,.0008],.082,.015,'MTL INLET')
    legend(b,[.343,-.067,.0013],.071,.015,'MTL OUT')
    screw(b,.365,.049,.004,.0042)
    screw(b,.27,-.034,.004,.0042)
  })
}

function fiberDock(b:Build,p:Plates){
  cover(b,[0,0,-.003],.93,pitch-.006,.046,0xb4a285,'metal')
  b.decal([-.323,.108,-.0023],.159,.048,p.fibers)
  stock(b,[-.349,.064,-.0023],.105,6)
  stock(b,[.333,.088,-.0023],.121,9)
  fasteners(b,.922,.291,-.003,.103,.011)
  cover(b,[.076,-.018,.006],.324,.183,.018,0xdad0bb,'paint',.005)
  studs(b,[.076,-.018,.006],.301,.16)
  for(const s of pair){
    port(b,[.073+.071*s,.017,.006],.015,s===1?'plug':'blank')
    b.box([.071+.071*s,-.068,.009],[.053,.04,.008],ivory,'soft')
  }
  b.box([.425,.035,.002],[.046,.089,.014],m.iron,'metal')
  ethernet(b,[.425,.035,.009],true)
  grab(b,[-.442,0,0],.213,.036,.005,m.aluminum,true)
}

// Plug and jack pairs were recorded with the installation. Keep each
// run continuous down to its other connector, including the return bends.
function utilities(b:Build){
  for(let i=0;i<2;i++){
    const x=fluidX[i],r=water[i],z=.135+.037*i
    const a=top+fluidY[i],c=a-pitch
    // Braided stainless hoses terminate in metal tees.
    line(b,[[r,.714,.078],[r,.71,.121],[r+.059,.667+.066*i,z+.032],[x-.066,.657+.05*i,z+.018],
      [x,.593+.018*i,z],[x,a,z]],.0116,{jacket:'braid',sleeves:[[.125,.026,i?m.red:m.blue]],ties:[.61]})
    line(b,[[x,a,z],[x+.014,a-.105,z+.007],[x+.008,c+.107,z+.011],[x,c,z]],.0112,
      {jacket:'braid',tags:[[.39,'serial']],index:8+i})
    for(const h of [a,c]){
      b.rod([x,h,.078],[x,h,z],.014,m.aluminum,'metal',10)
      b.rod([x,h,.085],[x,h,.105],.018,m.nickel,'metal',6)
      b.box([x,h,z],[.028,.036,.031],m.nickel,'metal',.004)
      for(const s of pair)b.rod([x,h+s*.013,z],[x,h+s*.028,z],.016,m.aluminum,'metal',6)
    }
  }
  for(const [i,k] of powered.entries()){
    const n=i%2,row=Math.floor(i/2),y=top-row*pitch
    const px=bus(k),power=y+powerY[n],lift=.088+.02*(3-i),x=.456-.016*i
    line(b,[[px,base+.04,.046],[px,-.635,lift],[px+.065,-.604,lift+.009],
      [x-.079,-.571,lift],[x,-.48,lift],[x+.007,-.157,lift],[x,power-.057,lift],
      [powerX,power,lift-.016],[powerX,power,.034]],.0059,
    {color:0xdedbd2,ties:[.37,.66],tags:n?[]:[[.45,'serial']],index:2+i})
    const tx=data(i),ty=y+lanY(n),tz=.094+i*.024
    line(b,[[tx,.714,.04],[tx,.701,tz],[tx-.033,.66,tz+.03],[-.384,.599-i*.032,tz+.023],
      [-.423,ty+.044,tz+.042],[-.411,ty,tz*.81],[-.411,ty,.032]],n?.0036:.0046,
    {color:n?0x7cb4dd:0xadcfe5,ties:[.58],sleeves:[[.102,.024,n?m.ceramic:m.blue]]})
  }
  const dock=top-2*pitch
  line(b,[[.324,.714,.03],[.325,.73,.078],[.443,.632,.098],[.469,.501,.089],
    [.485,.084,.076],[.442,dock+.059,.054],[.425,dock+.035,.037]],.0046,
    {color:m.ceramic,ties:[.17,.67],tags:[[.49,'serial']]})
  line(b,[[.144,dock+.017,.047],[.133,dock+.023,.094],[.043,dock+.083,.128],
    [-.156,dock-.074,.141],[-.212,-.4,.112],[-.174,-.558,.15],[bus(0),base+.04,.093],[bus(0),base+.04,.045]],.005,
    {color:0xb3cfe4,sleeves:[[.061,.02,0x41679a]],ties:[.72]})
}

export function basicExpress(b:Build,p:Plates){
  b.fitting('Basic EXPRESS Rack 10B',[0,0,0],.955,1.65,()=>{
    b.box([0,.006,-.039],[.947,1.631,.035],m.gun,'metal')
    services(b,p)
    for(let i=0;i<2;i++)b.at([0,top-i*pitch,0],()=>computer(b,p))
    b.at([0,top-2*pitch,0],()=>fiberDock(b,p))
    for(const s of pair)b.at([s*.235,top-3*pitch,-.012],()=>midDeck(b,pitch,7+(s+1)/2))
    utilities(b)
  })
}
