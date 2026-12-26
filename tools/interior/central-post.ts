import {Build,type Random,palette as p,type XYZ} from './mesh'
import {laptop} from './equipment'
import {arm,toru} from './toru'
import {label} from './atlas'
import {telephoto} from './observatory'
import {timePanel} from './fittings/service-clock'
import {files} from './fittings/procedures'
import {toolBoard,pouchCase} from './fittings/tool-board'
import {catchPlate,crossRail,fabricWall,laptopPost,laptopSupply,rail,run,skein,strap,tan,type Pane} from './fittings/service-wall'
import {dosimeter,extinguisher,gasAnalyser,gauges,hatchPanel,headsetStation,warningPanel} from './fittings/service-post'
import {cameraCradle,chargers,clampArm,hardCase,lensHood,photoAccessories,photoCable,stowedLens} from './fittings/service-photo'
import {amateurStation} from './fittings/service-comms'
import {electronics} from './fittings/service-rack'
import {feltDesk,purifier,sleeve,ventilator} from './fittings/service-air'
import {emergencyBooks,kitCase,nettedStowage,penPouch,tapeRolls,toolRoll} from './fittings/service-soft'

const wall=.061
const panes:Record<string,Pane[]>={
  gauges:[[-.555,-.205,-.12,.895],[-.205,.55,-.12,.895],[-.555,-.02,-.895,-.12],[-.02,.55,-.895,-.12]],
  warning:[[-.555,.13,-.06,.895],[.13,.55,-.06,.895],[-.555,.06,-.895,-.06],[.06,.55,-.895,-.06]],
  air:[[-.555,-.25,-.22,.895],[-.25,.55,-.22,.895],[-.555,.55,-.56,-.22],[-.555,.55,-.895,-.56]],
  radio:[[-.555,.09,.4,.895],[.09,.55,.4,.895],[-.555,.55,-.43,.4],[-.555,.55,-.895,-.43]],
  tools:[[-.555,.55,-.1,.895],[-.555,.0,-.55,-.1],[.0,.55,-.55,-.1],[-.555,.55,-.895,-.55]],
  photo:[[-.555,.08,-.03,.895],[.08,.55,-.03,.895],[-.555,.55,-.5,-.03],[-.555,.55,-.895,-.5]],
}

// Forward starboard: pressure gauges, extinguisher and crew headset.
function pressureWall(b:Build,w:number,h:number){
  fabricWall(b,w,h,panes.gauges,41)
  headsetStation(b,[-.36,.5,wall])
  extinguisher(b,[-.105,.47,wall])
  gauges(b,[.24,.5,wall])
  // Kept clear of the lead that hangs beside the hatch.
  hatchPanel(b,[.335,.09,wall])
  skein(b,[-.33,-.13,wall],.12,.075,.0072,8,0xe3e0d5,31,-.1)
  b.fitting('Cable strap',[0,0,0],1,.1,()=>strap(b,[[-.53,-.13,wall],[-.46,-.13,wall+.03],[-.33,-.13,wall+.06],[-.2,-.13,wall+.03],[-.05,-.13,wall]],.026,tan,false,.7))
  run(b,[[-.45,.76,.075],[-.455,.83,.09],[-.45,.9,.1],[-.445,.99,.05]],.0062,0x25272a,'Ш 12')
  run(b,[[.405,.2,.075],[.434,.24,.082],[.466,.36,.082],[.478,.6,.08],[.484,.86,.09],[.48,.99,.05]],.0078,0xdedbcf,'W 031')
  run(b,[[.315,-.05,.07],[.325,-.16,.082],[.335,-.27,.078],[.34,-.33,.045]],.0066,0xdedbcf)
  nettedStowage(b,[-.03,-.6,wall],.98,.5,[
    {at:[-.31,.03],size:[.32,.4,.17],tint:0xdedbd0,note:['*САЛФЕТКИ','ВЛАЖНЫЕ'],angle:.05},
    {at:[.02,-.06],size:[.31,.31,.2],tint:0x3d5a7c,note:['*БЕЛЬЁ','КОМПЛ. 3'],angle:-.07},
    {at:[.33,.02],size:[.27,.37,.15],tint:0xc9b991,note:['*ФИЛЬТР','ПФ-2'],angle:.04},
    {at:[.0,.17],size:[.3,.13,.11],tint:0xa8563a,note:['*АПТЕЧКА']},
  ],2)
  rail(b,.531,-.86,.87,.135,[.32,.68])
}

