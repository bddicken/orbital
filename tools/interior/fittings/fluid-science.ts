import {Build,type XYZ} from '../mesh'
import type {Plates} from './columbus-plates'
import {cover,grab,led,metal as m,screw,studs} from './mechanical'
import {annulus,ringBolts} from './rings'
import {dataSocket,port,toggle} from './ports'
import {stock} from './markings'
import {line} from './lines'

const pair=[-1,1],left=-.23,right=.23,cream=0xe1dfd3,foil=0xa6622a,brass=0xba892e
const cy=-.238,slide=.324
// Centers of the fixed couplings below the tray and the row on its
// face. Each jumper has a different free length and plane of travel.
function hose(from:number,to:number,y:number,radius:number,lead:number,color:number){
  const fixed:XYZ=[from,-.532-cy,.066],moving:XYZ=[to,y,.077]
  return {fixed,moving,radius,lead,color}
}
const hoses=[
  hose(-.152,-.068,.115,.0106,.217,0x242127),
  hose(-.082,-.008,.084,.009,.195,0xeee9d7),
  hose(-.012,.057,.103,.0092,.237,0xbb3918),
  hose(.061,.118,.066,.007,.183,0x384149),
]

function panel(b:Build,x:number,y:number,w:number,h:number,color=cream){
  b.box([x,y,-.024],[w,h,.041],m.iron,'metal')
  cover(b,[x,y,0],w-.004,h-.004,.014,color,'paint',.006)
  studs(b,[x,y,0],w-.029,h-.029)
  b.detail(()=>{
    const k=Math.round(h/.079)
    for(const s of pair)for(let i=1;i<k;i++)screw(b,x+s*(w/2-.014),y+(i/k-.5)*(h-.029),0,.0032)
  })
}

function coupling(b:Build,p:XYZ,i:number){
  b.at(p,()=>{
    port(b,[0,0,0],.0215,'hose')
    b.disc([0,0,.059],.0165,.012,[m.iron,0x3578ad,m.red,m.iron][i],'paint',10)
    annulus(b,[0,0,.077],.014,.0117,.013,m.gun,'rubber',14)
  })
}

// Experiment container and optical bench. The anodized slotted cover
// is visible as the tray emerges in ISS067-E-253411 and ISS071-E-612592.
function optics(b:Build){
  b.box([0,-.029,-.202],[.367,.284,.35],0x353434,'metal')
  b.box([0,-.036,-.201],[.351,.302,.346],m.nickel,'metal')
  for(const s of pair){
    b.box([s*.187,0,-.207],[.014,.365,.369],m.iron,'metal')
    b.box([s*.198,-.112,-.225],[.012,.044,.409],m.aluminum,'metal')
    b.box([s*.196,.126,-.225],[.017,.044,.409],m.nickel,'metal')
    for(let j=0;j<5;j++){
      const z=-.067-j*.069
      b.rod([s*.19,.04,z],[s*.197,.04,z],.004,m.silver,'metal',6)
    }
  }
  // The instrument faces up in the rack, at right angles to the door.
  b.at([0,.114,-.195],()=>{
    cover(b,[0,0,.003],.36,.323,.014,0x90918d,'metal')
    cover(b,[.042,.015,.011],.241,.274,.019,0x171819,'metal')
    for(let i=-1;i<=1;i++)for(let j=-2;j<=2;j++){
      const x=.042+i*.073,y=.015+j*.047
      b.box([x,y,.011],[.055,.033,.004],0x413f3e,'metal')
      b.box([x,y,.013],[.046,.027,.002],0x9a8d7a,'metal')
    }
    for(const s of pair){
      b.box([.042+s*.123,.013,.012],[.009,.28,.02],0x171819,'metal')
      for(const t of pair)screw(b,.042+s*.124,.012+t*.125,.022,.0046)
    }
    b.rod([-.12,-.1,.037],[-.12,.104,.037],.031,m.black,'metal',14)
    for(const t of [-.11,-.095,.059,.084,.107])
      b.rod([-.12,t-.005,.037],[-.12,t+.005,.037],.035,t===.059?0x9f3a27:m.gun,'metal',14)
    b.box([-.12,.125,.029],[.094,.039,.056],m.black,'metal')
    stock(b,[-.12,.124,.058],.065,15)
    b.cable([[-.12,-.11,.038],[-.12,-.131,.039],[-.15,-.139,.031],[-.158,-.059,.019],[-.17,.04,.003]],.0044,m.red,'rubber',12,5)
    b.box([0,.169,.014],[.348,.016,.019],m.black,'metal')
    b.box([0,-.148,.012],[.350,.016,.02],m.black,'metal')
  },[-Math.PI/2,0,0])
}

