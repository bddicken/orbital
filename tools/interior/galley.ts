import {Build,Random,palette as p} from './mesh'
import {label} from './atlas'
import {controls} from './fittings/controls'
import {bag,handle,laptop} from './equipment'
import {distribution,loom,terminal} from './harness'
import {provisions} from './fittings/provisions'
import {dispenser} from './fittings/dispenser'
import {fridge} from './fittings/fridge'
import {warmer} from './fittings/warmer'
import {ration} from './fittings/rations'
import {meal} from './fittings/meal'
import {workLight} from './fittings/work-light'
import {crate,duffel,foodTray,overheadLocker,speaker,wrappedRail} from './fittings/node-galley'
import {compass,firePort,hooks,plug,rail,seatTrack,sheetPanel,stowTag,valvePort,wayTo} from './fittings/node-panel'
import {bagTag,bungee,crown,drawer,lash,tapeNote} from './fittings/node-stowage'
import {cableHank,partsBags} from './fittings/node-workbench'
import {document,noticeBoard} from './fittings/papers'
import {crewPatch as expeditionPatch} from './fittings/crew-patches'
import {crewPatch,designs} from './fittings/patches'
import {line} from './fittings/lines'
import {cover,metal as m,vent} from './fittings/mechanical'
import {port} from './fittings/ports'
import {write} from './fittings/thread'
const cream=0xe1ded0,trim=0x2c6589,foodGreen=0x112719

function table(b:Build,r:Random){
  // White hook-and-loop strips on a dark green folding worktop.
  b.fitting('Galley table',[.066,-.127,.513],.766,.761,()=>{
    const w=.766,d=.761
    b.box([0,-.031,0],[w,.054,d],p.alum,'metal',.015)
    b.box([0,-.004,0],[w-.024,.015,d-.022],foodGreen,'rubber',.006)
    for(const s of [-1,1]){
      b.box([0,.005,s*.342],[w-.026,.006,.051],cream,'soft')
      b.box([s*.349,.005,0],[.036,.005,d-.021],p.white,'soft')
      b.rod([s*.397,-.039,-.307],[s*.397,-.039,.288],.016,trim,'metal',20)
      for(const t of [-1,1]){
        const x=s*.36
        b.box([x,-.041,t*.29],[.128,.046,.094],0x838584,'metal',.009)
        b.rod([s*.396,-.039,t*.25],[s*.396,-.039,t*.331],.018,p.gray,'metal',20)
        b.box([s*.397,-.04,t*.142],[.039,.035,.072],0xd7cfab,'soft',.003)
        b.rod([s*.327,-.016,t*.294],[s*.327,.012,t*.294],.009,p.bolt)
      }
      b.rod([s*.314,-.04,.226],[s*.314,-.555,-.377],.021,p.alum,'metal',20)
      b.rod([s*.314,-.21,.058],[s*.314,-.485,-.281],.026,p.dark,'metal',20)
      b.box([s*.316,-.55,-.368],[.097,.114,.16],p.silver,'metal',.013)
      b.box([s*.314,-.057,.221],[.093,.058,.082],p.gray,'metal',.01)
      b.rod([s*.224,-.053,.324],[s*.224,-.063,.409],.012,p.gray,'metal',20)
    }
    b.rod([-.237,-.063,.409],[.237,-.063,.409],.014,p.blue,'metal',20)
    for(let j=-1;j<=1;j++){
      b.box([j*.209,.007,0],[.038,.006,d-.069],0xe5e1ce,'soft')
      b.box([0,.008,j*.21],[w-.044,.005,.058],0xe4dfd4,'soft')
      b.box([.309,.012,j*.21],[.044,.005,.034],0xc7c3b4,'soft')
    }
    meal(b)
    for(let i=0;i<3;i++)ration(b,r,[-.185+.175*i,-.149,.412],[.034,0,.039*i-.033],5+i,.86)
    b.box([0,-.081,.414],[.587,.023,.019],0x294936,'soft')
    for(const x of [-.28,.28])b.box([x,-.068,.38],[.036,.089,.086],p.gray,'metal',.008)
  })
}

