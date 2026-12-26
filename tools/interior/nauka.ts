import {Matrix4} from 'three'
import {Build, type XYZ, Random, palette as p, TAU, X,Y,Z,outline} from './mesh'
import {handle,vent,laptop,bag} from './equipment'
import {russianPort} from './docking'
import {hug,plugs,ribs,seat,tanFace} from './prichal'
import {arm} from './toru'
import {Restraints} from './fittings/cargo-strap'
import {workshop} from './fittings/workshop'
import {led} from './fittings/mechanical'
import {digits} from './fittings/digits'
import {plumbing} from './fittings/lines'
import {selector,toggle} from './fittings/ports'
import {telephoto} from './observatory'
import {airHose,alloy,amber,box,connector,cover,cream,deckGreen,dial,door,laced,lathe,legend,mount,paddle,panel,primer,rail,rib,slate,strip,stud,studRow,tag,velcro,webbing} from './fittings/nauka-panels'
import {cargoTag,computerPost,softCase,hygienePost,medicalPost,safetyPost} from './fittings/nauka-bays'
import {isolationPlatform,labGlovebox,thermostats,vacuumFurnace} from './fittings/nauka-science'
import {crewCabin,oxygenSupply,toilet,valve,waterPlant,waterStore} from './fittings/nauka-systems'
import {eraConsole} from './fittings/era-console'
import {deckWindows,type Room} from '../../src/station/layout'

const khaki=0x979165
const circle=(d:number,z:number)=>outline(d,d,z,1,64)

function adapterWindow(b:Build){
  const {radius,depth}=deckWindows.nauka!
  const profile=[
    [.648,.014,khaki],[.588,.019,0xc0a588],[.463,.031,0xcbb098],[.421,.087,0x756356],
    [.39,.112,p.alum],[.343,.113,0x8f3e24],[.324,.081,p.gray],[.307,.068,0x5c5344],
    [.301,-.145,0x474745],[.278,-depth+.054,p.silver],[.251,-depth+.04,p.bolt],[.224,-depth+.016,0x453725],[radius,-depth,0x312f2b],
  ]
  for(let i=0;i<profile.length-1;i++){
    const [r,z,c]=profile[i],[v,h]=profile[i+1]
    b.strip(circle(r,z),circle(v,h),c,i<3?'paint':'metal')
  }
  b.disc([0,0,-depth],radius,.003,0xa3c4d7,'window',58)
  for(let i=0;i<28;i++){
    const a=TAU*i/28
    b.disc([.37*Math.cos(a),.37*Math.sin(a),.117],.0075,.01,p.bolt,'metal',6)
    b.disc([.235*Math.cos(a),.235*Math.sin(a),-depth+.029],.006,.009,0x504d48,'metal',6)
  }
  for(const s of [-1,1]){
    handle(b,s*.458,0,.088,.362,p.alum,true)
    b.box([s*.377,-.326,.061],[.224,.081,.075],p.silver,'metal',.009)
    b.rod([s*.43,-.376,.116],[s*.43,-.067,.116],.021,0x302c28)
  }
  b.fitting('Nauka window plate',[0,.476,.038],.3,.04,()=>strip(b,0,0,0,.27,.036,'ОКНО  •  МЛМ'))
}

// Status and valve panel of the experiment airlock on this node.
function airlockPost(b:Build){
  cover(b,[0,.02,.05],.76,.66,.06,cream,'paint',.05)
  studRow(b,.76,.66,.05,.16,.02)
  strip(b,-.02,.322,.05,.42,.034,'ШЛЮЗОВАЯ КАМЕРА  •  ШК-БМ');tag(b,-.3,.31,.05,'501',{w:.07})
  b.at([-.11,.09,.05],()=>{
    cover(b,[0,0,.05],.46,.36,.05,slate,'metal',.012)
    dial(b,[-.16,.095,.05],.055,.63,160,'кПа');dial(b,[-.03,.095,.05],.055,.02,160,'кПа')
    legend(b,[-.16,.023,.0506],.1,.014,'P камеры, кПа','foil');legend(b,[-.03,.023,.0506],.1,.014,'P отсека, кПа','foil')
    digits(b,[.13,.125,.05],.13,.046,'101.3',0x9fd43f);digits(b,[.13,.066,.05],.13,.046,'000.4',0xe5742b)
    for(const [i,t] of ['СЕТЬ','НАСОС','КРЫШКА','СТОЛ','СВЕТ'].entries()){
      const x=-.17+i*.066
      toggle(b,[x,-.035,.05],.0078,i!==1,false);legend(b,[x,.0,.0506],.056,.011,t,'foil');led(b,x,-.068,.05,i!==1)
    }
    selector(b,[.175,-.035,.05],.021,.8);legend(b,[.175,.0,.0506],.07,.011,'РЕЖИМ','foil')
    for(let i=0;i<5;i++)connector(b,-.17+i*.07,-.13,.05,.0145,i!==4,'Ш'+(i+1))
    legend(b,[.18,-.13,.0506],.07,.02,'БУ-ШК','dark')
    studRow(b,.46,.36,.05,.14)
  })
  // Equalisation manifold: two hand wheels on a shared block and lines.
  b.at([.25,.09,.05],()=>{
    box(b,[0,0,.03],[.13,.34,.06],0xa9aca6,'metal',.01)
    for(const [i,t] of ['СБРОС','НАДДУВ'].entries()){
      const y=i?-.085:.085
      valve(b,[0,y,.06],.044,i?0x2c639d:0xb3372a);legend(b,[0,y-.062,.0606],.09,.016,t,i?'blue':'red')
    }
  })
  plumbing(b,[[.25,-.08,.09],[.25,-.13,.09],[.18,-.19,.085],[.02,-.19,.085],[.02,-.19,.05]],.008,0xb9a06a)
  plumbing(b,[[.3,-.08,.08],[.3,-.17,.08],[.24,-.235,.075],[-.14,-.235,.075],[-.14,-.235,.05]],.0065,0xaeb1ac)
  for(let i=0;i<4;i++)b.cable([[-.28+i*.07,-.04,.136],[-.28+i*.07,-.07,.152],[-.3+i*.05,-.14,.13],[-.31+i*.03,-.2,.09],[-.3+i*.03,-.27,.07]],.0052,[0x24282a,0xd9d5c6,0x24282a,0xb0541f][i],'rubber',18,7)
  box(b,[-.255,-.275,.065],[.14,.03,.035],alloy,'metal',.005)
  for(const t of [-1,1])rail(b,t*.462,0,.03,.34,true,.06)
  paddle(b,.12,-.28,.05,0,1,true);paddle(b,.3,-.28,.05);velcro(b,.03,-.265,.05,.05,.04)
}

