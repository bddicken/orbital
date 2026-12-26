import {feed} from '../../../src/station/lab-feed'
import {Build,type XYZ} from '../mesh'
import {rim} from './shell'
import {cover,grab,latch,led,metal as m,screw,studs,vent} from './mechanical'
import {legend,placard,stock,warning} from './markings'
import {dataSocket,port,status,toggle} from './ports'
import {loops,patch} from './lines'
import {elbowArm,mountedLaptop,tetherLaptop} from './notebook'
import {aquaticHardware} from './aquatic'
import {furnaceHardware,furnaceDisplay} from './elf'
import {blackout} from './wrapping'
import {pen} from './stationery'
import {annulus} from './rings'

const sides=[-1,1]
const centre=.448
const titanium=0xa89a79,gold=0xb6a17d

// The work volume is 900 × 600 × 700 mm, measured between internal
// surfaces. Two rows of tie-down points run all the way to the rear.
function volume(b:Build){
  const steel=0x938e82
  b.box([0,0,-.717],[.921,.624,.018],m.iron,'metal')
  cover(b,[0,0,-.7],.897,.599,.009,steel,'metal')
  rim(b,[0,0,.001],.934,.635,.019,.019,.031,titanium,'metal',4)
  rim(b,[0,0,.004],.912,.614,.013,.008,.009,m.seal,'rubber',4)
  for(const s of sides){
    b.box([s*.458,0,-.351],[.016,.602,.699],steel,'metal')
    b.box([0,s*.308,-.351],[.931,.016,.699],steel,'metal')
    for(const z of [-.675,-.047]){
      b.box([s*.443,0,z],[.014,.594,.019],m.tungsten,'metal')
      b.box([0,s*.293,z],[.896,.014,.019],m.tungsten,'metal')
    }
    for(const x of [-.37,-.154,.113,.355]){
      b.box([x,s*.298,-.356],[.021,.004,.596],m.aluminum,'metal')
      b.detail(()=>{
        for(let j=0;j<8;j++){
          const z=-.614+.075*j
          b.rod([x,s*.298,z],[x,s*.294,z],.0048,m.iron,'metal',7)
        }
      })
    }
    for(const y of [-.22,-.041,.179,.248]){
      b.box([s*.449,y,-.36],[.003,.017,.634],0x797567,'metal')
      b.detail(()=>{
        for(let j=0;j<13;j++){
          const z=-.639+.047*j
          b.rod([s*.449,y,z],[s*.445,y,z],.0051,m.nickel,'metal',8)
          b.rod([s*.446,y,z],[s*.444,y,z],.00243,m.gun,'metal',6)
        }
      })
    }
    b.detail(()=>{
      for(let i=-6;i<=6;i++)screw(b,.067*i,s*.311,.001,.003)
      for(let i=-4;i<=4;i++)screw(b,s*.46,.061*i,.001,.003)
    })
  }
  for(const z of [-.584,-.214]){
    b.box([0,.287,z],[.733,.023,.035],m.tungsten,'metal')
    b.box([0,.273,z],[.692,.009,.021],0xfbf5dc,'growLight')
    b.at([0,.2676,z],()=>b.diffuser([0,0,0],.657,.019,.064,[1,.967,.865],true),[Math.PI/2,0,0])
    b.detail(()=>{
      for(const s of sides)b.box([s*.347,.275,z],[.033,.014,.033],m.aluminum,'metal')
    })
  }
  for(let j=0;j<8;j++){
    const x=(j-3.5)*.092
    port(b,[x,.188,-.7],.016,j%2?'signal':'blank')
    b.detail(()=>legend(b,[x,.223,-.6995],.047,.011,'J'+(200+j),'foil'))
  }
  for(const x of [-.272,.274])vent(b,[x,-.077,-.699],.242,.214,true)
  for(const s of sides){
    grab(b,[s*.457,-.001,.006],.372,.089,.012,0x19537a,true)
  }
}