function brackets(b:Build,w:number,h:number,recess=false){
  if(recess){
    b.box([0,0,-.31],[w-.009,h,.036],0x878780,'metal')
    for(const s of [-1,1]){
      b.box([s*.512,0,-.135],[.036,h,.37],0xb5b4aa,'metal')
      b.box([0,s*.803,-.046],[w-.021,.332,.205],0xcdcbc1,'paint')
    }
  }else b.box([0,0,.027],[w-.009,h,.063],0xc9c9c0,'paint',.013)
  for(const s of [-1,1]){
    const x=s*(w*.5-.039)
    b.box([x,0,.083],[.065,h,.079],p.silver,'metal')
    b.box([x,0,.128],[.022,h,.016],p.bolt,'metal')
    for(let j=-5;j<=5;j++)b.disc([x,.173*j,.139],.006,.006,p.silver,'metal',7)
    handle(b,x,.372,.133,.621,trim,true)
  }
}
function dining(b:Build,r:Random,w:number,h:number){
  brackets(b,w,h)
  b.box([.028,0,.082],[w-.195,h-.102,.037],0xe5e0cf,'soft',.028)
  for(let j=-3;j<=3;j++){
    for(const s of [-1,1]){
      b.box([s*.504,j*.216,.101],[.08,.058,.023],0x9c9a90,'soft')
    }
  }
  provisions(b)
  b.fitting('Galley light',[0,0,0],w,h,()=>workLight(b,{
    anchor:[-w*.5+.039,.748,.136],head:[-.277,.51,.586],target:[.081,-.06,.654],
    roll:.17,white:[1,.776,.488],
  }))
  // Menu, table rota and a note about crumbs hang where the crew eats. The
  // little air monitor below them has its own shelf and power lead.
  b.fitting('Galley notices',[-.352,.42,.12],.26,.44,()=>{
    noticeBoard(b,[0,.045,.006],.236,.335,0xb9c2bd,()=>{
      document(b,[-.012,.062,0],.158,.178,'DINNER THIS WEEK',['MON   BEEF STEW  RICE','TUE   CURRY  FLATBREAD','WED   PASTA  GREEN BEANS','THU   FISH  BEETS','FRI   PIZZA NIGHT','SAT   LEFTOVERS','*SUN   ALL CREW 1900'],{turn:.02,hold:'clip',curl:.5})
      document(b,[-.042,-.1,0],.112,.1,'TABLE DUTY',['WIPE  JON','STOW  MARA','TRASH  YURI','VACUUM  AIKO'],{turn:-.05,hold:'tape'})
      document(b,[.064,-.088,0],.076,.092,'CRUMBS',['CLIP BAGS SHUT','EAT OVER','THE VENT'],{turn:.07,hold:'pins',tint:0xf4e596,accent:0xb03a2a})
    })
    cover(b,[.012,-.215,.075],.17,.118,.075,0xdad9d0,'polymer',.012)
    cover(b,[-.02,-.204,.0765],.078,.055,.003,0x20262a,'polymer',.004)
    b.box([-.02,-.204,.0772],[.066,.043,.001],0x93a596,'polymer')
    vent(b,[.063,-.215,.075],.038,.075,true)
    b.detail(()=>{
      write(b,[-.02,-.196,.0779],.0094,'CO2  2.1',0x1f2a24,{lift:.0001});write(b,[-.02,-.214,.0779],.0085,'MM HG',0x1f2a24,{lift:.0001})
      write(b,[-.02,-.244,.0753],.0085,'AIR MONITOR',0x20262b,{lift:.0001})
      for(let i=0;i<3;i++)b.disc([-.045+i*.025,-.262,.076],.0045,.003,[0x3f7a54,0x33383c,0xb03a2a][i],'polymer',12)
    })
    line(b,[[.07,-.268,.02],[.078,-.296,.034],[.108,-.322,.03],[.13,-.36,.012],[.134,-.372,.002]],.0036,{color:m.seal,ties:[.5]})
    port(b,[.134,-.376,-.02],.0095,'plug')
  })
  for(const s of [-1,1])bag(b,r,[s*.354,-.431,.092],.371,.466,.196)
  b.fitting('Bag numbers',[0,-.43,.29],.9,.4,()=>{for(const s of [-1,1])bagTag(b,[s*.354-.01,.118,.012],s<0?'0.5-2214':'1.0-3370',.03*s)})
  // Empty food packs go into the green bag under the table.
  b.fitting('Waste bag',[.113,-.737,.49],.6,.32,()=>duffel(b,[0,0,0],.62,.158,0x6f7753,'EMPTY PACKS',[0,-.056,.055]))
  for(const s of [-1,1])b.cable([[.113+s*.167,-.59,.46],[.113+s*.19,-.46,.33],[.113+s*.235,-.36,.18],[.113+s*.245,-.17,.1]],.0065,0x23271f,'soft',14,8)
  table(b,r)
}


