import {Vector3} from 'three'
import {Build,Random,TAU,type Paint,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {metal as m} from './mechanical'
import {sheet} from './flexible'
import {headset} from './headset'
import {scissors} from './tool-board'
import {alloy,annulus,art,band,box,breakerBoard,butter,connector,cover,cream,door,hank,lathe,legend,mount,paddle,panel,pen,powerBoard,primer,rail,ringBolts,slate,strip,stud,tag,velcro,webbing} from './nauka-panels'

const sides=[-1,1]
const navy=0x1f2b46,olive=0x55603c

// Folded cotton hanging over a rail or from a clip. The gathers open
// out towards the free edge, which stays slightly uneven.
export function cloth(b:Build,x:number,y:number,z:number,w:number,h:number,tint:Paint,seed:number,stripe?:Paint){
  b.at([x,y,z],()=>{
    const a=seed*1.77
    const at=(u:number,v:number):XYZ=>{
      const q=1-v,s=(u-.5)*w*(.86+.14*q)
      const fold=.011*Math.sin(u*17+a+1.3*q)*(.35+.65*q)+.006*Math.sin(u*31-a)*(1-q*.5)
      return [s+.006*Math.sin(q*5+a),-q*h+.007*Math.sin(u*7+a)*q,.014+fold+.012*Math.sin(q*3.1)*q]
    }
    const tone=stripe?(_:number,v:number):Paint=>v<.17&&v>.06?stripe:tint:tint
    sheet(b,18,12,(u,v)=>at(u,v),tone,'canvas')
  })
}

/** Sewn case with a zip, webbing pull and a printed slip in a pocket. */
export function softCase(b:Build,x:number,y:number,z:number,w:number,h:number,d:number,tint:Paint,lines:string[],angle=0){
  b.at([x,y,z],()=>{
    box(b,[0,0,d*.5],[w,h,d],tint,'soft',Math.min(.022,d*.36,h*.2))
    const loop:XYZ[]=[]
    for(let i=0;i<24;i++){
      const t=TAU*i/24,k=1/Math.max(Math.abs(Math.cos(t)),Math.abs(Math.sin(t)),(Math.abs(Math.cos(t))+Math.abs(Math.sin(t)))/1.55)
      loop.push([w*.503*Math.cos(t)*k,h*.503*Math.sin(t)*k,d*.62])
    }
    b.cable([...loop,loop[0]],.0032,0x15181d,'soft',48,5)
    b.detail(()=>{
      box(b,[w*.3,-h*.507,d*.62],[.012,.007,.006],m.nickel,'metal')
      box(b,[w*.33,-h*.51-.012,d*.62],[.006,.022,.002],0x2f3440,'soft')
    })
    webbing(b,[0,h*.34,d+.0015],w*.3,.018,0,0x2b2f36,.012)
    const tw=Math.min(w*.62,.11),th=tw*.62
    box(b,[0,-h*.08,d+.0006],[tw+.012,th+.012,.0022],0x9fa6a5,'soft')
    b.decal([0,-h*.08,d+.0021],tw,th,art('Soft case '+lines.join('|'),200,124,0.72,g=>{
      g.fillStyle='#f3f2ea';g.fillRect(0,0,200,124);g.fillStyle='#1c2024'
      g.font='bold 21px Helvetica';g.fillText(lines[0],8,25,184)
      g.font='15px Helvetica'
      for(let i=1;i<lines.length;i++)g.fillText(lines[i],8,28+18*i,184)
      const r=new Random(lines.join('').length*511+37)
      for(let u=8;u<150;){const s=r.pick([1,1,2,3]);g.fillRect(u,94,s,22);u+=s+r.pick([1,2,2])}
    }))
  },[0,0,angle])
}

/** Stowage tag of a cloth cargo bag as marked on board: contents,
 * inventory number and bar code. */
export function cargoTag(contents:string,place:string,number:string,tint:string){
  return tile('Nauka cargo '+number,184,115,g=>{
    g.fillStyle='#f4f2e8';g.fillRect(0,0,184,115);g.fillStyle=tint;g.fillRect(0,0,184,25)
    g.fillStyle='#fff';g.font='bold 15px Helvetica';g.fillText('УКЛАДКА  ГРУЗОВАЯ',8,18,168)
    g.fillStyle='#20262a';g.font='bold 18px Helvetica';g.fillText(contents,8,46,168)
    g.font='13px Helvetica';g.fillText(place,8,63,168);g.fillText('Инв. № '+number,8,79,168)
    const r=new Random(+number.replace(/\D/g,''))
    for(let u=8;u<166;){const s=r.pick([1,1,2,3]);g.fillRect(u,85,s,24);u+=s+r.pick([1,2,2])}
  })
}

// Loudspeaker and warning lamp of the intercom, behind a pressed grille.
export function speaker(b:Build,x:number,y:number,z:number,r=.055,tint:Paint=butter){
  b.at([x,y,z],()=>{
    annulus(b,[0,0,.007],r,r*.8,.008,tint,'paint')
    b.disc([0,0,.0015],r*.82,.003,0x1b1e20,'rubber',24)
    for(const k of [.2,.42,.64])annulus(b,[0,0,.0055],r*(k+.075),r*k,.004,tint,'paint',22)
    for(let i=0;i<3;i++)b.at([0,0,.004],()=>box(b,[0,0,0],[r*1.62,.0045,.003],tint),[0,0,i*Math.PI/3])
    b.detail(()=>{for(let i=0;i<4;i++)stud(b,r*.9*Math.cos((i+.5)*TAU/4),r*.9*Math.sin((i+.5)*TAU/4),.0068,.0038)})
  })
}

function tablet(b:Build,x:number,y:number,z:number,angle:number){
  // An electronic procedures reader held by four pads of pile tape.
  b.at([x,y,z],()=>{
    for(const i of sides)for(const j of sides)velcro(b,i*.052,j*.083,.001,.03,.03)
    cover(b,[0,0,.0125],.169,.24,.0078,0xd9d9d5,'polymer',.011)
    cover(b,[0,0,.013],.166,.237,.0012,0xeeeeea,'polymer',.01)
    b.decal([0,.002,.01325],.15,.2,art('Nauka procedure page',300,400,0.75,g=>{
      g.fillStyle='#f6f6f1';g.fillRect(0,0,300,400)
      g.fillStyle='#dfe26a';g.fillRect(0,20,300,17)
      g.fillStyle='#22262a';g.font='bold 12px Helvetica'
      g.fillText('МЛМ   УРМ-В14   Включение питания',12,15,276)
      g.font='bold 12px Helvetica';g.fillText('ВНИМАНИЕ. Проверить положение тумблеров',12,33,276)
      g.font='12px Helvetica'
      const text=['1.  Тумблер КАНАЛ 1 → ОТКЛ','2.  Снять заглушку с разъёма X2','3.  Подстыковать кабель питания 27 В','     (бирка K-114, цвет белый)','4.  Тумблер КАНАЛ 1 → ВКЛ',
        '     ✓ светодиод СЕТЬ зелёный','5.  Включить ноутбук, ждать 2 мин','6.  Запустить программу «Регистратор»','7.  Доложить в ЦУП:','     «УРМ-В14 включено, параметры в норме»','',
        'При горении светодиода АВАРИЯ:','8.  Тумблер КАНАЛ 1 → ОТКЛ','9.  Отстыковать кабель, надеть заглушку','10. Записать время в бортжурнал']
      for(const [i,line] of text.entries())g.fillText(line,12,58+i*17,276)
      g.strokeStyle='#5a7f9c';g.strokeRect(12,324,276,58)
      g.font='11px Helvetica';g.fillText('Время: 14:20      Исполнитель: БИ-2',20,344,260);g.fillText('Следующий шаг: УРМ-В15, стр. 7',20,364,260)
    }))
    b.disc([0,-.1085,.0133],.0062,.0008,0xd2d2ce,'polymer',18)
    b.detail(()=>b.disc([0,.112,.0133],.0018,.0006,0x22252a,'rubber',8))
  },[0,0,angle])
}

/** Wall workstation beside the arm-mounted computer. */
export function computerPost(b:Build,w:number,h:number){
  b.fitting('Nauka computer workstation',[0,0,0],w,h,()=>{
    panel(b,0,.688,w,.7)
    panel(b,0,-.03,w,.732)
    door(b,-w*.25,-.713,w*.5,.63,'118')
    door(b,w*.25,-.713,w*.5,.63,'119',{side:-1})
    breakerBoard(b,-.272,.772,.092,.35,.31,'РШП-А1',3)
    speaker(b,.17,.86,.092)
    tag(b,.17,.755,.092,'422')
    strip(b,.3,.38,.092,.16,.026,'УРМ-В14')
    for(const [x,y] of [[.02,.98],[-.46,.98],[.46,.98]])paddle(b,x,y,.092,Math.PI/2,1,x<0)
    powerBoard(b,-.383,.134,.092,'БПС-2',2)
    tablet(b,-.17,.07,.092,.012)
    // Socket for the arm-mounted computer.
    connector(b,-.168,.226,.092,.013,true,'X21');connector(b,-.09,.226,.092,.013,false,'X22')
    // Interface unit on its own bracket, with the antenna lead looped
    // back to the switch panel.
    b.at([.012,.12,.092],()=>{
      box(b,[0,0,.004],[.1,.215,.008],alloy,'metal',.002)
      box(b,[0,0,.029],[.084,.2,.042],0x17191c,'anodized',.004)
      legend(b,[0,.072,.0505],.066,.018,'КЦН-04');legend(b,[0,.05,.0505],.066,.013,'ПИТАНИЕ  27 В','foil')
      b.detail(()=>{
        for(let i=0;i<7;i++)box(b,[.042,-.07+i*.022,.029],[.002,.013,.034],0x2a2d31,'anodized')
        for(const s of sides)stud(b,.0,s*.103,.008,.004,m.nickel)
      })
      b.rod([.025,-.1,.03],[.025,-.112,.03],.0048,0xcaa052,'metal',10)
      b.cable([[.025,-.112,.03],[.026,-.15,.036],[-.05,-.2,.03],[-.2,-.19,.026],[-.33,-.14,.03],[-.383,-.06,.045],[-.383,.08,.05],[-.383,.112,.046]],.0026,0x1b1d1f,'rubber',34,6)
    })
    softCase(b,.29,-.035,.093,.19,.2,.075,navy,['АРМ','Кабели питания','Адаптер 27 В','МЛМ  УРМ-В14'],.03)
    hank(b,.402,.16,.095,.058,0xe6e6df,5,3)
    b.cable([[.402,.103,.12],[.36,.06,.15],[.3,.09,.175],[.2,.2,.13],[.12,.32,.13],[.1,.4,.17]],.0032,0xe6e6df,'rubber',26,6)
    rail(b,-.12,-.33,.092,.52)
    for(const [x,y] of [[.26,.21],[.17,.02],[.44,-.24],[-.45,-.24]])velcro(b,x,y,.092,.042,.036)
    for(const x of [.24,.4])mount(b,x,-.3,.092)
    b.at([-.285,.3,.095],()=>scissors(b,[0,-.02,.008],Math.PI-.05))
    pen(b,[-.31,-.245,.104],0x1c4d86,.12)
    webbing(b,[-.31,-.245,.106],.03,.012,Math.PI/2,0x24272b,.006)
    headset(b,[.392,.86,.16],[.1,-.2,.12])
    b.rod([.392,.95,.092],[.392,.95,.175],.006,m.nickel,'metal',10)
    box(b,[.392,.957,.178],[.03,.026,.006],m.nickel,'metal',.002)
  })
}

function extinguisher(b:Build,x:number,y:number,z:number){
  // ОКР-1 portable extinguisher in its quick-release cradle.
  b.at([x,y,z],()=>{
    box(b,[0,-.01,-.052],[.14,.34,.008],alloy,'metal',.003)
    b.at([0,0,0],()=>{
      lathe(b,[0,0,0],[[.0,-.205],[.045,-.202],[.06,-.19],[.062,-.18],[.062,.09],[.056,.115],[.036,.137],[.024,.146],[.024,.16],[0,.16]],0xb0261d,'paint')
      lathe(b,[0,0,0],[[.03,.155],[.03,.178],[.025,.184],[.016,.186],[.016,.2],[0,.2],[0,.155]],alloy,'machined')
    },[-Math.PI/2,0,0])
    box(b,[0,.206,.008],[.026,.018,.09],0x26292b,'rubber',.005)
    box(b,[0,.23,.004],[.022,.008,.1],m.nickel,'metal',.003)
    b.rod([0,.192,-.02],[0,.192,-.05],.008,0x26292b,'rubber',12)
    b.cable([[.012,.19,.025],[.05,.18,.04],[.082,.12,.03],[.08,.0,.012],[.077,-.09,.008]],.0065,0x1f2224,'rubber',20,8)
    b.rod([.077,-.09,.008],[.077,-.16,.008],.011,0x26292b,'polymer',14)
    b.decal([0,-.02,.0626],.074,.1,art('OKR plate',148,200,0.8,g=>{
      g.fillStyle='#f2efe4';g.fillRect(0,0,148,200)
      g.fillStyle='#b3241a';g.fillRect(0,0,148,34)
      g.fillStyle='#fff';g.font='bold 25px Helvetica';g.textAlign='center';g.fillText('ОКР-1',74,26)
      g.fillStyle='#222';g.font='bold 14px Helvetica';g.fillText('ОГНЕТУШИТЕЛЬ',74,54,138)
      g.font='12px Helvetica'
      for(const [i,t] of ['1. Снять с кронштейна','2. Выдернуть чеку','3. Направить раструб','4. Нажать рычаг'].entries()){g.textAlign='left';g.fillText(t,10,76+i*18,130)}
      g.strokeStyle='#b3241a';g.lineWidth=3;g.strokeRect(2,2,144,196)
      g.textAlign='center';g.fillText('Годен до 11.2028',74,176,130)
    }))
    for(const v of [-.12,.05]){
      band(b,new Vector3(0,v-.012,0),new Vector3(0,v+.012,0),.0655,0xb9bbb6,'metal',26)
      box(b,[.05,v,.052],[.026,.03,.016],m.nickel,'metal',.003)
      b.detail(()=>b.rod([.062,v-.012,.058],[.062,v+.012,.058],.004,m.iron,'metal',8))
    }
    b.detail(()=>{b.hoop([.02,.215,.03],.011,.0014,0xd8b13a,'metal',14);b.rod([.012,.212,.03],[-.016,.212,.03],.0014,0xd8b13a,'metal',6)})
  })
}

function maskCase(b:Build,x:number,y:number,z:number,number:string){
  // Isolating breathing set: moulded lid, tear strip and carry strap.
  b.at([x,y,z],()=>{
    box(b,[0,0,.045],[.225,.29,.09],0xc65a1c,'polymer',.022)
    box(b,[0,0,.096],[.2,.262,.022],0xd06522,'polymer',.01)
    box(b,[0,.02,.107],[.16,.16,.006],0xd87030,'polymer',.0028)
    b.decal([0,.02,.1103],.13,.13,art('IPK plate',220,220,0.72,g=>{
      g.fillStyle='#f1eee2';g.fillRect(0,0,220,220);g.fillStyle='#1d2023';g.textAlign='center'
      g.font='bold 40px Helvetica';g.fillText('ИПК-1М',110,48,200)
      g.font='bold 19px Helvetica';g.fillText('ИЗОЛИРУЮЩИЙ',110,80,200);g.fillText('ПРОТИВОГАЗ',110,103,200)
      g.fillStyle='#b3241a';g.fillRect(12,116,196,4);g.fillStyle='#1d2023'
      g.font='16px Helvetica';g.fillText('Вскрыть при дыме или',110,144,200);g.fillText('токсичной атмосфере',110,164,200)
      g.font='bold 16px Helvetica';g.fillText('ТЯНУТЬ ЗА ЛЕНТУ  ↓',110,196,200)
    }))
    webbing(b,[0,-.1,.108],.17,.022,0,0xe7e4d9,.006)
    box(b,[.07,-.1,.116],[.03,.03,.004],0xb3241a,'soft',.0015)
    legend(b,[-.06,.121,.1073],.05,.014,number,'foil')
    for(const s of sides){
      box(b,[s*.115,.05,.045],[.012,.04,.05],m.nickel,'metal',.003)
      b.detail(()=>b.rod([s*.118,.03,.068],[s*.118,.07,.068],.005,m.iron,'metal',8))
    }
  })
}

/** Emergency equipment and lockers beside the hatch to Zvezda. */
export function safetyPost(b:Build,w:number,h:number){
  b.fitting('Nauka emergency equipment',[0,0,0],w,h,()=>{
    door(b,-w*.25,.785,w*.5,.51,'101')
    door(b,w*.25,.785,w*.5,.51,'102',{side:-1})
    panel(b,0,.103,w,.848)
    for(const [i,y] of [-.44,-.665,-.89].entries()){
      panel(b,0,y,w,.22,.092,i===1?butter:cream,.25)
      box(b,[0,y+.06,.0935],[w-.1,.006,.003],cream,'paint',.0012)
      for(const s of sides)paddle(b,s*.4,y+.005,.092,s>0?0:Math.PI,1,s<0)
      box(b,[0,y-.012,.094],[.17,.05,.006],0x51543f,'metal',.002)
      b.cable([[-.07,y-.004,.096],[-.066,y-.012,.112],[0,y-.018,.119],[.066,y-.012,.112],[.07,y-.004,.096]],.005,m.silver,'metal',12,8)
      tag(b,-.24,y-.06,.092,['107','108','109'][i])
      legend(b,[.24,y-.06,.0927],.17,.02,['ЗИП  СОЖ','ИНСТРУМЕНТ','КАБЕЛИ'][i],'foil')
    }
    strip(b,.16,.488,.092,.4,.034,'АВАРИЙНЫЕ СРЕДСТВА',0xc4452f)
    extinguisher(b,-.37,.12,.158)
    maskCase(b,-.12,.12,.096,'№ 1')
    maskCase(b,.136,.12,.096,'№ 2')
    box(b,[.382,.32,.097],[.17,.12,.01],0x3a3f3d,'metal',.003)
    // Smoke detector and manual alarm next to the kit.
    b.at([.382,.32,.102],()=>{
      for(const s of sides){
        lathe(b,[s*.042,0,0],[[.032,0],[.032,.018],[.028,.024],[.02,.026],[.019,.018],[0,.018],[0,0]],s<0?0xd9d8cd:0xa5281c,'polymer')
        b.disc([s*.042,0,.021],.016,.006,s<0?0x2a2e30:0xc93422,s<0?'rubber':'polymer',18)
      }
      b.detail(()=>{legend(b,[-.042,-.047,.0004],.066,.012,'ДЫМ','foil');legend(b,[.042,-.047,.0004],.066,.012,'ТРЕВОГА','red')})
    })
    b.decal([.382,.12,.0928],.15,.2,art('Nauka alarm card',330,440,0.72,g=>{
      g.fillStyle='#f4f1e4';g.fillRect(0,0,330,440)
      g.fillStyle='#b3241a';g.fillRect(0,0,330,48);g.fillStyle='#fff';g.font='bold 25px Helvetica';g.textAlign='center'
      g.fillText('ДЕЙСТВИЯ ПРИ ПОЖАРЕ',165,33,310);g.textAlign='left';g.fillStyle='#212427'
      const t=['1.  Нажать кнопку ТРЕВОГА','2.  Предупредить экипаж голосом','3.  Отключить вентиляцию модуля','4.  Надеть ИПК-1М','5.  Снять ОКР-1 с кронштейна','6.  Обесточить УРМ на щите РШП','7.  Тушить с расстояния 0,5 м','8.  Покинуть МЛМ, закрыть люк','9.  Связь с ЦУП: канал 1']
      g.font='17px Helvetica';for(const [i,s] of t.entries())g.fillText(s,16,82+i*33,300)
      g.strokeStyle='#b3241a';g.lineWidth=5;g.strokeRect(4,4,322,432)
      g.font='bold 14px Helvetica';g.fillText('МЛМ «НАУКА»   ·   ЛЮК К СМ',16,412,300)
    }))
    b.detail(()=>{
      box(b,[.382,.12,.0922],[.158,.208,.001],0xdedbd0,'polymer')
      for(const i of sides)for(const j of sides)stud(b,.382+i*.07,.12+j*.095,.0932,.004,m.nickel)
    })
    velcro(b,.45,-.05,.092);velcro(b,.33,-.06,.092,.05,.03)
    rail(b,.09,-.205,.092,.5)
    mount(b,-.45,-.2,.092)
  })
}

function dispenserBox(b:Build,x:number,y:number,z:number,name:string,tint:Paint){
  b.at([x,y,z],()=>{
    box(b,[0,0,.036],[.15,.105,.072],tint,'polymer',.008)
    box(b,[0,.0,.0725],[.09,.026,.003],0x2f3431,'rubber',.0013)
    // The next tissue stands out of the slot in a soft fold.
    for(const back of [false,true])sheet(b,10,6,(u,v)=>{const q=(u-.5)*2;return [q*(.034+.006*v)+.004*Math.sin(v*4),(back?0:.0008)-.012*v*v*q*q+.02*v**1.5+.003*Math.sin(u*11)*v,.07+.036*v+.007*Math.sin(u*7+1)*v]},0xf2f1ea,'soft',undefined,!back)
    legend(b,[0,-.036,.0725],.12,.018,name)
    webbing(b,[0,.036,.074],.156,.014,0,0x2a2e31,.003)
  })
}

// Brushes, comb, razor, tube and scissors on a pile-faced board.
function washKit(b:Build){
  box(b,[0,0,.006],[.27,.34,.012],slate,'metal',.012);box(b,[0,0,.0135],[.245,.315,.006],0x3b4650,'soft',.0025)
  const z=.024
  for(const [x,tint] of [[-.1,0x2f6fa6],[-.072,0xb8473a]] as const){
    // Toothbrush in a clear travel cap.
    b.rod([x,-.09,z],[x,.045,z],.0042,tint,'polymer',9);box(b,[x,.068,z],[.0095,.05,.005],0xe9e9e2,'polymer',.002)
    b.detail(()=>{for(let k=0;k<4;k++)box(b,[x,.053+k*.0095,z+.0068],[.008,.007,.009],k%2?0xf3f3ee:tint,'soft')})
    box(b,[x,.07,z+.003],[.016,.06,.021],0xcfe2e4,'instrumentGlass')
  }
  b.at([-.024,-.012,z],()=>{
    // Toothpaste, its foot flattened and rolled.
    const rows:XYZ[][]=[];for(const [y,w,d] of [[-.075,.021,.0015],[-.05,.0205,.006],[0,.019,.0125],[.045,.0165,.0145],[.052,.009,.009]])rows.push(Array.from({length:14},(_,k):XYZ=>{const a=-TAU*k/14;return [w*Math.cos(a),y,d*Math.sin(a)]}))
    b.loft(rows,0xecece6,'polymer');b.rod([0,.051,0],[0,.068,0],.0085,0x2c639d,'polymer',12);b.rod([-.021,-.077,0],[.021,-.077,0],.0042,0xdededa,'polymer',8)
    legend(b,[0,.005,.0133],.026,.012,'ПАСТА','blue')
  })
  b.at([.036,0,z],()=>{
    box(b,[-.008,0,0],[.012,.17,.005],0x24282b,'polymer',.002)
    b.detail(()=>{for(let k=0;k<26;k++)box(b,[.007,-.08+k*.0064,0],[.02,.0032,.0026],0x24282b,'polymer')})
  })
  b.at([.092,-.01,z],()=>{
    // Safety razor and its guard.
    b.rod([0,-.085,0],[0,.045,0],.0062,m.silver,'grip',12);b.rod([0,.045,0],[0,.058,.004],.0042,m.nickel,'metal',8)
    b.at([0,.062,.006],()=>{box(b,[0,0,0],[.042,.022,.006],0x2b3136,'polymer',.002);b.detail(()=>{for(const q of [-.0045,.0005,.0055])box(b,[0,q,.0035],[.036,.0016,.0012],m.silver,'metal')})},[-.35,0,0])
  })
  for(const y of [-.045,.028]){
    webbing(b,[0,y,z+.014],.246,.013,0,0x7b8794,.003)
    for(const x of [-.123,-.05,.008,.066,.123])box(b,[x,y,z+.004],[.006,.017,.022],0x59646f,'soft')
  }
  for(const s of sides)box(b,[s*.108,-.128,.021],[.022,.03,.012],0x3b4650,'soft',.004)
  legend(b,[0,-.128,.0168],.13,.018,'ЛИЧНЫЕ  •  БИ-1')
}

/** Washing and personal items opposite the toilet compartment. */
export function hygienePost(b:Build,w:number,h:number){
  b.fitting('Nauka hygiene station',[0,0,0],w,h,()=>{
    door(b,-w*.25,.64,w*.5,.47,'215')
    door(b,w*.25,.64,w*.5,.47,'216',{side:-1})
    // Collar where the hatch duct leaves the wall.
    annulus(b,[.372,.5,.108],.118,.082,.03,alloy,'metal');ringBolts(b,[.372,.5,.108],.1,8,.0042)
    panel(b,0,.03,w,.74)
    door(b,-w*.25,-.605,w*.5,.52,'217')
    door(b,w*.25,-.605,w*.5,.52,'218',{side:-1})
    // Everyday things under elastic loops on a padded board.
    b.at([-.35,.13,.092],()=>washKit(b))
    legend(b,[-.35,-.067,.0925],.12,.016,'НАБОР  УХОДА','foil')
    dispenserBox(b,-.105,.245,.092,'САЛФЕТКИ СУХИЕ',0xe4e4db)
    dispenserBox(b,-.105,.105,.092,'САЛФЕТКИ ВЛАЖНЫЕ',0xb9cfd6)
    // Rubber-lined toothed clips hold two towels below the rod.
    b.rod([.035,.335,.145],[.49,.335,.145],.008,m.silver,'metal',12)
    for(const x of [.035,.262,.49]){b.rod([x,.335,.092],[x,.335,.145],.007,m.nickel,'metal',10);box(b,[x,.335,.095],[.034,.034,.006],alloy,'metal',.002)}
    cloth(b,.147,.335,.142,.19,.37,0xb7d2dc,1,0x47708c)
    cloth(b,.377,.335,.142,.185,.33,0xe9e2cd,2,0xb0583a)
    for(const x of [.09,.205,.32,.434])box(b,[x,.331,.158],[.012,.032,.02],0x2f4d9a,'polymer',.003)
    // Personal kits, one per crew member, under a common elastic.
    softCase(b,-.4,-.21,.093,.165,.17,.06,0x7f2f2b,['ЛИЧНАЯ ГИГИЕНА','КЭ-1'],.02)
    softCase(b,-.215,-.215,.093,.165,.16,.055,navy,['ЛИЧНАЯ ГИГИЕНА','БИ-1'],-.03)
    softCase(b,-.032,-.212,.093,.165,.165,.058,olive,['ЛИЧНАЯ ГИГИЕНА','БИ-2'],.015)
    webbing(b,[-.216,-.245,.158],.56,.024,.004,0x2a2e31,.004)
    for(const x of [-.5,.07])box(b,[x,-.245,.12],[.022,.034,.06],m.nickel,'metal',.004)
    // Bulb water dispenser with a clamped nozzle.
    b.at([.3,-.2,.1],()=>{
      lathe(b,[0,0,.035],[[.034,-.03],[.037,-.024],[.037,.036],[.03,.05],[.016,.056],[.014,.07],[0,.07],[0,-.03]],0xcbd9de,'polymer')
      b.cable([[0,0,.104],[.03,.03,.12],[.09,.02,.09],[.13,-.02,.05],[.14,-.05,.0]],.0055,0xdfe4e4,'rubber',18,8)
      connector(b,.14,-.05,-.008,.013,true,'ВОДА')
    })
    strip(b,.31,-.29,.092,.27,.03,'САНИТАРНАЯ ЗОНА')
    velcro(b,.47,-.11,.092);velcro(b,.2,-.09,.092,.05,.034)
    for(const x of [-.5,.5])paddle(b,x,-.325,.092,Math.PI/2,1,x>0)
    hank(b,.47,-.23,.092,.036,0x34373a,3,8)
  })
}

const kits=[
  ['АПТЕЧКА','первая помощь'],['ПЕРЕВЯЗКА','бинты, пластырь'],['СТОМАТОЛОГИЯ','набор 3А'],['ОФТАЛЬМОЛОГИЯ','набор 5'],
  ['КАРДИОКАССЕТА','электроды'],['ТЕНЗОПЛЮС','манжета, насос'],['ТЕРМОМЕТРЫ','6 шт.'],['ШПРИЦ-ТЮБИКИ','до 03.2028'],
  ['ПРОБИРКИ','Плазма-03'],['САЛИВЕТТЫ','слюна, 40 шт.'],['ПЕРЧАТКИ','размер 8–9'],['ОТХОДЫ','иглы, тампоны'],
]
/** Twelve labelled drawers of medical and sampling supplies. */
export function medicalPost(b:Build,w:number,h:number){
  b.fitting('Nauka medical drawers',[0,0,0],w,h,()=>{
    panel(b,0,.735,w,.29)
    door(b,0,-.68,w,.37,'224')
    cover(b,[0,.045,.062],w-.01,1.06,.03,primer,'metal',.005)
    for(const [i,kit] of kits.entries()){
      const col=i%3,row=Math.floor(i/3),x=(col-1)*.345,y=.441-row*.264
      const open=i===7?.034:0
      const tint=row===2?butter:cream
      b.at([x,y,.086+open],()=>{
        if(open)box(b,[0,0,-.03],[.31,.22,.06],alloy,'metal')
        cover(b,[0,0,.006],.336,.255,.022,tint,'paint',.008)
        box(b,[0,.096,.0075],[.3,.006,.003],tint,'paint',.0012)
        // Label in a slotted holder, spring button and folding pull.
        box(b,[-.02,.05,.0072],[.21,.058,.003],alloy,'metal',.0013)
        b.decal([-.02,.05,.0089],.2,.05,art('Medical '+i,320,80,0.62,g=>{
          g.fillStyle=i===0?'#fff':'#f4f2e6';g.fillRect(0,0,320,80)
          if(i===0||i===1){g.fillStyle='#c32a1d';g.fillRect(272,14,16,52);g.fillRect(254,32,52,16)}
          g.fillStyle='#1c2023';g.font='bold 30px Helvetica';g.fillText(kit[0],10,34,i<2?236:300)
          g.font='21px Helvetica';g.fillText(kit[1],10,64,220)
        }))
        box(b,[.125,.05,.009],[.034,.034,.006],0x3d423e,'polymer',.003)
        b.disc([.125,.05,.0125],.01,.004,m.silver,'metal',14)
        b.at([0,-.045,.007],()=>{
          for(const s of sides)box(b,[s*.066,0,.006],[.018,.026,.012],m.nickel,'metal',.003)
          b.cable([[-.066,0,.01],[-.062,-.02,.016],[0,-.026,.019],[.062,-.02,.016],[.066,0,.01]],.0046,m.silver,'metal',8,6)
        })
        tag(b,-.1,-.092,.006,'2'+(31+i),{w:.05})
        b.detail(()=>{for(const p of sides)for(const q of sides)stud(b,p*.156,q*.115,.006,.0044)})
      })
    }
    // Overhead panel: oxygen meter clip, intercom and a stowed chart.
    speaker(b,-.41,.735,.092,.062)
    b.at([-.17,.735,.092],()=>{
      cover(b,[0,0,.03],.2,.13,.03,slate,'metal',.01)
      box(b,[-.035,.012,.0305],[.1,.06,.003],0x1d2326,'rubber',.0013)
      b.decal([-.035,.012,.0323],.09,.05,tile('Gas analyser',180,100,g=>{
        g.fillStyle='#8fa08d';g.fillRect(0,0,180,100);g.fillStyle='#1c231f'
        g.font='bold 33px Courier';g.fillText('O2 21.4%',8,38,164);g.fillText('CO2 0.31',8,78,164)
      }))
      for(let i=0;i<3;i++)b.disc([.058,.035-i*.034,.034],.0095,.007,[0x3f6a48,0xd9d6c8,0xb23a28][i],'polymer',14)
      legend(b,[-.03,-.046,.0306],.12,.015,'ГАЗОАНАЛИЗАТОР','foil')
      connector(b,.07,-.09,0,.01,true)
      b.cable([[.07,-.09,.036],[.085,-.1,.055],[.1,-.06,.05],[.094,-.03,.03]],.0035,0x1d1f21,'rubber',12,6)
    })
    strip(b,.26,.78,.092,.4,.036,'МЕДИЦИНСКИЕ УКЛАДКИ')
    mount(b,.1,.655,.092);mount(b,.43,.655,.092);velcro(b,.26,.66,.092,.06,.034)
  })
}