// Long lens, spare body and filters for photography through the deck
// window, held by webbing on a shallow tray.
function arch(b:Build,x:number,y:number,z:number,half:number,rise:number,w=.022){
  const n=10,at=(i:number,u:number):XYZ=>{const t=i/n*2-1;return [x+u,y+half*t,z+rise*Math.sqrt(Math.max(0,1-Math.abs(t)**3.2))]}
  for(let i=0;i<n;i++)b.quad(at(i,-w/2),at(i,w/2),at(i+1,w/2),at(i+1,-w/2),0x5c6350,'soft')
  for(const s of [-1,1])box(b,[x,y+s*(half+.008),z+.004],[w+.012,.022,.01],alloy,'metal',.002)
  box(b,[x,y+half*.35,z+rise*.99],[w+.01,.03,.01],0x24292b,'polymer',.003)
}
function cameraPost(b:Build){
  cover(b,[0,.02,.05],.76,.66,.06,cream,'paint',.05)
  studRow(b,.76,.66,.05,.16,.02)
  strip(b,-.05,.322,.05,.34,.034,'ФОТОАППАРАТУРА  •  ОКНО');tag(b,.3,.31,.05,'502',{w:.07})
  box(b,[0,.1,.058],[.68,.36,.016],0x8a8360,'soft',.006)
  telephoto(b,[.05,.165,.115],[0,Math.PI/2,0],.29)
  // A wide zoom lies beside it with both caps on.
  b.at([.1,.0,.112],()=>{
    lathe(b,[0,0,0],[[0,-.012],[.03,-.012],[.034,-.004],[.034,.03],[.0375,.036],[.0375,.085],[.035,.09],[.035,.1],[.041,.112],[.041,.146],[.038,.15],[0,.15]],0x25282a,'polymer',28)
    rib(b,.032,.0355,.0014,0xa48745);rib(b,.095,.0355,.0012,0xb9bcb8)
    b.detail(()=>{for(let i=0;i<26;i++){const a=TAU*i/26;b.disc([.0378*Math.cos(a),.0378*Math.sin(a),.061],.0016,.042,0x33373a,'rubber',4)}})
    b.at([0,0,.1508],()=>legend(b,[0,0,0],.05,.014,'16 – 35','foil'))
  },[0,Math.PI/2,0])
  for(const [x,y,q] of [[-.04,.165,.07],[-.17,.165,.074],[.19,.0,.05]])arch(b,x,y,.067,q+.012,q*1.62)
  for(const x of [-.27,-.18])b.at([x,-.02,.066],()=>{
    lathe(b,[0,0,0],[[.038,0],[.038,.034],[.035,.038],[.0,.038],[0,0]],0x1c1f21,'polymer')
    b.detail(()=>{for(let i=0;i<20;i++){const a=TAU*i/20;b.disc([.0382*Math.cos(a),.0382*Math.sin(a),.026],.0018,.014,0x2c3033,'polymer',5)}})
    legend(b,[0,0,.0385],.045,.013,x<-.2?'24 – 70':'50 / 1.4')
  })
  // Rolled window cover with its hook-tape edge.
  b.at([0,-.19,.082],()=>{
    b.rod([-.27,0,0],[.27,0,0],.03,0x33393f,'soft',22)
    for(const s of [-1,1])for(let k=0;k<3;k++)b.at([s*.27,0,0],()=>b.hoop([0,0,0],.026-.008*k,.0022,0x4a5158,'soft',22),[0,Math.PI/2,0])
    for(const x of [-.16,.16])b.rod([x-.015,0,0],[x+.015,0,0],.0325,0x8a7f55,'soft',22)
    legend(b,[0,.0,.0305],.12,.018,'ШТОРКА ОКНА')
  })
  for(const t of [-1,1])rail(b,t*.462,0,.03,.34,true,.06)
  mount(b,-.3,-.27,.05);mount(b,.3,-.27,.05);velcro(b,-.2,-.27,.05,.05,.036);velcro(b,.14,-.27,.05,.05,.036)
  b.at([-.03,-.275,.05],()=>{cover(b,[0,0,.022],.13,.05,.022,0x2a2e31,'polymer',.008);digits(b,[-.02,0,.022],.07,.032,'00-12',0xd8402c);b.disc([.044,0,.025],.009,.008,0xb3372a,'polymer',14)})
}