function appliances(b:Build,r:Random,w:number,h:number){
  brackets(b,w,h,true)
  b.box([-.004,.183,-.204],[w-.227,1.431,.147],0xb1aea4,'metal',.012)
  b.box([-.012,.727,.12],[w-.231,.186,.149],0xcac7be,'metal',.009)
  b.decal([-.274,.773,.195],.39,.05,label('NOD1P4     GALLEY','#efebdc','#33332f',388,52))
  dispenser(b)
  for(const id of [1,2]){
    fridge(b,id)
    warmer(b,id)
  }
  for(const s of [-1,1]){
    b.box([s*.279,-.61,.097],[.504,.552,.107],0xe1ded2,'paint',.009)
    if(s<0){
      b.fitting('Table drawers',[s*.279,-.61,.152],.5,.55,()=>{
        for(const [i,name] of ['UTENSILS  SCISSORS','NAPKINS  WIPES','DRY TRASH ONLY'].entries())drawer(b,[0,.178-i*.18,.012],.49,.172,name,14+i,i===2?0xc9b58a:0xb3b8b6)
      })
      continue
    }
    controls(b,[s*.267,-.588,.155],.464,.364,16)
    handle(b,s*.265,-.753,.168,.319,trim)
    for(let j=-2;j<=1;j++)terminal(b,[s*.27+j*.073,-.515,.193],.022)
    loom(b,r,[[s*.27,-.515,.247],[s*.21,-.617,.312],[s*.319,-.81,.25],[s*.536,-.846,.201],[s*.55,-.638,.139]],.023,3)
  }
  distribution(b,r,-.609,h,.169)
}

