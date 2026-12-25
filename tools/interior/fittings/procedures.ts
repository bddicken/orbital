import {Build,Random,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {cover,metal as m,screw} from './mechanical'
import {inscription,stock} from './markings'
import {webbing} from './restraints'
import {sheet} from './flexible'

const paper=0xe9e9e5,edge=[0xe2dfd6,0xdad9d5,0xdbd9d0,0xf3f3eb,0xc8c7bd]

function logSheet(consoleLog:boolean){
  // A sample inventory page with the same visual hierarchy as the
  // ring-bound procedures in the service module.
  return tile('Onboard log page '+consoleLog,408,544,g=>{
    g.fillStyle='#f5f4f0';g.fillRect(0,0,408,544)
    g.fillStyle='#28272a'
    g.font='bold 11px Helvetica'
    g.fillText('БОРТОВАЯ ДОКУМЕНТАЦИЯ',50,24)
    g.fillText(consoleLog?'СМ       04.07':'МЛМ      04.02',292,24)
    g.fillRect(42,32,342,1.7)
    g.font='bold 14px Helvetica'
    g.fillText(consoleLog?'ТРЕНАЖЁР  •  ВЕДОМОСТЬ':'ПЕРЕЧЕНЬ ОБОРУДОВАНИЯ',94,55)
    g.font='11px Helvetica'
    const words=['Время начала работы','Номер и обозначение изделия','Наименование эксперимента','Место хранения',
      'Инвентарный номер','Документация','Оборудование для видеозаписи','Осветительные приборы',
      'Фотокамера, комплект объективов','Крепления, зажимы, ремни','Модуль питания','Комплект инструментов']
    for(let i=0;i<6;i++){
      g.fillText((i+1)+'.   '+words[i],57,80+i*16)
      g.fillText('.....................................',241,80+i*16)
    }
    g.fillStyle='#e1c84b';g.fillRect(49,178,330,16)
    g.fillStyle='#222526';g.font='bold 11px Helvetica';g.fillText('ВЕДОМОСТЬ     №  1',145,190)
    g.font='11px Helvetica'
    for(let i=0;i<8;i++){
      const v=177+i*17
      if(i>=1){
        g.fillText(String(i),57,v+12);g.fillText(words[i+4],91,v+12)
        g.fillText((consoleLog?'СМ   ':'МЛМ  ')+(i+3),274,v+12)
        g.fillText(i%3===0?'2':'1',344,v+12)
      }
      g.fillRect(48,v,332,1)
    }
    for(const x of [48,83,268,322,379])g.fillRect(x,195,1,102)
    g.fillRect(48,177,1,19);g.fillRect(379,177,1,19)
    g.fillText('Примечания',53,327)
    for(let i=0;i<8;i++)g.fillRect(50,338+i*18,329,1)
    g.fillText('Дата',62,493);g.fillText('Подпись',238,493)
    g.fillRect(45,505,332,2)
    g.fillText(consoleLog?'СМ    ЗВЕЗДА':'МЛМ     НАУКА',48,525);g.fillText('13   /   28',337,525)
  })
}

export function procedureBook(b:Build,p:XYZ,angle=0,consoleLog=false){
  b.at(p,()=>{
    cover(b,[0,0,.005],.277,.331,.007,0x655f56,'rubber',.009)
    const r=new Random(10471)
    for(let i=0;i<9;i++){
      const z=.006+.0025*i
      b.at([.012+r.range(-.003,.002),r.range(-.002,.001),z],()=>{
        b.box([0,0,0],[.219,.294,.00282],edge[i%5],'soft')
      },[0,0,r.range(-.025,.019)])
    }
    const surface=(u:number,v:number):XYZ=>[.011+(u-.5)*.218,(v-.5)*.294,
      .0325+.00187*Math.sin(u*4.31+v*.746)+.014*u**8*(.5+.5*Math.cos(6*v+.272))+.0024*u*Math.sin(13*v)]
    sheet(b,12,14,surface,0xffffff,'print',logSheet(consoleLog))
    const x=-.11
    b.box([x,0,.007],[.025,.293,.01],m.nickel,'metal',.004)
    for(const y of [-.115,0,.115]){
      b.at([x+.001,y,.021],()=>{
        b.hoop([0,0,0],.021,.00194,m.silver,'metal',24)
        b.box([-.015,-.01,0],[.008,.009,.009],m.tungsten,'metal')
      },[-Math.PI/2,0,0])
      b.disc([x+.021,y,.0343],.0044,.00094,m.iron,'paint',16)
    }
    for(let i=0;i<3;i++)b.box([.126,.091-i*.041,.022-i*.0026],[.025,.018,.0016],
      [0xbfc799,0xe0bf6e,0xb4c2cc][i],'soft')
    for(const t of [-1,1]){
      b.box([.147*t,-.062-.03*t,.021],[.022,.026,.044],m.nickel,'metal')
      screw(b,.147*t,-.06-.03*t,.043,.004)
    }
    webbing(b,[0,-.062,.043],.291,.02,-.202,0xc0aa89,-.005)
    b.detail(()=>{
      for(const t of [-1,1])screw(b,-.11,t*.14,.012)
    })
  },[0,0,angle])
}

export function files(b:Build,at:XYZ){
  b.fitting('Flight files',at,.435,.426,()=>{
    cover(b,[0,0,.001],.432,.416,.093,0x635e52,'metal')
    const r=new Random(23981)
    const tags=['БС','ФОТО','ВКД','БВ','СМ','ТО','СУДН','СОЖ','СВ','ПЛАН']
    for(let i=0;i<10;i++){
      const u=-.18+i*.04,y=r.range(-.017,.017),depth=r.range(.07,.097)
      b.at([u,y,.004],()=>{
        b.box([0,0,depth*.5],[.037,.329,depth],paper,'soft',.005)
        for(const s of [-1,1]){
          b.box([.017*s,0,depth*.5],[.002,.332,depth+.007],m.ceramic,'paint')
          b.at([0,s*.11,depth+.009],()=>{
            b.hoop([0,0,0],.017,.00164,m.nickel,'metal',16)
          },[0,.236,0])
        }
        b.detail(()=>{
          for(let j=0;j<9;j++){
            const v=(j-4)*.00336
            b.box([v,0,depth+.0003],[.0015,.325,.0017],edge[j%5],'soft')
          }
        })
        b.at([0,.09,depth+.017],()=>{
          const color=[0x75bfc4,0xdde4d5,0xdea48b,0xa8c08c,0xb6acbf][i%5]
          cover(b,[0,0,.002],.025,.059,.003,color,'polymer',.0034)
          b.at([0,.003,.00264],()=>inscription(b,[0,0,0],.047,.014,['*'+tags[i]],color),[0,0,Math.PI/2])
          b.hoop([0,.024,0],.0034,.00086,m.tungsten,'metal',10)
        },[.38,.08,r.range(-.214,.237)])
      },[.024,r.range(-.074,.062),.055])
    }
    for(const s of [-1,1]){
      b.box([0,s*.193,.063],[.44,.027,.134],m.tungsten,'metal')
      b.box([0,s*.194,.129],[.445,.032,.01],m.nickel,'metal')
      for(const k of [-1,1])screw(b,k*.199,s*.193,.134)
    }
    stock(b,[.11,-.193,.135],.062,9)
    webbing(b,[0,-.008,.132],.562,.019,.718,0xaba99b,-.007)
    for(const s of [-1,1]){
      b.box([s*.208,s*.184,.127],[.023,.044,.015],m.iron,'metal',.004)
      screw(b,s*.208,s*.17,.134)
    }
  })
}