export function adapter(b:Build,room:Room,r:Random){
  const offset=deckWindows.nauka!.offset,span=room.length/2-offset
  b.at([0,0,offset],()=>{
    for(const [id,axis] of [Z,Z.clone().negate(),Y,Y.clone().negate(),X,X.clone().negate()].entries()){
      b.face([0,0,0],axis,id===2||id===3?Z:Y,()=>{
        tanFace(b,r,Math.hypot(span,.628),id,axis)
        b.at([0,0,-span],()=>{
          if(id===2)adapterWindow(b)
          else if(id<4){
            const text=['НАУКА','ПРИЧАЛ','','ШЛЮЗОВАЯ КАМЕРА'][id]
            b.local(new Matrix4().makeScale(1,1,id===3?.844:.598),()=>russianPort(b,r,id!==3,text,id,id===3))
          }else{
            b.disc([0,0,-.016],.642,.036,0xcfae84,'paint',64)
            lathe(b,[0,0,0],[[.625,-.01],[.625,.03],[.617,.04],[.575,.04],[.567,.03],[.567,-.01]],0x3f6b45,'paint',72)
            b.fitting('Nauka adapter panel '+id,[0,0,0],1.2,1.2,()=>id===4?airlockPost(b):cameraPost(b))
            box(b,[.021,.437,.077],[.337,.093,.138],cream,'paint',.011)
            b.rod([-.05,.39,.02],[-.05,.39,.12],.008,alloy);b.rod([.095,.39,.02],[.095,.39,.12],.008,alloy)
            box(b,[.022,.442,.155],[.291,.071,.025],0xffefd7,'lamp',.007)
            b.diffuser([.022,.442,.169],.281,.067,.743,[1,.924,.865])
          }
        })
      })
    }
    const wall=Math.hypot(span,.628)
    // Round air outlets in two corners. A duct along this wall would stand
    // in the light of the airlock hatch.
    for(const f of [-1,1])b.fitting('Nauka adapter outlet '+f,[-.5,.5,f*.5],.3,.3,()=>b.at([.5,-.5,-f*.5],()=>seat(b,[-1,1,f],Y,()=>{
      lathe(b,[0,0,0],[[.105,-.01],[.105,.018],[.098,.026],[.082,.028],[.074,.012],[.074,-.004]],0xcfc4a0,'paint')
      b.disc([0,0,-.002],.074,.004,0x15191a,'rubber',24)
      for(let k=-2;k<3;k++)b.at([0,k*.024,.01],()=>box(b,[0,0,0],[2*Math.sqrt(.0056-(k*.024)**2),.017,.0025],0xbfb591,'paint'),[-.6,0,0])
      b.detail(()=>{for(let k=0;k<6;k++){const a=TAU*k/6;stud(b,.09*Math.cos(a),.09*Math.sin(a),.027,.0042)}})
    },wall)))
    ribs(b,Math.hypot(span,.628))
    for(const s of [-1,1])b.fitting('Nauka adapter harness',[s*.5,-.5,0],.4,.4,()=>b.at([-s*.5,.5,0],()=>{
      // Along the rib, ending in a connector on the lining at either hatch.
      const run:XYZ[]=[[s*.53,-.6,-.6],[s*.6,-.63,-.5],[s*.68,-.66,-.24],[s*.67,-.68,.02],[s*.69,-.65,.26],[s*.6,-.63,.5],[s*.53,-.6,.6]]
      laced(b,hug(run,.058,true,wall),.018,[.2,.5,.8],0xdedbd0);plugs(b,run,.0175,wall)
    }))
  })
  const z=room.length*.5
  b.fitting('Nauka hatch duct',[.5,.3,z-.8],.4,.4,()=>b.at([-.5,-.3,-(z-.8)],()=>airHose(b,[[.935,.5,z-1.789],[.84,.497,z-1.786],[.66,.4,z-1.72],[.312,.189,z-1.546],[.46,.42,z-1.14],
    [.47,.5,z-.837],[.46,.45,z-.484],[.303,.216,z-.075],[.306,.195,z+.345],[.31,.199,z+.655]],.072)))
  return offset-span
}

