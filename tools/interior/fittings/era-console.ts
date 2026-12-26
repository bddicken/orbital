import {Build} from '../mesh'
import {laptop} from '../equipment'
import {led,metal as m,vent} from './mechanical'
import {rim} from './shell'
import {selector,toggle} from './ports'
import {procedureBook} from './procedures'
import {speaker} from './nauka-bays'
import {alloy,art,box,breakerBoard,connector,cover,cream,door,hank,lathe,legend,mount,paddle,panel,pen,primer,rail,slate,strip,stud,studRow,tag,webbing} from './nauka-panels'

const sides=[-1,1],shell=0x30363a

// Rugged video monitor on a tilting yoke. The live picture sits inside a
// gasketed bezel, with softkeys along the foot and cooling fins behind.
function monitor(b:Build,x:number,index:number){
  b.at([x,.279,.227],()=>{
    box(b,[0,0,-.012],[.41,.288,.034],shell,'anodized',.008)
    b.detail(()=>{for(let i=0;i<16;i++)box(b,[-.18+i*.024,0,-.033],[.004,.24,.012],0x3c4347,'anodized')})
    rim(b,[0,0,.036],.425,.303,.018,.024,.034,0x4a5155,'anodized',4)
    rim(b,[0,.011,.037],.402,.262,.008,.006,.008,0x15181a,'rubber',3)
    box(b,[0,.012,.031],[.4,.258,.012],0x121517,'rubber')
    b.display([0,.011,.041],.392,.252,index===0?2:3)
    for(let k=0;k<8;k++){
      const u=-.112+k*.032
      box(b,[u,-.1365,.0385],[.022,.0115,.005],0xaeb2aa,'polymer',.002)
      b.detail(()=>legend(b,[u,-.1365,.0412],.018,.0062,['КАМ 1','КАМ 2','КАМ 3','КАМ 4','МАСШ','ЯРК','КОНТР','МЕНЮ'][k]))
    }
    b.disc([.165,-.1365,.04],.0078,.012,0x23282b,'grip',16)
    box(b,[-.17,-.1365,.0375],[.016,.005,.004],0x83b175,'lamp');b.signal([-.17,-.1365,.04],.0035,0x83b175)
    legend(b,[0,.1435,.0364],.16,.0105,index===0?'ВИДЕО  •  ЛОКОТЬ ERA':'СИНОПТИКА  •  ERA','dark')
    for(const s of sides){
      box(b,[s*.219,-.02,-.004],[.014,.11,.05],alloy,'metal',.003)
      b.at([s*.229,-.02,-.004],()=>{b.disc([0,0,0],.017,.014,0x2a2f32,'grip',18);b.disc([0,0,.009],.007,.006,m.nickel,'metal',6)},[0,s*Math.PI/2,0])
      b.detail(()=>{for(const t of sides)stud(b,s*.2,t*.139,.036,.0042,m.nickel)})
    }
  },[.033,-Math.sign(x)*.106,0])
  box(b,[x,.27,.186],[.16,.12,.05],primer,'metal',.004)
}

function guarded(b:Build,x:number,y:number,z:number,name:string,on:boolean){
  b.at([x,y,z],()=>{
    toggle(b,[0,0,0],.0074,on,false)
    // Red flip-up cover, hinged above the lever.
    b.at([0,.021,.012],()=>{
      box(b,[0,on?.017:-.021,.012],[.022,.042,.003],0xb8301f,'polymer',.001)
      for(const s of sides)box(b,[s*.0105,on?.017:-.021,.005],[.0018,.042,.014],0xb8301f,'polymer')
    },[on?-1.1:0,0,0])
    b.rod([-.013,.021,.009],[.013,.021,.009],.003,m.nickel,'metal',8)
    legend(b,[0,-.026,.0006],.058,.012,name,'foil')
  })
}

