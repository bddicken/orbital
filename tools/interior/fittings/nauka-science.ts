import {Build,Random,TAU,type Paint,type XYZ} from '../mesh'
import {led,metal as m,screw,vent} from './mechanical'
import {digits} from './digits'
import {rim} from './shell'
import {hole,sheet as plate,stamp} from './punch'
import {cuff} from './bench-sleeve'
import {selector,toggle} from './ports'
import {airHose,alloy,annulus,art,box,breakerBoard,connector,cover,cream,dial,door,flexHose,lathe,legend,mount,paddle,panel,primer,rail,rib,ringBolts,slate,strip,stud,studRow,tag,velcro,warning,webbing} from './nauka-panels'

const sides=[-1,1]
const steel=0xb6b8b3,shade=0x8d918c,glaze=0xb9dcd6

// Snap-on toggle clamp that pulls a gasketed frame closed.
function overCentre(b:Build,x:number,y:number,z:number,angle=0){
  b.at([x,y,z],()=>{
    box(b,[0,-.014,.004],[.024,.03,.008],m.nickel,'metal',.002)
    box(b,[0,.021,.004],[.02,.014,.008],m.nickel,'metal',.002)
    b.at([0,-.012,.011],()=>box(b,[0,0,0],[.016,.04,.0045],m.silver,'metal',.0018),[.12,0,0])
    for(const s of sides)b.rod([s*.0072,-.004,.011],[s*.0072,.024,.0105],.0014,m.silver,'metal',6)
    b.rod([-.009,.024,.0105],[.009,.024,.0105],.0017,m.silver,'metal',6)
  },[0,0,angle])
}

function tube(b:Build,x:number,y:number,z:number,h:number,r:number,liquid:Paint,cap:Paint,level:number){
  b.at([x,y,z],()=>{
    lathe(b,[0,0,0],[[0,0],[r*.6,.002],[r*.93,r*.8],[r*.93,h*level],[0,h*level]],liquid,'polymer')
    lathe(b,[0,0,0],[[r,r*.7],[r,h],[r*.93,h],[r*.93,r*.7]],0xd4e6e2,'instrumentGlass')
    b.disc([0,0,h+.004],r*1.22,.017,cap,'polymer',12)
    b.detail(()=>{for(let i=0;i<8;i++){const a=TAU*i/8;b.disc([r*1.2*Math.cos(a),r*1.2*Math.sin(a),h+.004],.0011,.015,cap,'polymer',4)}})
  },[-Math.PI/2,0,0])
}