// Lockers, outlets and location plates in the corners of the pressure
// bulkhead around a hatch, clear of its bolts and latches.
export function endWall(b:Build,w:number,h:number,aft:boolean){
  b.fitting('Nauka end wall '+aft,[0,0,0],w*2,h*2,()=>{
    const x=w-.3,y=h-.31
    for(const s of [-1,1])b.at([s*x,-y,0],()=>{
      const u=.29,v=.27
      cover(b,[0,0,.03],u,v,.035,cream,'paint',.012);studRow(b,u,v,.03,.13)
      if(s<0){
        paddle(b,u*.5-.036,0,.03,0,1,true);tag(b,-.05,.09,.03,aft?'232':'104',{w:.066})
        b.rod([-u/2+.004,-v*.4,.031],[-u/2+.004,v*.4,.031],.0055,alloy,'metal',8);velcro(b,-.04,-.07,.03,.05,.04)
      }else{
        for(let i=0;i<3;i++)connector(b,-.075+i*.075,.05,.03,.015,i===1,'Х'+(1+i))
        for(let i=0;i<2;i++){toggle(b,[-.05+i*.07,-.04,.03],.008,i<1,false);led(b,-.05+i*.07,-.08,.03,i<1)}
        legend(b,[-.01,-.012,.0306],.17,.017,'ПИТАНИЕ  27 В','foil');mount(b,.105,-.085,.03,.9)
      }
    })
    b.detail(()=>{for(const s of [-1,1])for(let i=0;i<7;i++){stud(b,s*(w-.035),-h*.72+i*h*.19,.0,.0062);stud(b,s*(w*.12+i*w*.11),-h+.18,0,.0062)}})
    strip(b,0,h-.245,0,.3,.032,aft?'К  МОДУЛЮ  ПРИЧАЛ':'К  МОДУЛЮ  ЗВЕЗДА')
    for(const s of [-1,1]){mount(b,s*(w-.12),h*.33,0);velcro(b,s*(w-.11),h*.2,.0,.05,.04)}
  })
}

// The structural frame of a bay: two pressed posts with a grip on each,
// and the equipment that fills the space between them.
export function labSide(b:Build,r:Random,w:number,h:number,s:number,i:number){
  const inner=w-.131
  box(b,[0,0,.014],[w-.022,h,.038],0x3b4036,'metal')
  for(const side of [-1,1]){
    const x=(w-.063)*side*.5
    box(b,[x,0,.072],[.056,h,.137],primer,'metal')
    box(b,[x-side*.031,0,.1],[.008,h,.1],0x9da288,'metal')
    b.rod([x,-h*.433,.173],[x,h*.41,.173],.0115,alloy,'metal',12)
    for(const y of [-h*.433,-.012,h*.41])box(b,[x,y,.155],[.026,.03,.05],0xc2c4bd,'metal',.004)
  }
  b.fitting('Nauka frame posts',[0,0,0],w,h,()=>b.detail(()=>{
    for(const side of [-1,1])for(let j=0;j<11;j++)stud(b,(w-.063)*side*.5+side*.012,h*((j+.5)/11-.5),.1405,.0058,0x6c705f)
  }))
  if(s>0){
    if(i===0){
      workshop(b,inner)
      b.fitting('Nauka workshop lockers',[0,0,0],inner,h,()=>{
        panel(b,0,.93,inner,.2);panel(b,0,-.485,inner,.24);grille(b,-.16,-.485,.092,.34,.13)
        door(b,-inner*.25,-.822,inner*.5,.42,'131');door(b,inner*.25,-.822,inner*.5,.42,'132',{side:-1})
        strip(b,.115,-.56,.092,.19,.022,'РАСХОДНЫЕ МАТЕРИАЛЫ');tag(b,.38,.93,.092,'313')
      })
    }
    else if(i===1)bags(b,r,inner,h,s,i)
    else if(i===2)labGlovebox(b,inner,h)
    else if(i===3)thermostats(b,inner,h)
    else if(i===4)isolationPlatform(b,inner,h)
    else if(i===5)bags(b,r,inner,h,s,i)
    else if(i===6)waterPlant(b,inner,h)
    else if(i===7)crewCabin(b,inner,h)
    else hygienePost(b,inner,h)
  }else{
    if(i===0)safetyPost(b,inner,h)
    else if(i===1)bags(b,r,inner,h,s,i)
    else if(i===2)oxygenSupply(b,inner,h)
    else if(i===3){
      computerPost(b,inner,h)
      arm(b,[[.398,.625,.099],[.292,.447,.169],[.088,.382,.179]])
      laptop(b,[.073,.471,.308],[.135,-.164,.032],{pin:[.088,.382,.179]},1,1.054)
    }else if(i===4)eraConsole(b,inner,h)
    else if(i===5)waterStore(b,inner,h)
    else if(i===6)vacuumFurnace(b,inner,h)
    else if(i===7)toilet(b,inner,h)
    else medicalPost(b,inner,h)
  }
}