/** Control post of the European Robotic Arm. */
export function eraConsole(b:Build,w:number,h:number){
  b.fitting('ERA control post',[0,0,0],w,h,()=>{
    panel(b,0,.86,w,.36)
    box(b,[0,.195,.092],[w-.006,.96,.12],primer,'metal',.004)
    door(b,-w*.25,-.79,w*.5,.48,'151');door(b,w*.25,-.79,w*.5,.48,'152',{side:-1})
    panel(b,0,-.42,w,.25,.092,cream,.2)
    strip(b,-.12,.965,.092,.66,.05,'ERA  •  ЕВРОПЕЙСКИЙ МАНИПУЛЯТОР')
    tag(b,.4,.965,.092,'345')
    breakerBoard(b,-.26,.815,.092,.3,.16,'РШП-ERA',9)
    speaker(b,.03,.815,.092,.056)
    // Paper joint limits and base points in a clipped sleeve.
    b.at([.3,.8,.092],()=>{
      box(b,[0,0,.002],[.29,.17,.003],0xd9dcd8,'polymer');eraCard(b,.0042)
      for(const s of sides)box(b,[s*.1,.083,.006],[.026,.016,.01],0x2b2f31,'polymer',.003)
    },[0,0,-.012])
    // Main switch panel over the monitors.
    b.at([0,.557,.153],()=>{
      cover(b,[0,0,.02],w-.03,.206,.02,slate,'paint',.008)
      legend(b,[-.3,.082,.0206],.3,.02,'ПУЛЬТ УПРАВЛЕНИЯ МАНИПУЛЯТОРОМ','dark')
      for(const [i,t] of ['ПИТАНИЕ А','ПИТАНИЕ Б','НАГРЕВ','ТОРМОЗ','ЗАХВАТ 1','ЗАХВАТ 2'].entries())guarded(b,-.425+i*.074,.02,.02,t,i<3)
      for(const [i,t] of ['ГОТОВ','ДВИЖЕНИЕ','ЗАХВАТ','ТОРМОЗ','НАГРЕВ','ПРЕДЕЛ','СБОЙ СВЯЗИ','АВАРИЯ'].entries()){
        const u=.082+(i%4)*.078,v=.046-Math.floor(i/4)*.038,lit=[0,3,4].includes(i)
        box(b,[u,v,.0225],[.072,.031,.006],0x24292b,'polymer',.002)
        box(b,[u,v,.026],[.066,.025,.003],lit?0x86a873:i>5?0x7f3a30:0x8c8f86,'polymer')
        legend(b,[u,v,.0278],.058,.014,t,lit?'light':'foil')
      }
      for(const [i,t] of ['КАМЕРА','СКОРОСТЬ','РЕЖИМ'].entries()){selector(b,[-.4+i*.1,-.062,.02],.0175,[-.6,.3,1.1][i]);legend(b,[-.352+i*.1,-.062,.0206],.043,.011,t,'foil')}
      for(let i=0;i<5;i++)connector(b,-.04+i*.057,-.063,.02,.0135,i!==3,'Ш'+(i+1))
      for(const [i,t] of ['ВИДЕО А','ВИДЕО Б'].entries()){connector(b,.29+i*.075,-.063,.02,.0155,true,t)}
      studRow(b,w-.03,.206,.02,.16)
    })
    for(const s of sides)monitor(b,s*.2205,s<0?0:1)
    desk(b,w)
    sidesOfDesk(b)
    // Video and data leads drop behind the monitors to the switch panel.
    for(const [i,x] of [-.04,.017,.074,.188,.29,.365].entries()){
      const s=x<.09?-1:1,tone=[0x23282a,0xd8d5c7,0x23282a,0x39607e,0x23282a,0xd8d5c7][i]
      b.cable([[x,.494,.205],[x,.478,.225],[x+s*.02*(i%2),.455,.205],[s*(.035+.045*(i%3)),.44,.19],[s*(.05+.045*(i%3)),.4,.185]],.0048,tone,'rubber',18,7)
    }
    for(const s of sides){
      const x=s*.482
      b.cable([[s*.4,.13,.2],[s*.452,.1,.2],[x,.03,.2],[x,-.12,.19],[x,-.3,.17],[x*.96,-.42,.15],[s*.42,-.45,.112]],.0085,s<0?0x24292b:0xd3d0c3,'rubber',30,8)
      connector(b,s*.42,-.45,.092,.014,true)
      for(const y of [-.02,-.2,-.33])box(b,[x,y,.188],[.026,.014,.026],alloy,'metal',.003)
    }
  })
}
function desk(b:Build,w:number){
  const y=-.2,top=y+.004
  // Folded aluminium tray with an anti-slip mat and rounded front edge.
  box(b,[0,y-.022,.306],[w*.945,.034,.49],0xa7aaa2,'metal',.008)
  box(b,[0,y-.004,.32],[w*.92,.012,.44],0xd3d3c7,'paint',.004)
  for(const s of sides)box(b,[s*w*.468,y+.006,.306],[.014,.03,.478],0xb6b8b1,'metal',.004)
  box(b,[0,y+.003,.345],[.46,.004,.34],0x3a423d,'rubber')
  b.at([0,y-.02,.556],()=>rail(b,0,0,-.046,w*.8,false,.058,.0125),[0,0,0])
  for(const s of sides){
    b.rod([s*.4,y-.04,.47],[s*.4,-.5,.12],.013,m.silver,'metal',14);b.rod([s*.4,y-.09,.417],[s*.4,-.42,.19],.0165,0x8f9490,'metal',14)
    box(b,[s*.4,-.508,.115],[.05,.056,.05],alloy,'metal',.005);box(b,[s*.4,y-.047,.462],[.04,.03,.06],alloy,'metal',.005)
    b.detail(()=>{for(const k of sides)stud(b,s*.4+k*.015,-.515,.14,.0045,m.nickel)})
  }
  laptop(b,[0,.02,.278],[.095,.011,.014],{foot:[.076,-.121,.151],elbow:[.115,-.068,.184],side:1},0,.913,-1.651)
  // Flight procedures lie open on the left, under two elastic cords.
  b.at([-.332,top+.003,.4],()=>procedureBook(b,[0,0,0],.05),[-Math.PI/2,0,0])
  b.at([.34,top+.002,.33],()=>{
    // Trackball and its wrist rest, a timer and two tethered pens.
    box(b,[0,.045,.012],[.13,.15,.024],0x33393d,'polymer',.009);box(b,[0,-.05,.009],[.13,.05,.018],0x262b2e,'rubber',.008)
    b.sphere([0,.06,.027],[.024,.024,.018],0x9d2f24,'polymer')
    b.at([0,.06,.024],()=>lathe(b,[0,0,0],[[.031,-.003],[.031,.003],[.027,.005],[.0245,.002],[.0245,-.003]],alloy,'machined'))
    for(const s of sides)box(b,[s*.043,.058,.024],[.028,.05,.007],0x454c51,'polymer',.003)
    for(let i=0;i<3;i++)box(b,[(i-1)*.036,.007,.024],[.03,.018,.006],0x454c51,'polymer',.0025)
    pen(b,[.0,-.115,.012],0x1c4d86,.06);pen(b,[.005,-.145,.012],0x1d1f21,-.04);webbing(b,[.0,-.13,.019],.07,.016,Math.PI/2,0x24282b,.002)
    legend(b,[0,.112,.0245],.08,.01,'КУРСОР','dark')
  },[-Math.PI/2,0,0])
}
function sidesOfDesk(b:Build){
  // Emergency stop on the right hand side, camera selector on the left.
  b.at([.35,.033,.152],()=>{
    box(b,[0,0,.025],[.2,.16,.05],0xe0b92b,'paint',.01);box(b,[0,.0,.0505],[.182,.142,.002],0xd9b027,'paint')
    b.disc([.0,.01,.056],.037,.012,0x2a2f31,'polymer',28)
    lathe(b,[0,.01,.062],[[.018,-.004],[.018,.012],[.034,.016],[.037,.022],[.036,.032],[.027,.038],[0,.04],[0,-.004]],0xc02718,'polymer')
    legend(b,[0,.063,.0518],.15,.022,'СТОП ERA','red');legend(b,[0,-.052,.0518],.15,.016,'ПОВЕРНУТЬ  ДЛЯ  СБРОСА','yellow')
    b.detail(()=>{for(const i of sides)for(const j of sides)stud(b,i*.087,j*.067,.0515,.0045,m.nickel)})
  })
  b.at([-.35,.033,.152],()=>{
    cover(b,[0,0,.05],.2,.16,.05,slate,'paint',.008)
    for(let j=0;j<2;j++)for(let i=0;i<4;i++){
      const on=j===0&&i===1||j===1&&i===3
      box(b,[-.069+i*.046,.03-j*.043,.0525],[.036,.032,.008],0x23282a,'rubber',.003);box(b,[-.069+i*.046,.03-j*.043,.057],[.029,.025,.007],on?0x9dbb70:0xd6d5c9,'polymer',.0025)
      b.detail(()=>legend(b,[-.069+i*.046,.03-j*.043,.0608],.022,.011,(j?'Б':'А')+(i+1)))
    }
    legend(b,[0,.066,.0506],.16,.014,'КОММУТАТОР  ВИДЕО','dark');selector(b,[-.055,-.056,.05],.0125,.5);led(b,-.02,-.056,.05,true,0x5fd07c);connector(b,.03,-.057,.05,.0105,true);connector(b,.07,-.057,.05,.0105,true)
  })
  vent(b,[0,-.42,.092],.42,.12,true);hank(b,-.33,-.42,.092,.05,0x2b2f32,4,12)
  mount(b,.29,-.37,.092);mount(b,.35,-.37,.092);paddle(b,-.47,-.31,.092,Math.PI/2,.9);paddle(b,.47,-.36,.092,Math.PI/2,.9)
}
function eraCard(b:Build,z:number){
  b.decal([0,0,z],.278,.158,art('ERA reach card',556,316,0.72,g=>{
    g.fillStyle='#f5f3ea';g.fillRect(0,0,556,316);g.fillStyle='#1d2429';g.font='bold 19px Helvetica';g.fillText('БАЗОВЫЕ ТОЧКИ И ЗВЕНЬЯ  ERA',14,26,528);g.fillRect(14,33,528,2)
    // Side elevation of the arm: seven joints, two limbs, two effectors.
    g.strokeStyle='#23303a';g.lineWidth=9;g.lineCap='round';g.beginPath();g.moveTo(52,176);g.lineTo(205,82);g.lineTo(365,164);g.stroke()
    g.lineWidth=5;g.beginPath();g.moveTo(52,176);g.lineTo(38,206);g.moveTo(365,164);g.lineTo(378,196);g.stroke()
    g.fillStyle='#b9582c';for(const [x,y] of [[52,176],[38,206],[205,82],[365,164],[378,196]]){g.beginPath();g.arc(x,y,7,0,7);g.fill()}
    g.fillStyle='#1d2429';g.font='14px Helvetica'
    for(const [t,x,y] of [['Захват 1',12,232],['Плечо',72,186],['Локоть',220,72],['Кисть',300,186],['Захват 2',345,224],['5,0 м',98,116],['5,0 м',292,112]] as const)g.fillText(t,x,y)
    g.font='14px Helvetica'
    for(const [i,t] of ['Длина              11,3 м','Масса              630 кг','Груз            до 8000 кг','Точность          5 мм','Скорость        0,1 м/с'].entries())g.fillText(t,406,58+i*21,142)
    g.strokeStyle='#23303a';g.lineWidth=1.4
    const cols=[14,96,250,400,542];for(const x of cols){g.beginPath();g.moveTo(x,246);g.lineTo(x,306);g.stroke()}
    for(const y of [246,266,286,306]){g.beginPath();g.moveTo(14,y);g.lineTo(542,y);g.stroke()}
    for(const [r,row] of [['Точка','Место','Положение','Питание'],['БТ-1','МЛМ, ПГО','плоскость II','27 В, готова'],['БТ-3','МЛМ, ГА','плоскость IV','27 В, готова']].entries())for(const [c,t] of row.entries())g.fillText(t,cols[c]+6,261+r*20,cols[c+1]-cols[c]-10)
  }))
}