/** Sealed chamber with two gloves, a sample lock and its air plant. */
export function labGlovebox(b:Build,w:number,h:number){
  const top=.505,foot=-.335,front=.33,hw=w*.462
  b.fitting('Nauka glovebox',[0,0,0],w,h,()=>{
    door(b,-w*.25,-.85,w*.5,.38,'141');door(b,w*.25,-.85,w*.5,.38,'142',{side:-1})
    panel(b,0,.82,w,.43)
    box(b,[0,-.02,.045],[w-.01,1.29,.03],primer,'metal',.003)
    // Welded stainless cabinet, open to the back sheet.
    const D=front-.06
    for(const s of sides){
      box(b,[s*hw,(top+foot)/2,.06+D/2],[.012,top-foot,D],steel,'metal')
      box(b,[0,s>0?top:foot,.06+D/2],[hw*2+.012,.012,D],steel,'metal')
    }
    box(b,[0,(top+foot)/2,.066],[hw*2,top-foot,.008],0xa9aca7,'metal')
    // Bench inside the chamber, level with the lower edge of the pane.
    box(b,[0,.066,.19],[hw*2-.012,.008,.24],0xc6c8c3,'metal')
    box(b,[0,.083,.302],[hw*2-.012,.026,.006],0xb9bbb6,'metal')
    // Lower face with the two glove bores punched through it.
    const face=plate(hw*2+.012,.392,.012)
    for(const s of sides)hole(face,s*.222,.0,.113)
    b.at([0,-.139,0],()=>{
      stamp(b,face,front+.012,.012,steel,'metal',28)
      for(const s of sides)b.at([s*.222,0,front+.013],()=>{
        cuff(b,.126,s>0?0:1,32)
        ringBolts(b,[0,0,.0],.139,12,.0042)
        legend(b,[0,-.157,.0002],.075,.014,s<0?'ЛЕВАЯ':'ПРАВАЯ','foil')
      })
      b.detail(()=>{for(let i=0;i<=8;i++)for(const s of sides)stud(b,(i/8-.5)*(hw*2-.02),s*.185,front+.012,.005,m.nickel)})
    })
    // Gasketed observation window, held by six over-centre clamps.
    const cy=.284
    rim(b,[0,cy,front+.026],hw*2+.014,.438,.03,.036,.03,0xc3c5bf,'metal',4)
    rim(b,[0,cy,front+.021],hw*2-.055,.369,.022,.009,.014,0x24282a,'rubber',4)
    box(b,[0,cy,front+.012],[hw*2-.07,.352,.007],glaze,'instrumentGlass')
    for(const x of [-.33,0,.33])overCentre(b,x,.484,front+.027)
    for(const s of sides)for(const y of [.17,.39])overCentre(b,s*(hw-.012),y,front+.027,s*-Math.PI/2)
    b.detail(()=>{for(const x of [-.4,-.24,-.12,.12,.24,.4])for(const s of sides)stud(b,x,cy+s*.2,front+.026,.0048,m.nickel)})
    // The lamp trough and its reflector stay where the light bake has them.
    box(b,[0,.468,.303],[w*.86,.03,.05],alloy,'metal',.004)
    box(b,[0,.448,.303],[w*.824,.004,.041],0xd5f1e5,'growLight')
    b.at([0,.445,.303],()=>b.diffuser([0,0,0],w*.817,.039,.086,[.748,1,.881],true),[Math.PI/2,0,0])
    apparatus(b)
    controlsRow(b)
    airPlant(b)
    for(const s of sides)rail(b,s*(hw-.018),-.139,front+.012,.3,true,.05,.0105)
  })
}
// Work laid out on the bench: tubes in a drilled block, stacked dishes,
// a dosing pipette and the stereo camera head.
function apparatus(b:Build){
  const y=.071,r=new Random(4127)
  box(b,[-.235,y+.022,.2],[.29,.04,.075],0x3b5e74,'polymer',.004)
  box(b,[-.235,y+.0425,.2],[.286,.003,.071],0x4c7188,'polymer')
  const fill=[0xa8c46a,0xc08a58,0x9b9c4c,0x6fb6ae,0xc9b45e,0xa65a4d]
  for(let i=0;i<6;i++)for(const j of sides){
    if(j>0&&i===3)continue
    tube(b,-.35+i*.046,y+.012,.2+j*.017,.128,.0112,fill[(i+(j>0?2:0))%6],[0x2f67a3,0xd9d9d0,0xb5402e][(i+(j>0?1:0))%3],r.range(.35,.78))
  }
  for(let i=0;i<4;i++)b.at([.012,y+.008+i*.0165,.185],()=>{
    lathe(b,[0,0,0],[[.043,-.007],[.0445,-.006],[.0445,.0055],[.043,.0065],[0,.0065],[0,-.007]],0xdbe4e2,'polymer')
    b.disc([0,0,.0068],.037,.0008,[0xc7a45c,0xd8c68e,0xb8876a,0xcdb77a][i],'polymer',24)
    b.detail(()=>annulus(b,[0,0,.0088],.0415,.0395,.0022,0xeff3f1,'polymer'))
  },[-Math.PI/2,0,0])
  // Camera on its column, looking down at an open dish.
  box(b,[.245,y+.006,.175],[.17,.012,.13],0x33383a,'anodized',.003)
  b.rod([.31,y+.01,.13],[.31,y+.25,.13],.009,m.silver,'machined',14)
  box(b,[.285,y+.19,.137],[.075,.035,.045],0x3a3f41,'anodized',.004)
  b.disc([.322,y+.19,.137],.013,.02,m.gun,'rubber',12)
  b.at([.235,y+.19,.17],()=>{
    lathe(b,[0,0,0],[[.0,-.075],[.017,-.075],[.02,-.07],[.021,-.045],[.026,-.04],[.028,.02],[.024,.026],[.012,.028],[0,.028]],0x202426,'anodized')
    b.disc([0,0,-.076],.014,.001,0x3b5468,'instrumentGlass',18)
    b.detail(()=>{for(const z of [-.06,-.054,-.02,-.014,-.008])rib(b,z,z<-.05?.0205:.0275,.0008,0x3b3f42,'anodized')})
  },[-Math.PI/2,0,0])
  b.cable([[.235,y+.218,.17],[.24,y+.25,.165],[.3,y+.275,.12],[.38,y+.25,.09],[.43,y+.17,.08]],.0035,0x1b1d1f,'rubber',18,6)
  b.at([.235,y+.019,.17],()=>lathe(b,[0,0,0],[[.045,-.007],[.045,.004],[.043,.004],[.043,-.004],[0,-.004],[0,-.007]],0xe2e8e6,'polymer'),[-Math.PI/2,0,0])
  b.at([.235,y+.018,.17],()=>b.disc([0,0,0],.042,.003,0x9fae5e,'polymer',26),[-Math.PI/2,0,0])
  // Pipette clipped to the rear wall, with tips below it.
  b.at([-.03,.3,.09],()=>{
    b.rod([-.09,0,.012],[.03,0,.012],.0105,0xe8e6dc,'polymer',14)
    b.rod([.03,0,.012],[.085,0,.012],.005,0xd9d7cc,'polymer',12)
    b.rod([-.112,0,.012],[-.09,0,.012],.006,0x3c6ea0,'polymer',12)
    box(b,[-.06,.014,.012],[.045,.012,.012],0x3c6ea0,'polymer',.004)
    for(const x of [-.05,.045])box(b,[x,0,.005],[.012,.03,.012],m.nickel,'metal',.003)
  },[0,0,.05])
  box(b,[.05,.215,.082],[.15,.07,.022],0xcad3d3,'polymer',.004)
  b.detail(()=>{for(let i=0;i<10;i++)for(let j=0;j<4;j++)b.disc([-.013+i*.014,.193+j*.0145,.0945],.0045,.006,0xe7c467,'polymer',7)})
  for(const x of [-.4,.4])b.at([x,.35,.071],()=>{
    annulus(b,[0,0,.012],.045,.034,.014,shade,'metal')
    b.disc([0,0,.004],.034,.006,0xe6e5da,'soft',22)
    b.detail(()=>{for(let i=-3;i<=3;i++){box(b,[i*.0088,0,.0085],[.0011,.062,.001],m.nickel);box(b,[0,i*.0088,.0085],[.062,.0011,.001],m.nickel)}})
  })
}
function controlsRow(b:Build){
  const z=.2
  box(b,[0,-.49,.112],[.93,.268,.13],primer,'metal',.004)
  // Pressure, airflow and lamp control.
  b.at([-.212,-.487,z-.016],()=>{
    cover(b,[0,0,.009],.462,.244,.03,slate,'paint',.008)
    dial(b,[-.165,.045,.009],.045,.48,250,'Па')
    digits(b,[-.045,.066,.009],.1,.045,'-120',0xd6562c)
    digits(b,[.072,.066,.009],.1,.045,'24.6',0x8fc93c)
    legend(b,[-.045,.032,.0095],.09,.013,'ПЕРЕПАД, Па','foil')
    legend(b,[.072,.032,.0095],.09,.013,'ТЕМПЕР., °C','foil')
    for(const [i,name] of ['СЕТЬ','СВЕТ','УФ-ЛАМПА','ВЕНТ'].entries()){
      const x=-.075+i*.064
      toggle(b,[x,-.045,.009],.0066,i!==2,false)
      legend(b,[x,-.012,.0095],.056,.011,name,'foil')
      led(b,x,-.08,.009,i!==2,i===2?0x9b6bff:0x55c678,.0033)
    }
    selector(b,[.182,-.03,.009],.02,-.7)
    legend(b,[.182,.012,.0095],.066,.012,'РАСХОД','foil')
    legend(b,[-.165,-.03,.0095],.09,.015,'ГБ   ШКАФ 1','dark')
    connector(b,-.19,-.082,.009,.0125,true);connector(b,-.142,-.082,.009,.0125,false)
    studRow(b,.462,.244,.009,.12)
  })
  // Sample lock with its bolted seat, dogged lid and equalising valve.
  b.at([.235,-.487,z-.016],()=>{
    cover(b,[0,0,.006],.4,.244,.03,steel,'metal',.008)
    rim(b,[-.05,0,.034],.268,.196,.034,.022,.034,0xa9aca7,'metal',4)
    cover(b,[-.05,0,.042],.232,.16,.02,0xc3c5bf,'metal',.024)
    cover(b,[-.05,0,.047],.17,.104,.006,0xb4b6b1,'metal',.016)
    b.rod([-.158,0,.062],[.058,0,.062],.0085,m.nickel,'metal',12)
    for(const s of sides)box(b,[-.05+s*.12,0,.052],[.026,.05,.03],alloy,'metal',.004)
    b.disc([-.05,0,.061],.027,.036,m.gun,'grip',18)
    b.at([-.05,0,.08],()=>box(b,[0,0,0],[.12,.02,.014],0xb4402c,'polymer',.006),[0,0,.52])
    b.detail(()=>{for(let i=0;i<4;i++)for(const s of sides)stud(b,-.05+(i-1.5)*.066,s*.089,.034,.0042,m.nickel);for(const s of sides)screw(b,-.05+s*.12,0,.067,.0045)})
    selector(b,[.142,.054,.006],.0185,.9,0x8e2c22)
    legend(b,[.142,.09,.0065],.075,.012,'ВЫРАВН.','foil')
    legend(b,[.142,-.006,.0065],.088,.021,'ШЛЮЗ','dark')
    connector(b,.142,-.062,.006,.0145,true,'N2')
  })
  // Purge line from the lock up to the chamber wall.
  flexHose(b,[[.377,-.549,.225],[.402,-.56,.285],[.468,-.5,.27],[.486,-.34,.21],[.486,-.15,.15],[.478,.0,.1],[.474,.08,.085]],.0085)
  for(const s of sides){
    cover(b,[s*.4,-.642,.092],.09,.037,.034,steel,'metal',.003)
    warning(b,[s*.4,-.642,.0927],.068,'vent')
  }
}
function airPlant(b:Build){
  // Cartridge filters and fan above the chamber, piped to both sides.
  strip(b,-.02,.97,.092,.5,.05,'ПЕРЧАТОЧНЫЙ БОКС  ГБ')
  tag(b,.39,.97,.092,'314')
  for(const s of sides)b.at([s*.21,.735,.17],()=>{
    b.at([0,0,0],()=>{
      lathe(b,[0,0,0],[[0,-.15],[.06,-.15],[.072,-.142],[.075,-.125],[.075,.125],[.072,.142],[.06,.15],[0,.15]],s<0?0xd6d5c9:0xc7c9c2,'paint')
      for(const z of [-.1,.1])annulus(b,[0,0,z],.0795,.07,.018,alloy,'metal')
      b.disc([0,0,s*-.163],.034,.034,shade,'metal',20)
    },[0,Math.PI/2,0])
    for(const x of [-.1,.1]){box(b,[x,0,-.046],[.03,.07,.064],primer,'metal',.004);box(b,[x,.075,.0],[.02,.014,.03],m.nickel,'metal',.003)}
    legend(b,[0,.012,.0757],.13,.024,s<0?'ФИЛЬТР  Ф1':'ФИЛЬТР  Ф2')
    legend(b,[0,-.02,.0752],.13,.014,'ЗАМЕНА  03.2027','yellow')
  })
  b.at([0,.735,.165],()=>{
    b.disc([0,0,0],.056,.1,0x3f474a,'metal',28)
    annulus(b,[0,0,.056],.058,.044,.014,alloy,'metal')
    b.disc([0,0,.048],.044,.006,0x16191b,'rubber',22)
    for(let i=0;i<7;i++)b.at([0,0,.05],()=>box(b,[.024,0,0],[.034,.012,.003],0x6f777a,'metal'),[.35,0,TAU*i/7])
    b.disc([0,0,.053],.013,.01,0x2b3032,'polymer',14)
    b.detail(()=>{for(const r of [.02,.031,.041])rib(b,.059,r,.0011,m.silver,'metal');for(let i=0;i<3;i++)b.at([0,0,.059],()=>box(b,[0,0,0],[.09,.002,.002],m.silver,'metal'),[0,0,i*Math.PI/3])})
  })
  for(const s of sides)airHose(b,[[s*.385,.735,.17],[s*.44,.73,.172],[s*.452,.66,.17],[s*.425,.575,.168],[s*.4,.512,.168]],.029,0x9da29c,.019,12,false)
  for(const s of sides)collar(b,[s*.4,.517,.168],.04)
}
function collar(b:Build,at:XYZ,r:number){
  b.at(at,()=>annulus(b,[0,0,.008],r,r*.6,.014,alloy,'metal'),[-Math.PI/2,0,0])
}