// Crews leave their patches on one white panel, in rows that have crept
// outwards round the computer. S132-E-012952 shows the same corner with its
// fire port and valve window.
function patchPanel(b:Build,w:number,h:number){
  brackets(b,w,h)
  const W=w-.19,z=.128
  b.box([0,.18,.08],[W-.01,1.4,.03],0x878e90,'metal')
  b.fitting('Patch panel',[0,.18,z],W,1.42,()=>{
    sheetPanel(b,[0,0,0],W,1.42,{bores:[[-.4,-.53,.062]]})
    const spots:[number,number][]=[]
    for(const x of [-.47,-.335,.3,.432])for(let j=0;j<5;j++)spots.push([x+.01*Math.sin(j*2+x*9),.5-j*.142])
    for(const x of [-.2,-.065,.07,.205])spots.push([x,.485-.01*Math.cos(x*20)])
    for(const [i,[x,y]] of spots.entries()){
      const size=.112+.012*Math.sin(i*2.7),angle=.07*Math.sin(i*4.1)
      if(i%3===1)expeditionPatch(b,[x,y,0],size*.5,46+i,angle)
      else crewPatch(b,[x,y,0],size,(i*7+3)%designs.length,angle)
    }
    valvePort(b,[-.4,-.53,0],.062,'PORT FWD IMV VALVE')
    firePort(b,[-.13,-.41,0],'NOD1P3-H1');firePort(b,[.36,-.6,0],'NOD1P3-F1',-1)
    stowTag(b,.12,-.41,0,'0018');wayTo(b,[.38,-.5,0],.03,'LAB',0)
    // An embroidered cloth and a pen wait for the next crew.
    b.at([.12,-.53,.001],()=>{
      b.box([0,0,.005],[.15,.1,.008],0xd8d39c,'soft',.004);b.box([0,-.002,.0105],[.144,.03,.004],0xc9c38b,'soft',.0015)
      tapeNote(b,[0,.03,.0095],'NEXT CREW PATCH',.0082,.02)
    })
    plug(b,[-.17,-.62,0],.026);hooks(b,[[-.48,-.36],[-.25,-.53],[.5,-.48],[.02,-.62]],0)
  })
}
function forwardRacks(b:Build,r:Random,w:number,h:number,side:number){
  if(side>0){
    patchPanel(b,w,h)
    laptop(b,[-.017,.26,.364],[-.068,-.093,.013],{
      foot:[0,.151,.128],elbow:[-.014,.127,.209],power:[[-.207,.013,.218],[-.28,-.24,.128]],
      data:[[.179,.077,.223],[.215,-.07,.207],[.24,-.27,.128]],
    },0,1.1)
    b.box([.027,-.71,.116],[.931,.36,.06],0x8d9496,'metal',.01)
    b.fitting('Lower lockers',[.027,-.7,.15],.93,.34,()=>{
      drawer(b,[-.235,.08,0],.45,.16,'PATCHES  DECALS',2);drawer(b,[.235,.08,0],.45,.16,'CAMERA CARDS',4,0xb9c0c4)
      drawer(b,[0,-.085,0],.92,.155,'FLAG KITS  CEREMONY',7)
    })
    distribution(b,r,.538,h,.156)
    return
  }
  // Grey crates climb one side, as in ISS073-E-0505793. The other side is
  // the crew's own corner: speaker, clear bags and the band's spare leads.
  brackets(b,w,h)
  b.box([0,0,.07],[w-.16,h-.03,.02],0x6c7478,'metal')
  b.fitting('Crate stack',[-.27,.06,.08],.6,1.6,()=>{
    const names=['OFFICE  PAPER','GAMES  BOOKS','MUSIC','CREW CARE 71','HOLIDAY LIGHTS']
    for(let i=0;i<5;i++)crate(b,[.008*Math.sin(i*3),.65-i*.318,0],.585,.31,.17+.012*(i%3),names[i],i,i===3?0x7e8fa0:0x8f999e)
    for(const x of [-.2,.2]){
      seatTrack(b,[x,0,-.004],1.6)
      bungee(b,[[x,.83,.01],[x*1.03,.82,.15],[x,.6,.212],[x*.98,.1,.215],[x,-.4,.215],[x*1.02,-.75,.16],[x,-.79,.01]],.005)
    }
    tapeNote(b,[.12,.55,.177],'JAN 1',.013,.05)
  })
  b.fitting('Crew corner',[.31,0,.1],.52,1.7,()=>{
    sheetPanel(b,[0,.02,0],.51,1.76,{bores:[[.14,-.6,.056]]})
    speaker(b,[0,.44,0])
    firePort(b,[-.12,.12,0],'NOD1S3-F1');stowTag(b,.06,.12,0,'0024');wayTo(b,[.17,.13,0],.026,'LAB',Math.PI)
    partsBags(b,[0,-.08,0],.46)
    cableHank(b,[-.12,-.42,0],.085,.06,0x24282c,'GUITAR LEAD',.2)
    document(b,[.13,-.36,0],.13,.15,'CONCERT',['SATURDAY 2000','UNITY  AFT END','BRING A SPOON','TO PLAY WITH'],{turn:-.06,hold:'tape',curl:.8,tint:0xe8d9c0,accent:0xb03a2a})
    valvePort(b,[.14,-.6,0],.056,'STBD FWD IMV VALVE');plug(b,[-.05,-.62,0],.028)
    compass(b,[-.12,-.76,0],'STBD');hooks(b,[[-.2,-.56],[-.16,-.56],[.2,-.8],[-.2,.72]],0,.032)
  })
}
export function galleyWall(b:Build,r:Random,w:number,h:number,section:number,side:number){
  if(section===0){
    if(side>0)appliances(b,r,w,h)
    else dining(b,r,w,h)
  }else forwardRacks(b,r,w,h,side)
}

export function unityPanel(b:Build,r:Random,w:number,h:number,up:boolean,section:number){
  b.box([0,0,.019],[w-.017,h-.008,.042],0x62696c,'metal')
  if(!up)return section===0?trays(b,w,h):bagBay(b,r,w,h,['1.0-2207','3.0-0064','M02-118'],false)
  if(section===0)return bagBay(b,r,w,h,['1.0-0419','2.0-5533','CTB 2071'],true)
  if(section===3)return screenBay(b,r,w,h)
  b.fitting('Overhead lockers',[0,0,.06],w,h,()=>{
    const W=(w-.05)/4,H=(h-.02)/2
    for(let i=0;i<4;i++)for(let j=0;j<2;j++)overheadLocker(b,[(i-1.5)*W,(.5-j)*H,.05],W-.009,H-.01,i+4*j+(section===2?8:0))
    rail(b,[0,(section===1?-1:1)*(h/2-.095),.063],1.24,false)
    if(section===1){
      // A headlamp has been left on the rail.
      line(b,[[.3,-h/2+.095,.13],[.34,-h/2+.13,.135],[.38,-h/2+.1,.14],[.35,-h/2+.05,.13],[.3,-h/2+.06,.12],[.3,-h/2+.095,.13]],.0052,{jacket:'fabric',color:0x2f5f3d})
      b.box([.38,-h/2+.09,.148],[.036,.04,.026],0x23272b,'polymer',.007);b.disc([.38,-h/2+.09,.163],.0125,.006,0xd8dcda,'polymer',20)
    }
  })
}

