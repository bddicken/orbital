import {Matrix4} from 'three'
import {feed} from '../../../src/station/lab-feed'
import {label} from '../atlas'
import {indicator} from '../indicators'
import {Build,type XYZ} from '../mesh'
import {cover,metal as m,screw,studs} from './mechanical'
import {selector,toggle} from './ports'
import {inscription,legend,stock} from './markings'
import {pad,webbing} from './restraints'
import {procedureBook} from './procedures'

const sides=[-1,1],beige=0xc4bdaf,gray=0x9c9d98,blue=0x90a1b1,lip=0x738596
const gold=0xeaa814

// Upper fabric panel, tape loops, plates with captive screws and the
// inline switch on a short length of white equipment lead.
export function matingBoard(b:Build){
  b.fitting('Console straps',[0,.483,.053],1.036,.682,()=>{
    cover(b,[0,0,.006],1.048,.664,.009,0xafa99b,'soft')
    for(const s of sides){
      webbing(b,[0,.146*s,.013],1.013,.018,.013*s,0xb89d73,.0027)
      for(const j of [-2,0,2]){
        const x=j*.231
        cover(b,[x,.146*s,.009],.054,.047,.004,m.nickel,'metal',.006)
        studs(b,[x,.146*s,.009],.041,.033,true,.0029)
        b.box([x,.146*s,.017],[.012,.025,.019],m.seal,'rubber',.002)
      }
    }
    for(const j of [-1,0,1]){
      const x=-.287+j*.072
      b.box([x,.087,.016],[.045,.059,.021],m.seal,'rubber',.004)
      stock(b,[x,.087,.0271],.033,j+6)
    }
    b.cable([[-.368,.148,.021],[-.373,.103,.062],[-.328,.063,.077],[-.233,-.032,.086],
      [-.164,-.098,.064],[-.193,-.151,.028]],.0056,0xdddaca,'soft',24)
    b.at([-.216,-.054,.087],()=>{
      cover(b,[0,0,.017],.044,.091,.032,m.gun,'rubber',.006)
      cover(b,[0,.018,.02],.021,.018,.01,beige,'paint',.004)
      legend(b,[0,-.026,.0177],.029,.011,'СВЕТ','black')
    },[0,0,.601])
    b.cable([[-.199,-.091,.082],[-.216,-.122,.052],[-.305,-.127,.033],[-.432,-.181,.026]],.003,m.seal)
    stock(b,[.428,.08,.0067],.106,17)
  })
  b.fitting('Console log',[.437,.464,.099],.198,.242,()=>{
    cover(b,[0,0,0],.187,.249,.041,0x989286,'soft',.012)
    b.local(new Matrix4().makeScale(.621,.716,.803),()=>procedureBook(b,[0,0,.004],-.012,true))
  })
}

// Separate filters and pads around the CRT. The screen insert is fed by
// the trainer. It also participates in light metering and reflections.
export function simvol(b:Build){
  b.fitting('Simvol',[.153,.449,.175],.332,.316,()=>{
    cover(b,[0,0,-.009],.327,.302,.116,0x928c7f,'metal',.012)
    cover(b,[0,0,0],.333,.307,.042,beige,'paint',.009)
    cover(b,[0,.02,.003],.266,.223,.008,m.gun,'rubber',.006)
    cover(b,[0,.02,.0047],.258,.216,.003,0x232326,'rubber',.004)
    b.mark('simvol',[0,.02,.006])
    b.display([0,.02,.006],.251,.208,feed.simvol)
    for(const s of sides){
      for(let j=-1;j<2;j++)pad(b,[.148*s,.021+j*.076,.0004],.028,.043,m.tape)
      for(let j=-1;j<2;j++)pad(b,[j*.094,s>0?.14:-.101,.0004],.052,.016,m.tape)
    }
    cover(b,[0,-.129,.002],.293,.038,.006,m.shell,'paint',.005)
    for(const [j,title] of ['ЯРКОСТЬ','КОНТРАСТ','НАСЫЩЕН'].entries()){
      const x=-.098+.058*j
      inscription(b,[x,-.117,.0028],.046,.008,[title],m.shell)
      for(const s of sides)selector(b,[x+.011*s,-.132,.0024],.0075,-s*.76,m.nickel)
    }
    toggle(b,[.06,-.128,.002],.0051,true,false)
    indicator(b,[.091,-.129,.002],.004,0xc1e14f)
    selector(b,[.12,-.131,.002],.0078,.25,m.nickel)
    inscription(b,[.091,-.141,.0028],.024,.007,['ВКЛ'],m.shell)
    inscription(b,[.119,-.117,.0028],.031,.007,['СБРОС'],m.shell)
    for(const sign of sides)screw(b,.154*sign,-.133,.001)
  })
}

const keyGroups=[
  ['789','456','123','0.−','+×:'],
  ['АБВГДЕ','ЖЗИКЛМ','НОПРСТ','УФХЦЧШ','ЩЪЫЬЭЮ'],
  ['ПК↑','←→','Я↓','СБ','ВК'],
]

function key(b:Build,x:number,y:number,legend:string,w:number,h:number,black:boolean,tint:number){
  const edge=black?0x151516:0x34373b
  b.box([x,y,.002],[w+.0012,h+.0014,.005],edge,'rubber')
  cover(b,[x,y,.0086],w,h,.0077,tint,'polymer',.0019)
  b.detail(()=>{
    const bg=black?'#1d1b1d':tint===gold?'#eaa814':tint===m.red?'#a23427':'#dedacc'
    const fg=black?'#f9e6b7':'#231e1b'
    b.decal([x,y,.00906],w*.841,h*.78,label(legend,bg,fg,Math.max(23,11*legend.length+12),24))
  })
}