/** Biological incubator above a two-chamber freezer. */
export function thermostats(b:Build,w:number,h:number){
  b.fitting('Nauka incubator and freezer',[0,0,0],w,h,()=>{
    panel(b,0,.955,w,.17);panel(b,0,-.955,w,.17)
    strip(b,-.12,.955,.092,.52,.036,'УНИВЕРСАЛЬНЫЙ БИОТЕХНОЛОГИЧЕСКИЙ ТЕРМОСТАТ')
    tag(b,.38,.955,.092,'331')
    incubator(b,.445,w*.94)
    freezer(b,-.435,w*.94)
    for(const x of [-.44,-.2,.08,.33])paddle(b,x,-.955,.092,Math.PI/2,.9)
    velcro(b,.2,-.95,.092,.05,.03)
  })
}
function incubator(b:Build,y:number,w:number){
  const h=.8,f=.196
  b.at([0,y,0],()=>{
    // Case walls leave a real lit volume behind the inspection window.
    box(b,[0,0,.042],[w,h,.03],0x6a7072,'metal')
    for(const s of sides){box(b,[s*(w/2-.012),0,.12],[.024,h,.15],0xd3d4cc,'paint',.003);box(b,[0,s*(h/2-.012),.12],[w,.024,.15],0xd3d4cc,'paint',.003)}
    // Service column at the right.
    b.at([w*.5-.133,0,f],()=>{
      cover(b,[0,0,.002],.222,h-.036,.09,0xc9ccc6,'paint',.008)
      digits(b,[0,.285,.002],.15,.062,'37.0',0x9fd43f)
      legend(b,[0,.238,.0026],.15,.018,'КАМЕРА 1, °C')
      digits(b,[0,.19,.002],.15,.052,'29.5',0x9fd43f)
      legend(b,[0,.148,.0026],.15,.018,'КАМЕРА 2, °C')
      for(let i=0;i<4;i++){
        const x=(i-1.5)*.046
        box(b,[x,.1,.005],[.034,.028,.007],0x3e464a,'rubber',.002);box(b,[x,.1,.01],[.026,.02,.006],[0xd8d7cc,0xd8d7cc,0x7ba06a,0xb7472f][i],'polymer',.002)
        b.detail(()=>legend(b,[x,.074,.0026],.04,.0095,['МЕНЬШЕ','БОЛЬШЕ','ПУСК','СТОП'][i],'foil'))
      }
      for(const [i,t] of ['СЕТЬ','НАГРЕВ','ОХЛАЖДЕНИЕ','АВАРИЯ'].entries()){
        led(b,-.076,.042-i*.021,.002,i<2,i===3?0xff4022:0x5fd07c,.0034)
        legend(b,[.012,.042-i*.021,.0026],.12,.0125,t,'foil')
      }
      selector(b,[-.045,-.082,.002],.021,-.4);selector(b,[.045,-.082,.002],.021,.8)
      b.detail(()=>{legend(b,[-.045,-.047,.0026],.066,.011,'РЕЖИМ','foil');legend(b,[.045,-.047,.0026],.066,.011,'ЭКРАН','foil')})
      vent(b,[0,-.19,.002],.16,.11,true)
      connector(b,-.052,-.305,.002,.015,true,'27 В');connector(b,.045,-.305,.002,.013,true,'RS-485')
      studRow(b,.222,h-.036,.002,.15)
    })
    // Two shelves of culture cassettes behind an insulated window door.
    const dw=w-.27,cx=-w/2+.018+dw/2
    b.at([cx,0,0],()=>{
      const r=new Random(811)
      for(let k=0;k<4;k++){
        const v=-.32+k*.172
        box(b,[0,v,.115],[dw-.06,.006,.12],0xb9bcb6,'metal')
        for(let i=0;i<5;i++){
          if(k===3&&i===2)continue
          const x=(i-2)*.108,tint=r.pick([0xcfd6d2,0xb9ced4,0xd8cfae,0xc5cfb9])
          box(b,[x,v+.047,.112],[.096,.082,.1],tint,'polymer',.006)
          box(b,[x,v+.047,.1625],[.078,.046,.003],[0x3f6e8d,0x68894d,0xb8772f][(i+k)%3],'polymer',.0014)
          b.detail(()=>{
            legend(b,[x,v+.056,.1643],.066,.013,'БИО-'+(k*5+i+11))
            box(b,[x,v+.032,.165],[.03,.009,.004],0xe8e6dc,'polymer',.0015)
          })
        }
      }
      box(b,[0,.375,.15],[dw-.09,.008,.02],0xf4e6c4,'polymer')
      rim(b,[0,0,f+.012],dw,h-.03,.028,.062,.034,cream,'paint',4)
      rim(b,[0,0,f+.0135],dw-.108,h-.138,.02,.01,.02,0x2a2e30,'rubber',4)
      box(b,[0,0,f+.002],[dw-.12,h-.15,.008],0xc7dfe2,'instrumentGlass')
      for(const v of [-.24,.24])b.at([dw/2-.026,v,f+.012],()=>{
        box(b,[0,0,.008],[.034,.07,.016],alloy,'metal',.004)
        box(b,[-.004,0,.026],[.022,.12,.013],0x363c3e,'polymer',.005)
        b.detail(()=>{for(const s of sides)stud(b,0,s*.027,.016,.0042,m.nickel)})
      })
      for(const v of [-.29,0,.29]){b.rod([-dw/2+.004,v-.04,f+.014],[-dw/2+.004,v+.04,f+.014],.0085,m.nickel,'metal',12);box(b,[-dw/2+.026,v,f+.013],[.036,.066,.004],alloy,'metal',.0015)}
      studRow(b,dw,h-.03,f+.012,.2,.03)
      legend(b,[0,h/2-.047,f+.0128],.19,.026,'ТБУ-В  №  04','dark')
      warning(b,[-.12,-h/2+.047,f+.0128],.075,'hot')
    })
  })
}
function freezer(b:Build,y:number,w:number){
  const h=.85,f=.2
  b.at([0,y,0],()=>{
    box(b,[0,0,.11],[w,h,.16],0x8f9695,'metal',.006)
    for(const s of sides){
      const x=s*w*.247,dw=w*.468
      b.at([x,.09,f],()=>{
        // Foam door with a bulb seal, strap hinges and a lever latch.
        box(b,[0,0,-.007],[dw-.02,.6,.014],0x2b2f31,'rubber',.004)
        box(b,[0,0,.018],[dw,.612,.036],0xe0e1da,'paint',.014)
        cover(b,[0,.01,.0378],dw-.06,.5,.004,0xd3d5ce,'paint',.018)
        for(const v of [-.21,.21]){
          box(b,[s*(dw/2-.045),v,.04],[.094,.034,.006],alloy,'metal',.002)
          b.rod([s*(dw/2+.002),v-.024,.036],[s*(dw/2+.002),v+.024,.036],.0085,m.nickel,'metal',12)
          b.detail(()=>{for(const k of [.02,.05,.078])stud(b,s*(dw/2-k),v,.043,.0042,m.nickel)})
        }
        b.at([-s*(dw/2-.04),-.02,.038],()=>{
          box(b,[0,0,.007],[.044,.1,.014],alloy,'metal',.004)
          b.disc([0,.03,.02],.014,.018,m.nickel,'metal',16)
          b.at([0,.03,.03],()=>box(b,[0,-.064,0],[.022,.15,.014],0x2f3537,'polymer',.006),[0,0,s*.08])
        })
        digits(b,[s*.02,.17,.038],.15,.06,s>0?'-21.5':'04.2',s>0?0x6cc8ea:0x9fd43f)
        legend(b,[s*.02,.118,.0385],.15,.018,s>0?'МОРОЗИЛЬНИК, °C':'ХОЛОДИЛЬНИК, °C')
        box(b,[s*.02,-.17,.0385],[.18,.13,.0016],0xd9d6c6,'polymer')
        inventory(b,s*.02,-.17,.0396,s>0)
        warning(b,[s*.02,.255,.0385],.07,'cold')
      })
    }
    // Compressor deck: radiator slats, fans and the power entry.
    b.at([0,-.325,f],()=>{
      cover(b,[0,0,.004],w-.004,.18,.04,0xc6cac5,'paint',.008)
      vent(b,[-.27,0,.004],.3,.13,true)
      for(const x of [.005,.135])b.at([x,0,.004],()=>{
        annulus(b,[0,0,.007],.061,.052,.008,0x3b4144,'polymer')
        b.disc([0,0,.001],.052,.003,0x15181a,'rubber',22)
        for(let i=0;i<5;i++)b.at([0,0,.0035],()=>box(b,[.028,0,0],[.04,.019,.002],0x3b4144,'polymer'),[.3,0,TAU*i/5])
        b.disc([0,0,.005],.015,.006,0x3b4144,'polymer',14)
        b.detail(()=>{for(const q of [.022,.034,.046])rib(b,.0085,q,.0011,m.silver,'metal');for(let i=0;i<2;i++)b.at([0,0,.0085],()=>box(b,[0,0,0],[.112,.002,.002],m.silver,'metal'),[0,0,(i+.5)*Math.PI/2])})
      })
      connector(b,.275,.035,.004,.015,true,'27 В');connector(b,.35,.035,.004,.013,true,'ТМ')
      toggle(b,[.27,-.045,.004],.007,true,false);led(b,.3,-.045,.004,true,0x5fd07c)
      legend(b,[.16,.074,.0046],.15,.018,'КРИОГЕМ-03','dark')
    })
    // Supply leads run along the front to the frame.
    b.cable([[.275,-.29,.236],[.28,-.3,.262],[.36,-.36,.262],[.44,-.33,.23],[.462,-.2,.2],[.468,.1,.16]],.0062,0x24282a,'rubber',46,7)
    b.cable([[.35,-.29,.236],[.36,-.3,.255],[.4,-.32,.25],[.448,-.26,.235],[.474,-.12,.19],[.479,.12,.15]],.0048,0xd9d7cb,'rubber',46,7)
  })
}
function inventory(b:Build,x:number,y:number,z:number,frozen:boolean){
  const rows=frozen?['Салиметрия  БИ-1','Салиметрия  БИ-2','Плазма  КЭ-1','Плазма  БИ-1','Гелевые вставки','Резерв']:['Среда  СП-14','Биоэкология  К7','Кальций  проба 3','Каскад  реактор','Вода  контроль','Резерв']
  b.decal([x,y,z],.172,.122,art('Nauka cold list '+frozen,344,244,0.72,g=>{
    g.fillStyle='#f5f3e9';g.fillRect(0,0,344,244);g.fillStyle='#1e2326'
    g.font='bold 21px Helvetica';g.fillText(frozen?'МОРОЗИЛЬНИК  −20 °C':'ХОЛОДИЛЬНИК  +4 °C',10,26,324)
    g.font='17px Helvetica'
    for(const [i,s] of rows.entries()){g.fillText((i+1)+'.  '+s,12,58+i*31,216);g.fillText(['12.11','18.11','02.12','02.12','—','—'][i],250,58+i*31);g.fillRect(8,66+i*31,328,1)}
    g.fillRect(240,36,1,186)
  }))
}