// Forward port: caution and warning, gas analyser, emergency books and
// the fan that moves air out through the hatch.
function warningWall(b:Build,w:number,h:number){
  fabricWall(b,w,h,panes.warning,42)
  warningPanel(b,[-.155,.17,wall+.018])
  gasAnalyser(b,[.33,.2,wall])
  penPouch(b,[-.44,.65,wall],2,.04)
  penPouch(b,[-.29,.67,wall],5,-.03)
  laptop(b,[.079,.594,.277],[.311,-.26,-.042],1,.926)
  // Its power tail plugs straight into the outlet above the panel.
  b.box([-.141,.427,wall+.004],[.044,.044,.008],p.gray,'metal',.002)
  b.disc([-.143,.427,wall+.014],.0125,.024,0x24272a,'polymer',18)
  arm(b,[[.387,.501,.101],[.334,.348,.144],[.151,.475,.226]])
  run(b,[[.14,.31,.085],[.17,.335,.085],[.18,.42,.09],[.178,.62,.088],[.17,.86,.095],[.166,.99,.05]],.0085,0xdedbcf,'ПСС  А')
  run(b,[[.14,.27,.08],[.18,.29,.08],[.201,.4,.085],[.2,.62,.084],[.193,.86,.09],[.188,.99,.05]],.0062,0x26282b,'ПСС  Б')
  run(b,[[.41,.3,.1],[.452,.32,.1],[.47,.42,.088],[.47,.7,.085],[.468,.88,.09],[.466,.99,.05]],.0056,0x26282b)
  emergencyBooks(b,[-.3,-.2,wall])
  nettedStowage(b,[-.24,-.63,wall],.56,.44,[
    {at:[-.12,.03],size:[.27,.35,.19],tint:0xd8d6cb,note:['*ПОЛОТЕНЦА','СУХИЕ'],angle:-.05},
    {at:[.14,-.03],size:[.24,.3,.16],tint:0x747a66,note:['*ШНУРЫ','РЕЗИНОВЫЕ'],angle:.08},
    {at:[.14,.15],size:[.2,.11,.1],tint:0x3a5a80,note:['*МЕШКИ']},
  ],5)
  const c:XYZ=[.29,-.21,.27]
  ventilator(b,c,.084,[-.8,0,0])
  sleeve(b,[[.29,-.262,.22],[.29,-.33,.168],[.29,-.43,.146],[.292,-.55,.147],[.29,-.7,.146]],.068)
  b.box([.29,-.78,.135],[.25,.17,.15],0x9ea593,'metal',.012)
  b.box([.29,-.78,.212],[.2,.12,.004],0x33362f,'metal')
  for(let i=0;i<6;i++)b.box([.29,-.825+i*.018,.215],[.19,.007,.005],p.alum,'metal')
  b.rod([.38,-.21,.06],[.38,-.21,.27],.0095,0x24272a,'metal',14)
  b.box([.378,-.21,.27],[.026,.04,.034],0x24272a,'polymer',.004)
  rail(b,.531,-.86,.87,.135,[.4,.55])
}

