import {Build,TAU,type Paint,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {rocker} from './controls'
import {digits} from './digits'
import {cover,metal as m,vent} from './mechanical'
import {annulus,turned} from './rings'
import {sheet} from './flexible'
import {blank,write} from './lettering'
import {bakelite,connector,dacron,fuses,guard,handwheel,lamps,lead,lever,manometer,number,pin,plate,pouch,strap,tag} from './minilab'

// Spacewalk hardware of the Poisk airlock: the panels that serve the
// Orlan suits, the depressurisation controls and the hatch placards.
const pair=[-1,1]
const cast=0x8b9ea6

// Large quick disconnect for the suit hose. The coloured collar tells
// supply from return.
export function coupling(b:Build,at:XYZ,r:number,ring:Paint,open=true){
  b.at(at,()=>{
    turned(b,[0,0,0],[[r*1.5,0],[r*1.5,.006],[r*1.12,.008],[r*1.12,.03],[r*.98,.034],[r*.72,.034],[r*.68,.014],[0,.014],[0,0]],m.silver,'metal',16)
    b.disc([0,0,.018],r*1.17,.007,ring,'paint',14)
    b.detail(()=>{
      for(let i=0;i<3;i++){const a=TAU*(i+.25)/3;b.box([r*1.2*Math.cos(a),r*1.2*Math.sin(a),.026],[.007,.007,.008],m.tungsten,'metal')}
      if(open)b.disc([0,0,.02],r*.3,.012,m.nickel,'metal',9)
    })
  })
}

// Suit to station interface. It feeds oxygen, water and power to one suit.
export function interfaceUnit(b:Build,id:number){
  const w=.54,h=.31
  b.box([0,0,.012],[w,h,.1],cast,'paint',.012)
  cover(b,[0,0,.066],w-.03,h-.03,.006,0xaebbc0,'paint',.01)
  b.detail(()=>{
    for(const s of pair)for(const k of pair)pin(b,s*(w/2-.03),k*(h/2-.03),.066,.006)
    tag(b,[-.145,.119,.0666],.14,.026,'БСС-'+id,'#dfe0da')
    tag(b,[.1,.121,.0666],.27,.017,'СОПРЯЖЕНИЕ СКАФАНДРА С БОРТОМ','#aebbc0','#15191b')
  })
  manometer(b,[-.2,.045,.066],.042,.62,{unit:'МПа',top:25,name:'КИСЛОРОД',low:.2})
  manometer(b,[-.1,.045,.066],.034,.44,{unit:'кПа',top:100,name:'ВОДА'})
  handwheel(b,[.01,.04,.066],.036,'О₂',.2,0x2c6b9c)
  for(const s of pair)b.rod([.13+s*.068,-.0,.07],[.13+s*.068,.078,.07],.0028,m.silver,'metal',6)
  b.box([.155,.04,.0685],[.17,.09,.005],0x2d3538,'metal')
  for(let i=0;i<5;i++)rocker(b,[.09+i*.0325,.045,.071],.025,.032,i!==3,i===4?0xb8432c:0xd5d3c6,true)
  b.detail(()=>{for(let i=0;i<5;i++)tag(b,[.09+i*.0325,.0145,.0714],.031,.009,['НАС 1','НАС 2','СВЯЗЬ','ТМ','27 В'][i],'#2d3538','#e4e4da')})
  const names=['О₂ БОРТ','ВОДА ВХ','ВОДА ВЫХ'],colors=[0xe6e4da,0x2c66a6,0xb03a2c]
  const ports=colors.map((color,i)=>{
    const x=-.195+i*.096
    coupling(b,[x,-.077,.066],.0235,color,false)
    b.detail(()=>tag(b,[-.195+i*.096,-.127,.0666],.075,.0115,names[i],'#aebbc0','#15191b'))
    return {at:b.point([x,-.077,.1]),color}
  })
  connector(b,[.1,-.075,.066],.0195,'mated')
  ports.push({at:b.point([.1,-.075,.11]),color:m.gun})
  connector(b,[.165,-.075,.066],.0165,'green')
  lamps(b,[.225,-.07,.066],.05,['ГОТОВ'],1)
  b.detail(()=>{
    tag(b,[.1,-.127,.0666],.06,.0115,'ТМ / СВ','#aebbc0','#15191b')
    tag(b,[.165,-.127,.0666],.052,.0115,'РЕЗЕРВ','#aebbc0','#15191b')
  })
  return ports
}

// Airlock control panel. Both gauges are read together while the module
// is pumped down, and the valve switches stay under red guards.
export function exitPanel(b:Build){
  const w=.6,h=.54,z=.014
  b.box([0,0,0],[w,h,.028],0x9aa9ae,'paint',.008)
  cover(b,[0,.226,z+.004],w-.03,.05,.004,0x2c3336,'metal',.004)
  for(const s of pair){
    manometer(b,[s*.205,.115,z],.07,s<0?.745:1,s<0?
      {unit:'мм рт.ст.',top:1000,name:'ОТСЕК',low:.3}:{unit:'мм рт.ст.',top:20,name:'ВАКУУМ',red:.75},0x33393c)
  }
  b.box([0,.125,z+.005],[.17,.075,.01],0x23292b,'polymer')
  digits(b,[0,.13,z+.009],.13,.05,'745',0xff5a2e)
  lamps(b,[0,.066,z],.05,['БОРТ','РАВН','ВАК'],0b001)
  // Guarded valve switches
  for(let i=0;i<4;i++){
    const x=-.2+i*.133
    b.box([x,-.055,z+.002],[.112,.1,.004],0x2c3336,'metal')
    lever(b,x-.026,-.06,z+.004,i!==2)
    b.box([x+.022,-.043,z+.013],[.036,.052,.02],i<2?0xb8341f:0xd0a22f,'paint',.004)
    b.rod([x+.004,-.016,z+.006],[x+.04,-.016,z+.006],.004,m.nickel,'metal',8)
    b.detail(()=>{
      b.box([x+.022,-.066,z+.0235],[.03,.005,.006],i<2?0x8e2616:0xa27c1e,'paint')
      tag(b,[x,-.0915,z+.0044],.1,.0135,['КСД ОТКР','КСД ЗАКР','КЛАПАН РД','ВЕНТИЛ'][i],'#2c3336','#e9e8de')
      tag(b,[x-.026,-.033,z+.0044],.03,.0095,'ВКЛ','#2c3336','#e9e8de')
    })
  }
  for(let i=0;i<7;i++)rocker(b,[-.225+i*.075,-.158,z],.042,.045,i%4!==2,i===6?0xb7472f:0xdcd8c9,true)
  b.detail(()=>{
    tag(b,[-.1,.226,z+.0044],.34,.024,'ПУЛЬТ ОБЕСПЕЧЕНИЯ ВЫХОДА','#2c3336','#efeee4')
    tag(b,[.215,.226,z+.0044],.1,.022,'ПОВ','#2c3336','#efeee4')
    for(let i=0;i<7;i++)tag(b,[-.225+i*.075,-.194,z+.0004],.066,.0125,['СВЕТ 1','СВЕТ 2','СВЯЗЬ','ЛЮК 1','ЛЮК 2','ОБОГР','АВАРИЯ'][i],'#9aa9ae','#14181a')
    tag(b,[-.12,-.234,z+.0004],.28,.0155,'МИМ2  ПОИСК  •  ШЛЮЗОВАНИЕ','#9aa9ae','#14181a')
    for(const s of pair)for(const k of pair)pin(b,s*(w/2-.014),k*(h/2-.014),z,.006)
    b.box([.17,-.237,z+.001],[.19,.026,.002],0xeae7d8,'soft')
    tag(b,[.17,-.237,z+.0024],.18,.018,'ЛЮКИ ПРОВЕРЕНЫ','#ebe9dc','#27509a')
  })
}

// Yellow pressurant sphere in a strapped cradle.
export function tank(b:Build,R:number){
  const yellow=0xd9940f
  b.at([0,0,R+.018],()=>{
    const rows:XYZ[][]=[]
    for(let j=0;j<=14;j++){
      const t=(j/14-.5)*Math.PI*.995
      rows.push(Array.from({length:32},(_,i):XYZ=>[R*Math.cos(t)*Math.cos(TAU*i/32),R*Math.sin(t),R*Math.cos(t)*Math.sin(TAU*i/32)]))
    }
    b.loft(rows.reverse(),yellow,'paint')
    for(const s of pair)b.at([s*.062,0,0],()=>annulus(b,[0,0,.013],Math.sqrt(R*R-.06**2)+.0035,Math.sqrt(R*R-.075**2)-.004,.026,0x55534c,'metal',36),[0,Math.PI/2,0])
    b.rod([0,R-.006,0],[0,R+.026,0],.022,m.silver,'metal',12)
    b.rod([0,R+.02,0],[0,R+.045,0],.014,m.nickel,'metal',8)
    b.rod([0,R+.034,0],[.034,R+.034,0],.0075,m.silver,'metal',8)
    b.detail(()=>{
      for(const [u,v,c] of [[-.18,.2,0x1a1a19],[.28,-.32,0xe5dcc4]] as [number,number,Paint][]){
        b.at([R*1.002*Math.sin(u)*Math.cos(v),R*1.002*Math.sin(v),R*1.002*Math.cos(u)*Math.cos(v)],()=>b.box([0,0,0],[.036,.036,.0014],c,'soft'),[-v,u,0])
      }
    })
  })
  b.box([0,-R*.62,R*.169],[.2,.05,R*1.12],plate,'metal',.006)
  b.box([0,R*.66,R*.035],[.2,.045,R*1.13],plate,'metal',.006)
}

// Ion fan experiment in its black case, with louvres over the duct.
export function veterok(b:Build){
  b.box([0,0,.055],[.33,.105,.11],0x1b1d1f,'paint',.004)
  cover(b,[0,0,.1135],.345,.118,.006,0x222527,'metal',.004)
  b.box([-.07,-.006,.1125],[.155,.058,.004],0x0b0c0d,'rubber')
  for(let i=0;i<5;i++)b.at([-.07,-.028+i*.011,.1135],()=>b.box([0,0,0],[.152,.0018,.012],0x8a7446,'metal'),[.35,0,0])
  b.detail(()=>{
    for(let i=0;i<8;i++)b.box([-.136+i*.019,-.006,.1165],[.0012,.056,.0015],0xa08a58,'metal')
    tag(b,[-.07,.0445,.114],.11,.013,'ВЕТЕРОК-ВОВ-1','#222527','#e7e6dd')
    for(let i=0;i<4;i++){
      lever(b,.045+i*.03,.022,.1135);b.disc([.045+i*.03,-.018,.116],.0062,.006,m.silver,'metal',9)
      tag(b,[.045+i*.03,-.0365,.114],.028,.0085,['ПИТ','ВЕНТ','ИОН+','ИОН−'][i],'#222527','#e7e6dd')
      tag(b,[.045+i*.03,.042,.114],.02,.0085,'ВКЛ','#222527','#e7e6dd')
    }
    for(const s of pair)for(const k of pair)pin(b,s*.164,k*.049,.1135,.0042)
  })
}

// Electrical side console: fuse and distribution blocks with a wire
// guard over the switches.
export function powerSide(b:Build){
  fuses(b,[-.12,.2,0],.18,.25,'БПП-36  ПРЕДОХРАНИТЕЛИ',3)
  fuses(b,[.115,.215,0],.17,.17,'РБС-10/3',2,'jack')
  number(b,.115,.095,0,'403',12,.1)
  for(let i=0;i<2;i++)fuses(b,[-.0,-.015-i*.14,0],.42,.105,i?'СВЕТ  •  НАГРЕВ':'ПИТАНИЕ  СИСТЕМ',i*3+1,'switch')
  guard(b,[0,-.085,0],.4,.27,.062,8)
  lead(b,[.0854,.2237,.0195],[.1446,.1763,.0195],[[.075,.2,.1],[.09,.14,.11],[.14,.13,.1]],.0042,dacron,18)
}
// Instrument side console: a system display, valves and test sockets.
export function valveSide(b:Build){
  b.box([0,.21,.018],[.42,.21,.036],0xa9bbb6,'paint',.006)
  b.box([.0,.216,.0375],[.27,.15,.006],0x101314,'polymer')
  b.quad([-.128,.147,.0412],[.128,.147,.0412],[.128,.285,.0412],[-.128,.285,.0412],0x7d8b90,'instrumentGlass')
  b.detail(()=>{
    for(let i=0;i<6;i++){
      b.disc([-.175,.285-i*.028,.039],.0085,.006,m.ceramic,'polymer',9)
      tag(b,[-.155,.285-i*.028,.0364],.012,.011,String(i),'#a9bbb6','#15191a')
      b.disc([-.1+i*.04,.124,.039],.0075,.006,m.ceramic,'polymer',9)
    }
    for(let i=0;i<4;i++)b.disc([.172,.27-i*.035,.039],.0085,.006,i?m.ceramic:0xc04a30,'polymer',9)
    for(const s of pair)for(const k of pair)pin(b,s*.2,.21+k*.094,.036,.005)
  })
  handwheel(b,[-.135,.005,0],.05,'ВД СО-ТК',.2)
  handwheel(b,[.02,.005,0],.05,'НАДДУВ',.55)
  for(let i=0;i<5;i++)connector(b,[.155,.065-i*.045,0],.0165,(['open','green','mated','mated','steel'] as const)[i])
  b.detail(()=>{for(let i=0;i<5;i++)tag(b,[.196,.065-i*.045,.0006],.032,.013,'24'+i+'ГК','#17191a','#e8e6da')})
  b.box([-.06,-.165,.016],[.29,.125,.032],0x1d2023,'polymer',.005)
  b.detail(()=>{
    tag(b,[-.06,-.117,.0326],.12,.0145,'БС6-95','#1d2023','#dcdad0')
    for(let i=0;i<5;i++)for(let j=0;j<2;j++){
      b.box([-.17+i*.055,-.15-j*.034,.0345],[.04,.024,.007],j?0xe9e7df:i<2?0xd0a43a:i===2?0x9ab53e:0xe9e7df,'polymer',.002)
      tag(b,[-.17+i*.055,-.15-j*.034,.0384],.032,.011,j?'К'+(i+1):['ПИТ','КОНТ','НОРМ','СБР','ТЕСТ'][i],j?'#e9e7df':i<2?'#d0a43a':i===2?'#9ab53e':'#e9e7df','#1b1d1e')
    }
  })
  lead(b,[.155,-.025,0],[.155,-.07,0],[[.17,-.06,.1],[.215,-.12,.11],[.2,-.15,.09],[.16,-.12,.08]],.0042,dacron,20)
}

// Two shelves of electronics under the suit panel on the lab side.
export function scienceRack(b:Build){
  const w=.6,h=.37,d=.2
  for(const s of pair){
    b.box([s*(w/2-.011),0,d/2-.02],[.022,h,d+.04],m.aluminum,'metal')
    for(const y of [-h/2+.01,h/2-.01,-.02])b.box([0,y,d/2-.02],[w-.044,.013,d+.03],m.aluminum,'metal')
    b.detail(()=>{for(let i=0;i<7;i++)b.disc([s*(w/2-.011),(i-3)*.05,d+.001],.0042,.002,0x25282a,'metal',7)})
  }
  b.box([0,0,-.03],[w,h,.012],0x5d6466,'metal')
  b.at([-.09,.0445,d-.115],()=>veterok(b))
  // Spare slot over the fan unit, closed by a vented blank
  cover(b,[-.09,.136,d-.002],.345,.057,.1,0x3a4043,'metal',.004)
  vent(b,[-.03,.136,d-.0015],.16,.03,true)
  b.detail(()=>{
    tag(b,[-.19,.136,d-.0014],.075,.013,'РЕЗЕРВ','#3a4043','#e2e1d6')
    for(const s of pair)pin(b,-.09+s*.163,.136,d-.002,.0045)
  })
  // Plasma monitor with a perforated cover
  b.box([.185,.0775,d-.06],[.17,.182,.11],0xc4c1ae,'metal',.004)
  b.detail(()=>{
    for(let i=0;i<9;i++)for(let j=0;j<6;j++)b.disc([.118+i*.0165+(j&1)*.008,.05+j*.015,d-.0045],.0046,.0014,0x2b2d2c,'metal',6)
    tag(b,[.185,.026,d-.0045],.13,.016,'ОБСТАНОВКА','#d9d8cc')
  })
  // Lower shelf: recorder, supply and their patch leads
  b.box([-.16,-.1,d-.09],[.24,.145,.17],0x7f8f95,'paint',.006)
  b.box([-.19,-.082,d-.003],[.14,.07,.006],0x12171a,'polymer')
  b.box([-.19,-.082,d+.0005],[.122,.052,.0014],0x4d6b38,'polymer')
  b.box([.13,-.1,d-.09],[.27,.145,.17],0x2a2e31,'metal',.005)
  vent(b,[.075,-.1,d-.004],.12,.1,true)
  for(let i=0;i<4;i++)connector(b,[.17+(i&1)*.052,-.075-(i>>1)*.052,d-.005],.0155,(['mated','open','green','mated'] as const)[i])
  connector(b,[-.075,-.075,d-.005],.0155,'mated');connector(b,[-.075,-.13,d-.005],.013,'open')
  b.detail(()=>{
    tag(b,[-.19,-.082,d+.0014],.108,.024,'РЕГ 03:41  27,6','#4d6b38','#101a0d')
    tag(b,[-.16,-.15,d-.0045],.15,.017,'БЛОК РЕГИСТРАЦИИ','#7f8f95','#111517')
    for(let i=0;i<4;i++)lever(b,-.245+i*.03,-.128,d-.005,i!==2)
  })
  lead(b,[-.075,-.075,d-.005],[.17,-.075,d-.005],[[-.05,-.1,d+.07],[.02,-.16,d+.08],[.12,-.15,d+.08]],.0045,dacron,22)
  lead(b,[.222,-.127,d-.005],[.185,.05,d-.005],[[.26,-.1,d+.06],[.285,-.03,d+.05],[.24,.02,d+.07]],.004,0x5b6a74,20)
  b.at([-w/2,0,d*.5],()=>strap(b,[0,-.15,0],[0,.15,0],.02),[0,-Math.PI/2,0])
  // Feet that carry the rack off the curved wall
  for(const s of pair)for(const y of [-.14,.14]){
    const depth=y<0?.046:.074
    b.box([s*(w/2-.03),y,-.027-depth/2],[.05,.045,depth],m.aluminum,'metal')
  }
}

const steps={
  open:['1. Давление в отсеке','    не более 15 мм рт.ст.','2. Снять фиксатор рукоятки','3. Рукоятку — в РАБОЧЕЕ','    ПОЛОЖЕНИЕ','4. Повернуть вал привода',
    '    в сторону ОТКР до упора','5. Потянуть крышку на себя','6. Закрепить крышку','    на защёлке','7. Установить ограждение'],
  close:['1. Снять ограждение','2. Осмотреть уплотнение','    и зеркало люка','3. Прижать крышку к раме','4. Повернуть вал привода',
    '    в сторону ЗАКР до упора','5. Рукоятку — в исходное','    положение','6. Поставить фиксатор','7. Проверить герметичность','    по мановакуумметру'],
}
// Laminated procedure on the hatch, held by corner tapes.
export function procedure(b:Build,at:XYZ,angle:number,open:boolean){
  b.at(at,()=>{
    const paper=0xe6cf2e,z=.0016
    b.box([0,0,.0008],[.128,.166,.0016],paper,'polymer')
    b.detail(()=>{
      blank(b,[0,.067,z+.0003],.121,.022,0xffffff,'light')
      write(b,'ВНИМАНИЕ',(x,y)=>[x,y+.0722,z+.0006],.11,.0062,0xffffff,'light')
      write(b,open?'ОТКРЫТИЕ ЛЮКА':'ЗАКРЫТИЕ ЛЮКА',(x,y)=>[x,y+.0632,z+.0006],.11,.0062,0xffffff,'light')
      for(const [i,line] of steps[open?'open':'close'].entries())
        write(b,line,(x,y)=>[x+.003,y+.0475-i*.0118,z+.0003],.116,.0062,paper,'dark',true)
      for(const s of pair)for(const k of pair)b.at([s*.061,k*.079,.0026],()=>b.box([0,0,0],[.022,.009,.0007],0xe9e4cc,'soft'),[0,0,s*k*-.75])
    })
  },[0,0,angle])
}

// Slatted return-air floor grille
export function floorGrille(b:Build,at:XYZ,w:number,h:number){
  b.at(at,()=>{
    cover(b,[0,0,.012],w,h,.012,bakelite,'polymer',.012)
    b.box([0,0,.0125],[w-.05,h-.05,.004],m.black,'rubber')
    const n=Math.round((h-.05)/.031)
    for(let i=0;i<n;i++)b.at([0,(i-(n-1)/2)*.031,.0165],()=>b.box([0,0,0],[w-.052,.0185,.004],0xb07a5c,'polymer'),[.3,0,0])
    b.detail(()=>{for(const s of pair)for(const k of pair)pin(b,s*(w/2-.012),k*(h/2-.012),.012,.005)})
  })
}

// Stores for the suits, kept on the lining by the two end hatches.
export function dome(b:Build){
  b.detail(()=>{
    turned(b,[0,0,0],[[.031,0],[.029,.005],[.022,.0115],[.012,.0155],[.0045,.0165],[.004,.012],[0,.012],[0,0]],0x7a4a30,'metal',20)
    b.disc([0,0,.0125],.0042,.001,m.black,'rubber',8)
  })
}
export function medicalKit(b:Build){
  cover(b,[0,0,0],.29,.29,.03,plate,'metal',.014)
  pouch(b,[0,0,0],[.2,.26,.06],0x23559b,131,'УКЛАДКА МЕДИЦИНСКАЯ')
  b.detail(()=>{
    b.disc([0,-.008,.0655],.025,.0022,0xf0efe9,'soft',24)
    for(const [w,h] of [[.034,.011],[.011,.034]])b.box([0,-.008,.0672],[w,h,.0014],0xc22f2a,'soft')
  })
  for(const v of pair)strap(b,[-.135,v*.098,0],[.135,v*.098,0],.018,dacron,.07)
}
export function flightBook(b:Build){
  const w=.19,h=.25
  cover(b,[0,0,.002],.27,.28,.03,plate,'metal',.014)
  b.box([0,0,.004],[w,h,.004],0x24496f,'polymer',.0015)
  b.box([.004,0,.0165],[w-.02,h-.014,.021],0xe9e6da,'soft')
  b.box([0,0,.029],[w,h,.004],0x24496f,'polymer',.0015)
  b.box([-w/2+.002,0,.0165],[.006,h,.027],0x1e3d5d,'polymer',.002)
  b.detail(()=>{
    for(let i=0;i<6;i++)b.box([w/2-.0055,h*.4-i*.028,.0165],[.011,.02,.0012+.003*(i%3)],[0xd8b13c,0xb9402f,0x4a8a57][i%3],'soft')
    b.box([.008,.045,.0313],[.14,.075,.0008],0xf2f0e7,'soft')
    write(b,'БОРТОВАЯ',(x,y)=>[x+.008,y+.062,.032],.12,.0115,0xf2f0e7)
    write(b,'ДОКУМЕНТАЦИЯ',(x,y)=>[x+.008,y+.045,.032],.12,.0115,0xf2f0e7)
    write(b,'ВКД  •  ПОИСК',(x,y)=>[x+.008,y+.026,.032],.12,.0095,0xf2f0e7)
    for(let i=0;i<5;i++)b.box([-w/2+.012,h*.36-i*h*.18,.0318],[.012,.004,.0014],m.silver,'metal')
  })
  strap(b,[-.125,-.045,0],[.125,-.045,0],.018,0xb8702e,.036)
  strap(b,[-.125,-.09,0],[.125,-.09,0],.018,0xb8702e,.036)
}
// Lithium hydroxide cartridge that scrubs the suit's air.
export function absorber(b:Build){
  const r=.066,l=.27
  b.at([0,0,r+.022],()=>{
    b.rod([-l/2,0,0],[l/2,0,0],r,0xb9bdb9,'metal',28)
    for(const s of pair){
      b.rod([s*(l/2-.013),0,0],[s*(l/2+.004),0,0],r+.004,m.aluminum,'metal',28)
      b.rod([s*l/2,0,0],[s*(l/2+.014),0,0],r*.5,0x2d3133,'polymer',18)
    }
    b.detail(()=>{
      for(const s of pair)for(let i=0;i<9;i++){
        const a=TAU*i/9;b.rod([s*l/2,r*.76*Math.cos(a),r*.76*Math.sin(a)],[s*(l/2+.0055),r*.76*Math.cos(a),r*.76*Math.sin(a)],.0055,0x23282a,'rubber',7)
      }
      // One continuous label with a real paper edge. End its facets
      // on the barrel's own seams so the type cannot cut into a ridge.
      const card=tile('LP-9 cartridge',272,156,g=>{
        g.fillStyle='#f0eee4';g.fillRect(0,0,272,156)
        g.fillStyle='#191b1d';g.textAlign='center';g.font='bold 25px Helvetica'
        g.fillText('ПАТРОН  ЛП-9',136,48,244)
        g.font='bold 16px Helvetica'
        g.fillText('ДЛЯ СКАФАНДРА ОРЛАН',136,88,244)
        g.fillText('ГОДЕН ДО 09.27',136,121,244)
      })
      const at=(u:number,v:number,lift:number):XYZ=>{
        const a=(v-.5)*6*TAU/28
        return [(u-.5)*.13,(r+lift)*Math.sin(a),(r+lift)*Math.cos(a)]
      }
      sheet(b,1,6,(u,v)=>at(u,v,.00095),0xffffff,'print',card)
      for(const s of [0,1]){
        sheet(b,1,6,(u,v)=>at(s,v,.00115*u-.0002),0xd3d0bf,'soft',undefined,!!s)
        sheet(b,1,1,(u,v)=>at(u,s,.00115*v-.0002),0xd3d0bf,'soft',undefined,!s)
      }
    })
  })
  for(const s of pair){
    b.box([s*.098,0,.004],[.03,.13,.056],m.aluminum,'metal',.003)
    const band=(k:number)=>Array.from({length:28},(_,i):XYZ=>{const a=TAU*i/28;return [s*.098+k*.012,(r+.0022)*Math.sin(a),r+.022+(r+.0022)*Math.cos(a)]})
    b.loft(s>0?[band(-1),band(1)].reverse():[band(-1),band(1)].reverse(),0xb8702e,'soft')
    b.detail(()=>b.box([s*.098,-.03,r*1.95],[.03,.03,.008],m.nickel,'metal',.002))
  }
}
// Rechargeable silver-zinc battery of the Orlan backpack.
export function battery(b:Build){
  b.box([0,0,.052],[.28,.125,.1],0xaeb4b2,'metal',.007)
  b.box([0,0,.053],[.286,.03,.104],0x7e8686,'metal',.003)
  b.cable([[-.07,.0,.104],[-.066,0,.13],[-.04,0,.14],[.04,0,.14],[.066,0,.13],[.07,0,.104]],.006,m.black,'rubber',16,7)
  connector(b,[.112,.036,.102],.0135,'steel')
  b.detail(()=>{
    b.box([-.03,.0405,.1026],[.16,.03,.001],0xf0eee4,'soft')
    write(b,'БЛОК 825М3',(x,y)=>[x-.03,y+.0405,.1035],.14,.0165,0xf0eee4)
    tag(b,[-.03,-.04,.1025],.16,.018,'ЗАРЯЖЕН  28 В','#dfe3d2')
    for(const s of pair)for(const k of pair)pin(b,s*.128,k*.05,.102,.0045)
  })
  for(const s of pair)b.box([s*.1,0,-.008],[.035,.15,.046],m.aluminum,'metal',.003)
  for(const s of pair)strap(b,[s*.1,-.092,-.002],[s*.1,.092,-.002],.018,dacron,.11)
}
