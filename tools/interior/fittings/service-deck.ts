import {Build,Random,TAU,type XYZ} from '../mesh'
import {cover,gauge,grab,led,metal as m,studs} from './mechanical'
import {annulus,turned} from './rings'
import {digits} from './digits'
import {port,selector,toggle} from './ports'
import {inscription,keyText,strap,tan,catchPlate,crossRail,dataPlate,dot,head,sides} from './service-wall'

const olive=0x747a5b,edge=0x565c42

// Sunk pull with a folding bail, flush with the felt around it.
function pull(b:Build,x:number,y:number,z:number){
  b.at([x,y,z],()=>{
    cover(b,[0,0,.003],.138,.05,.003,m.iron,'metal',.006)
    b.box([0,-.003,.0033],[.108,.03,.0008],m.black,'rubber')
    b.cable([[-.046,.006,.004],[-.046,-.008,.0065],[-.038,-.0125,.007],[.038,-.0125,.007],[.046,-.008,.0065],[.046,.006,.004]],.0032,m.silver,'metal',22,7)
    for(const s of sides)dot(b,s*.061,0,.0034,.0042,m.nickel,'metal',7)
  })
}
// The felt is laid in separate covers over the lockers below the deck.
// Each has a bound edge, its own pulls and whatever is fixed to it.
function deckCovers(b:Build,main:number,h:number,i:number){
  const z=.0142,r=new Random(7103+i*941),seams=[[-.12,.21],[],[.13],[]][i]
  const cuts=[-h*.5+.03,...seams,h*.5-.03]
  for(const y of seams){
    b.box([0,y,z],[main-.05,.006,.0016],0x20221b,'rubber')
    for(const s of sides)b.box([0,y+s*.0095,z+.0006],[main-.05,.011,.0014],edge,'soft')
    b.detail(()=>{for(let k=0;k<7;k++)for(const s of sides)dot(b,(k-3)*main*.142,y+s*.03,z+.0012,.0046,m.nickel,'metal',7)})
  }
  if(seams.length)for(let k=1;k<cuts.length;k++){
    const y=(cuts[k]+cuts[k-1])*.5
    if(i===2&&k===1||i===0&&k===3)continue
    if(i===0&&k===2){
      // Mid seam splits the central cover into two doors.
      b.box([0,y,z],[.006,cuts[2]-cuts[1]-.045,.0016],0x20221b,'rubber')
      for(const s of sides){
        pull(b,s*.13,y,z)
        b.at([0,0,z],()=>dataPlate(b,s*.36,y+.09,0,['*Л-'+(s<0?3:4),'ИНСТРУМЕНТ'],.08))
      }
    }else pull(b,k%2?-.16:.2,y,z)
  }
  if(i===2){
    // Return air grille beside the desk, with fixed foot loops ahead.
    b.at([.2,-.19,z],()=>{
      cover(b,[0,0,.004],.34,.17,.004,m.aluminum,'metal',.008)
      b.box([0,0,.0043],[.3,.128,.0008],m.black,'rubber')
      for(let k=0;k<9;k++)b.at([0,(k-4)*.0138,.006],()=>b.box([0,0,0],[.296,.0085,.002],m.nickel,'metal'),[-.45,0,0])
      b.box([0,0,.008],[.008,.128,.003],m.aluminum,'metal')
      b.detail(()=>{for(const s of sides)for(const t of sides)head(b,s*.158,t*.073,.004,.0048)})
    })
    pull(b,-.27,-.4,z)
    for(const s of sides){
      const x=-.27,y=-.12+s*.075
      strap(b,[[x-.12,y,z],[x-.075,y,z+.026],[x,y,z+.05],[x+.075,y,z+.026],[x+.12,y,z]],.034,tan,false)
    }
    b.at([0,0,z],()=>dataPlate(b,.2,-.06,0,['*ЗАБОР ВОЗДУХА','НЕ ЗАКРЫВАТЬ'],.105))
  }
  if(i===0)for(const s of sides){
    const x=s*.2,y=.34
    strap(b,[[x-.12,y,z],[x-.075,y,z+.026],[x,y,z+.05],[x+.075,y,z+.026],[x+.12,y,z]],.034,tan,false)
  }
  b.detail(()=>{
    // Hook strips laid across the working positions.
    for(let k=0;k<9;k++){
      const x=r.range(-.42,.42)*main,y=r.range(-.44,.44)*h
      if(seams.some(s=>Math.abs(s-y)<.05)||(i===2&&y<.05)||(i===3&&Math.abs(y+.07)<.2)||i===1&&Math.abs(Math.abs(y)-.32)<.05)continue
      b.at([x,y,z+.0006],()=>b.box([0,0,0],[r.pick([.03,.05,.1]),.028,.0022],r.pick([0xc9c4b2,0xb6b4a4,0x6b7058]),'soft'),[0,0,r.range(-.06,.06)])
    }
  })
}