function purifierWall(b:Build,w:number,h:number){
  fabricWall(b,w,h,panes.air,43)
  purifier(b,[.106,.279,.029])
  rail(b,-.42,-.5,.86,.135,[.62])
  arm(b,[[-.42,.23,.16],[-.4,.33,.24],[-.315,.4,.285]])
  telephoto(b,[-.31,.47,.3],[.09,-1.75,.176],.193)
  b.box([-.31,.391,.292],[.139,.016,.084],p.black,'metal',.008)
  b.cable([[-.25,.47,.275],[-.236,.38,.281],[-.32,.27,.2],[-.44,.24,.09],[-.45,.22,.062]],.004,p.rubber)
  run(b,[[.3,.62,.1],[.31,.7,.1],[.308,.86,.1],[.3,.99,.05]],.0105,0xdedbcf,'ПОТОК')
  run(b,[[-.12,.62,.09],[-.13,.71,.09],[-.12,.86,.1],[-.125,.99,.05]],.0066,0x26282b)
  // The desk stops short of the power tail of the computer.
  feltDesk(b,[.07,-.172,wall],.58,.34)
  laptopPost(b,[.018,.069,.342],[.067,-.213,-.047],1.132,[.06,-.16,wall+.27])
  laptop(b,[.018,.069,.342],[.067,-.213,-.047],3,1.132)
  laptopSupply(b,[.018,.069,.342],[.067,-.213,-.047],1.132,[-.34,-.12,wall])
  chargers(b,[.17,-.4,wall],2)
  photoCable(b,[-.25,-.4,wall])
  nettedStowage(b,[.0,-.73,wall],1.0,.3,[
    {at:[-.31,0],size:[.33,.25,.17],tint:0xd8d5c9,note:['*ОДЕЖДА','ЭКИПАЖ'],angle:.03},
    {at:[.03,-.01],size:[.32,.24,.14],tint:0x757b69,note:['*ОБУВЬ','ВЕЛО  /  БД-2'],angle:-.04},
    {at:[.34,.0],size:[.27,.26,.18],tint:0xb99f74,note:['*КАБЕЛИ','USB  /  LAN'],angle:.06},
  ],8)
}

function radioWall(b:Build,w:number,h:number){
  fabricWall(b,w,h,panes.radio,44)
  amateurStation(b,[.03,.01,wall])
  penPouch(b,[.45,.63,wall],7,-.05)
  run(b,[[.22,.404,.085],[.222,.46,.087],[.245,.68,.084],[.24,.87,.095],[.24,.99,.05]],.0072,0x1d1f21,'АФУ  УКВ')
  run(b,[[.25,.404,.085],[.254,.46,.087],[.274,.68,.084],[.27,.87,.095],[.27,.99,.05]],.0064,0xdedbcf,'АФУ  КВ')
  dosimeter(b,[-.012,.62,wall])
  kitCase(b,[-.01,-.655,wall],.8,.41,.185,0xb9a585,['*СВЕТИЛЬНИК','*ПЕРЕНОСНОЙ'],4,.02)
  rail(b,.531,-.86,.87,.135,[.24,.7])
}

// Photo equipment beside the step. Every lens stands in its own cup, the
// bodies sit in a cradle and the soft cases carry the long hoods.
function photoWall(b:Build,w:number,h:number){
  fabricWall(b,w,h,panes.photo,45)
  b.box([-.28,.805,wall+.001],[.219,.053,.004],p.padded,'soft')
  b.decal([-.28,.805,wall+.0037],.213,.047,label('ФОТОТЕХНИКА','#d7d4bf','#171e1b',194,43))
  b.fitting('Lens stowage',[0,.38,wall],1.06,.7,()=>{
    stowedLens(b,[-.42,.12,0],'tele',.02,1)
    stowedLens(b,[-.215,.1,0],'long',-.02,2)
    stowedLens(b,[-.05,.01,0],'zoom',.03,3)
    stowedLens(b,[-.045,.24,0],'macro',-.04,4)
    stowedLens(b,[.105,-.03,0],'wide',.04,5,false)
    stowedLens(b,[.1,.13,0],'prime',-.05,6,false)
  })
  lensHood(b,[.31,.55,wall],.086,.105)
  lensHood(b,[.21,.735,wall],.052,.07)
  b.fitting('Spare strap',[0,0,0],.3,.1,()=>strap(b,[[.2,.37,wall],[.24,.37,wall+.012],[.42,.37,wall+.012],[.46,.37,wall]],.026,tan,false,.5))
  cameraCradle(b,[-.14,-.18,wall])
  photoAccessories(b,[-.2,-.385,wall])
  chargers(b,[.35,-.24,wall],1)
  photoCable(b,[.2,-.39,wall])
  clampArm(b,[.35,.15,wall],-.9)
  kitCase(b,[-.27,-.7,wall],.5,.34,.17,0x3f4347,['*ОБЪЕКТИВЫ'],9,-.02)
  hardCase(b,[.27,-.705,wall],.42,.31,.15,['*ВИДЕО','КОМПЛЕКТ № 2'],.015)
  rail(b,.531,-.5,.87,.135,[.3,.66])
}