// Cloth cargo bags lashed over closed lockers.
function bags(b:Build,r:Random,w:number,h:number,side:number,i:number){
  b.fitting('Nauka soft stowage',[0,0,0],w,h,()=>{
    door(b,-w*.25,h*.31,w*.5,h*.37,String(111+i*10+(side>0?0:5)));door(b,w*.25,h*.31,w*.5,h*.37,String(112+i*10+(side>0?0:5)),{side:-1})
    panel(b,0,-.02,w,h*.28)
    door(b,-w*.25,-h*.33,w*.5,h*.33,String(113+i*10+(side>0?0:5)));door(b,w*.25,-h*.33,w*.5,h*.33,String(114+i*10+(side>0?0:5)),{side:-1})
    for(const x of [-.42,.42])mount(b,x,.0,.092)
  })
  if(i===5){
    // Mixed load: a bag of spares, a padded case and a rolled blanket.
    const load=new Restraints(b)
    bag(b,r,[-.043,-h*.27,.12],w*.741,h*.32,.25,.03,{card:cargoTag('ЗИП  СРВ-У','МЛМ   панель 313','0062-118','#2c5f8f')})
    for(const x of [-.24,.22])load.strap([x,-h*.27-.379,.096],[x,-h*.27+.38,.096],.03,0x5c6350,.662)
    const upper=new Restraints(b)
    bag(b,r,[-w*.215,h*.29,.1],w*.5,h*.29,.22,-.05,{card:cargoTag('БЕЛЬЁ','Комплект 4, чистое','0071-204','#4a7d57')})
    for(const x of [-.34,-.1])upper.strap([x,h*.29-.357,.096],[x,h*.29+.357,.096],.03,0x5c6350,.662)
    b.fitting('Nauka mixed stowage',[0,0,0],w,h,()=>{
      softCase(b,w*.26,h*.28,.094,w*.38,h*.25,.17,0x1f2b46,['УКЛАДКА  КИНО','Штатив, 2 опоры','Крепление ВЧК','Инв. 0094417'],.03)
      b.at([0,.05,.24],()=>{
        const L=w*.41,n=22,rows:XYZ[][]=[]
        for(let k=0;k<=14;k++){
          const t=k/14*2-1,end=Math.abs(t)>.97?.88:1
          rows.push(Array.from({length:n},(_,j):XYZ=>{
            const a=TAU*j/n,q=.128*end*(1+.022*Math.sin(3*a+k*1.7)+.02*Math.sin(k*2.1)-.05*Math.exp(-(((Math.abs(t)-.55)/.07)**2)))
            return [L*t,q*Math.cos(a),q*Math.sin(a)]
          }))
        }
        b.loft(rows,0x55693f,'soft')
        for(const s of [-1,1])b.at([s*L*.985,0,0],()=>{
          b.disc([0,0,0],.112,.004,0x495b36,'soft',22)
          b.cable(Array.from({length:40},(_,k):XYZ=>{const q=k/39;return [(.012+.1*q)*Math.cos(q*20),(.012+.1*q)*Math.sin(q*20),.003]}),.0035,0x6d8154,'soft',30,4)
        },[0,s*Math.PI/2,0])
      })
      for(const s of [-1,1])arch(b,s*w*.225,.05,.094,.15,.285,.034)
      arch(b,.4,h*.28,.094,.31,.225,.03)
    })
    return
  }
  // One wall carries two full bags, the other a full bag below two halves.
  const [low,high]=side>0?[cargoTag('РАЦИОН  ПИТАНИЯ','Контейнеры 14 – 20','0058-331','#c08a24'),cargoTag('ОДЕЖДА','Экипаж, комплект 2','0058-347','#4a7d57')]:
    [cargoTag('ОБОРУДОВАНИЕ  НЭ','Эксперимент «Каскад»','0066-015','#a33b2c'),cargoTag('ФИЛЬТРЫ  ВОЗДУХА','СОА, 6 шт.','0066-027','#2c5f8f')]
  const load=new Restraints(b)
  bag(b,r,[0,-h*.17,.176],w*.84,h*.298,.28,-.061,{card:low})
  if(side>0)bag(b,r,[0,h*.17,.176],w*.84,h*.298,.28,.061,{card:high})
  else{
    bag(b,r,[-w*.222,h*.175,.18],w*.43,h*.31,.26,.03,{card:high})
    bag(b,new Random(5113),[w*.222,h*.165,.18],w*.42,h*.285,.27,-.04,{card:cargoTag('САЛФЕТКИ','Гигиена, 12 уп.','0066-040','#c08a24')})
  }
  const k=side>0?1:1.3
  for(const s of [-1,1])load.strap([s*k*.31,-h*.389,.071],[s*k*.321,h*.409,.075],.034,0x676951)
}