/** МЭП-01 multizone vacuum furnace with its power and vacuum plant. */
export function vacuumFurnace(b:Build,w:number,h:number){
  b.fitting('Nauka vacuum furnace',[0,0,0],w,h,()=>{
    panel(b,0,.79,w,.17);door(b,-w*.25,-.72,w*.5,.32,'221');door(b,w*.25,-.72,w*.5,.32,'222',{side:-1})
    strip(b,-.1,.79,.092,.62,.042,'МНОГОЗОННАЯ ВАКУУМНАЯ ПЕЧЬ  МЭП-01');tag(b,.42,.79,.092,'341')
    box(b,[0,.07,.045],[w-.01,1.25,.034],primer,'metal',.003)
    const cx=-.27,z=.165
    // Heavy cradle and the water-cooled vessel.
    for(const y of [-.36,.45]){
      box(b,[cx,y,.1],[.36,.05,.09],alloy,'metal',.004)
      for(const s of sides)box(b,[cx+s*.145,y,.17],[.034,.05,.09],alloy,'metal',.004)
    }
    b.at([cx,.045,z],()=>{
      b.at([0,0,0],()=>{
        lathe(b,[0,0,0],[[0,-.4],[.104,-.4],[.112,-.39],[.112,.39],[.104,.4],[0,.4]],0xb9bcb8,'metal')
        // Copper cooling coil soldered round the hot zones.
        for(let i=0;i<13;i++)rib(b,-.28+i*.0467,.1165,.0062,0xb06a3c,'metal')
        for(const q of [-.385,-.325,.325,.385])annulus(b,[0,0,q],.139,.1,.022,steel,'metal')
        for(const q of [-.355,.355])for(let i=0;i<12;i++){
          const a=TAU*(i+.5)/12,x=.127*Math.cos(a),y=.127*Math.sin(a)
          b.disc([x,y,q],.0055,.09,m.nickel,'metal',6)
        }
        b.disc([0,0,.43],.05,.05,shade,'metal',26)
        lathe(b,[0,0,.47],[[.036,-.02],[.036,.02],[.03,.026],[0,.026],[0,-.02]],0x3b4042,'metal')
        b.disc([0,0,-.44],.06,.07,shade,'metal',26)
      },[-Math.PI/2,0,0])
      // Thermocouple and heater feed-throughs, one pair to a zone.
      for(let i=0;i<5;i++){
        const y=.24-i*.12
        b.at([.112*Math.sin(.55),y,.112*Math.cos(.55)],()=>{
          box(b,[0,0,.006],[.05,.07,.016],0xd9d5c7,'polymer',.003)
          for(const s of sides){b.disc([0,s*.018,.02],.0085,.022,0xe8e4d8,'polymer',12);b.disc([0,s*.018,.034],.0045,.012,0xb88a43,'metal',8)}
          b.detail(()=>legend(b,[-.034,0,.004],.02,.013,'З'+(i+1),'foil'))
        },[0,.55,0])
        box(b,[.258,y*.93+.019,-.03],[.014,.07,.034],0x2f3638,'polymer',.003)
        b.cable([[.072,y+.018,.13],[.115,y+.016,.148],[.17,y+.01,.1],[.222,y*.93+.03,.03],[.262,y*.93+.034,-.03]],.0052,[0xe2ddcd,0xb8402c,0xe2ddcd,0x36474e,0xe2ddcd][i],'soft',20,7)
        b.cable([[.072,y-.018,.13],[.108,y-.026,.142],[.165,y-.03,.088],[.215,y*.93-.004,.022],[.262,y*.93+.004,-.03]],.0052,[0x36474e,0xe2ddcd,0x4c6a52,0xe2ddcd,0xb8402c][i],'soft',20,7)
      }
    })
    // Inspection port at the crown and turbopump at the foot.
    b.at([cx-.07,.365+.045,z+.1],()=>{annulus(b,[0,0,.024],.031,.02,.03,steel,'metal');b.disc([0,0,.015],.02,.004,0xc9742a,'instrumentGlass',20);ringBolts(b,[0,0,.024],.0258,8,.0028)},[0,-.6,0])
    b.at([cx,-.475,z],()=>{
      b.at([0,0,0],()=>{
        lathe(b,[0,0,0],[[0,-.075],[.05,-.075],[.062,-.06],[.066,-.04],[.066,.02],[.05,.035],[.05,.065],[0,.065]],0x4c5557,'anodized')
        for(let i=0;i<5;i++)annulus(b,[0,0,-.05+i*.014],.071,.06,.0055,0x5c6668,'anodized')
      },[-Math.PI/2,0,0])
      legend(b,[0,.0,.0725],.055,.014,'НВТ-25','foil')
    })
    flexHose(b,[[cx-.056,-.5,z+.03],[cx-.12,-.51,z+.05],[cx-.19,-.43,z],[cx-.21,-.28,.11],[cx-.2,-.1,.09],[cx-.205,.2,.08],[cx-.17,.38,.09]],.011)
    // Guard rods in front of the vessel keep sleeves off the hot shell.
    for(const x of [-.105,.0,.105])b.rod([cx+x,-.335,z+.135-(x?.028:0)],[cx+x,.425,z+.135-(x?.028:0)],.0045,m.silver,'metal',8)
    for(const y of [-.335,.105,.425])b.cable([...y===.105?[[cx-.15,y,z-.105] as XYZ]:[],[cx-.142,y,z+.02],[cx-.105,y,z+.107],[cx,y,z+.136],[cx+.105,y,z+.107],[cx+.142,y,z+.02],...y===.105?[[cx+.15,y,z-.105] as XYZ]:[]],.005,m.silver,'metal',22,8)
    warning(b,[cx,.565,.0625],.1,'hot')
    power(b,.245)
  })
}
function power(b:Build,x:number){
  b.at([x,0,0],()=>{
    box(b,[0,.07,.115],[.5,1.21,.12],0x9aa19c,'metal',.006)
    // Zone control unit.
    b.at([0,.43,.178],()=>{
      cover(b,[0,0,.008],.488,.45,.016,slate,'paint',.008)
      for(let i=0;i<5;i++){
        const y=.165-i*.07
        legend(b,[-.19,y,.0086],.06,.022,'ЗОНА '+(i+1),'foil')
        digits(b,[-.085,y,.008],.12,.05,['0842','1065','1180','1064','0838'][i],0xe5742b)
        digits(b,[.045,y,.008],.12,.05,['0840','1065','1180','1065','0840'][i],0x9fd43f)
        led(b,.13,y,.008,i!==2,0xe5742b,.0036)
        selector(b,[.185,y,.008],.0155,.35*(i-2))
      }
      legend(b,[-.085,.205,.0086],.1,.014,'ФАКТ, °C','dark');legend(b,[.045,.205,.0086],.1,.014,'ЗАДАНО, °C','dark');legend(b,[.185,.205,.0086],.07,.014,'ТОК','dark')
      legend(b,[-.12,-.19,.0086],.2,.018,'БЛОК УПРАВЛЕНИЯ  БУП-5')
      studRow(b,.488,.45,.008,.15)
    })
    // Vacuum gauge, emergency stop and heater contactors.
    b.at([0,.09,.178],()=>{
      cover(b,[0,0,.008],.488,.21,.016,0xc3c6bd,'paint',.008)
      dial(b,[-.17,.02,.008],.052,.08,100,'мТорр')
      legend(b,[-.17,-.052,.0086],.1,.013,'ВАКУУМ','foil')
      b.disc([-.045,.02,.012],.036,.008,0xe2b92e,'polymer',26);b.disc([-.045,.02,.024],.014,.02,m.gun,'metal',16)
      lathe(b,[-.045,.02,.034],[[.024,-.004],[.026,.002],[.024,.012],[.014,.018],[0,.019],[0,-.004]],0xbb2a1c,'polymer')
      legend(b,[-.045,-.032,.0086],.075,.013,'СТОП','red')
      for(let i=0;i<4;i++){
        const u=.05+i*.052
        toggle(b,[u,.03,.008],.0078,i<3,false);legend(b,[u,-.025,.0086],.046,.011,['НАСОС','ВОДА','НАГРЕВ','ГАЗ Ar'][i],'foil')
        led(b,u,-.048,.008,i<3,i===2?0xe5742b:0x5fd07c,.0034)
      }
      for(let i=0;i<4;i++)connector(b,.05+i*.052,-.08,.008,.0105,i!==2)
      studRow(b,.488,.21,.008,.15)
    })
    // Spare sample ampoules ride in a foam-lined, open carrier.
    b.at([0,-.2,.178],()=>{
      cover(b,[0,0,.003],.488,.35,.018,cream,'paint',.008)
      rim(b,[0,.02,.022],.43,.25,.018,.012,.022,alloy,'metal',3)
      box(b,[0,.02,.003],[.41,.23,.008],0x33393b,'soft')
      for(let i=0;i<8;i++){
        const u=-.175+i*.05
        if(i===5){box(b,[u,.02,.0074],[.026,.2,.001],0x1b1e20,'soft');continue}
        b.at([u,.02,.016],()=>{
          lathe(b,[0,0,0],[[0,-.094],[.007,-.094],[.0125,-.086],[.0125,.07],[.009,.076],[.009,.092],[0,.092]],i%3===0?0xd9ddd6:0xb18a4a,i%3===0?'polymer':'machined',18)
          b.disc([0,0,-.02],.0132,.016,[0xb8402c,0x3a6d94,0xd9b23c][i%3],'paint',16)
        },[-Math.PI/2,0,0])
      }
      for(const y of [-.035,.075])webbing(b,[0,y,.034],.41,.013,0,0x23272a,.002)
      legend(b,[-.1,-.133,.0036],.2,.02,'АМПУЛЫ  •  ПОЛУПРОВОДНИКИ')
      stud(b,.2,-.133,.003);paddle(b,.14,-.135,.003,0,.8)
      studRow(b,.488,.35,.003,.17)
    })
    box(b,[0,-.45,.115],[.488,.14,.1],primer,'metal',.004)
    vent(b,[-.1,-.45,.166],.24,.1,true)
    connector(b,.11,-.44,.166,.017,true,'СИЛА');connector(b,.19,-.44,.166,.014,true,'ТМ')
    b.cable([[.11,-.44,.205],[.12,-.455,.235],[.05,-.54,.235],[-.12,-.56,.22],[-.3,-.55,.21],[-.42,-.52,.19],[-.47,-.49,.17]],.0095,0x23282a,'rubber',24,8)
  })
}