// Felt-faced floor panel with bound edges, sunk catches and foot rails
// at the working positions. The last panel covers two deck windows.
export function consoleDeck(b:Build,w:number,h:number,i:number){
  const main=w*.6,wing=(w-main)*.5
  b.fitting('Deck panel',[0,0,.045],w,h,()=>{
    b.box([0,0,.004],[main-.008,h-.012,.02],olive,'soft',.005)
    for(const s of sides){
      const x=s*(main+wing)*.5
      b.box([x,0,.002],[wing-.012,h-.012,.018],olive,'soft',.004)
      for(const t of sides){
        catchPlate(b,x,t*(h*.5-.05),.011,t>0?Math.PI/2:-Math.PI/2)
        catchPlate(b,s*(main*.5-.055),t*(h*.5-.075),.014,s>0?0:Math.PI)
        b.box([s*(main*.5-.013),0,.0146],[.012,h-.03,.0012],edge,'soft')
      }
      b.box([0,s*(h*.5-.015),.0146],[main-.03,.012,.0012],edge,'soft')
    }
    b.at([0,h*.5-.085,.014],()=>dataPlate(b,.18,0,0,['*'+(201+i),'П '+(i+1)],.075))
    b.detail(()=>{
      for(const s of sides)for(let k=0;k<5;k++)dot(b,s*(main*.5+wing-.024),(k-2)*h*.22,.0112,.0052,m.nickel)
    })
    deckCovers(b,main,h,i)
    if(i===1)for(const s of sides){
      // Inserts for the crew seat are capped while it is stowed.
      annulus(b,[s*.17,-.05,.021],.036,.025,.008,m.nickel,'metal',28)
      b.disc([s*.17,-.05,.017],.025,.008,m.iron,'metal',24)
      b.box([s*.17,-.05,.0215],[.026,.005,.003],m.silver,'metal')
    }
  })
  // Rails sit on brackets off the deck, clear of the catches.
  b.at([0,0,.052],()=>{
    if(i===3)return
    crossRail(b,-.43,.43,i===1?.33:.4,.062,[.12,.88])
    if(i===1)crossRail(b,-.43,.43,-.31,.062,[.5])
  })
  if(i===3)for(const s of sides)deckWindowCover(b,[s*.27,-.07,.058],s)
}
// Closed inner cover over a round deck window, with its hinge, seal and
// two swing clamps on the bolted frame.
function deckWindowCover(b:Build,at:XYZ,side:number){
  const r=.142
  b.fitting('Deck window cover',at,.36,.36,()=>{
    turned(b,[0,0,0],[[r+.034,-.004],[r+.034,.012],[r+.03,.016],[r+.006,.016],[r+.002,.012],[r+.002,-.004]],m.aluminum,'metal',48)
    turned(b,[0,0,0],[[r,0],[r,.022],[r-.006,.028],[r-.026,.028],[r-.034,.023],[.04,.023],[.036,.027],[.0001,.027],[.0001,0]],0x9aa28b,'paint',48)
    b.hoop([0,0,.014],r+.001,.0035,m.seal,'rubber',48)
    grab(b,[0,0,.027],.13,.034,.0065,m.nickel)
    for(let k=0;k<3;k++){
      const a=k*TAU/3+Math.PI/2
      b.at([(r+.012)*Math.cos(a),(r+.012)*Math.sin(a),.016],()=>{
        if(k===0){
          for(const s of sides)b.box([s*.022,-.014,.01],[.012,.044,.018],m.nickel,'metal',.003)
          b.rod([-.034,0,.013],[.034,0,.013],.007,m.silver,'metal',16)
        }else{
          b.disc([0,0,.008],.011,.016,m.nickel,'metal',16)
          b.box([0,-.016,.017],[.017,.05,.007],m.silver,'metal',.002)
          b.disc([0,0,.022],.0075,.005,m.gun,'metal',6)
        }
      },[0,0,a+Math.PI/2])
    }
    b.detail(()=>{
      for(let k=0;k<16;k++){
        const a=TAU*(k+.5)/16
        if(k%5!==2)head(b,(r+.022)*Math.cos(a),(r+.022)*Math.sin(a),.016,.0046)
      }
    })
    inscription(b,[0,.079,.0235],.11,.014,['ИЛЛЮМИНАТОР'],0x9aa28b)
    inscription(b,[0,-.077,.0235],.034,.018,['*№ '+(side>0?7:8)],0x9aa28b)
  })
}