// Gloss green deck plates either side of an aluminium seat track. Every
// plate lifts out on draw latches and carries sockets for foot loops.
export function labDeck(b:Build,w:number,h:number,i:number){
  box(b,[0,0,.004],[w+.003,h+.004,.04],0x31362b,'metal')
  const u=w*.5,track=.052,mid=u*.665
  b.fitting('Nauka deck '+i,[0,0,0],w,h,()=>{
    box(b,[0,0,.038],[track,h-.004,.044],alloy,'metal')
    box(b,[0,0,.0605],[.017,h-.004,.003],0x474c47,'metal')
    b.detail(()=>{
      for(let j=0;j<11;j++){
        const y=h*((j+.5)/11-.5)
        stud(b,0,y,.0606,.0085,0x1d201d)
        if(j%2)for(const s of [-1,1])stud(b,s*.0175,y,.06,.0042,0x70746c)
      }
    })
    for(const s of [-1,1]){
      const board=i===3&&s>0
      const x=s*(track/2+mid)/2,pw=mid-track/2-.006
      cover(b,[x,0,.066],pw,h-.01,.036,board?amber:deckGreen,board?'polymer':'paint',.006)
      const outer=u-mid-.006,ox=s*(mid+u)/2
      cover(b,[ox,0,.062],outer,h-.01,.032,deckGreen,'paint',.006)
      box(b,[s*mid,0,.045],[.008,h-.004,.03],alloy,'metal')
      studRow(b,pw,h-.01,.066,.24,.014,0x9b9d95)
      b.at([ox,0,0],()=>studRow(b,outer,h-.01,.062,.36,.014,0x9b9d95))
      b.at([x,0,.066],()=>{
        for(const t of [-1,1])paddle(b,-s*(pw*.5-.032),t*h*.31,0,s>0?Math.PI:0,1,t>0)
        mount(b,s*pw*.26,h*.34,0,1.05);mount(b,-s*pw*.18,-h*.4,0,1.05,undefined,.0)
        if((i+s+9)%3===0)mount(b,s*pw*.33,-h*.14,0,1.05)
        tag(b,s*pw*.06,h*((i+s+4)%3-1)*.2+.03,0,String(110+i*2+(s>0?1:0)),{w:.082,angle:s*Math.PI/2,face:0xd2d3c9})
        if((i*2+s+7)%4===0)velcro(b,-s*pw*.22,.08,0,.055,.048,0xb9bcb4)
        if((i+(s>0?1:0))%2===0)rail(b,s*pw*.3,-.02,0,.36,true,.055)
      })
      mount(b,ox-s*.03,h*(i%2?.3:-.3),.062)
      if((i+s+8)%4===1)vent(b,ox,h*(i%2?-.14:.14),.064,outer*.62,.24,9)
    }
    // A foot loop is buckled to the track beside the busiest posts.
    if([2,4,6].includes(i))for(const s of [-1,1])b.at([s*.17,-.16,.0675],()=>{
      // Doubled webbing standing in an arch.
      const n=14
      b.loft(Array.from({length:n+1},(_,k):XYZ[]=>{
        const a=Math.PI*(1-k/n),x=Math.cos(a),y=Math.sin(a),at=(v:number,o:number):XYZ=>[(.095+o)*x,v,.002+(.062+o)*y]
        return [at(.021,0),at(.021,.0032),at(0,.0042),at(-.021,.0032),at(-.021,0)]
      }),0x40558a,'soft')
      for(const k of [-1,1])box(b,[k*.1,0,.003],[.03,.052,.006],alloy,'metal',.002)
    },[0,0,s*.1])
  })
}

