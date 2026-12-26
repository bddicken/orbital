import {Matrix4} from 'three'
import {Build,Random,TAU,type XYZ} from '../mesh'
import {cover,gauge,grab,latch,led,metal as m,screw,vent} from './mechanical'
import {legend,stock,warning} from './markings'
import {annulus,ringBolts,turned} from './rings'
import {dots,fasteners,perforated,type Spot} from './closeout'
import {distributionPanel,dataPin,powerPin} from './utilities'
import {drawers,midDeck} from './express-rack'
import {electronics,experiment,face,gasSupply,lcd} from './express'
import {digits} from './digits'
import {dataSocket,port,selector,status,toggle} from './ports'
import {line,loops,patch} from './lines'
import {pad,webbing} from './restraints'
import {handrail} from './handrail'
import {columbusBay,bin,clasp,door,patchPanel,bone} from './columbus-shell'
import {rim} from './shell'
import {page} from './pages'

const pair=[-1,1],top=.013
type Front=(b:Build)=>void

// Incubator front: a foam-filled door on one long hinge, held by a
// draw latch, with its set point shown beside the handle.
function incubator(text:string,id:number):Front{
  return b=>{
    face(b,0xd4d2c8,false)
    cover(b,[-.045,0,.034],.34,.302,.024,0xe2dfd4,'paint',.02)
    b.box([-.045,0,.018],[.332,.294,.01],m.seal,'rubber',.004)
    fasteners(b,.29,.25,.034,.085,.012,.003)
    for(const s of pair)b.rod([-.214,s*.09-.032,.03],[-.214,s*.09+.032,.03],.0085,m.nickel,'metal',14)
    cover(b,[.139,-.01,.047],.034,.13,.018,m.gun,'polymer',.006)
    b.rod([.139,-.06,.055],[.139,.04,.055],.0085,m.aluminum,'metal',14)
    digits(b,[.196,.104,top],.054,.028,text,0x9fd15a)
    status(b,[.196,.036,top],.054,.074,['RUN','HEAT','COOL'],id%2?3:5)
    for(const i of [0,1,2])b.box([.18+i*.017,-.025,top+.003],[.0115,.0115,.006],i===2?m.red:m.tungsten,'rubber',.002)
    toggle(b,[.197,-.075,top],.0062,true)
    port(b,[.197,-.126,top],.0135,'plug',1)
    legend(b,[-.09,.105,.0346],.15,.0185,['SAMPLE INCUBATOR','COLD STOWAGE'][id%2])
    stock(b,[-.115,.062,.0346],.09,id*5+2)
    warning(b,[-.1,-.09,.0346],.076,id%2?'cold':'hot')
    pad(b,[.045,-.095,.034],.045,.04)
  }
}

// Two intake grilles with a filter frame, over a pair of flow meters.
const airflow:Front=b=>{
  face(b,0xcfcdc3)
  for(const s of pair){
    const x=s*.105,y=.034
    annulus(b,[x,y,.027],.084,.069,.014,m.aluminum,'metal',40)
    b.disc([x,y,.0195],.07,.002,0x23272a,'metal',36)
    for(let i=0;i<4;i++)b.at([x,y,.021],()=>b.box([0,0,0],[.138,.0042,.006],m.tungsten,'metal'),[0,0,i*Math.PI/4])
    for(const r of [.02,.037,.054])b.hoop([x,y,.024],r,.0015,m.nickel,'metal',28)
    b.disc([x,y,.0245],.0125,.007,m.iron,'metal',18)
    ringBolts(b,[x,y,.027],.0765,8,.0034)
  }
  gauge(b,[-.16,-.093,top],.026,.6,100)
  selector(b,[-.095,-.093,top],.0165,.5,m.gun)
  legend(b,[-.093,-.127,top+.0005],.06,.0105,'FLOW')
  for(let i=0;i<4;i++)toggle(b,[-.03+i*.036,-.095,top],.0058,i!==2)
  legend(b,[.142,-.082,top+.0005],.085,.0125,'AIR SAMPLER')
  stock(b,[.14,-.113,top+.0005],.07,11)
}