// Ceiling panel between two lamps: fused distribution plate, a speaker
// box and the grab rail that crosses the compartment.
export function consoleCeiling(b:Build,h:number,i:number){
  if(i===3)return airPanel(b,h)
  const plate=0x8fa8b6
  b.fitting('Ceiling distribution',[0,0,.05],.58,h*.9,()=>{
    cover(b,[0,0,.016],.56,h*.88,.016,0xc7c4b3,'paint',.012)
    studs(b,[0,0,.016],.52,h*.84,false,.006)
    b.at([0,.19,.016],()=>{
      cover(b,[0,0,.012],.5,.4,.012,plate,'paint',.008)
      studs(b,[0,0,.012],.476,.376,false,.0048)
      inscription(b,[0,.166,.0127],.3,.016,['*РАСПРЕДЕЛИТЕЛЬНЫЙ ЩИТ'],plate)
      inscription(b,[0,.139,.0127],.12,.0125,['РЩ-4'],plate)
      for(let j=0;j<4;j++)for(let k=0;k<5;k++){
        if(j===0&&k===4)continue
        const x=-.184+k*.092,y=.095-j*.066
        // Finger recesses around each spring-loaded breaker tab.
        cover(b,[x,y,.013],.066,.026,.002,m.gun,'metal',.004)
        b.box([x-.014,y,.0155],[.024,.017,.008],(j*5+k)%9===4?0xb23f2c:m.ceramic,'polymer',.002)
        b.detail(()=>{
          b.box([x+.016,y,.0133],[.022,.015,.0008],m.black,'rubber')
          inscription(b,[x,y+.0225,.0127],.06,.0105,[['СВЕТ','ВЕНТ','РОЗ','СВЯЗЬ','ТВ','СКВ'][(j*2+k)%6]+' '+(j+1)],plate)
        })
      }
    })
    b.at([-.12,-.19,.016],()=>{
      b.box([0,0,.022],[.2,.17,.044],0x8f958d,'paint',.008)
      for(let j=0;j<8;j++)for(let k=0;k<11;k++)if(j%2===0||k<10)
        dot(b,-.07+k*.014+(j%2)*.007,-.048+j*.0137,.0443,.0042,0x23262a,'rubber',7)
      led(b,.084,-.07,.044,true,0x7fbf5e,.004)
      b.detail(()=>inscription(b,[-.02,-.071,.0447],.1,.0115,['ГРОМКОГОВОРИТЕЛЬ'],0x8f958d))
    })
    grab(b,[.15,-.19,.016],.2,.05,.0095,0xd8a02e)
    inscription(b,[.15,-.275,.0168],.12,.014,['ПОРУЧЕНЬ'],0xc7c4b3)
  })
  b.at([0,0,.052],()=>crossRail(b,-.72,.72,-h*.5+.06,.075,[.2,.8]))
}
// The second panel overhead looks after the air: two swivelling outlets
// and the controls of the fans behind them.
function airPanel(b:Build,h:number){
  const plate=0x9aa79c
  b.fitting('Ceiling air panel',[0,0,.05],.58,h*.9,()=>{
    cover(b,[0,0,.016],.56,h*.88,.016,0xc7c4b3,'paint',.012)
    studs(b,[0,0,.016],.52,h*.84,false,.006)
    for(const s of sides)b.at([s*.135,.225,.016],()=>{
      turned(b,[0,0,0],[[.112,0],[.112,.006],[.106,.011],[.094,.011],[.088,.004],[.088,-.004],[.0001,-.004]],m.aluminum,'metal',36)
      b.disc([0,0,-.0015],.088,.002,m.black,'rubber',24)
      // Vanes turn together inside a ring, a little different each side.
      b.at([0,0,.004],()=>{
        turned(b,[0,0,0],[[.084,-.005],[.084,.012],[.0815,.014],[.079,.012],[.079,-.005]],0x5e655f,'polymer',34)
        for(let k=-4;k<=4;k++){
          const y=k*.0168,half=Math.sqrt(.079**2-y*y)-.001
          b.at([0,y,.004],()=>b.box([0,0,0],[half*2,.0135,.0018],0x767d74,'polymer'),[.62,0,0])
        }
        b.box([0,0,.0125],[.0055,.15,.004],0x5e655f,'polymer')
        b.disc([0,0,.0155],.011,.006,m.gun,'polymer',18)
      },[0,0,s*.45])
      b.detail(()=>{for(let k=0;k<8;k++)head(b,.1*Math.cos(TAU*(k+.5)/8),.1*Math.sin(TAU*(k+.5)/8),.011,.004)})
      inscription(b,[0,-.13,.0008],.12,.0135,['ВЕНТ  В'+(s<0?1:2)],0xc7c4b3)
    })
    b.at([0,-.06,.016],()=>{
      cover(b,[0,0,.01],.5,.2,.01,plate,'paint',.008)
      studs(b,[0,0,.01],.476,.176,false,.0048)
      b.at([0,0,.01],()=>{
        inscription(b,[0,.078,.0008],.3,.0145,['*ВЕНТИЛЯЦИЯ  РО'],plate)
        for(const [k,x] of [-.19,-.105].entries()){
          selector(b,[x,.015,0],.021,k?.7:-.5,m.gun)
          inscription(b,[x,-.03,.0008],.07,.0105,['ОБОРОТЫ В'+(k+1)],plate)
          led(b,x,-.055,.0004,k===0,0x7fbf5e,.0042)
        }
        gauge(b,[-.005,.008,0],.04,.52,5,'м/с','ПОТОК')
        for(let k=0;k<4;k++){
          const x=.075+k*.044
          toggle(b,[x,.025,0],.0068,k!==2,false)
          inscription(b,[x,.053,.0008],.04,.0095,[['В1','В2','РЕЗ','СКВ-1'][k]],plate)
        }
        for(let k=0;k<3;k++){
          const x=.085+k*.059,tint=[0x4f7a45,0xa83c2b,m.bone][k] as number
          cover(b,[x,-.045,.009],.05,.028,.009,tint,'polymer',.002)
          if(k<2)keyText(b,[x,-.045,.0096],.042,.0125,k?'ОТКЛ':'ВКЛ',tint)
          else inscription(b,[x,-.045,.0096],.042,.0135,['*ТЕСТ'],tint)
        }
      })
    })
    grab(b,[-.06,-.27,.016],.28,.05,.0095,0xd8a02e)
    smokeDetector(b,.185,-.265)
  })
  b.at([0,0,.052],()=>crossRail(b,-.72,.72,-h*.5+.06,.075,[.2,.8]))
}
// Small smoke detector: a vented cap on a turned base.
function smokeDetector(b:Build,x:number,y:number){
  b.at([x,y,.016],()=>{
    turned(b,[0,0,0],[[.052,0],[.052,.012],[.046,.018],[.04,.018],[.037,.034],[.03,.039],[.0001,.04],[.0001,0]],m.ceramic,'polymer',28)
    b.detail(()=>{
      for(let k=0;k<14;k++){
        const a=TAU*k/14
        b.at([.0392*Math.cos(a),.0392*Math.sin(a),.026],()=>b.box([0,0,0],[.002,.0095,.009],m.black,'rubber'),[0,0,a])
      }
      led(b,.012,.004,.0403,true,0xd84a30,.0028)
    })
    inscription(b,[0,-.067,.0008],.06,.0125,['ИДЭ-3'],0xc7c4b3)
  })
}
// Removable trim on either side of the lamp housing.
export function lampSurround(b:Build,w:number,h:number,i:number){
  const opening=h*.395,depth=(h-opening)*.5-.03
  b.fitting('Lamp surround',[0,0,.045],w,h,()=>{
    for(const s of sides){
      const y=s*(opening+depth+.03)*.5
      b.box([0,y,.007],[w-.02,depth,.016],0xc7c4b3,'soft',.004)
      for(const t of sides)catchPlate(b,t*(w*.5-.065),y,.015,t>0?0:Math.PI)
      b.at([0,y+s*.02,.015],()=>{
        // Slotted return between the panels feeds the lamp ballast.
        for(let k=-4;k<=4;k++){
          b.box([k*.026,0,.0006],[.015,.064,.0012],0x2c302c,'rubber')
          b.detail(()=>b.box([k*.026+.006,0,.0016],[.003,.064,.0022],m.nickel,'metal'))
        }
      })
      if(s>0)b.at([0,0,.015],()=>dataPlate(b,.16,y-.07,0,['*СД1-7','№ '+(12+i)],.07))
    }
  })
}
export function ceilingWing(b:Build,x:number,w:number,h:number,serial:number){
  b.fitting('Ceiling lining',[x,0,.045],w,h,()=>{
    b.box([0,0,.009],[w-.012,h-.016,.018],0xc2bdac,'soft',.004)
    for(const s of sides)for(const t of sides)catchPlate(b,s*(w*.5-.05),t*(h*.5-.05),.018,s>0?0:Math.PI)
    b.at([0,0,.018],()=>dataPlate(b,-w*.5+.075,h*.5-.1,0,['*'+(301+serial)]))
  })
}