function lid(b:Build,id:number){
  const name=id===1?'Habitat':'Furnace'
  const axisY=.331,z=.046
  for(const x of [-.324,0,.324]){
    cover(b,[x,.359,.019],.103,.047,.034,m.aluminum,'metal')
    studs(b,[x,.36,.019],.081,.027)
    for(const s of sides){
      const x0=x+s*.0368
      b.box([x0,axisY+.012,.028],[.026,.023,.035],m.nickel,'metal')
      b.rod([x0-.014,axisY,z],[x0+.014,axisY,z],.0094,m.aluminum,'metal',12)
    }
  }
  b.part({name:name+' lid',pivot:[0,axisY,z],axis:[1,0,0],angle:-1.604,
    shift:[0,0,0],seconds:1.243,labels:['Lift lid','Lower lid']},d=>{
    // Machined central mullions, four separate recessed panes, real
    // through openings. The frame wraps onto the underside of the lid.
    rim(d,[0,0,.041],.862,.628,.021,.024,.029,m.shell,'paint',4)
    d.box([0,0,.026],[.039,.587,.027],m.shell)
    d.box([0,0,.026],[.821,.028,.027],m.shell)
    for(const s of sides)for(const k of sides){
      const x=.214*s,y=.1525*k
      rim(d,[x,y,.035],.403,.284,.024,.016,.024,gold,'metal',5)
      rim(d,[x,y,.032],.378,.259,.014,.007,.011,m.iron,'rubber',3)
      const a=.183,f=.124
      d.quad([x-a,y-f,.027],[x+a,y-f,.027],[x+a,y+f,.027],[x-a,y+f,.027],
        0xced9d8,'instrumentGlass')
      d.quad([x-a,y+f,.026],[x+a,y+f,.026],[x+a,y-f,.026],[x-a,y-f,.026],
        0xb5c2c1,'instrumentGlass')
      studs(d,[x,y,.035],.376,.257,false,.00346)
      for(const side of sides)screw(d,x,y+side*.134,.035,.0033)
    }
    for(const x of [-.324,0,.324]){
      d.box([x,.309,.034],[.039,.039,.019],m.aluminum,'metal')
      d.rod([x-.021,axisY,z],[x+.021,axisY,z],.0096,m.silver,'metal',12)
      d.rod([x-.0225,axisY,z],[x+.0225,axisY,z],.006,m.tungsten,'metal',10)
      for(const s of sides)screw(d,x+.012*s,.302,.044,.00376)
    }
    for(const s of sides)latch(d,s*.309,-.3,.042,s>0?Math.PI:0,.011)
    grab(d,[0,-.294,.039],.171,.041,.0078,m.aluminum)
    if(id===1)legend(d,[-.168,.0002,.041],.211,.018,'AQH   /   AQUATIC HABITAT')
    else{
      for(const s of sides){
        blackout(d,s)
        // Small inventory tags in clear pouches, stitched to the cloth.
        const x=s*.213+(s<0?.06:-.09)
        d.box([x,.178,.0552],[.062,.05,.0022],0xd9d3b8,'soft')
        stock(d,[x,.186,.0566],.052,s<0?8:15)
        legend(d,[x,.168,.0566],.05,.011,s<0?'ELF  L':'ELF  R','light')
        for(const t of [-1,1])for(const k of [-1,1])d.box([s*.213+k*.15,t*.225,.0535],[.038,.022,.0035],0xb3986a,'soft')
      }
      // Hook pad, wipes and small tools parked on the mullion.
      d.box([0,-.115,.0445],[.03,.15,.0075],0xc9cfa0,'polymer',.002)
      d.box([0,-.1,.0492],[.0135,.11,.002],0xe8e6dc,'soft')
      pen(d,[.003,.09,.0475],0x1b1d20,1.56)
      d.box([0,.09,.0435],[.017,.04,.006],0xe8e6dc,'soft')
      d.at([.002,-.222,.0565],()=>{
        for(const [q,r,c] of [[0,.032,0xb0713c],[.0125,.0322,0xb0713c]])annulus(d,[0,0,q+.012],r,.0235,.0118,c,'polymer',26)
        annulus(d,[0,0,.0235],.0236,.0215,.023,0xcdb48a,'soft',24)
      })
    }
    legend(d,[.234,-.299,.0415],.097,.016,'MSPR – '+id,'blue')
    stock(d,[.296,.301,.0414],.069,id)
  })
}