// Clear window into a lit sample chamber, with syringes in a manifold.
const chamber:Front=b=>{
  face(b,0xd9d6ca,false)
  cover(b,[0,-.128,.019],.41,.052,.008,0xb9bab4,'metal')
  rim(b,[0,.028,.036],.39,.232,.026,.03,.03,0xc9c8c0,'metal',6)
  rim(b,[0,.028,.038],.338,.18,.014,.009,.006,m.seal,'rubber',5)
  b.box([0,.028,.008],[.35,.19,.004],0x30363b,'metal')
  b.box([0,.104,.013],[.29,.008,.006],0xe9f1ff,'lamp')
  for(let i=0;i<6;i++){
    const x=(i-2.5)*.047
    b.rod([x,.052,.019],[x,-.02,.019],.0098,0xdfe5e6,'instrumentGlass',14)
    b.rod([x,.03-.006*i,.019],[x,-.019,.019],.0085,[0xc98a3a,0x5f94b7,0x8fb36c][i%3],'polymer',12)
    b.rod([x,.08,.019],[x,.03-.006*i,.019],.0036,m.silver,'metal',9)
    b.rod([x,.08,.019],[x,.084,.019],.0095,m.silver,'metal',12)
    b.cable([[x,-.021,.019],[x+.004,-.04,.022],[x*.6,-.048,.016]],.0018,0xd8e3e8,'polymer',8,5)
  }
  b.box([0,-.05,.015],[.25,.014,.012],m.aluminum,'metal',.002)
  b.quad([-.163,-.056,.034],[.163,-.056,.034],[.163,.112,.034],[-.163,.112,.034],0xced9d8,'instrumentGlass')
  for(const s of pair)for(const t of pair)latch(b,s*.182,.028+t*.097,.036,Math.atan2(-t,-s),.0105)
  for(let i=0;i<4;i++)port(b,[-.165+i*.043,-.128,.019],.0125,i===1?'plug':'signal',i%2?1:-1)
  lcd(b,[.075,-.128,.019],.088,.034,'green')
  toggle(b,[.16,-.13,.019],.006,true)
  legend(b,[-.06,.152,top+.0005],.19,.0135,'PROTEIN CRYSTAL GROWTH')
}

// Nine sealed canisters slide into honeycomb sleeves behind a strap.
const canisters:Front=b=>{
  face(b,0xc6c6be,false)
  rim(b,[0,0,.03],.4,.292,.018,.016,.02,m.aluminum,'metal',4)
  b.box([0,0,.004],[.37,.265,.01],0x2b2f33,'rubber')
  for(let j=0;j<3;j++)for(let i=0;i<4;i++){
    if(j===2&&i===3)continue
    const x=(i-1.5)*.087,y=(1-j)*.084,k=i+j*4
    turned(b,[x,y,0],[[.0395,.008],[.0395,.026],[.036,.031],[.024,.031],[.022,.027],[.0005,.027],[.0005,.008]],k===5?0x5f7f9b:0xbec2c2,'metal',26)
    b.box([x,y,.032],[.03,.007,.01],m.gun,'metal',.002)
    b.detail(()=>{
      legend(b,[x,y-.0175,.0276],.021,.0085,'B'+(k+1),'foil')
      for(let q=0;q<3;q++)screw(b,x+.0305*Math.cos(TAU*(q+.25)/3),y+.0305*Math.sin(TAU*(q+.25)/3),.031,.0026)
    })
  }
  for(const y of [-.042,.042])webbing(b,[0,y,.045],.4,.019,0,0x2f5a86,.004,y*20)
  for(const s of pair)for(const y of [-.042,.042])b.box([s*.197,y,.036],[.02,.03,.014],m.gun,'rubber',.003)
  legend(b,[-.12,.155,top+.0005],.14,.0135,'PLANT CANISTERS')
}