// Cream overhead with the lamp panels down the middle. The luminaires
// keep the position and output that the cabin light was balanced for.
export function labOverhead(b:Build,r:Random,w:number,h:number,i:number){
  box(b,[0,0,-.021],[w,h,.048],0x3a4036,'metal')
  const main=w*.36
  b.fitting('Nauka overhead '+i,[0,0,0],w,h,()=>{
    for(const s of [-1,1]){
      const x=s*(main+w)/4,pw=(w-main)/2-.006
      cover(b,[x,0,.044],pw,h-.012,.03,0xe6dec4,'paint',.006)
      b.at([x,0,0],()=>{
        studRow(b,pw,h-.012,.044,.26,.014)
        for(const t of [-1,0,1])mount(b,s*pw*(.02+.07*t*t),t*h*.33,.044,.95)
        for(const t of [-1,1])paddle(b,-s*(pw*.5-.03),t*h*.36,.044,s>0?Math.PI:0,.95,t<0)
        tag(b,s*pw*.27,h*((i+s+3)%3-1)*.24,.044,String(400+i*2+(s>0?1:0)),{angle:Math.PI/2})
        velcro(b,-s*pw*.12,h*.17*(i%2?1:-1),.044,.045,.04)
        if((i+s+4)%3===0)grille(b,s*pw*.08,-h*.16,.044,.22,.15)
        if((i*2+s+9)%5===0)rail(b,-s*pw*.32,0,.044,.34,true,.055)
      })
    }
    cover(b,[0,0,.05],main-.006,h-.012,.034,0xe9e2ca,'paint',.006)
    studRow(b,main-.006,h-.012,.05,.24)
    if(i%2===0)lamp(b,r,w,h);else overheadUnit(b,i,main,h)
  })
}
function lamp(b:Build,r:Random,w:number,h:number){
  const sw=Math.min(.547,w*.344)
  const ballast=r.range(.925,1.062)
  // Extruded housing, prismatic cover and clipped end caps.
  cover(b,[0,0,.12],sw+.07,.31,.07,0xb9bbb1,'metal',.012)
  cover(b,[0,0,.134],sw+.02,.272,.016,0xe4e2d6,'paint',.01)
  box(b,[0,0,.146],[sw*.93,.226,.03],0xf6f2e8,'lamp',.012)
  b.diffuser([0,0,.171],sw*.861,.203,3.17*ballast,[.958,.987,1])
  b.detail(()=>{for(let k=1;k<8;k++)box(b,[0,(k/8-.5)*.226,.1613],[sw*.92,.0022,.0012],0xe9e4d6,'paint')})
  for(const t of [-1,1]){
    box(b,[t*(sw*.5-.004),0,.14],[.03,.27,.05],0xd6d3c5,'polymer',.007)
    paddle(b,t*(sw*.5+.018),.13,.1205,Math.PI/2,.7)
    b.detail(()=>{for(const q of [-1,1])stud(b,t*(sw*.5-.004),q*.1,.165,.0055,0x8d9087)})
  }
  toggleCord(b,sw)
  rail(b,0,h*.5-.075,.05,Math.min(.46,w*.3),false,.066)
}
function toggleCord(b:Build,sw:number){
  connector(b,-sw*.36,-.196,.05,.0125,true,'СВЕТ')
  b.cable([[-sw*.36,-.196,.086],[-sw*.36,-.19,.108],[-sw*.33,-.17,.12],[-sw*.32,-.15,.118]],.0045,0x2a2e30,'rubber',12,7)
  strip(b,sw*.2,-.196,.05,.15,.024,'СВЕТИЛЬНИК')
}
function grille(b:Build,x:number,y:number,z:number,w:number,h:number){
  b.at([x,y,z],()=>{
    cover(b,[0,0,.004],w+.03,h+.03,.006,0xe0d2a6,'paint',.008)
    box(b,[0,0,.0042],[w,h,.002],0x1b1f1d,'rubber')
    const n=Math.round(h/.018)
    for(let k=0;k<n;k++)b.at([0,h*((k+.5)/n-.5),.0085],()=>box(b,[0,0,0],[w,.0105,.0022],0xd3c698,'paint'),[-.5,0,0])
    b.detail(()=>{for(const i of [-1,1])for(const j of [-1,1])stud(b,i*(w/2+.008),j*(h/2+.008),.004,.0045)})
  })
}
// Switches for the luminaires and ducts of the laboratory.
function lightingPost(b:Build,w:number){
  b.at([0,.2,.05],()=>{
    const u=w*.8,x0=-u/2+.055
    cover(b,[0,0,.045],u,.34,.045,slate,'paint',.012);studRow(b,u,.34,.045,.17)
    legend(b,[-u*.19,.142,.0456],u*.52,.024,'ПУЛЬТ  ОСВЕЩЕНИЯ','dark');legend(b,[u*.33,.142,.0456],u*.22,.024,'ПО-7','foil')
    for(let i=0;i<5;i++){
      const x=x0+i*.056
      toggle(b,[x,.062,.045],.0092,i!==3,false);legend(b,[x,.101,.0456],.048,.014,'СД-'+(i+1),'foil');led(b,x,.024,.045,i!==3,0x5fd07c,.004)
    }
    selector(b,[u/2-.075,.066,.045],.024,.45);legend(b,[u/2-.075,.108,.0456],.09,.014,'ЯРКОСТЬ','foil')
    for(let i=0;i<5;i++)stud(b,u/2-.075+.036*Math.cos(2.6-i*.52),.066+.036*Math.sin(2.6-i*.52),.045,.003,0xe4e2d6)
    // Fan speed and its readout below a raised rule.
    box(b,[0,-.006,.0465],[u*.92,.004,.003],alloy,'metal')
    digits(b,[x0+.044,-.054,.045],.13,.052,'0.18',0x9fd43f);legend(b,[x0+.044,-.092,.0456],.13,.016,'ПОТОК, м/с','foil')
    for(const [i,t] of ['МАЛЫЙ','СРЕДНИЙ','ПОЛНЫЙ'].entries()){
      const x=x0+.15+i*.056
      box(b,[x,-.05,.049],[.044,.04,.008],0x2b3032,'rubber',.003);box(b,[x,-.05,.055],[.035,.031,.008],i===1?0x9dbb70:0xd6d5c9,'polymer',.003);legend(b,[x,-.082,.0456],.05,.012,t,'foil')
    }
    for(let i=0;i<2;i++)connector(b,u/2-.095+i*.05,-.055,.045,.0135,true,'Ш'+(i+1))
    legend(b,[-.03,-.136,.0456],.24,.022,'БЕЗ КОМАНДЫ ЦУП НЕ ОТКЛЮЧАТЬ','yellow')
    for(let i=0;i<2;i++){
      const x=u/2-.095+i*.05
      b.cable([[x,-.055,.08],[x,-.075,.103],[x+.008,-.15,.095],[x+.01,-.185,.05],[x+.012,-.2,.012],[x+.012,-.205,-.01]],.0052,i?0xd9d5c6:0x24282a,'rubber',22,7)
    }
  })
}
function overheadUnit(b:Build,i:number,w:number,h:number){
  if(i===1||i===7){
    // Adjustable air outlet fed from the duct behind the lining.
    b.at([0,.12,.05],()=>{
      lathe(b,[0,0,0],[[.15,0],[.15,.016],[.142,.024],[.122,.026],[.112,.014],[.106,-.01],[.15,-.01]],0xd6cda9,'paint')
      b.disc([0,0,-.002],.112,.004,0x161a19,'rubber',36)
      for(const [k,q] of [.094,.069,.044].entries())lathe(b,[0,0,.012+.005*k],[[q,-.004],[q-.004,.008],[q-.0065,.008],[q-.0025,-.004]],0xcabf97,'paint')
      b.disc([0,0,.022],.022,.018,0xbcb38d,'paint',24)
      for(let k=0;k<3;k++)b.at([0,0,.004],()=>box(b,[.06,0,0],[.11,.006,.008],0xb7ae88),[0,0,k*TAU/3])
      box(b,[.128,0,.034],[.014,.03,.02],0x3b413f,'polymer',.004)
    })
    strip(b,0,-.09,.05,.22,.028,'ПРИТОК ВОЗДУХА');grille(b,0,-.29,.05,w*.6,.22)
  }else if(i===3){
    lightingPost(b,w)
    // Panorama camera on a ball mount, watching the workstations.
    b.at([.0,-.22,.05],()=>{
      cover(b,[0,0,.014],.16,.12,.014,alloy,'metal',.01);b.disc([0,0,.026],.028,.026,0x3b4143,'metal',22);b.sphere([0,0,.047],[.021,.021,.021],0x262b2d,'polymer')
      b.at([0,0,.066],()=>{
        box(b,[0,0,.028],[.075,.13,.062],0x22272a,'polymer',.008)
        b.at([0,-.065,.028],()=>{lathe(b,[0,0,0],[[.0,-.002],[.024,-.002],[.024,.026],[.027,.03],[.027,.046],[.022,.048],[.018,.03],[0,.03]],0x2e3437,'polymer');b.disc([0,0,.0305],.017,.001,0x31475b,'instrumentGlass',22)},[Math.PI/2,0,0])
        box(b,[0,.02,.0605],[.05,.06,.003],0x33393c,'polymer');led(b,.022,-.045,.0595,true,0xd8402c)
      },[-.35,0,.3])
      b.cable([[.03,.055,.1],[.05,.085,.09],[.06,.1,.05],[.05,.12,.02]],.004,0x24282a,'rubber',14,6)
    })
    for(const x of [-.2,.2])mount(b,x,-.42,.05)
  }else{
    // Stowed folding table board and its struts, latched to the lining.
    b.at([0,0,.05],()=>{
      cover(b,[0,.05,.034],w*.84,h*.62,.026,0xc9ccc4,'metal',.02);cover(b,[0,.05,.038],w*.78,h*.57,.006,0xdedfd6,'paint',.016)
      for(const s of [-1,1]){
        b.rod([s*w*.3,-h*.22,.05],[s*w*.3,h*.3,.05],.009,alloy,'metal',12)
        for(const y of [-h*.2,.05,h*.28])box(b,[s*w*.3,y,.046],[.034,.026,.024],0x3d4446,'polymer',.005)
      }
      paddle(b,0,h*.365,.034,Math.PI/2);paddle(b,0,-h*.265,.034,-Math.PI/2)
      for(const x of [-.1,.1])webbing(b,[x,.05,.046],h*.6,.028,Math.PI/2,0x4d5a43,.004)
      strip(b,0,-h*.4,0,.26,.03,'СТОЛ СЪЁМНЫЙ')
    })
  }
}