function bench(b:Build,id:number){
  const y=.069
  // Drawer rails leave a clear slot. The top comes forward on two
  // runners, with all retaining clips part of the moving assembly.
  for(const s of sides){
    b.box([0,y+s*.044,-.3295],[.942,.043,.655],m.deck)
    b.box([s*.433,y,-.319],[.018,.047,.663],m.nickel,'metal')
    b.box([s*.454,y,-.32],[.024,.103,.65],m.iron,'metal')
    latch(b,s*.452,y,.017,s===1?0:Math.PI,.013)
    for(let i=0;i<6;i++)screw(b,.168*(i-2.5),y+s*.041,.001,.0044)
  }
  b.part({name:'MSPR '+id+' bench',pivot:[0,y,.015],axis:[1,0,0],angle:0,
    shift:[0,0,.537],seconds:1.15,labels:['Extend bench','Stow bench']},d=>{
    d.box([0,y,-.289],[.837,.019,.611],0xa2a396,'metal',.004)
    d.box([0,y,.025],[.846,.036,.02],m.shell,'paint',.004)
    for(const s of sides){
      d.box([s*.415,y,-.291],[.01,.029,.603],m.nickel,'metal')
      d.box([0,y+s*.01,-.293],[.809,.003,.588],s===1?0xbbbcae:0x77766e)
      for(const k of sides){
        d.box([s*.351,y+.012,-.294+k*.213],[.057,.003,.08],0xd2d0bb,'soft')
        d.box([s*.116,y+.012,-.294+k*.213],[.037,.002,.08],0xc5c4af,'soft')
      }
      d.box([s*.209,y+.012,-.295],[.0016,.0017,.574],m.nickel,'metal')
      for(let j=0;j<4;j++)screw(d,s*(.174+j*.074),y,.035,.0037)
    }
    grab(d,[0,y,.034],.209,.038,.0082,m.silver)
    legend(d,[0,y,.0356],.161,.022,'WORKBENCH')
    d.at([-.306,y+.01194,-.036],()=>legend(d,[0,0,0],.138,.021,'MSPR – '+id,'dark'),[-Math.PI/2,0,0])
    // Inlaid measurement guide along the front edge of the table.
    for(let j=0;j<=76;j++){
      const len=j%10?.009:.017
      d.box([(j-38)*.01,y+.012,-.01+len*.5],[.001,.0009,len],m.iron)
    }
  })
}