// Integrated control panel below the hatch. The console slopes toward
// the operator at the forward end of the central post.
export function integratedPanel(b:Build,at:XYZ){
  const green=0x73825a,face=0xaeb6b3
  b.at(at,()=>{
    const side=(x:number):XYZ[]=>[[x,.115,-.012],[x,.115,.03],[x,-.125,.15],[x,-.15,.15],[x,-.15,-.012]]
    const a=side(-.46),c=side(.46)
    b.strip(a,c,green,'paint')
    for(const [ring,flip] of [[a,false],[c,true]] as [XYZ[],boolean][]){
      const [p,q,r,s,t]=ring
      const quad=(i:XYZ,j:XYZ,k:XYZ,l:XYZ)=>flip?b.quad(l,k,j,i,green):b.quad(i,j,k,l,green)
      quad(p,q,r,s);quad(p,s,t,t)
    }
  })
  b.at([at[0],at[1]-.005,at[2]+.0905],()=>b.fitting('Integrated control panel',[0,0,0],.9,.26,()=>{
    cover(b,[0,0,.008],.88,.246,.01,face,'paint',.008)
    studs(b,[0,0,.008],.856,.222,false,.005)
    b.at([0,0,.008],()=>{
      inscription(b,[-.2,.103,.0008],.36,.0135,['*ИНТЕГРИРОВАННЫЙ ПУЛЬТ УПРАВЛЕНИЯ'],face)
      inscription(b,[.33,.103,.0008],.11,.012,['ИнПУ   17КС'],face)
      // Numeric registers and their command keypad.
      for(let j=0;j<2;j++)for(let k=0;k<3;k++){
        const x=-.365+k*.105,y=.055-j*.052
        cover(b,[x,y,.004],.098,.034,.004,m.iron,'metal',.003)
        digits(b,[x,y,.0045],.088,.026,[['0412','1530','-027'],['8806','0091','2718']][j][k],0xe8402a)
        b.detail(()=>inscription(b,[x,y+.0225,.0008],.08,.0085,[['КОМАНДА','МАССИВ','ПАРАМЕТР','АДРЕС','КАНАЛ','ВРЕМЯ'][j*3+k]],face))
      }
      for(let j=0;j<2;j++)for(let k=0;k<7;k++){
        const x=-.4+k*.047,y=-.045-j*.038
        cover(b,[x,y,.008],.04,.028,.008,k===6?(j?0xa83c2b:0x4f7a45):m.bone,'polymer',.002)
        b.detail(()=>k===6?keyText(b,[x,y,.0086],.034,.0115,j?'СБРОС':'ВВОД',j?0xa83c2b:0x4f7a45):
          inscription(b,[x,y,.0086],.032,.0145,['*'+['789АБВ','456123'][j][k]],m.bone))
      }
      // Mode keys grouped by system, each group under one legend bar.
      for(let g=0;g<4;g++){
        const x=-.02+g*.108
        cover(b,[x,.071,.003],.098,.016,.003,0x3c5563,'metal',.002)
        inscription(b,[x,.071,.0036],.088,.0125,['*'+['СУДН','СЭС','СОЖ','СВЯЗЬ'][g]],0xb9cad2,true)
        for(let j=0;j<3;j++)for(let k=0;k<2;k++){
          const u=x-.0245+k*.049,v=.041-j*.035,lit=(g*5+j*2+k)%7===1
          cover(b,[u,v,.008],.043,.026,.008,lit?0x9fbf7c:m.bone,'polymer',.002)
          if(lit)b.box([u,v+.0085,.0083],[.024,.0025,.001],0xa9e07b,'lamp')
          b.detail(()=>inscription(b,[u,v-.002,.0086],.036,.0105,[[['ОСН','РЕЗ'],['ВКЛ','ОТКЛ'],['АВТ','РУЧН']][j][k]],lit?0x9fbf7c:m.bone))
        }
      }
      for(let k=0;k<6;k++){
        toggle(b,[-.05+k*.036,-.089,0],.006,k%4!==2,false)
        inscription(b,[-.05+k*.036,-.0665,.0008],.034,.0085,[['ОСН','РЕЗ','ТВ','СВЕТ','ВД-1','ВД-2'][k]],face)
      }
      for(const [k,t] of ['ЯРК','ЗВУК'].entries())inscription(b,[.205+k*.055,-.1085,.0008],.04,.008,[t],face)
      selector(b,[.205,-.083,0],.0165,.4,m.gun)
      selector(b,[.26,-.083,0],.0165,-.8,m.gun)
      port(b,[.345,-.06,0],.0135,'signal',1)
      port(b,[.395,-.06,0],.0135,'plug',-1)
      for(let k=0;k<5;k++)led(b,.335+k*.018,-.095,.0004,k!==1,k===4?0xe0ab34:0x7fbf5e,.0036)
      b.detail(()=>{for(let k=0;k<3;k++)head(b,.418,.05-k*.04,0,.004)})
    })
  }),[-Math.atan2(.12,.24),0,0])
}

