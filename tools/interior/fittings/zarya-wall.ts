import {CatmullRomCurve3} from 'three'
import {Build,Random,TAU,V,type Paint,type XYZ} from '../mesh'
import {bag,laptop} from '../equipment'
import {russianControls} from './controls'
import {headset} from './headset'
import {Relief,cord,lash} from './lashing'
import {line} from './lines'
import {legend,stock} from './markings'
import {cover,metal as m,screw} from './mechanical'
import {annulus} from './rings'
import {rim} from './shell'
import {handTorch,scissors} from './tool-board'
import {airCleaner,battery,converter,detector,document,extinguisher,noStowage,outlet,radio,recess,routeSign,switches,terminalBox,tubes,warningPanel} from './zarya-equipment'
import {band,beige,buckle,catchPlate,fleece,front,grille,lid,numberPlate,ochre,panel,post,rail,stencil,strap} from './zarya-panel'
import {foodCase,foodStack} from './zarya-food'
import {coil,drape,drum,edv,foam,net,pack,pocket,sack} from './zarya-stowage'

// Working compartment of the FGB, from photographs taken on Expeditions 5 to
// 39. Panels are numbered 401 to 430 along the starboard wall and 301 to 330
// along the port wall, three to a bay from the forward hatch. Local x runs aft
// on the starboard side and forward on the port side.
const sides=[-1,1]
const white=0xe2dfd4,navy=0x27356f,royal=0x2a5dac,orange=0xdc6a26,olive=0x74856b,grey=0x8f9391,sand=0xa8926b,mint=0x88ab8c

interface Bay {b:Build;w:number;h:number;n:number;relief:Relief;tie:(x0:number,y0:number,x1:number,y1:number,tint?:Paint,width?:number)=>void}
const split=(b:Build,w:number,n:number,seams:number[],o:{hidden?:number[];keys?:[number,number][];rings?:[number,number,number?][];plates?:([number,number]|undefined)[]}={})=>{
  const tints=[0,0x030302,-0x030304]
  for(let i=0;i<seams.length-1;i++){
    const top=seams[i],low=seams[i+1],y=(top+low)/2
    const inside=([,v]:[number,number,number?])=>v<top&&v>low
    panel(b,0,y,w-.022,top-low,{n:n+i,at:o.plates?.[i],catches:!o.hidden?.includes(i),tint:fleece+tints[(n+i)%3],
      keys:o.keys?.filter(inside),rings:o.rings?.filter(inside)})
  }
}
// A panel cut around an opening of a given size.
function framed(b:Build,w:number,top:number,low:number,n:number,opening:[number,number,number,number],plate:[number,number]){
  const [x,y,ow,oh]=opening,W=w-.033,z=front-.026
  b.box([0,(top+y+oh/2)/2,z],[W,top-y-oh/2-.0055,.052],fleece,'soft',.006)
  b.box([0,(low+y-oh/2)/2,z],[W,y-oh/2-low-.0055,.052],fleece,'soft',.006)
  for(const s of sides){
    const edge=x+s*ow/2,side=(edge+s*W/2)/2,wide=Math.abs(s*W/2-edge)
    b.box([side,y,z],[wide,oh+.004,.0515],fleece,'soft',.004)
  }
  b.detail(()=>{
    for(const s of sides)for(const k of sides)catchPlate(b,s*(W/2-.03),k>0?top-.075:low+.075)
    numberPlate(b,...plate,n)
  })
}