function trays(b:Build,w:number,h:number){
  b.fitting('Food trays',[0,0,.05],w,h,()=>{
    const W=(w-.09)/4,H=(h-.2)/2
    b.box([0,0,.03],[w-.03,h-.02,.012],0x474e52,'metal')
    for(const s of [-1,1]){
      seatTrack(b,[s*(w/2-.02),0,.06],h-.02);cover(b,[0,s*(h/2-.045),.09],w-.09,.075,.05,0x9ba1a2,'metal')
      for(const t of [-1,1])wrappedRail(b,[t*w*.235,s*(h/2-.045),.09],.52)
    }
    for(let i=0;i<8;i++)foodTray(b,[((i%4)-1.5)*W,(.5-(i>>2))*H,.112],W-.008,H-.008,i)
    wrappedRail(b,[0,.01,.114],.9,true)
    b.detail(()=>write(b,[-.62,-h/2+.047,.0903],.019,'FOOD LOCKERS  D4',0x20262b,{lift:.0001,weight:.18}))
  })
}

// Three loaded bags on a closeout panel, with elastic across the row.
function bagBay(b:Build,r:Random,w:number,h:number,codes:string[],up:boolean){
  b.fitting(up?'Overhead bags':'Deck bags',[0,0,.05],w,h,()=>{
    const z=.06
    sheetPanel(b,[0,0,z],w-.09,h-.02)
    for(const s of [-1,1])seatTrack(b,[s*(w/2-.024),0,z-.012],h-.02)
    for(let i=0;i<3;i++){
      const x=.59*(i-1),d=[.2,.235,.17][i],H=Math.min(.74,h-.3)
      bag(b,r,[x,-.02,z],.56,H,d,.02*Math.sin(i*5))
      bagTag(b,[x-.02,-.02+H*.27,z+crown(d)-.003],codes[i],.02*Math.cos(i*4))
    }
    for(const y of [-.17,.135])lash(b,y,z,.92,[0,1,2].map(i=>[.59*(i-1),.56,[.2,.235,.17][i]]))
    rail(b,[0,h/2-.075,z],1.02,false)
    firePort(b,[-.72,-h/2+.075,z],'NOD1'+(up?'O4':'D2')+'-F1');stowTag(b,-.5,-h/2+.075,z,up?'0031':'0046')
    if(!up)wayTo(b,[.62,-h/2+.075,z],.03,'LAB',-Math.PI/2)
    else compass(b,[.6,-h/2+.075,z],'OVHD')
  })
}

// The projection screen for film nights rolls up beside two soft bags.
function screenBay(b:Build,r:Random,w:number,h:number){
  b.fitting('Film screen',[0,0,.05],w,h,()=>{
    const z=.06
    sheetPanel(b,[0,0,z],w-.09,h-.02)
    for(const s of [-1,1])seatTrack(b,[s*(w/2-.024),0,z-.012],h-.02)
    const y=-h/2+.2
    b.at([0,y,z+.07],()=>{
      b.rod([-.74,0,0],[.74,0,0],.046,0xe4e4de,'polymer',30)
      for(let i=0;i<3;i++)b.box([(i-1)*.52,0,.004],[.036,.1,.1],0x2d5684,'soft',.012)
      for(const s of [-1,1]){
        b.rod([s*.74,0,0],[s*.775,0,0],.051,0x3a4146,'polymer',30);b.rod([s*.775,0,0],[s*.785,0,0],.02,m.nickel,'metal',16)
        cover(b,[s*.6,0,-.045],.07,.13,.025,m.aluminum,'metal')
      }
      b.box([0,-.044,.01],[1.42,.012,.018],0x2a2f33,'metal',.003)
      b.detail(()=>b.at([0,.0,.0463],()=>write(b,[.26,0,.0004],.021,'SCREEN  65 IN',0x33393d,{lift:.0002})))
    })
    for(let i=0;i<2;i++){
      const x=i?.42:-.42
      bag(b,r,[x,.12,z],.72,.5,i?.19:.16,.015*(i?1:-1));bagTag(b,[x-.03,.265,z+crown(i?.19:.16)-.003],i?'2.0-4418':'0.5-7090')
    }
    for(const s of [-.09,.075])lash(b,.12+s,z,.86,[[-.42,.72,.16],[.42,.72,.19]])
    rail(b,[0,h/2-.07,z],1.02,false)
    firePort(b,[.76,h/2-.08,z],'NOD1O1-F1',-1)
  })
}