function carriage(b:Build,p:Plates){
  // Fixed channels sit outside the two runners, with the back stops
  // still inside the guides at the end of the throw.
  for(const side of pair){
    b.box([side*.221,0,-.236],[.006,.409,.412],m.iron,'metal')
    b.box([0,side*.207,-.214],[.445,.009,.476],m.gun,'metal')
    for(const h of [-.112,.126]){
      b.box([side*.213,h,-.243],[.012,.071,.402],m.tungsten,'metal')
      for(const t of pair)b.box([side*.204,h+t*.031,-.243],[.017,.01,.402],m.silver,'metal')
    }
  }
  b.box([0,0,-.456],[.442,.415,.017],m.gun,'metal')
  b.part({name:'FSL experiment module',pivot:[0,0,0],axis:[0,1,0],angle:0,shift:[0,0,slide],
    seconds:1.32,labels:['Extend experiment module','Stow experiment module'],
    hoses},d=>{
    cover(d,[0,0,.011],.435,.399,.027,cream,'paint',.008)
    cover(d,[0,0,-.014],.424,.391,.017,m.aluminum,'metal')
    optics(d)
    d.decal([-.088,.164,.0116],.198,.024,p.experiment)
    stock(d,[.135,.162,.0116],.091,18)
    for(const s of pair){
      d.box([s*.186,-.106,.012],[.059,.158,.003],foil,'metal')
      grab(d,[s*.178,-.073,.013],.166,.068,.012,m.silver,true)
      for(const t of pair){
        d.disc([s*.178,-.073+t*.083,.019],.017,.012,brass,'metal',9)
        screw(d,s*.202,.18*t,.011,.004)
      }
      d.decal([s*.049,-.063,.0118],.054,.058,p.caution)
    }
    d.decal([0,-.157,.0117],.069,.015,p.plug)
    for(const [i,hose] of hoses.entries())coupling(d,[hose.moving[0],hose.moving[1],.011],i)
  })
}

function controller(b:Build,p:Plates){
  panel(b,right,.69,.453,.222)
  panel(b,right,.448,.453,.257,0xd6d5ce)
  panel(b,right,.183,.453,.268)
  panel(b,right,-.028,.453,.147)
  panel(b,right,-.268,.453,.33)
  panel(b,right,-.619,.453,.364,0xdad9d0)
  b.decal([.326,.531,.0008],.179,.019,p.video)
  b.decal([.164,.281,.0008],.193,.021,p.control)
  b.decal([.131,-.135,.0008],.162,.021,p.monitor)
  b.decal([right,-.06,.0008],.099,.019,p.module)
  b.decal([.13,-.476,.0008],.193,.022,p.thermal)
  for(const s of pair){
    stock(b,[right+s*.1,.355,.0007],.114,s===1?4:22)
    cover(b,[right+s*.106,.38,.003],.059,.027,.005,0xcfcabe,'soft',.003)
    dataSocket(b,[.328,.177+s*.035,.001],.067)
    port(b,[.202,.177+s*.035,.001],.018,s<0?'power':'signal')
    for(let j=0;j<3;j++)led(b,.4,.181+s*(.015+.017*j),0,j===0&&s<0)
    b.box([right+s*.139,-.036,.003],[.029,.061,.008],m.nickel,'metal')
  }
  for(let i=0;i<5;i++){
    const x=.064+.058*i
    port(b,[x,.521,0],.02,'blank',i%2?1:-1)
    if(i<4){
      port(b,[.078+.084*i,.092,0],.015,'blank')
      toggle(b,[.063+i*.031,.186,0],.006,i===2)
      port(b,[.085+i*.055,.655,0],.017,i<2?'plug':'signal')
    }
  }
  b.decal([.385,.433,.0007],.059,.065,p.caution)
  // Folded work shelf and two insulated service covers.
  cover(b,[right,-.031,.012],.234,.099,.017,cream)
  grab(b,[right,-.021,.012],.156,.028,.007)
  for(const s of pair){
    cover(b,[right+s*.087,-.268,.011],.167,.179,.014,0xe7e5d8,'soft')
    stock(b,[right+s*.087,-.264,.0118],.105,s+9)
  }
  cover(b,[.328,-.613,.029],.204,.352,.034,m.shell,'polymer',.022)
  for(let i=-1;i<=1;i++)b.box([.328,-.61+i*.099,.031],[.078,.061,.004],0xe2dfd6,'soft')
  for(let i=0;i<2;i++){
    const x=.085+i*.055
    line(b,[[x,.655,.046],[x,.68,.112],[x+.025,.764,.163],[x+.019,.889,.121],[x+.071,.907,.093],[x+.122,.837,.087],[x+.093,.697,.063],[x+.083,.615,.047]],
      .0099,{jacket:'fabric',ties:[.29,.62],color:0xe7e3d7})
    port(b,[x+.083,.615,0],.016,'plug')
  }
}