// ПС1/ПС2 filter cartridge: gauze on a removable frame inside the grille line.
function dustCollector(b:Build,x:number,y:number,no:number){
  const w=.4,h=.34
  b.at([x,y,front],()=>{
    rim(b,[0,0,.01],w+.036,h+.036,.014,.024,.05,0xb9bcb0,'paint',3)
    b.box([0,0,-.036],[w,h,.006],0x3b3d38,'rubber')
    // Lint gathers on the gauze between two cleanings.
    b.box([0,0,-.012],[w-.02,h-.02,.004],0x77756a,'soft')
    rim(b,[0,0,-.001],w-.006,h-.006,.01,.018,.02,0xa9aba4,'metal',2)
    for(let i=1;i<20;i++)b.box([(i/20-.5)*(w-.04),0,-.005],[.0022,h-.04,.0022],0xc3c4bb,'metal')
    for(let i=1;i<16;i++)b.box([0,(i/16-.5)*(h-.04),-.0035],[w-.04,.0022,.0022],0xc3c4bb,'metal')
    for(const s of sides)b.box([s*w*.19,0,.002],[.012,h-.03,.006],0xa9aba4,'metal')
    for(const s of sides)cover(b,[s*.061,0,.008],.04,.024,.012,m.aluminum,'metal',.004)
    b.cable([[-.055,0,.004],[-.05,0,.036],[.05,0,.036],[.055,0,.004]],.0065,0xe0ad24,'paint',12,8)
    cover(b,[0,-h*.335,.006],.141,.031,.011,0xc8cbc6,'paint',.004)
    b.detail(()=>{for(const s of sides)screw(b,s*.065,-h*.335,.006,.003)})
    legend(b,[0,-h*.335,.0067],.12,.021,'ПС'+no+'  ФИЛЬТР','light')
    b.detail(()=>{for(const s of sides)for(const k of sides)screw(b,s*(w/2+.005),k*(h/2-.02),.0105,.0056)})
  })
}
function masks(b:Build,x:number,y:number,count:number,seed:number){
  for(let i=0;i<count;i++){
    pack(b,[x+(i-(count-1)/2)*.19,y,front],[.165,.275,.1],{tint:i%2?0x6b7f6c:olive,seed:seed+i,text:['ИПК-1М','ПРОТИВОГАЗ','СРОК  2027'],tag:'#e8e7dc',ink:'#1d3d66',plan:.5,handle:false},(i-.5)*.03)
    b.box([x+(i-(count-1)/2)*.19,y+.155,front+.01],[.024,.06,.023],0x5a6b58,'soft')
  }
  strap(b,x,y+.165,count*.19+.1,ochre,0,.03,front+.012)
}
const starboard:((k:Bay)=>void)[]=[
  // 401-403. Return air grille and one of the two dust collectors.
  ({b,w,h,n})=>{
    const H=h/2
    framed(b,w,H,.36,n,[0,.69,.7,.4],[.3,.425])
    grille(b,0,.69,.72,.42,11)
    split(b,w,n+1,[.36,-.3],{plates:[[.12,-.24]],rings:[[-.12,.29],[.22,-.08,1.5]],keys:[[-.12,-.12],[-.12,.16]]})
    rail(b,[-.38,.02,front],.46,true)
    routeSign(b,.335,.1)
    strap(b,.03,.235,.42,beige)
    drape(b,[.03,.245,front+.003],.17,.29,0xdedcd2,4,.55,.012)
    framed(b,w,-.3,-H,n+2,[0,-.62,.41,.35],[.33,-.87])
    dustCollector(b,0,-.62,2)
    rail(b,[.36,-.6,front],.34,true)
    terminalBox(b,-.385,-.8,'КР-401',-.0675)
    noStowage(b,.36,-.09,403)
  },
  // 404-406. Ration containers, stacked by menu day.
  ({b,w,h,n,tie})=>{
    split(b,w,n,[h/2,.3,-.35,-h/2],{hidden:[0,1,2]})
    // Twenty-four boxes. Keep six pulls in reach on each side,
    // with the remaining four stacks lashed flat below.
    for(let i=0;i<2;i++){
      const x=(i-.5)*.47,r=new Random(134+i)
      for(let j=0;j<6;j++)foodCase(b,x+r.range(-.004,.004),.571-j*.13,(j+i*4)%9,r.range(-.009,.009))
      for(let j=0;j<2;j++)foodStack(b,x,-.316-j*.323,i+j*3,(j-i)*.013)
    }
    pack(b,[-.05,.8,front],[.8,.27,.24],{tint:sand,seed:12,text:['УКЛАДКА','БЕЛЬЁ  №4'],ink:'#2b2518',straps:0x8a7850})
    for(const x of [-.397,.397])tie(x,.955,x,-.93,ochre,.03)
    tie(-w/2+.03,-.112,w/2-.03,-.112,beige)
  },
  // 407-409. Yellow lid over the unit bay; pocket and power outlet below.
  ({b,w,h,n,tie})=>{
    split(b,w,n,[h/2,-.27,-h/2],{hidden:[0],plates:[[.4,-.222],[-.41,-.72]],keys:[[-.41,-.36],[.41,-.88]],rings:[[-.12,-.33],[.43,-.42]]})
    lid(b,.055,.385,.84,1.1)
    rail(b,[-.445,.36,front],.54,true)
    for(const [x,y] of [[-.2,.78],[.32,.74],[-.22,.14],[.3,.1],[.12,-.09]])b.detail(()=>b.box([x,y,front+.0325],[.034,.034,.003],white,'soft'))
    document(b,[.17,.52,front+.047],.045)
    tie(-.397,.545,.497,.555,beige)
    pocket(b,[.24,-.37,front],.33,.45,3)
    outlet(b,-.33,-.52,'РБС-1')
    line(b,[[-.358,-.508,front+.047],[-.36,-.52,front+.09],[-.3,-.66,front+.075],[-.18,-.73,front+.05],[-.05,-.66,front+.035],[.08,-.42,front+.05],[.13,-.36,front+.052],[.17,-.42,front+.05]],.0052,{color:m.gun,tags:[[.5,'28 В']],ties:[.3,.75]})
    rail(b,[-.25,-.82,front],.36)
  },
  // 410-412. Amateur radio station.
  ({b,w,h,n,tie})=>{
    split(b,w,n,[h/2,.02,-.45,-h/2],{plates:[[-.36,.1],[.33,-.36],[-.4,-.52]],keys:[[.38,.86],[-.4,.86],[-.4,-.12]],rings:[[-.2,.9],[.15,.9],[.02,-.05,1.57]]})
    radio(b,[-.13,.55,front])
    strap(b,-.13,.75,.5,beige)
    b.box([-.24,.77,front+.01],[.035,.133,.023],0xa09983,'soft')
    b.box([-.24,.77,front+.021],[.09,.15,.006],0xe7e3d6,'polymer')
    stencil(b,[-.24,.77,front+.0243],.08,.14,['*RS0ISS','','145.800 ↓','144.490 ↑','','КАНАЛ 1','ФГБ'],'#1e2226','#e7e3d6')
    headset(b,[.3,.6,front+.055],[0,0,0],0xc9cac4,false)
    b.box([.3,.752,front+.018],[.03,.022,.04],m.nickel,'metal')
    b.box([.3,.76,front+.075],[.03,.007,.09],m.nickel,'metal')
    // The headset plugs into the radio through its talk switch.
    line(b,[[.386,.576,front+.057],[.391,.55,front+.042],[.402,.47,front+.022],[.35,.38,front+.02],[.22,.335,front+.022],[.09,.36,front+.03],[.0,.45,front+.06],[-.033,.515,front+.082],[-.04,.538,front+.086]],.0032,{jacket:'fabric',color:m.black})
    b.at([.35,.38,front+.021],()=>{b.box([0,0,0],[.066,.024,.02],0x2b2f31,'polymer',.005);b.disc([.012,0,.011],.0072,.005,0xb23a2c,'polymer',14)},[0,0,.62])
    rail(b,[-.44,.5,front],.5,true)
    outlet(b,.13,.17,'РБС-3')
    line(b,[[.102,.182,front+.046],[.09,.17,front+.08],[-.02,.2,front+.07],[-.12,.34,front+.05],[-.13,.5,front+.03]],.0046,{color:m.black,ties:[.4]})
    rail(b,[-.1,-.13,front],.4)
    coil(b,[.33,-.02,front],.105,6,.0042,0x3d7fb0,5)
    edv(b,[-.02,-.72,front+.155],[0,0,-Math.PI/2],2,0x24539b,'1093')
    pack(b,[-.36,-.72,front],[.2,.4,.2],{tint:mint,seed:31,text:['САЛФЕТКИ','СУХИЕ'],ink:'#20402a',handle:false})
    tie(.13,-.5,.13,-.945,ochre)
    tie(-.13,-.5,-.13,-.945,ochre)
  },
  // 413-415. Water containers over sealed waste drums.
  ({b,w,h,n,relief,tie})=>{
    split(b,w,n,[h/2,.36,-.28,-h/2],{hidden:[0,1,2]})
    edv(b,[-.27,.68,front+.158],[0,0,.03],5,0x24539b,'1071')
    edv(b,[.05,.665,front+.16],[0,0,-.02],6,0x7f8b8e,'0988')
    sack(b,[.335,.955,front],[.235,.44,.22],orange,8,['ПЕРЧАТКИ'],'#33200f')
    drum(b,[-.03,.21,front+.205],.185,.5,[0,0,Math.PI/2+.03],'КТО')
    drum(b,[-.245,-.24,front+.18],.2,.34,[Math.PI/2,0,.4])
    drum(b,[.2,-.25,front+.21],.195,.4,[Math.PI/2,0,1.1])
    pack(b,[.03,-.71,front],[.86,.4,.34],{tint:white,seed:19,text:['ВОЗВРАТ НЕ ТРЕБУЕТСЯ','ОТХОДЫ  КТО'],ink:'#5b2a1c',straps:0xc7c1ad})
    tie(-w/2+.03,.805,w/2-.03,.805,ochre)
    for(const x of [-.17,.12])tie(x,.448,x,-.02,x<0?ochre:beige)
    cord(b,relief,-w/2+.05,-.02,w/2-.05,-.5)
    cord(b,relief,-w/2+.05,-.48,w/2-.05,-.02)
    tie(-w/2+.03,-.835,w/2-.03,-.835,ochre)
  },
  // 416-418. Cargo transfer bags and packed equipment.
  ({b,w,h,n,tie})=>{
    split(b,w,n,[h/2,.1,-.45,-h/2],{hidden:[0,1,2]})
    bag(b,new Random(4417),[-.01,.55,front+.01],.88,.77,.37,.014)
    pack(b,[-.25,-.16,front],[.44,.47,.33],{tint:grey,seed:23,text:['БУ-42М','НАСОС  СПН'],tag:'#dddcd0',ink:'#24282a',straps:0x5a605f})
    pack(b,[.235,-.17,front],[.42,.43,.38],{tint:navy,seed:25,text:['ОДЕЖДА','ЭКИПАЖ'],ink:'#d88a3a',straps:0xc9662a})
    pack(b,[0,-.69,front],[.9,.44,.35],{tint:0xc9551f,seed:27,text:['АВАРИЙНЫЙ ЗАПАС','НЕ ВСКРЫВАТЬ'],ink:'#f3ead6',straps:0x8f3b14})
    for(const x of [-.405,.385])tie(x,.955,x,-.955,x<0?ochre:beige,.03)
    tie(-w/2+.03,.03,w/2-.03,.03,ochre)
  },
  // 419-421. Laptop, its supply and the maintenance file.
  ({b,w,h,n})=>{
    split(b,w,n,[h/2,.04,-.46,-h/2],{plates:[[.32,.92],[.36,-.37],[-.1,-.89]],keys:[[-.41,.88],[-.41,-.4],[.4,-.72]],rings:[[-.05,.92],[.44,-.1,1.57],[-.28,-.52]]})
    b.box([0,.313,.146],[w*.7,.469,.175],0x8c999a,'metal',.017)
    russianControls(b,[0,.302,.235],w*.641,.417,3,'top')
    laptop(b,[.071,-.011,.343],[.033,-.061,-.074],{pin:[.018,-.115,.25],power:[[-.187,-.262,front+.064]]},1,1.053)
    // Swing arm for the laptop, and the brick that its lead runs to.
    cover(b,[.016,-.13,front+.012],.09,.075,.012,m.tungsten,'metal')
    b.rod([.016,-.13,front+.01],[.016,-.13,.205],.0145,m.aluminum,'metal',14)
    b.sphere([.016,-.127,.212],[.023,.023,.023],m.gun,'rubber')
    b.rod([.016,-.127,.212],[.018,-.115,.25],.0145,m.aluminum,'metal',14)
    b.box([-.2,-.315,front+.032],[.11,.15,.064],0x24282a,'polymer',.007)
    legend(b,[-.2,-.335,front+.0645],.08,.013,'БП-28  /  20 В','dark')
    strap(b,-.2,-.315,.2,beige,0,.022,front)
    line(b,[[-.2,-.39,front+.03],[-.2,-.43,front+.035],[-.29,-.5,front+.045],[-.35,-.56,front+.06],[-.358,-.608,front+.075],[-.358,-.628,front+.046]],.0044,{color:m.black})
    outlet(b,-.33,-.64,'РБС-5')
    routeSign(b,.4,-.215,.068)
    rail(b,[.12,-.52,front],.42)
    document(b,[.14,-.755,front],-.03,true)
    strap(b,.14,-.7,.36,ochre,0,.026,front+.022)
    rail(b,[-.44,.35,front],.42,true)
  },
  // 422-424. Emergency corner: extinguisher and gas masks. Air cleaner below.
  ({b,w,h,n})=>{
    split(b,w,n,[h/2,.05,-.2,-h/2],{plates:[[-.36,.14],[.38,-.075],[.36,-.88]],keys:[[.42,.2],[-.42,.86]],rings:[[.1,.93],[.42,-.33],[-.42,-.33]]})
    extinguisher(b,[-.245,.55,front],-.06)
    masks(b,.225,.56,2,41)
    legend(b,[.225,.86,front+.0008],.17,.03,'ПРОТИВОГАЗЫ','red')
    legend(b,[-.245,.905,front+.0008],.2,.028,'ОГНЕТУШИТЕЛЬ ОСП-4','red')
    rail(b,[-.15,-.08,front],.5)
    routeSign(b,.22,.19,.07)
    airCleaner(b,[.03,-.5,front])
    outlet(b,-.37,-.73,'РБС-7')
    line(b,[[-.0775,-.683,front+.07],[-.078,-.71,front+.07],[-.13,-.79,front+.045],[-.27,-.83,front+.04],[-.37,-.81,front+.06],[-.402,-.745,front+.085],[-.398,-.718,front+.068],[-.398,-.718,front+.047]],.005,{color:m.gun,ties:[.42]})
    noStowage(b,.4,-.55,424,.03)
  },
  // 425-427. Soft goods under a net, laundry and packaging below.
  ({b,w,h,n,relief,tie})=>{
    split(b,w,n,[h/2,.3,-.2,-h/2],{hidden:[0,1,2]})
    sack(b,[-.27,.89,front],[.33,.46,.24],royal,51,['ПОЛОТЕНЦА','ВЛАЖНЫЕ'],'#eb8a35',.06,white)
    sack(b,[.09,.87,front],[.3,.42,.22],orange,52,['САЛФЕТКИ'],'#3a210e',-.05,white)
    sack(b,[.32,.8,front],[.24,.42,.2],0x4d93cf,53,['ВЕТОШЬ'],'#f0a040',-.1,white)
    pack(b,[-.21,.23,front],[.42,.32,.24],{tint:mint,seed:54,text:['СПАЛЬНЫЙ МЕШОК'],ink:'#24432b',straps:0x5d7a62})
    pack(b,[.225,.21,front],[.385,.3,.25],{tint:navy,seed:55,text:['БЕЛЬЁ  К-3'],ink:'#d88a3a'})
    relief.measure()
    net(b,[0,.44,front],w*.93,.99,relief.at)
    rail(b,[0,-.14,front],.86)
    sack(b,[-.215,-.14,front+.076],[.43,.72,.32],white,56,['МУСОР','БЫТОВОЙ'],'#3c4244',0,0xd8d3c0,true)
    drape(b,[.13,-.128,front+.086],.2,.7,0x25306a,57,.72,.01,0x3d6fc0,true)
    drape(b,[.335,-.128,front+.086],.21,.64,0x25306a,58,.75,.016,0x3d6fc0,true)
    tie(-w/2+.03,-.685,w/2-.03,-.685,ochre)
  },
  // 428-430. Warning panel and sockets by the hatch to Zvezda.
  ({b,w,h,n,tie})=>{
    split(b,w,n,[h/2,.12,-.42,-h/2],{plates:[[-.37,.2],[-.1,.03],[-.38,-.52]],keys:[[-.42,-.12],[-.4,.52]],rings:[[-.05,.92],[-.14,.72]]})
    warningPanel(b,-.075,.42)
    tubes(b,[.36,.5,front],7,.86)
    coil(b,[-.385,.9,front],.095,5,.005,0x9c7c62,7)
    strap(b,-.05,.79,.44,beige,.02)
    b.detail(()=>scissors(b,[-.02,.77,front+.019],2.9))
    handTorch(b,[.1,.78,front+.027],.05,false)
    switches(b,-.27,-.17,4)
    outlet(b,.0,-.17,'РБС-9')
    noStowage(b,.17,-.17,430)
    line(b,[[-.028,-.158,front+.047],[-.03,-.17,front+.085],[.06,-.3,front+.07],[.3,-.33,front+.05],[.4,-.2,front+.06],[.42,.0,front+.05],[.4,.06,front+.02]],.005,{jacket:'fabric',color:0xb0a690,ties:[.3,.6],tags:[[.5,'ТА-9']]})
    battery(b,[.09,-.7,front+.02],.42,.47,.27)
    terminalBox(b,.385,-.8,'КР-430',.0675)
    for(const y of [-.83,-.65])tie(-w/2+.03,y,.335,y,beige)
    pack(b,[-.3,-.72,front],[.3,.36,.24],{tint:grey,seed:62,text:['КАБЕЛИ','СБИ'],tag:'#e2dfd2',ink:'#24282a'})
  },
]