// Open locker with its door removed. A net keeps the coiled leads inside.
const netted:Front=b=>{
  cover(b,[0,0,-.02],.462,.336,.02,0x8d9190,'metal')
  rim(b,[0,0,.013],.467,.341,.012,.022,.05,0xcfcdc3,'paint',4)
  for(const [x,y,r,c,s] of [[-.115,.03,.075,0xdad5c4,2.8],[.02,-.045,.068,0x2b2f33,3.1],[.135,.04,.062,0x3a6d9c,2.4]] as [number,number,number,number,number][])
    line(b,loops([x,y,-.012],r,r*.86,s,.0065,x*9),.0056,{color:c,ties:[.2,.55,.85]})
  b.box([-.16,-.105,-.002],[.075,.055,.03],0x5e6468,'polymer',.006)
  legend(b,[-.16,-.105,.0135],.055,.0135,'SPLITTER')
  b.detail(()=>{
    const at=(u:number,v:number):XYZ=>[(u-.5)*.425,(v-.5)*.3,.016+.02*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)]
    for(let i=0;i<=10;i++)b.cable(Array.from({length:7},(_,k)=>at(i/10,k/6)),.0011,0x24282d,'soft',8,4)
    for(let i=0;i<=7;i++)b.cable(Array.from({length:7},(_,k)=>at(k/6,i/7)),.0011,0x24282d,'soft',10,4)
  })
  for(const s of pair)for(const t of pair)latch(b,s*.218,t*.155,.014,Math.atan2(-t,-s),.0095)
}

// Two lockers high: a drum with a round door, its display, and a purge line.
const doubleUnit:Front=b=>{
  cover(b,[0,0,.006],.467,.684,.03,m.gun,'metal')
  cover(b,[0,0,.022],.46,.676,.017,0xd5d2c7,'paint',.022)
  fasteners(b,.46,.676,.022,.075,.013,.0038)
  const y=.12
  annulus(b,[0,y,.05],.178,.15,.028,0xe3e0d5,'paint',56)
  annulus(b,[0,y,.053],.151,.139,.012,m.seal,'rubber',48)
  turned(b,[0,y,0],[[.14,.02],[.14,.052],[.134,.057],[.05,.06],[.0005,.06],[.0005,.02]],0xb9bbb8,'machined',56)
  for(let i=0;i<6;i++)b.at([0,y,0],()=>{
    b.box([.164,0,.052],[.034,.026,.012],m.nickel,'metal',.003)
    screw(b,.17,0,.058,.0046)
  },[0,0,TAU*(i+.5)/6])
  grab(b,[0,y,.0595],.13,.036,.0075,0x2b2f33)
  legend(b,[0,y+.052,.0605],.11,.0145,'FURNACE  2','foil')
  warning(b,[0,y-.055,.0605],.075,'hot')
  lcd(b,[-.115,-.165,.022],.155,.092,'amber')
  legend(b,[-.115,-.105,.0226],.12,.012,'PROCESS CONTROL')
  for(let i=0;i<4;i++)b.box([-.165+i*.034,-.232,.026],[.023,.014,.007],[m.green,m.tungsten,m.tungsten,m.red][i],'rubber',.002)
  for(let i=0;i<3;i++)gauge(b,[.02+i*.074,-.155,.022],.029,[.4,.62,.3][i],i?100:400)
  for(let i=0;i<4;i++)port(b,[.0+i*.056,-.235,.022],.0165,(['supply','return','plug','signal'] as const)[i],i%2?1:-1)
  for(let i=0;i<4;i++)b.detail(()=>legend(b,[i*.056,-.203,.0226],.036,.0095,['WTR IN','WTR OUT','28 V','DATA'][i],'foil'))
  vent(b,[-.115,-.29,.022],.17,.05,true)
  stock(b,[.12,-.29,.0226],.1,19)
}

const loads:Record<string,[Front,number,number][]>={
  'EXPRESS 6':[[incubator('04.0',1),0,3],[incubator('37.0',2),1,3],[chamber,0,2],[netted,1,2],[b=>midDeck(b,.341,2),0,1],[airflow,1,1],[canisters,0,0],[b=>midDeck(b,.341,8),1,0]],
  'EXPRESS 1':[[doubleUnit,1,2.5],[gasSupply,0,3],[canisters,0,2],[b=>midDeck(b,.341,3),0,1],[electronics,1,1],[netted,0,0],[incubator('22.5',4),1,0]],
  'EXPRESS 2':[[airflow,0,3],[b=>midDeck(b,.341,5),1,3],[chamber,0,2],[experiment,1,2],[doubleUnit,0,.5],[b=>midDeck(b,.341,4),1,1],[incubator('18.0',6),1,0]],
}