function lower(b:Build,id:number){
  b.box([0,-.45,-.354],[.942,.902,.696],m.tungsten,'metal')
  const rail=0x989884
  for(const s of sides){
    cover(b,[s*.236,-.214,.002],.464,.425,.011,m.shell)
    cover(b,[s*.236,-.569,.002],.464,.27,.011,s<0?m.bone:m.shell)
    cover(b,[s*.236,-.803,.002],.465,.186,.011,m.deck,'paint')
    studs(b,[s*.236,-.215,.002],.439,.398)
    studs(b,[s*.236,-.568,.002],.439,.246)
    b.box([s*.472,-.442,.011],[.014,.882,.017],rail,'metal')
    for(let i=0;i<12;i++){
      b.disc([s*.472,-.062-i*.071,.02],.005,.004,m.iron,'metal',7)
    }
    b.box([0,-.709+s*.002,.007],[.919,.004,.016],rail,'metal')
  }
  cover(b,[-.24,-.225,.016],.413,.331,.021,0xc7c3b7)
  for(const s of sides){
    latch(b,-.24+s*.184,-.09,.016,s===1?Math.PI:0)
    latch(b,-.24+s*.184,-.36,.016,s===1?Math.PI:0)
  }
  vent(b,[-.299,-.158,.017],.214,.122,true)
  stock(b,[-.102,-.109,.0168],.078,id)
  placard(b,[-.119,-.235,.0166],.134,.102,8)
  warning(b,[-.237,-.352,.0165],.102,'power')
  cover(b,[.243,-.093,.017],.411,.123,.021,m.deck)
  cover(b,[.243,-.299,.014],.41,.21,.018,0xcac9bd)
  legend(b,[.193,-.049,.01752],.224,.018,'POWER  /  COMM')
  for(let i=0;i<5;i++){
    const x=.222+i*.046
    port(b,[x,-.103,.017],.014,i===1?'signal':i===0?'power':'blank')
    b.detail(()=>legend(b,[x,-.071,.0175],.033,.011,'J'+(17+i)))
  }
  port(b,[.159,-.103,.017],.014,'signal')
  for(let i=0;i<4;i++){
    const x=.107+i*.098
    dataSocket(b,[x,-.244,.015],.056,9)
    legend(b,[x,-.277,.0145],.039,.011,'COM '+(i+1))
    if(i===0||i===2)port(b,[x,-.339,.014],.016,i===2?'supply':'return')
  }
  patch(b,[.205,-.339,.014],[.401,-.339,.014],[
    [.226,-.353,.081],[.379,-.4,.102],...loops([.318,-.397,.099],.109,.133,2,.011,.04),
    [.416,-.387,.097],
  ],.0064,{jacket:'insulation',color:0xd5d2bd,tags:[[.311,'J219'],[.647,'serial']],ties:[.086,.351,.716,.917]})
  toggle(b,[.422,-.163,.005])
  // Lower small experiment area and its independent power controller.
  cover(b,[-.22,-.565,.014],.393,.226,.021,0xbcbeb4,'metal')
  studs(b,[-.22,-.565,.014],.363,.196)
  legend(b,[-.22,-.473,.0147],.229,.021,'SMALL EXPERIMENT AREA')
  for(let i=0;i<3;i++){
    const x=-.343+.122*i
    port(b,[x,-.529,.014],.015,['signal','power','blank'][i] as 'signal'|'power'|'blank')
    grab(b,[x,-.625,.017],.069,.03,.0076,m.aluminum,true)
    latch(b,x+.029,-.627,.015,-1.22,.011)
  }
  cover(b,[.235,-.567,.016],.412,.21,.017)
  studs(b,[.235,-.567,.016],.38,.18)
  status(b,[.103,-.555,.016],.079,.102,['MAIN','FAN','TEMP','POWER','ALARM'],11,true)
  for(let i=0;i<3;i++){
    const x=.197+.057*i
    toggle(b,[x,-.554,.017],.008,i===0)
    led(b,x,-.594,.016,i===0)
    legend(b,[x,-.52,.0168],.041,.013,['MSPR','SEA','SPARE'][i])
  }
  b.disc([.376,-.554,.027],.026,.021,m.iron,'metal',26)
  b.disc([.376,-.554,.044],.019,.023,m.red,'rubber',16)
  warning(b,[.366,-.606,.0167],.084,'power')
  for(const [i,x] of [-.395,-.305,-.215,-.125,-.035,.06,.151,.242,.333,.424].entries()){
    b.box([x,-.795,.006],[.071,.136,.014],m.aluminum,'metal')
    for(const s of sides)screw(b,x,-.795+s*.057,.014,.0034)
    if(![0,5,7,9].includes(i))port(b,[x,-.787,.013],.018,i<5?'blank':i===6?'return':'supply')
    b.detail(()=>legend(b,[x,-.75,.014],.044,.013,'J'+(125+i)))
  }
  patch(b,[-.395,-.787,.013],[.06,-.787,.013],[
    [-.402,-.841,.132],[-.28,-.895,.146],[-.077,-.869,.172],[.049,-.814,.113],
  ],.013,{jacket:'loom',ties:[.18,.47,.831],tags:[[.303,'J125'],[.678,'serial']]})
  patch(b,[.242,-.787,.013],[.424,-.787,.013],[
    [.241,-.821,.125],[.298,-.864,.175],[.392,-.864,.149],[.431,-.817,.115],
  ],.011,{jacket:'braid',tags:[[.63,'COOLANT']]},true)
}

function habitatTerminal(b:Build){
  const p:XYZ=[-.137,-.186,.203]
  elbowArm(b,[-.407,-.299,.018],[-.299,-.305,.129],[-.137,-.252,.112])
  const cords=mountedLaptop(b,p,[.073,.034,0],feed.habitat,'AQH',1.09,-1.446)
  tetherLaptop(b,cords,[.092,-.132,.017],1)
}

export function mspr(b:Build,w:number,h:number,id=1){
  b.fitting('Multi-purpose small payload rack '+id,[0,0,.126],w,h,()=>{
    b.at([0,centre,0],()=>{
      volume(b)
      lid(b,id)
      if(id===1)aquaticHardware(b)
      else furnaceHardware(b)
    })
    cover(b,[0,.889,.002],.941,.04,.681,m.deck)
    cover(b,[0,.843,.002],.941,.047,.686,m.shell)
    for(const s of sides){
      b.box([s*.465,.828,-.346],[.012,.155,.706],m.tungsten,'metal')
      b.box([s*.228,.79,-.356],[.459,.058,.689],m.shell)
    }
    legend(b,[-.137,.859,.00256],.51,.035,'MULTI-PURPOSE SMALL PAYLOAD RACK')
    stock(b,[.336,.855,.00251],.129,id+14)
    bench(b,id)
    lower(b,id)
    if(id===1)habitatTerminal(b)
    else furnaceDisplay(b)
  })
}