// Feed-through beside the console, wired to it and to the deck conduit.
export function junctionBox(b:Build,at:XYZ,side:number){
  const tint=0x9aa39a
  b.fitting('Junction box',at,.2,.2,()=>{
    b.box([0,.02,.03],[.17,.13,.06],0x6f7871,'metal',.006)
    cover(b,[0,.02,.0655],.176,.136,.007,tint,'paint',.007)
    studs(b,[0,.02,.0655],.154,.114,false,.0044)
    inscription(b,[0,.068,.0662],.09,.012,['*КРОСС  К-'+(side>0?2:1)],tint)
    for(let i=0;i<3;i++){
      const x=-.05+i*.05
      port(b,[x,.028,.0655],.0125,i===1?'signal':'plug',i%2?1:-1)
      b.detail(()=>inscription(b,[x,.0485,.0662],.026,.0085,['Ш'+(i+1)],tint))
    }
    const inward=-side
    b.cable([[inward*.05,.028,.1],[inward*.054,.012,.122],[inward*.085,-.018,.108],[inward*.13,-.03,.08],[inward*.18,-.03,.055]],.0062,0x25272a,'rubber',24,9)
    b.cable([[side*.05,.028,.1],[side*.054,.005,.124],[side*.062,-.05,.112],[side*.07,-.11,.07],[side*.074,-.16,.03]],.0062,0xdedbcf,'rubber',24,9)
    b.box([side*.064,-.06,.055],[.022,.014,.11],m.gun,'polymer',.003)
  })
}