// Eight locker positions between two outlet panels, turned so that the top
// of the rack lies against the starboard wall.
function express(b:Build,title:string){
  const n=['EXPRESS 6','EXPRESS 1','EXPRESS 2'].indexOf(title),row=(k:number)=>k<2?-.505+k*.343:.277+(k-2)*.343
  b.box([0,0,-.02],[.95,1.735,.022],0x40464a,'metal')
  for(const s of pair)b.box([s*.4735,0,-.001],[.0115,1.735,.03],m.iron,'metal')
  b.at([0,.84,0],()=>distributionPanel(b,{occupied:n?[1,3,4]:[0,1,5,7],live:n?[0,2]:[0,1,3],wet:n===1?[0,1]:[]}))
  b.at([0,.058,0],()=>distributionPanel(b,{lower:true,occupied:n===2?[1,2]:[3,6],live:[n,3]}))
  for(const [draw,col,k] of loads[title])b.at([col?.235:-.235,row(k)-.002,0],()=>draw(b))
  b.at([0,-.78,0],()=>drawers(b,n===1?8:n===2?4:7))
  const lead=(pin:number,panel:number,to:XYZ,side:number,color:number,tag:string)=>{
    const a:XYZ=[pin,panel-.003,.0064],mid=(a[1]+to[1])*.5
    patch(b,a,to,[[a[0]+side*.012,a[1]-.02,.07],[a[0]+side*.05,mid+.05,.1],[to[0]+side*.06,mid-.06,.105],[to[0]+side*.02,to[1]+.02,.075]],
      .0082,{jacket:'loom',leads:[color,m.tape,m.ceramic,m.shell],ties:[.2,.5,.8],tags:[[.42,tag]]})
  }
  if(n===0){
    lead(powerPin[0],.84,[-.038,.494,.013],-1,0x3a7a5c,'P 1')
    lead(powerPin[2],.84,[.432,.494,.013],1,0x9a3c30,'P 2')
    lead(dataPin[0],.84,[-.357,.149,.019],-1,0x375f8f,'J 101')
  }else if(n===1){
    lead(powerPin[1],.84,[.347,.2135,.022],1,0x9a3c30,'P 6')
    lead(dataPin[2],.84,[.432,-.631,.013],1,0x3a7a5c,'J 88')
  }else{
    lead(dataPin[1],.84,[-.357,.149,.019],-1,0x375f8f,'J 27')
    lead(powerPin[0],.058,[-.123,-.5685,.022],1,0x3a7a5c,'P 9')
  }
}