// Coiled wire-rope isolator between two bars.
function isolator(b:Build,x:number,y:number,z:number,angle=0){
  b.at([x,y,z],()=>{
    box(b,[0,0,.006],[.1,.024,.012],alloy,'metal',.003);box(b,[0,0,.072],[.1,.024,.012],alloy,'metal',.003)
    const pts:XYZ[]=[]
    for(let i=0;i<=48;i++){const a=TAU*i/12;pts.push([-.04+.08*i/48,.03*Math.sin(a),.039-.034*Math.cos(a)])}
    b.cable(pts,.0038,m.silver,'metal',48,5)
    b.detail(()=>{for(const u of [-.03,0,.03])stud(b,u,0,.078,.004,m.nickel)})
  },[0,0,angle])
}
/** Vibration-isolated instrument platform on its wire-rope mounts. */
export function isolationPlatform(b:Build,w:number,h:number){
  b.fitting('Nauka isolation platform',[0,0,0],w,h,()=>{
    panel(b,0,.86,w,.36);door(b,-w*.25,-.82,w*.5,.44,'157');door(b,w*.25,-.82,w*.5,.44,'158',{side:-1})
    box(b,[0,.04,.04],[w-.01,1.27,.026],primer,'metal',.003)
    // Dark frame posts and cross members with lightening holes.
    for(const s of sides){
      box(b,[s*.455,.04,.075],[.06,1.25,.05],0x6e756b,'metal',.004)
      box(b,[0,.04+s*.6,.075],[.86,.055,.05],0x6e756b,'metal',.004)
      b.detail(()=>{for(let i=0;i<9;i++)b.disc([s*.455,.04+(i-4)*.13,.1005],.012,.0012,0x23271f,'rubber',14)})
    }
    for(const x of [-.31,.31])for(const y of [-.29,.4])isolator(b,x,y,.053,Math.PI/4*(x*y>0?1:-1))
    // Tooling plate, tapped on a 50 mm grid.
    b.at([0,.055,.146],()=>{
      cover(b,[0,0,0],.78,.86,.016,0xb9bdb9,'metal',.02)
      b.detail(()=>{for(let i=0;i<15;i++)for(let j=0;j<16;j++)if((i+j)%2===0)b.quad([(i-7)*.05-.0032,(j-7.5)*.05-.0032,.0004],[(i-7)*.05+.0032,(j-7.5)*.05-.0032,.0004],[(i-7)*.05+.0032,(j-7.5)*.05+.0032,.0004],[(i-7)*.05-.0032,(j-7.5)*.05+.0032,.0004],0x24282a,'rubber')})
      for(const x of sides)for(const y of sides){
        // Red launch locks, backed off for use on orbit.
        b.disc([x*.35,y*.39,.008],.021,.016,m.nickel,'metal',18)
        b.disc([x*.35,y*.39,.026],.015,.024,0xb5311f,'anodized',16)
        b.detail(()=>b.disc([x*.35,y*.39,.0385],.007,.0014,0x202325,'metal',6))
      }
      // Three voice-coil actuators along the edges.
      for(const [x,y,a] of [[-.36,0,0],[.36,0,0],[0,-.405,Math.PI/2]] as const)b.at([x,y,0],()=>{
        box(b,[0,0,.014],[.05,.11,.028],0x2f3638,'anodized',.004)
        box(b,[0,0,.029],[.034,.07,.004],alloy,'metal',.0015)
        b.detail(()=>{for(const s of sides)stud(b,0,s*.044,.028,.004,m.nickel)})
      },[0,0,a])
      payload(b)
    })
    // Control electronics overhead and the loops that cross the gap.
    strip(b,-.17,.975,.092,.56,.04,'ВИБРОЗАЩИТНАЯ ПЛАТФОРМА  ВЗП-У');tag(b,.4,.975,.092,'352')
    b.at([-.2,.83,.092],()=>{
      cover(b,[0,0,.05],.46,.19,.05,slate,'metal',.01)
      digits(b,[-.13,.03,.05],.13,.05,'0.012',0x9fd43f);legend(b,[-.13,-.007,.0506],.13,.014,'СКЗ, мм/с','foil')
      for(let i=0;i<4;i++){const x=.0+i*.056;toggle(b,[x,.032,.05],.0068,i<3,false);legend(b,[x,-.003,.0506],.05,.011,['СЕТЬ','ЗАЩИТА','ОСЬ X/Y','ОСЬ Z'][i],'foil')}
      for(let i=0;i<4;i++)connector(b,-.17+i*.062,-.058,.05,.0125,i!==3,'X'+(i+1))
      legend(b,[.14,-.058,.0506],.13,.02,'БЭ  ВЗП','dark')
      studRow(b,.46,.19,.05,.12)
    })
    for(let i=0;i<3;i++){
      const x=-.37+i*.062
      b.cable([[x,.772,.178],[x,.75,.205],[x-.01+.03*i,.66,.215],[x+.02+.04*i,.6,.19],[x+.03+.05*i,.545,.205],[x+.04+.05*i,.49,.185],[x+.04+.05*i,.455,.155]],.0052,[0x24282a,0xd9d6c9,0x8d3b2a][i],'rubber',26,7)
      b.disc([x+.04+.05*i,.45,.152],.0125,.014,m.nickel,'metal',12)
    }
    breakerBoard(b,.27,.82,.092,.22,.17,'РШП-В2',6)
    for(const x of [-.46,.46])rail(b,x,.04,.1,.62,true,.05)
    velcro(b,-.05,.71,.092,.05,.028)
  })
}
// A shuttered camera and its accelerometer on a clamped dovetail.
function payload(b:Build){
  box(b,[.03,.02,.009],[.2,.34,.018],0x8d9390,'metal',.003)
  for(const s of sides)box(b,[.03+s*.108,.02,.02],[.018,.34,.022],0x2f3638,'anodized',.004)
  b.at([.03,.05,.018],()=>{
    box(b,[0,0,.032],[.17,.21,.062],0xd9d9cf,'paint',.008)
    b.disc([0,.0,.068],.062,.012,shade,'metal',32)
    lathe(b,[0,0,.074],[[.056,-.004],[.056,.016],[.052,.022],[.043,.022],[.04,.01],[.04,-.004]],0x24292b,'anodized')
    b.disc([0,0,.079],.041,.003,0x26364a,'instrumentGlass',28)
    b.detail(()=>{for(let i=0;i<26;i++){const a=TAU*i/26;b.disc([.0562*Math.cos(a),.0562*Math.sin(a),.083],.0016,.012,0x34393c,'anodized',4)}for(const i of sides)for(const j of sides)stud(b,i*.074,j*.093,.0632,.0048,m.nickel)})
    legend(b,[-.022,.087,.0636],.1,.017,'ФОТОКАМЕРА  ФК-3');led(b,.055,.087,.063,true,0x5fd07c)
    connector(b,-.05,-.083,.063,.0115,true);connector(b,.05,-.083,.063,.0115,true)
  })
  box(b,[.03,-.115,.036],[.08,.06,.036],0xb5552a,'anodized',.004);legend(b,[.03,-.115,.0545],.064,.018,'АКСЕЛЕРОМЕТР','foil')
  b.at([-.2,-.19,0],()=>{
    box(b,[0,0,.028],[.17,.2,.056],0x46515a,'anodized',.006);vent(b,[0,.05,.056],.13,.06,true)
    legend(b,[0,-.005,.0566],.13,.02,'РЕГИСТРАТОР','foil');connector(b,-.04,-.055,.056,.012,true);connector(b,.04,-.055,.056,.012,true)
    b.detail(()=>{for(const i of sides)for(const j of sides)stud(b,i*.075,j*.09,.056,.0045,m.nickel)})
  })
  b.cable([[-.02,-.033,.117],[-.03,-.05,.135],[-.1,-.13,.12],[-.19,-.22,.12],[-.24,-.245,.1]],.0045,0x24282a,'rubber',20,7)
  b.cable([[.08,-.033,.117],[.09,-.05,.135],[.1,-.16,.1],[.0,-.24,.08],[-.12,-.27,.105],[-.16,-.245,.1]],.0045,0xd9d6c9,'rubber',26,7)
  b.at([.22,-.24,0],()=>{mount(b,0,0,0,1.2);mount(b,.09,0,0,1.2)})
  box(b,[-.21,.26,.002],[.18,.1,.003],0xe4c23a,'paint');legend(b,[-.21,.275,.0036],.17,.024,'НЕ КАСАТЬСЯ','yellow');legend(b,[-.21,.243,.0036],.17,.018,'ПЛАТФОРМА ПОДВИЖНА','yellow')
}