export function fluidScience(b:Build,p:Plates){
  // ESA's flight rack, seen from the centre of Columbus. The diagnostics
  // enclosure sits above the pull-out section, with the controller beside it.
  b.fitting('Fluid science laboratory',[0,0,0],.948,1.622,()=>{
    for(const x of [-.466,0,.466])b.box([x,0,-.039],[.011,1.618,.088],m.nickel,'metal')
    for(const s of pair)b.box([0,.81*s,-.037],[.942,.016,.081],m.aluminum,'metal')
    panel(b,left,.709,.453,.181)
    panel(b,left,.38,.453,.472)
    panel(b,left,.054,.453,.166)
    panel(b,left,-.545,.453,.191)
    panel(b,left,-.724,.453,.156)
    b.decal([left,.742,.0008],.339,.025,p.name)
    b.decal([-.342,.552,.0008],.193,.022,p.optics)
    b.decal([left,.688,.0008],.074,.017,p.fsl)
    b.decal([left-.098,-.602,.0008],.114,.019,p.coolant)
    b.decal([left+.098,-.602,.0008],.114,.019,p.supply)
    for(const s of pair){
      const x=left+s*.109
      b.decal([x,.046,.0008],.088,.046,p.danger)
      b.box([x,.593,.001],[.216,.041,.003],foil,'metal')
      b.box([left+s*.204,.382,.001],[.038,.393,.003],foil,'metal')
      for(const y of [.546,.379,.202,.118,-.006,-.627,-.766]){
        b.disc([left+s*.196,y,.006],.009,.013,brass,'metal',8)
        screw(b,left+s*.196,y,.013,.0043,true)
      }
      b.box([left+s*.029,.401,.001],[.042,.045,.0026],m.shell,'soft')
      stock(b,[x,-.716,.0008],.132,11+s)
    }
    b.box([left,.377,.001],[.007,.459,.003],m.nickel,'metal')
    b.decal([-.334,.24,.0008],.092,.049,p.danger)
    b.decal([-.108,.26,.0008],.062,.067,p.caution)
    // Recessed alignment socket, capped between camera installations.
    annulus(b,[-.158,.383,.005],.022,.015,.012,m.nickel,'machined',18)
    b.disc([-.158,.383,.002],.015,.006,m.gun,'rubber',14)
    ringBolts(b,[-.158,.383,.012],.019,4,.002)
    for(const [i,hose] of hoses.entries())coupling(b,[left+hose.fixed[0],cy+hose.fixed[1],0],i)
    b.at([left,cy,0],()=>carriage(b,p))
    controller(b,p)
  })
}