function dockingWall(b:Build,r:Random,w:number){
  toru(b,r,w)
  laptopSupply(b,[-.259,.485,.349],[.068,.142,-.05],.981,[-.47,.27,.058])
  for(let j=0;j<4;j++)kitCase(b,[(j-1.5)*.222+.012,.765,.056],.208,.245,.13,j?0x2c4d8c:0xbf5226,['*'+['ТОРУ','СБ','ЭКИПАЖ','СВЯЗЬ'][j]],20+j)
  rail(b,-.531,-.5,.87,.115,[.4])
}

// Tool board with the station clock. Loose tools live in a wrap and
// the procedure files stand in a rack at reading height.
function portableGear(b:Build,w:number,h:number){
  fabricWall(b,w,h,panes.tools,46)
  b.box([-.01,.328,.099],[1.0,.834,.08],0xc5c6bf,'soft',.012)
  b.fitting('Board binding',[-.01,.328,.139],1,.834,()=>{
    for(const s of [-1,1]){
      b.box([0,s*.406,.001],[.972,.016,.003],0x8c8f88,'soft')
      b.box([s*.488,0,.001],[.016,.8,.003],0x8c8f88,'soft')
      for(const t of [-1,1])catchPlate(b,s*.452,t*.372,.0005,s>0?0:Math.PI)
    }
  })
  toolBoard(b,[-.207,.325,.152],'zvezda')
  timePanel(b,[.234,.312,.157])
  b.box([.212,-.344,.084],[.36,.36,.05],0x5b5f59,'metal')
  files(b,[.212,-.344,.199])
  toolRoll(b,[-.27,-.42,wall])
  b.fitting('Repair kit',[-.222,-.19,.111],.226,.128,()=>{
    pouchCase(b,[0,0,0],.226,.128,.098)
  })
  tapeRolls(b,[-.28,-.67,wall])
  crossRail(b,-.5,.5,-.8,.13,[.25])
  // The lower rail carries the camera so neither the base of its arm
  // nor the hanging data lead obscures the clock and breakers.
  arm(b,[[.451,-.8,.16],[.381,-.69,.25],[.132,-.717,.33]])
  telephoto(b,[.122,-.635,.338],[.091,2.21,.061],.281)
  b.box([.132,-.714,.33],[.139,.016,.084],p.black,'metal',.008)
  b.cable([[.18,-.633,.321],[.211,-.733,.258],[.278,-.79,.22],[.319,-.74,.1],[.32,-.74,.062]],.004,p.rubber)
  skein(b,[.43,.09,.139],.05,.045,.0038,6,0x1b1c1e,77,.3)
  b.box([.43,.13,.15],[.016,.03,.026],0x24272a,'polymer',.003)
  b.box([.206,.712,.14],[.255,.042,.004],p.padded,'soft')
  b.decal([.206,.712,.1427],.249,.036,label('ИНСТРУМЕНТЫ','#e6e2d9','#242223'))
}

// Side walls of the narrow working compartment, from the transfer
// hatch (bay 0) to the step up to the living quarters (bay 3).
export function centralPost(b:Build,r:Random,w:number,h:number,side:number,i:number){
  if(side<0)[()=>pressureWall(b,w,h),()=>dockingWall(b,r,w),()=>purifierWall(b,w,h),()=>photoWall(b,w,h)][i]()
  else [()=>warningWall(b,w,h),()=>portableGear(b,w,h),()=>radioWall(b,w,h),()=>electronics(b,w,h)][i]()
}