// Cable run along a corner of the lining: clamped harness, coolant line
// and data leads carried on brackets between the wall and the panels.
export function labChase(b:Build,r:Random,cut:number,span:number,up:number,side:number){
  const face=cut*Math.SQRT2+.007
  box(b,[0,0,-.026],[face,span,.056],0x7d836b,'paint')
  const count=Math.ceil(span/.683)
  for(let j=0;j<count;j++){
    const y=span*((j+.5)/count-.5)
    box(b,[0,y,.014],[cut*1.26,span/count-.012,.027],up<0?0xa5a894:cream,up<0?'metal':'paint')
    if(j%3===0&&up<0)vent(b,0,y,.031,.118,.306,10)
    box(b,[0,y+span/count*.467,.048],[cut*1.37,.021,.074],alloy,'metal',.003)
    b.fitting('Nauka cable run',[0,y,0],face,span/count,()=>{
      b.detail(()=>{for(const s of [-1,1])for(const t of [-1,1])stud(b,s*cut*.56,t*span/count*.4,.0275,.0052)})
      if(up>0&&j%2===0)strip(b,.0,-.12,.0275,.13,.02,'КЖ-'+(21+j+(side>0?40:0)),undefined,Math.PI/2)
    })
  }
  const run=(x:number,lift:number,wander:number):XYZ[]=>Array.from({length:count*2+1},(_,k)=>[x+r.range(-wander,wander),span*(k/count/2-.5),lift+(k%2?r.range(-.006,.008):.004)])
  b.fitting('Nauka harness',[0,0,0],face,span,()=>{
    laced(b,run(-.056,.078,.007),.0165,Array.from({length:count},(_,j)=>(j+.96)/count).filter(t=>t<.99),undefined,[],.1)
  })
  b.cable(run(.004,.074,.009),.0125,up>0?0xddd9c8:0x34383a,'rubber',count*3,7)
  b.cable(run(.052,.072,.009),up>0?.0085:.0135,up>0?0x2c3032:0xc9c4b1,'rubber',count*3,7)
  if(up>0)for(let k=0;k<2;k++)b.cable(run(.03+k*.011,.092+(k%2)*.006,.006),.0036,[0xe4e1d4,0x3a5f80,0xe4e1d4][k],'rubber',count*3,4)
}