// Materials science furnace. Large turned doors on white clamp rings cover
// the two furnace bays. The avionics below stay open for sample changes.
function materials(b:Build){
  b.box([0,0,-.03],[.95,1.735,.022],0x2b2f31,'metal')
  for(const s of pair){
    b.box([s*.462,0,-.004],[.03,1.735,.05],0xb7b19a,'metal')
    b.at([s*.462,0,.0212],()=>dots(b,Array.from({length:44},(_,i)=>[0,(i-21.5)*.039] as Spot),.0004,.0052,0x2b2c2a))
  }
  // Machined frame behind the furnaces, gold from its chromate finish. The
  // lightening pockets leave diagonal webs with harness tied along them.
  const gold=0xa79c67
  for(const y of [.835,.168,-.4])b.box([0,y,.004],[.9,.04,.03],gold,'metal',.004)
  for(const s of pair){
    b.box([s*.415,.2,.002],[.045,1.24,.026],gold,'metal',.004)
    b.detail(()=>{for(let i=0;i<13;i++)screw(b,s*.415,-.37+i*.095,.015,.0052)})
    for(const [y,t] of [[.7,1],[.3,-1],[.05,1],[-.28,-1]])b.at([s*.33,y,0],()=>b.box([0,0,0],[.25,.026,.02],gold,'metal',.003),[0,0,s*t*-.72])
    for(const y of [.822,.178]){
      b.box([s*.36,y,.0275],[.036,.017,.026],m.aluminum,'metal',.004)
      b.detail(()=>screw(b,s*.36,y,.0405,.0044))
    }
    line(b,[[s*.36,.836,.021],[s*.36,.8,.025],[s*.372,.62,.032],[s*.368,.45,.03],[s*.374,.3,.032],[s*.36,.2,.027],[s*.36,.166,.021]],.011,{jacket:'loom',ties:[.12,.3,.5,.7,.88],
      leads:s<0?[m.ceramic,0xd8d3c4,0x3a7a5c,m.ceramic]:[0xc9b06a,m.ceramic,0x9a3c30,0xd8d3c4],tags:[[.4,s<0?'W 118':'W 119']]})
  }
  patch(b,[-.315,.168,.019],[.315,.168,.019],[[-.3,.166,.082],[-.2,.158,.092],[0,.16,.089],[.2,.163,.092],[.3,.167,.082]],.0085,{jacket:'braid',ties:[.24,.5,.76],tags:[[.37,'N2']]},true)
  const ring=(y:number,R:number)=>{
    annulus(b,[0,y,.062],R,R-.05,.062,0xe5e2d8,'paint',72)
    for(let i=0;i<8;i++)b.at([0,y,0],()=>{
      cover(b,[R-.02,0,.068],.052,.042,.016,m.aluminum,'metal',.006)
      screw(b,R-.012,0,.068,.0062)
      b.box([R+.004,0,.04],[.012,.034,.05],m.nickel,'metal',.003)
    },[0,0,TAU*(i+.5)/8])
  }
  // Closed door: concentric tool marks catch the light across its face.
  ring(.5,.325)
  turned(b,[0,.5,0],[[.277,.02],[.277,.056],[.272,.061],[.0005,.063],[.0005,.02]],0xaeb0ad,'machined',72)
  legend(b,[0,.79,.0625],.09,.013,'TOP')
  warning(b,[.16,.5,.0634],.09,'hot')
  stock(b,[-.15,.5,.0632],.1,3)
  // Open bay: seal land, inner bulkhead and the sample cartridge port.
  ring(-.115,.262)
  turned(b,[0,-.115,0],[[.213,.05],[.213,.03],[.205,.026],[.15,.026],[.147,.02],[.147,-.01],[.0005,-.01],[.0005,-.02],[.213,-.02]],0x6a675e,'metal',64)
  annulus(b,[0,-.115,.031],.15,.128,.018,m.seal,'rubber',48)
  annulus(b,[0,-.115,.006],.052,.031,.02,m.aluminum,'machined',40)
  b.disc([0,-.115,-.006],.031,.003,0x0c0d0e,'rubber',32)
  for(const [a,r] of [[.4,.088],[2.3,.088],[3.9,.088],[5.2,.088]]){
    const x=r*Math.cos(a),y=-.115+r*Math.sin(a)
    b.disc([x,y,-.0085],.028,.004,0x9b978c,'metal',30)
    b.detail(()=>dots(b,Array.from({length:19},(_,i):Spot=>{const q=i<1?0:i<7?.009:.018,t=TAU*(i<7?(i-1)/6:(i-7)/12);return [x+q*Math.cos(t),y+q*Math.sin(t)]}),-.0061,.0029,0xd8d8d0,'metal'))
  }
  b.at([.02,-.028,-.0095],()=>{cover(b,[0,0,.004],.075,.04,.004,0x7b776b,'metal');stock(b,[0,0,.0044],.06,8)})
  line(b,[[.06,-.265,.036],[.12,-.24,.05],[.175,-.165,.056],[.185,-.08,.05],[.13,.0,.044],[.06,.033,.04]],.0085,{jacket:'braid',ties:[.25,.7],tags:[[.48,'TC 4']]})
  for(const [x,y] of [[.06,-.265],[.06,.033]])b.at([x,y,.024],()=>port(b,[0,0,0],.0135,'hose'))
  ringBolts(b,[0,-.115,.03],.181,16,.0044)
  // Insulated transfer hoses leave the furnace between the two rings.
  for(const s of pair)for(const y of [.17,-.4])port(b,[s*.385,y,.017],s<0?.024:.019,'hose',s)
  for(const s of pair)line(b,[[s*.385,.17,s<0?.084:.07],[s*.37,.155,.1],[s*.34,.09,.096],[s*.33,-.02,.086],[s*.338,-.16,.086],[s*.365,-.33,.1],[s*.385,-.385,.1],[s*.385,-.4,s<0?.084:.07]],
    s<0?.024:.0165,{jacket:s<0?'fabric':'braid',color:s<0?0x25282b:0xa9a79d,ties:[.15,.4,.62,.85],tie:s<0?0x3a3f43:m.ceramic,tags:s>0?[[.5,'SUPPLY']]:[]})
  // Avionics drawer and coolant manifold.
  b.at([0,-.545,0],()=>{
    cover(b,[0,0,.022],.9,.215,.03,0xb2b7b3,'metal',.014)
    fasteners(b,.9,.215,.022,.09,.014,.0046)
    for(let j=0;j<2;j++)for(let i=0;i<8;i++){
      const x=-.35+i*.082,y=.055-j*.095,kind=(i*3+j)%5
      // These two carry the avionics jumper.
      if(j===0&&i===3||j===1&&i===0)continue
      port(b,[x,y,.022],kind===2?.022:.0175,kind===0?'plug':kind===2?'power':kind===4?'blank':'signal',i%2?1:-1)
      b.detail(()=>legend(b,[x,y+.034,.0226],.038,.0095,'J'+(1+i+j*8),'foil'))
    }
    cover(b,[.35,.0,.026],.13,.16,.006,m.shell,'paint',.01)
    gauge(b,[.35,.032,.026],.034,.36,100)
    toggle(b,[.325,-.045,.026],.0066,true);led(b,.37,-.04,.026,true)
    legend(b,[-.06,.098,.0226],.2,.0135,'FURNACE AVIONICS')
  })
  b.at([0,-.758,0],()=>{
    cover(b,[0,0,.012],.9,.19,.024,0xc3c4bb,'metal',.012)
    fasteners(b,.9,.19,.012,.1,.013,.0044)
    for(let i=0;i<6;i++)port(b,[-.36+i*.094,.012,.012],.026,i%2?'return':'supply',i%2?1:-1)
    for(let i=0;i<6;i++)b.detail(()=>legend(b,[-.36+i*.094,-.045,.0126],.054,.011,['VAC','VENT','WTR IN','WTR OUT','ARGON','N2'][i],'foil'))
    perforated(b,[.3,.0,.0126],.21,.13,0xa9ada9)
    patch(b,[.16,.062,.012],[-.4,.07,.012],[[.15,.05,.06],[.06,.0,.082],[-.12,-.02,.078],[-.32,.03,.08],[-.39,.065,.055]],.008,{jacket:'loom',ties:[.3,.6,.8],tags:[[.45,'W 311']]})
    legend(b,[.0,.082,.0126],.2,.0125,'VACUUM  AND  COOLANT')
  })
  patch(b,[-.104,-.49,.022],[-.35,-.585,.022],[[-.1,-.52,.078],[-.13,-.61,.095],[-.23,-.66,.09],[-.32,-.64,.082],[-.35,-.6,.075]],.0088,{jacket:'tracer',ties:[.3,.7]})
}