const portSide:((k:Bay)=>void)[]=[
  // 301-303.
  ({b,w,h,n,tie})=>{
    framed(b,w,h/2,.44,n,[0,.72,.7,.34],[-.33,.5])
    grille(b,0,.72,.72,.36,9)
    split(b,w,n+1,[.44,-.3,-h/2],{hidden:[0,1]})
    bag(b,new Random(9127),[-.04,.12,front+.01],.78,.56,.35,-.02)
    drum(b,[-.225,-.4,front+.17],.185,.32,[Math.PI/2,0,.7])
    drum(b,[.185,-.385,front+.2],.195,.38,[Math.PI/2,0,.1])
    pack(b,[-.05,-.765,front],[.76,.32,.3],{tint:olive,seed:71,text:['ФИЛЬТРЫ  ПФ','ЗАПАС'],ink:'#ece7d2',straps:0x4d5b49})
    for(const x of [-.3,.23])tie(x,.42,x,-.94,beige,.028)
    tie(-w/2+.03,-.4,w/2-.03,-.4,ochre)
  },
  // 304-306. Small items that crews keep within reach.
  ({b,w,h,n,tie})=>{
    split(b,w,n,[h/2,-.02,-.46,-h/2],{plates:[[.33,.08],[-.12,-.38],[.4,-.9]],keys:[[-.41,.88],[.41,.6]],rings:[[.2,.93],[-.2,.93],[.1,-.09,1.57]]})
    strap(b,.05,.83,.74,beige,-.008)
    drape(b,[-.15,.845,front+.004],.26,.385,0xe4e1d6,72,.68,.014,0xb8c7cf)
    drape(b,[.17,.838,front+.004],.22,.36,0xa7b7c4,73,.7,.014)
    strap(b,.05,.33,.72,ochre,.01)
    b.at([-.2,.33,front+.022],()=>{b.rod([0,-.05,0],[0,.06,0],.0155,0xe8e3d3,'polymer',14);b.rod([0,.06,0],[0,.09,0],.0105,0xb7422f,'polymer',12);legend(b,[0,0,.0158],.017,.03,'КРЕМ','light')})
    b.detail(()=>scissors(b,[.02,.31,front+.02],3))
    b.at([.17,.33,front+.022],()=>{b.rod([0,-.06,0],[0,.055,0],.019,0xdfe5e6,'polymer',16);b.rod([0,.055,0],[0,.075,0],.0125,0x3c86a8,'polymer',14);legend(b,[0,-.005,.0193],.02,.032,'ГЕЛЬ','light')})
    rail(b,[-.44,.35,front],.6,true)
    rail(b,[.28,-.24,front],.34)
    pocket(b,[-.24,-.05,front],.31,.42,9,0xa39a93,true)
    b.box([-.24,-.07,front+.035],[.2,.12,.012],0xe9e5d8,'soft')
    b.box([-.2,-.05,front+.052],[.13,.13,.01],0x3e6a8c,'polymer',.003)
    pack(b,[.1,-.71,front],[.6,.42,.3],{tint:orange,seed:75,text:['УКЛАДКА','МЕДИЦИНСКАЯ'],ink:'#fff3e2',straps:0xa8441a})
    pack(b,[-.35,-.73,front],[.23,.36,.2],{tint:white,seed:76,text:['БЕТА-08'],ink:'#26425e'})
    tie(-w/2+.03,-.83,w/2-.03,-.83,beige)
  },
  // 307-309.
  ({b,w,h,n,tie})=>{
    split(b,w,n,[h/2,.4,-.3,-h/2],{hidden:[0,1,2]})
    pack(b,[-.03,.71,front],[.84,.43,.3],{tint:navy,seed:81,text:['СКАФАНДР','СОКОЛ КВ-2'],ink:'#dcd9cc',straps:0x5c6cae})
    for(let j=0;j<10;j++)foodCase(b,-.235+(j%2)*.005,.405-j*.124,(j*2+4)%9,(j%2-.5)*.009)
    rail(b,[.25,.45,front],.36)
    sack(b,[.25,.45,front+.074],[.44,.74,.3],white,82,['КБО-М','ПУСТАЯ ТАРА'],'#37444c',0,0xd8d3c0,true)
    foam(b,[.25,-.54,front],[.42,.3,.26],0xd9d0ab,.02)
    sack(b,[.25,-.396,front+.254],[.24,.34,.17],0x4f7f5f,83,['ВЕТОШЬ'],'#ecd477')
    pack(b,[.25,-.81,front],[.42,.24,.28],{tint:grey,seed:84,text:['ШЛАНГИ  СОЖ'],ink:'#eceade'})
    for(const x of [-.403,-.077])tie(x,.945,x,-.827,ochre,.028)
    tie(-w/2+.03,-.635,w/2-.03,-.635,beige)
  },
  // 310-312. One big net over the week's unpacking.
  ({b,w,h,n,relief,tie})=>{
    split(b,w,n,[h/2,.3,-.38,-h/2],{hidden:[0,1,2]})
    bag(b,new Random(611),[-.222,.676,front+.006],.392,.438,.24,.023)
    pack(b,[.255,.68,front],[.32,.46,.27],{tint:0x7a4a3a,seed:91,text:['БЖ','НАУКА'],ink:'#eadfcb'},-.05)
    pack(b,[-.235,.2,front],[.36,.34,.27],{tint:sand,seed:92,text:['ФОТО'],ink:'#2c2516'},.08)
    sack(b,[.02,.44,front+.03],[.27,.42,.24],royal,93,['КРЕПЁЖ'],'#f09a3f')
    foam(b,[.28,.2,front],[.29,.34,.24],0xc9ccc4,-.06)
    pack(b,[0,-.14,front],[.8,.28,.27],{tint:white,seed:94,text:['МЕШКИ  КБО-М  20 ШТ'],ink:'#39474f'},.02)
    relief.measure()
    net(b,[0,.33,front],w*.94,1.21,relief.at)
    edv(b,[-.25,-.68,front+.155],[0,0,.04],95,0x24539b,'1102')
    edv(b,[.08,-.69,front+.155],[0,0,-.03],96,0x24539b,'1066')
    coil(b,[.385,-.4,front],.082,6,.006,0xd9d6cb,12)
    tie(-.46,-.62,.3,-.62,ochre)
    tie(-.46,-.8,.3,-.8,ochre)
  },
  // 313-315. Panel 313 is off for work on the cable run.
  ({b,w,h,n})=>{
    const top=h/2,low=.07
    b.at([0,(top+low)/2,0],()=>recess(b,w-.03,top-low-.01,.19))
    split(b,w,n+1,[low,-.42,-top],{plates:[[.35,-.02],[-.36,-.5]],keys:[[-.41,-.05],[.41,-.88]],rings:[[-.12,-.03],[.12,-.03]]})
    // The clear strap marks an open zone.
    for(const s of sides)b.box([s*(w/2-.033),.23+s*.014,front-.019],[.067,.035,.018],m.nickel,'metal')
    strap(b,0,.23,w-.11,beige,.03,.026,front-.012)
    handTorch(b,[-.31,.235,front+.018],Math.PI/2+.05,true)
    rail(b,[.12,-.2,front],.5)
    coil(b,[-.31,-.14,front],.095,5,.0048,0xb9591f,13,0xe3dfd0)
    pack(b,[.12,-.68,front],[.52,.3,.13],{tint:olive,seed:101,text:['ИНСТРУМЕНТ','ФГБ'],tag:'#dcd9c8',ink:'#26301f',straps:0x4b5946})
    strap(b,.12,-.765,.66,ochre,0,.028,front+.13)
    noStowage(b,-.36,-.72,315)
  },
  // 316-318. Second return grille and the battery current converters.
  ({b,w,h,n,tie})=>{
    framed(b,w,h/2,.44,n,[0,.72,.62,.34],[.36,.5])
    grille(b,0,.72,.64,.36,9)
    split(b,w,n+1,[.44,-.34,-h/2],{plates:[[.4,-.28],[-.4,-.42]],rings:[[0,.38]],keys:[[.42,.38],[-.42,.38]]})
    converter(b,[-.215,.12,front],.35,.4,'ПТАБ-1М  №1')
    converter(b,[.215,.12,front],.35,.4,'ПТАБ-1М  №2')
    const z=front+.09+.044
    for(const [i,x] of [-.215,.215].entries()){
      line(b,[[x-.0945,-.012,z],[x-.1,-.03,z+.04],[x-.09,-.15,z],[x-.07,-.23,front+.035],[x-.06,-.29,front+.02],[-.033+i*.022,-.36,front+.02],[-.033+i*.022,-.42,front+.024],[-.033+i*.022,-.452,front+.024]],.0075,{jacket:'fabric',color:0xb9591f,ties:[.35,.6]})
      line(b,[[x,-.012,z],[x+.01,-.03,z+.035],[x+.02,-.15,z-.01],[x+.01,-.24,front+.03],[.011+i*.022,-.36,front+.03],[.011+i*.022,-.42,front+.026],[.011+i*.022,-.452,front+.024]],.006,{color:0xd7d3c4,ties:[.4]})
    }
    b.box([0,-.33,front+.02],[.13,.024,.034],m.nickel,'metal')
    // Feed-through to the bus behind panel 318.
    b.box([-.003,-.49,front+.022],[.088,.076,.044],0x8d9b9d,'paint',.006)
    legend(b,[-.003,-.492,front+.0445],.06,.013,'ХР-318','blue')
    for(let i=0;i<4;i++)b.rod([-.033+i*.022,-.455,front+.024],[-.033+i*.022,-.441,front+.024],.0098,m.nickel,'metal',10)
    battery(b,[-.25,-.67,front+.02],.4,.5,.29,-.02)
    pack(b,[.25,-.68,front],[.385,.44,.29],{tint:white,seed:111,text:['БЛОК ВЕНТИЛЯТОРА','ЦВ2  РЕЗЕРВ'],tag:'#e9e6da',ink:'#20303c',straps:0xb9b29b})
    tie(-w/2+.03,-.56,w/2-.03,-.56,ochre)
    tie(-w/2+.03,-.8,w/2-.03,-.8,ochre)
  },
  // 319-321. Smoke detector and local switching.
  ({b,w,h,n})=>{
    split(b,w,n,[h/2,.0,-.5,-h/2],{plates:[[.3,.07],[.35,-.42],[-.36,-.9]],keys:[[-.41,.88],[-.41,-.08],[.41,-.08]],rings:[[.1,.93],[-.03,-.09,1.57],[-.1,-.56]]})
    b.box([.09,.62,front+.022],[.5,.31,.044],0x8c999a,'metal',.01)
    russianControls(b,[.09,.62,front+.045],.48,.29,0)
    detector(b,-.36,.62,3)
    line(b,[[-.324,.6,front+.012],[-.28,.57,front+.018],[-.22,.53,front+.02],[-.15,.52,front+.03]],.0036,{jacket:'metal'})
    rail(b,[-.43,.28,front],.4,true)
    headset(b,[-.17,.19,front+.055],[0,0,.08],0xc9cac4,false)
    b.box([-.165,.342,front+.018],[.03,.022,.04],m.nickel,'metal')
    b.box([-.165,.35,front+.075],[.03,.007,.09],m.nickel,'metal')
    coil(b,[.06,.36,front],.12,6,.0046,0xe3e1d8,14)
    switches(b,.36,.25,3)
    outlet(b,-.33,-.27,'РБС-8',false)
    pocket(b,[.05,-.1,front],.32,.38,15)
    pack(b,[-.18,-.73,front],[.4,.36,.13],{tint:0x4a5c86,seed:121,text:['ПОЯСА','ФИКСАЦИИ'],ink:'#e6e2d2'})
    strap(b,-.18,-.81,.54,beige,0,.026,front+.13)
    rail(b,[.28,-.585,front],.3)
  },
  // 322-324.
  ({b,w,h,n,tie})=>{
    split(b,w,n,[h/2,-.27,-h/2],{hidden:[0,1],plates:[[.42,-.2],[.42,-.36]]})
    lid(b,-.055,.36,.84,1.15,4)
    rail(b,[.445,.36,front],.54,true)
    for(const x of [-.3,-.055,.19]){
      b.at([x,.36,front+.033],()=>{
        band(b,[[0,.55,-.015],[0,.5,.014],[0,.2,.0165],[0,-.2,.0165],[0,-.42,.014],[0,-.5,-.012]],.03,0xdfdccf,[1,0,0],14)
        buckle(b,[0,.555,-.017],.03,Math.PI/2)
        buckle(b,[0,-.505,-.017],.03,-Math.PI/2)
        b.box([0,-.33,.018],[.042,.05,.007],m.black,'metal')
        b.box([0,-.33,.0225],[.03,.012,.004],m.nickel,'metal')
      })
    }
    edv(b,[-.25,-.64,front+.155],[0,0,Math.PI/2],131,0x7f8b8e,'0971')
    drum(b,[.22,-.63,front+.19],.185,.42,[0,0,-Math.PI/2],'КТО')
    tie(-.165,-.4,-.165,-.9,ochre)
    tie(.17,-.37,.17,-.91,ochre)
    rail(b,[0,-.33,front],.4)
  },
  // 325-327.
  ({b,w,h,n,tie})=>{
    split(b,w,n,[h/2,.25,-.35,-h/2],{hidden:[0,1,2]})
    pack(b,[-.25,.645,front],[.37,.55,.32],{tint:0x6d7f95,seed:141,text:['ОРЛАН-МКС','ЗИП'],tag:'#e1dfd3',ink:'#23303f',straps:0x46566b})
    bag(b,new Random(23),[.226,.68,front+.01],.436,.54,.34,-.03)
    bag(b,new Random(77231),[.035,.082,front+.01],.81,.498,.38,.02)
    pack(b,[-.26,-.42,front],[.42,.42,.3],{tint:0xa98f5c,seed:143,text:['КОВРИК','ТРЕНАЖЁРА'],ink:'#2c2412',shift:-.045})
    sack(b,[.24,-.17,front+.02],[.4,.52,.34],0x4b7657,144,['ОДЕЖДА','НА УДАЛЕНИЕ'],'#ecd477')
    pack(b,[0,-.79,front],[.86,.28,.33],{tint:grey,seed:145,text:['ТРАНСПОРТНЫЕ РЕМНИ'],shift:.115,ink:'#eceade',straps:0x5f6462})
    for(const x of [-.09,.42])tie(x,.955,x,-.955,x<0?ochre:beige,.03)
    tie(-w/2+.03,.37,w/2-.03,.37,beige)
    tie(-w/2+.03,-.21,w/2-.03,-.21,ochre)
  },
  // 328-330.
  ({b,w,h,n,tie})=>{
    split(b,w,n,[h/2,-.02,-.44,-h/2],{plates:[[-.36,.06],[.38,-.36],[-.4,-.9]],keys:[[.41,.88],[-.41,-.1]],rings:[[-.1,.93],[.2,.93]]})
    b.at([.08,.74,front+.012],()=>{
      b.box([0,0,.003],[.2,.27,.006],0x8fa3ad,'polymer',.002)
      b.box([0,.112,-.002],[.064,.023,.026],m.tungsten,'metal')
      for(const s of sides)b.box([s*.077,-.09,-.006],[.024,.03,.015],m.iron,'rubber')
      for(let i=0;i<4;i++)b.box([.003*i-.004,-.008,.0067+i*.0016],[.186,.24,.0017],0xeae7db,'soft')
      b.box([0,.112,.014],[.07,.022,.012],m.nickel,'metal')
      stencil(b,[.004,.05,.0136],.16,.05,['*ФГБ','ЖУРНАЛ УКЛАДКИ'],'#1d2022','#eae7db')
      stock(b,[.004,-.06,.0136],.09,13)
    },[0,0,-.03])
    tie(-.23,.654,.39,.659,beige,.021)
    rail(b,[.44,.5,front],.56,true)
    rail(b,[-.02,.36,front],.62)
    sack(b,[-.22,.36,front+.076],[.2,.33,.17],royal,151,['САЛФЕТКИ','ВЛАЖНЫЕ'],'#eb8a35',.12,white,true)
    sack(b,[-.03,.36,front+.076],[.18,.3,.15],orange,152,['МЫЛО'],'#3a210e',-.1,white,true)
    sack(b,[.17,.36,front+.076],[.21,.34,.17],0x4d93cf,153,['ПОЛОТЕНЦА'],'#f0a040',.05,white,true)
    outlet(b,-.36,.74,'РБС-10')
    line(b,[[-.388,.752,front+.047],[-.39,.74,front+.08],[-.44,.55,front+.05],[-.45,.2,front+.035],[-.43,-.1,front+.03],[-.3,-.24,front+.04],[-.2,-.3,front+.045]],.005,{color:m.gun,ties:[.3,.55,.8]})
    converter(b,[-.1,-.23,front],.25,.27,'БФ-2  ФИЛЬТР')
    rail(b,[.29,-.2,front],.28)
    pack(b,[.13,-.7,front],[.62,.42,.31],{tint:white,seed:155,text:['ПРОГРЕСС  →  ФГБ','РАЗГРУЗКА'],ink:'#2b4a63',straps:0xb9b29b})
    terminalBox(b,-.385,-.8,'КР-330',-.0675)
    tie(-.27,-.835,w/2-.03,-.835,ochre)
  },
]