export function keypad(b:Build,at:XYZ){
  b.fitting('TORU keypad',at,.218,.219,()=>{
    cover(b,[0,0,-.007],.225,.226,.032,m.gun,'rubber')
    cover(b,[0,0,0],.218,.219,.011,gray,'metal',.006)
    studs(b,[0,0,0],.201,.201,false)
    for(const [group,lines] of keyGroups.entries()){
      for(const [line,keys] of lines.entries()){
        const y=-.008-line*.0172
        const labels=group===2?(line===0?['РК','↑']:line===3?['СБР']:line===4?['ВВОД']:[...keys]):[...keys]
        const width=[.046,.091,.035][group],x=[-.072,.003,.0735][group]
        for(const [j,glyph] of labels.entries()){
          const pitch=width/labels.length
          key(b,x+pitch*(j-(labels.length-1)*.5),y,glyph,pitch-.0021,.0151,true,0x1e1c1e)
        }
      }
    }
    for(const [i,series] of [['1','2','3','4','5','6'],['М','Д','П','Щ','О','Т','Р']].entries()){
      const y=.076-i*.041
      for(const [j,glyph] of series.entries()){
        const x=-.078+.0221*j
        key(b,x,y,glyph,.0203,.018,true,i?0x19191b:0x36363b)
        indicator(b,[x,y-.015,0],.0035,0xe73525,i===0?j===1||j===5:j===0||j===3)
      }
    }
    toggle(b,[.073,.061,0],.0054,true,false)
    toggle(b,[.087,.031,0],.0047,false,false)
    inscription(b,[.074,.083,.0007],.041,.012,['А     Б'],gray)
    inscription(b,[0,-.096,.0007],.146,.011,['*БКУ-Ц   4350-01'],gray)
  })
}

// Raised dividers are part of the cast pushbutton tray. All four
// guarded keys are recessed below their hinged safety covers.
function guard(b:Build,x:number,angle:number){
  const y=.139
  b.rod([x-.025,y,.016],[x+.025,y,.016],.0045,m.nickel,'metal',10)
  for(const s of sides)cover(b,[x+s*.019,y-.023,.018],.004,.049,.019,lip,'metal',.001)
  b.at([x,y,.016],()=>{
    cover(b,[0,-.023,.004],.035,.056,.005,gold,'paint',.004)
    b.box([0,-.043,.0051],[.021,.007,.003],0xe8b52a,'paint',.0012)
    b.detail(()=>{
      b.rod([-.012,0,.002],[.012,0,.002],.0055,gold,'paint',9)
      for(const s of sides)b.rod([s*.014,-.047,.004],[s*.014,-.005,.004],.0016,0xcc8611,'metal',7)
    })
  },[-angle,0,0])
}

export function tray(b:Build){
  b.fitting('TORU commands',[0,-.161,.014],.427,.315,()=>{
    cover(b,[0,0,0],.429,.316,.009,blue,'paint',.009)
    for(const x of [-.206,-.08,.079,.207])cover(b,[x,0,.012],.005,.304,.013,lip,'metal',.002)
    for(const y of [-.145,-.069,.015,.151])cover(b,[0,y,.011],.415,.0047,.012,lip,'metal',.002)
    const x0=[-.143,0,.143],width=[.116,.148,.116]
    const group=[
      ['СЕТЬ','ТЕСТ','СБРОС'],['ТВ 1','ТВ 2','ЦВЕТ','Ч/Б'],['РУО','РУД','АВТ'],
      ['ОСН','РЕЗ','ОТКЛ'],['+Х','−Х','+Y','−Y','+Z','−Z'],['СБЛ','ОЖИД','СТОП'],
      ['МЕНЮ','ИНД','РЕЖ'],['1','2','3','4','5','6'],['ВКЛ','СБР','ОТКЛ'],
    ]
    for(const [i,list] of group.entries()){
      const col=i%3,row=Math.floor(i/3),x=x0[col]
      const y=.038-.083*row,pitch=(width[col]-.007)/list.length
      for(const [j,title] of list.entries()){
        const u=x+(j-(list.length-1)*.5)*pitch
        key(b,u,y,title,pitch-.0028,.021,false,i===8&&j>0?gold:m.bone)
        cover(b,[u,y+.029,.002],.014,.008,.003,m.tungsten,'rubber')
        cover(b,[u,y+.029,.0036],.012,.0057,.002,0xe4c275,'polymer')
        b.detail(()=>inscription(b,[u,y+.017,.0007],pitch*.915,.0075,[title],blue))
      }
    }
    for(const [j,x] of [-.179,-.108,.108,.179].entries()){
      key(b,x,.113,['1','2','3','4'][j],.029,.027,false,gold)
      guard(b,x,[1.402,.32,1.327,.08][j])
      indicator(b,[x,.086,.001],.0036,0xdab139,j===0||j===2)
    }
    for(const sign of sides){
      key(b,.022*sign,.109,sign<0?'ОТМ':'СТОП',.037,.023,false,m.red)
      for(const j of [-1,1])screw(b,.056*sign,.111+j*.024,.001,.0037)
    }
    inscription(b,[0,.135,.001],.09,.012,['*СБЛИЖЕНИЕ'],blue)
    for(const x of [-.143,0,.143])cover(b,[x,.078,.012],.111,.0034,.013,lip,'metal',.001)
  })
}