// European fluid physics laboratory: optics drawers beside a tall control
// column, in the same two-column frame as the wall racks.
function fluids(b:Build){
  b.local(new Matrix4().makeScale(1,1.03,1),()=>columbusBay(b,'Fluid science laboratory',.95,1.61,.03,()=>{
    const L=-.23,R=.23
    patchPanel(b,L,.73,.446,.13,6,'FSL  •  POWER',1)
    door(b,L,.4,.446,.522,bone)
    b.at([L,.44,0],()=>{
      // Experiment container behind a round optical port.
      annulus(b,[0,0,.026],.158,.128,.028,0xb8b9b4,'machined',56)
      annulus(b,[0,0,.02],.129,.112,.018,m.seal,'rubber',44)
      b.disc([0,0,.004],.112,.004,0x1b2126,'metal',44)
      for(const r of [.03,.055,.085])b.hoop([0,0,.0075],r,.0021,m.nickel,'metal',36)
      b.sphere([0,0,.005],[.026,.026,.02],0xb9a06a,'metal')
      b.disc([0,0,.018],.113,.0025,0x9fb6bd,'instrumentGlass',44)
      ringBolts(b,[0,0,.026],.143,12,.0046)
      for(const s of pair)clasp(b,[s*.193,0,0],s)
    })
    legend(b,[L,.22,.0007],.2,.0165,'EXPERIMENT CONTAINER')
    stock(b,[L-.1,.182,.0007],.1,6);warning(b,[L+.11,.182,.0007],.078,'data')
    bin(b,L,.02,.226,'OPTICS  1',21);bin(b,L,-.208,.226,'OPTICS  2',22)
    door(b,L,-.49,.446,.332,0xc9cbc6)
    perforated(b,[L,-.43,.001],.33,.14,0x9ba09e)
    for(const s of pair)grab(b,[L+s*.2,-.49,0],.2,.036,.0072,m.aluminum,true)
    legend(b,[L,-.55,.0007],.17,.0165,'LASER UNIT');warning(b,[L,-.6,.0007],.1,'lift')
    patchPanel(b,L,-.73,.446,.142,6,'COOLANT',0)
    // Control column with a hinged screen folded against the rack.
    door(b,R,.62,.446,.35,0xd8d6cd)
    cover(b,[R,.625,.034],.34,.265,.034,m.gun,'polymer',.014)
    lcd(b,[R,.64,.034],.29,.19,'active')
    for(let i=0;i<8;i++)b.box([R-.119+i*.034,.514,.0375],[.022,.014,.008],i===7?m.red:m.tungsten,'rubber',.002)
    patchPanel(b,R,.375,.446,.136,5,'VIDEO',2)
    door(b,R,.142,.446,.326,bone)
    for(let j=0;j<3;j++){
      const y=.235-j*.095
      cover(b,[R,y,.006],.4,.084,.006,j===1?0xb3b7b4:0xd9d7cf,'paint',.006)
      for(const s of pair){grab(b,[R+s*.178,y,.006],.05,.026,.005,m.aluminum,true);screw(b,R+s*.194,y+.03,.006,.0036)}
      legend(b,[R-.075,y+.022,.0066],.13,.0125,['CAMERA CONTROL','IMAGE STORE','MOTOR DRIVE'][j])
      for(let k=0;k<4;k++)led(b,R-.13+k*.02,y-.014,.006,k!==j,0x4ec571,.0036)
      if(j===2)selector(b,[R+.06,y,.006],.018,.7)
      else if(j===1)dataSocket(b,[R+.06,y-.006,.006],.085,15)
      else for(const s of pair)toggle(b,[R+.06+s*.02,y-.004,.006],.0062,s>0)
    }
    bin(b,R,-.142,.226,'VIDEO TAPES',23,true)
    bin(b,R,-.37,.226,'CABLES',24)
    door(b,R,-.64,.446,.31,0xd2d0c7)
    vent(b,[R,-.6,.001],.36,.16,true)
    legend(b,[R,-.72,.0007],.14,.0155,'AIR OUTLET','foil')
    page(b,[R+.13,-.255,.03],'activation',{w:.1,hold:'none',curl:.004,spare:0})
    patch(b,[L+.155,-.74,.001],[R-.15,.36,.001],[[L+.16,-.72,.07],[L+.2,-.58,.095],[.0,-.35,.1],[-.012,-.05,.1],[.0,.2,.095],[R-.19,.33,.085],[R-.155,.362,.06]],
      .0088,{jacket:'tracer',ties:[.1,.24,.4,.56,.72,.88],tags:[[.32,'FSL 12'],[.66,'serial']]})
  }))
}

export function overheadPayload(b:Build,title:string){
  const fsl=title==='FSL'
  b.at([0,0,fsl?-.008:.115],()=>{
    if(fsl)fluids(b)
    else b.local(new Matrix4().makeScale(1,.95,1),()=>title.startsWith('MSRR')?materials(b):express(b,title))
  },[0,0,-Math.PI/2])
  // A rail on each long edge, clear of the locker doors.
  const r=new Random(title.length*31)
  handrail(b,[r.range(-.2,.2),-.517,.136],.9)
}