export function zaryaWall(b:Build,w:number,h:number,side:number,i:number){
  const n=(side>0?401:301)+3*i
  b.fitting('FGB panels '+n+' to '+(n+2),[0,0,0],w,h,()=>{
    post(b,-w/2,h)
    if(i===(side>0?9:0))post(b,w/2,h)
    const relief=new Relief(b,w,h)
    ;(side>0?starboard:portSide)[i]({b,w,h,n,relief,tie:(...line)=>lash(b,relief,...line)})
  })
}
/** The backing plate stops short of a recess that goes in deeper. */
export const openBay=(side:number,i:number)=>side<0&&i===4

// Flexible air duct with a rolled wire in every fold. Normals run on along
// the hose, so the folds stay round.
function airDuct(b:Build,path:XYZ[],r:number,pitch=.048){
  const curve=new CatmullRomCurve3(path.map(V)),n=Math.round(curve.getLength()/pitch)*2
  const frame=curve.computeFrenetFrames(n,false),rows:XYZ[][]=[]
  for(let i=0;i<=n;i++){
    const at=curve.getPointAt(i/n),k=i%2?r*.93:r*1.02
    rows.push(Array.from({length:14},(_,j)=>at.clone().addScaledVector(frame.normals[i],k*Math.cos(TAU*j/14)).addScaledVector(frame.binormals[i],k*Math.sin(TAU*j/14)).toArray() as XYZ))
  }
  b.loft(rows,(i)=>i%16<1?0x9da09c:0xd3d2c8,'soft')
  return curve
}
// Services in the lower corners, between the walls and the deck. The air duct
// feeds the forward hatch from the port wall. Coolant lines and the main
// cables follow the starboard side for the full length.
export function zaryaServices(b:Build,start:number,end:number,step:number){
  const x=-.884,y=-1.0,r=.057,turn=start+6.2*step
  airDuct(b,[[x,y,start+.016],[x,y,start+.4],[x-.004,y+.003,start+2],[x,y,start+4],[x,y,turn-.35],[x-.002,y+.02,turn-.16],[x-.012,y+.09,turn-.05],[x-.034,y+.17,turn],[-1.048+front+.012,y+.2,turn+.004]],r)
  b.at([x,y,start+.004],()=>annulus(b,[0,0,.022],r+.009,r-.004,.022,0xb9bcb0,'metal',28))
  b.at([-1.048+front,y+.2,turn+.004],()=>annulus(b,[0,0,.02],r+.02,r-.003,.02,0xb9bcb0,'metal',28),[0,Math.PI/2,0])
  for(let i=0;i<6;i++){
    const z=start+.62+i*step*.98
    b.hoop([x,y,z],r+.004,.0042,m.nickel,'metal',20)
    b.box([x-.045,y-.047,z],[.05,.05,.016],m.nickel,'metal')
  }
  const X=.888
  for(const [u,v,c] of [[X+.02,-1.032,0x5f8a58],[X-.024,-1.05,0x5f8a58]] as [number,number,number][]){
    b.rod([u,v,start+.01],[u,v,end-.01],.0125,c,'paint',12)
    for(let i=0;i<10;i++){
      const z=start+(i+.52)*step
      b.rod([u,v,z-.021],[u,v,z+.021],.0185,m.nickel,'metal',6)
      b.rod([u,v,z+.021],[u,v,z+.032],.0155,m.nickel,'metal',12)
    }
  }
  const g=new Random(3391)
  for(const [u,v,rad,c] of [[X+.036,-.985,.0165,0xb9591f],[X+.003,-.998,.012,0xd9d4c4],[X+.028,-.95,.0115,0x3b3f3e]] as [number,number,number,number][]){
    const path=Array.from({length:21},(_,i):XYZ=>[u+(i&&i<20?g.range(-.005,.005):0),v+(i&&i<20?g.range(-.005,.004):0),start+.01+(end-start-.02)*i/20])
    b.cable(path,rad,c,'soft',72,9)
  }
  for(let i=0;i<20;i++){
    const z=start+(i+.27)*step/2
    b.box([X+.022,-.978,z],[.076,.082,.014],i%3?0xc3bca6:0x34373a,'soft',.006)
    if(i%2===0){
      b.box([X-.002,-1.045,z],[.075,.044,.018],m.nickel,'metal')
      b.disc([X-.002,-1.022,z],.006,.004,m.gun,'metal',6)
    }
  }
}
