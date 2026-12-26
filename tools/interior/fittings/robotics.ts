import {Build,type XYZ} from '../mesh'
import {label,listCard,tile} from '../atlas'
import {laptop} from '../equipment'
import {cover,grab,led,metal as m,screw,studs,vent} from './mechanical'
import {legend,stock,warning} from './markings'
import {line,patch} from './lines'
import {selector,toggle,port} from './ports'
import {controls} from './controls'
import {controller} from './hand-controls'

const pair=[-1,1]
const black=0x191b1d,screen=0x111419,housing=0x25272a
const light=0x65b97e

function pinStripe(b:Build,x:number,y:number,w:number,h:number){
  for(const s of pair){
    b.box([x+s*.5*w,y,.0006],[.00078,h,.0005],m.tape)
    b.box([x,y+s*.5*h,.0006],[w,.00087,.00052],m.tape)
  }
}

function button(b:Build,x:number,y:number,w:number,h:number,caption:string,lit=true){
  b.box([x,y,.0022],[w,h,.006],0x101215,'rubber')
  b.box([x,y,.0051],[w-.002,h-.002,.003],m.iron,'metal')
  const face=lit?0x58ad70:m.ceramic
  b.box([x,y,.0074],[w-.004,h-.004,.0036],face,lit?'lamp':'paint',.0012)
  if(caption)b.decal([x,y,.00942],w-.005,h-.005,label(caption,lit?'#72df89':'#dfe0d7','#13191c',
    w>.028?85:46,29),0xffffff,lit?'screen':'print')
}

// Robotics display and control panel, from ISS065-E-364787. The
// switches have boots, guard loops, rims and independent caps.
export function commandPanel(b:Build){
  // Integrate the two luminous banks separately from the cabin controls.
  // Their keycaps illuminate the recess edges and exposed toggle guards.
  b.diffuser([-.092,-.066,.0101],.149,.045,.00278,[.214,1,.296],true)
  b.diffuser([-.092,.001,.0101],.147,.048,.00191,[.205,1,.276],true)
  const W=.365,H=.207
  cover(b,[0,0,0],W,H,.036,black,'anodized')
  for(const s of pair)for(const k of [-1,0,1])
    screw(b,k*.174,s*.098,0,.00269,true)
  const title=(x:number,y:number,w:number,txt:string)=>legend(b,[x,y,.00105],w,.0086,txt,'black')
  for(const [x,y,w,h,txt] of [
    [-.062,.068,.222,.047,'CAMERA COMMAND'],[.113,.068,.122,.047,'BRAKES'],
    [-.092,.023,.163,.034,'MONITOR SELECT'],[-.092,-.012,.163,.031,'MULTIPLEX UNIT'],
    [-.092,-.064,.163,.061,'CAMERA SELECT'],[.026,.008,.067,.065,'JOINT SELECT'],
    [.026,-.064,.067,.06,'PANEL LIGHTS'],[.119,.001,.11,.075,'ARM CONTROL'],
  ] as const){
    pinStripe(b,x,y,w,h)
    title(x,y+h*.5,txt.length*.00491,txt)
  }
  for(let i=0;i<3;i++){
    const x=-.146+.054*i
    button(b,x,.02,.031,.02,'MON '+(i+1))
    b.button([x,.02,.0103],.047,.028,'monitor',i)
  }
  for(const [i,x] of [-.151,-.119,-.066,-.034].entries())
    button(b,x,-.015,.029,.018,['A  L','A  R','B  L','B  R'][i])
  for(let i=0;i<10;i++){
    const x=-.1544+(i%5)*.0314,y=i<5?-.052:-.08
    button(b,x,y,.026,.021,String(i))
    b.button([x,y,.0104],.03,.026,'camera',i)
  }
  selector(b,[.026,.012,0],.0162,.438,0x909493)
  selector(b,[.026,-.067,0],.0147,-.33,0x8e9597)
  for(const y of [.012,-.067])b.detail(()=>{
    for(let i=-4;i<=4;i++)b.at([.026,y,.001],()=>{
      b.box([0,.0213,0],[.0012,.0042,.00071],m.tape)
    },[0,0,i*.53])
  })
  for(let i=0;i<6;i++){
    const x=-.155+i*.036
    toggle(b,[x,.066,0],.00564,i%3!==1)
    title(x,.086,.026,['RATE','FOCUS','ZOOM','IRIS','PAN','TILT'][i])
    if(i===2)b.button([x,.066,.0234],.034,.039,'zoom',1)
  }
  for(let i=0;i<4;i++){
    const x=.072+i*.029
    b.disc([x,.067,.003],.0093,.007,m.red,'paint',9)
    selector(b,[x,.067,.007],.0079,.209*i,m.gun)
    grab(b,[x-.012,.067,.001],.022,.021,.0019,m.aluminum,true)
    title(x,.085,.025,['BASE','END','BOOM','LEE'][i])
  }
  toggle(b,[.08,-.002,0],.0064,true)
  button(b,.119,.017,.027,.017,'ON')
  button(b,.155,.017,.023,.017,'EXT',false)
  for(const x of [.119,.155])toggle(b,[x,-.016,0],.0056,false)
  button(b,.082,-.054,.026,.018,'ON',false)
  toggle(b,[.082,-.078,0],.0054)
  const stop=tile('RWS stop',142,82,g=>{
    g.fillStyle='#e9e6dd';g.fillRect(0,0,142,82)
    g.fillStyle='#a32820'
    for(let x=-90;x<160;x+=86){
      g.beginPath();g.moveTo(x,82);g.lineTo(x+82,0);g.lineTo(x+121,0);g.lineTo(x+39,82);g.fill()
    }
  })
  b.decal([.137,-.067,.00124],.072,.052,stop)
  button(b,.137,-.067,.042,.028,'STOP',false)
  for(const s of pair)grab(b,[.137+s*.026,-.067,0],.031,.017,.0024,m.nickel,true)
}

export function monitor(b:Build,index:number){
  const w=.274,h=.196
  cover(b,[0,0,.017],w,h,.049,0x22242b,'polymer',.005)
  b.box([0,0,-.044],[.158,.142,.036],black,'anodized',.004)
  b.at([0,0,-.062],()=>{
    studs(b,[0,0,0],.14,.126,true,.0034)
    stock(b,[-.038,.044,.00025],.059,index+8)
  },[0,Math.PI,0])
  cover(b,[.007,0,.023],.242,.176,.009,screen,'polymer',.004)
  b.display([.007,0,.02387],.229,.162,2,index)
  // The programmable keys and separate bolted side plates are visible
  // from the aisle at a grazing angle on the two outboard heads.
  for(const s of pair){
    b.at([s*.136,0,-.008],()=>{
      cover(b,[0,0,.0025],.036,.173,.004,m.tungsten,'metal',.003)
      for(const t of pair){
        b.box([0,t*.051,.0027],[.003,.047,.00065],black,'rubber')
        screw(b,-.009,t*.031,.0026,.0029)
      }
      stock(b,[.001,0,.00295],.029,6+index)
    },[0,s*Math.PI/2,0])
    for(const t of pair)screw(b,s*.13,t*.091,.017,.0025)
  }
  b.at([-.121,0,.017],()=>{
    cover(b,[0,-.034,.001],.021,.05,.00145,m.tape,'paint',.001)
    cover(b,[0,-.034,.0014],.018,.047,.0006,black,'rubber',.001)
    for(const s of pair){
      const y=-.034+.011*s
      b.box([0,y,.0027],[.014,.016,.0029],m.iron,'polymer',.00105)
      legend(b,[0,y,.00431],.012,.013,s>0?'▲':'▼','foil')
    }
    b.box([0,.016,.0014],[.018,.039,.0029],m.gun,'soft',.00082)
    legend(b,[0,.075,.0004],.021,.012,'RWS','dark')
    legend(b,[0,.051,.0004],.019,.008,'MDA','dark')
    led(b,0,-.071,.0009,true,light,.0019)
  })
  legend(b,[-.023,-.089,.01745],.058,.014,'MON '+(index+1))
  // Hook-and-loop tabs vary by display and do not cover active pixels.
  for(const [x,y,w] of [
    [-.092,.089,.028],[.079,.089,.019],[-.074,-.089,.023],[.083,-.089,.028],
  ]){
    const px=x+index*.006
    const color=index===0&&x<0?0xd1cfc8:index===2?0x878783:0xa8abac
    b.box([px,y,.0198],[w,.013,.0058],color,'soft',.00087)
    b.detail(()=>{
      for(const s of pair)b.box([px,y+s*.0048,.02272],[w-.002,.00067,.00053],m.gun,'soft')
    })
  }
  for(const s of pair)b.box([.098*s,0,-.032],[.026,.171,.015],black,'anodized')
}

function boom(b:Build,u:XYZ,v:XYZ){
  b.rod(u,v,.0165,0x242832,'anodized',10)
  for(const [x,y,z] of [u,v]){
    b.disc([x,y,z],.025,.029,black,'anodized',12)
    b.disc([x,y,z+.014],.0113,.008,m.nickel,'metal',8)
    b.detail(()=>screw(b,x,y,z+.018,.005,true))
  }
}

function screenBank(b:Build,y:number,z:number){
  b.rod([-.434,y-.109,z-.153],[.434,y-.109,z-.153],.0185,black,'anodized',10)
  for(const i of [-1,0,1]){
    const x=.282*i,Y=y-Math.abs(i)*.021,Z=z+i*i*.051
    b.at([x,Y,Z],()=>monitor(b,1+i),[-.072,-i*.31,i*.032])
    const a:XYZ=[x-.052,y-.109,z-.151],k:XYZ=[x+.038,y-.091,z-.102]
    boom(b,a,k)
    boom(b,k,[x,Y,Z-.056])
    line(b,[[x+.036,Y,Z-.058],[x+.057,Y-.064,Z-.084],[x+.061,Y-.122,Z-.116],
      [x+.011,y-.135,z-.153],[.411,y-.154-.011*i,z-.161+.01*i]],.00498,
      {color:screen,ties:[.26,.514],tags:i===1?[[.437,'DVI']]:[]})
  }
}

function cueSheets(b:Build){
  for(const [i,a] of [-.078,.052].entries()){
    b.at([i?.192:-.276,-.363,.528],()=>{
      const h=.223,w=.183
      const u=listCard(i?'lab':'video')
      // Two separate sheets folded over the edge of the control box.
      for(let k=0;k<9;k++){
        const edge=(j:number,s:number):XYZ=>{
          const t=j/9
          return [.5*w*s,(.5-t)*h,.013*t*t+s*Math.sin(t*4.2)*.006]
        }
        b.quad(edge(k+1,-1),edge(k+1,1),edge(k,1),edge(k,-1),m.tape,'print',
          [u[0],u[1]+u[3]*k/9,u[2],u[3]/9])
      }
      for(const s of pair){
        const x=s*.052
        b.box([x,.119,-.006],[.02,.028,.021],m.tungsten,'metal')
        b.rod([x-.012,.122,.006],[x+.012,.122,.005],.0048,m.nickel,'metal',7)
        b.cable([[x-.006,.121,.009],[x-.005,.133,.014],[x,.137,.014],[x+.005,.133,.014],[x+.006,.121,.009]],
          .0011,m.aluminum,'metal',9,5)
      }
    },[-.023,-.022,a])
  }
}

export function robotDesk(b:Build,w:number,h:number){
  b.fitting('Robotics workstation',[0,0,.061],w,h,()=>{
    cover(b,[0,0,.022],w-.007,h-.006,.031,m.deck,'metal')
    for(const s of pair){
      cover(b,[s*.229,.101,.063],.451,h-.227,.044,m.shell,'paint',.012)
      b.box([s*.445,.045,.102],[.031,h-.308,.052],m.tungsten,'metal')
      b.rod([s*.444,-.411,.143],[s*.444,.43,.143],.0165,0x17608b,'metal')
      for(let i=-5;i<=5;i++)screw(b,s*.445,.117*i,.127,.00486)
      grab(b,[s*.452,-.491,.062],.234,.112,.012,0x186291,true)
      cover(b,[s*.234,-.495,.1],.423,.196,.041,m.aluminum,'metal')
      vent(b,[s*.242,-.481,.1],.321,.103,true)
      b.rod([s*.413,-.019,.065],[s*.413,.276,.137],.014,m.iron,'metal')
      b.rod([s*.427,.14,.126],[s*.428,-.18,.29],.016,housing,'anodized')
      b.rod([.407*s,.123,.076],[.407*s,.123,.157],.0186,m.black,'anodized')
      for(const j of pair){
        const y=-.083+j*.278
        port(b,[s*.397,y,.064],.016,'blank')
      }
    }
    controls(b,[0,-.706,.029],.925,.183,2)
    controls(b,[-.242,.599,.071],.374,.34,4)
    controls(b,[.242,.599,.071],.374,.34,3)
    line(b,[[-.366,-.047,.067],[-.397,-.142,.127],[-.492,-.132,.175],
      [-.481,.181,.151],[-.474,.518,.176],[-.351,.734,.12],[-.311,.714,.076]],
      .013,{jacket:'loom',ties:[.089,.248,.36,.409,.554,.766,.89],
      leads:[m.black,m.ceramic,0x386a99,m.shell,m.ceramic],tags:[[.437,'LAN  2']]})
    patch(b,[.363,-.356,.063],[.313,.285,.063],[
      [.371,-.345,.146],[.435,-.266,.234],[.461,.111,.21],[.401,.32,.173],[.322,.313,.122],
    ],.0089,{jacket:'loom',color:m.iron,leads:[m.iron,0x317fa9,0x111b21,m.black],
      tags:[[.394,'DATA 7']],ties:[.159,.318,.55,.698,.793]})
    screenBank(b,.273,.284)
    for(const s of pair){
      const x=.444*s
      b.rod([x,.157,.142],[x,.158,.279],.013,black,'anodized')
      b.rod([x,.158,.274],[s*.227,.158,.274],.013,black,'anodized')
      // Two auxiliary SSCs face the aisle at slightly different angles.
      boom(b,[x*.61,.534,.09],[x*.61-.042,.477,.191])
      laptop(b,[.2*s,.579+s*.017,.281],[.016,-.069*s,.037*s],
        {pin:[x*.61-.042,.477,.191],side:s},s===1?1:0,.964,-1.35)
    }
    b.box([0,-.21,.322],[.883,.074,.349],black,'anodized',.008)
    b.box([.188,-.155,.319],[.502,.052,.334],black,'anodized',.006)
    laptop(b,[.109,.049,.273],[-.145,0,0],
      {foot:[.121,-.071,.063],elbow:[.198,-.058,.166]},3,.858,-1.414)
    b.box([-.263,-.228,.319],[.375,.134,.341],housing,'anodized',.012)
    b.at([-.267,-.112,.388],()=>commandPanel(b),[-1.183,0,0])
    b.box([-.265,-.21,.502],[.382,.099,.034],black,'rubber',.009)
    b.box([.198,-.235,.49],[.493,.07,.046],black,'rubber',.006)
    b.rod([-.448,.048,.309],[-.199,.048,.309],.0175,black,'anodized')
    b.at([-.224,.055,.362],()=>controller(b,-1),[-.045,.013,0])
    b.at([.36,-.108,.41],()=>controller(b,1),[-1.416,-.11,0])
    for(let i=0;i<8;i++){
      const x=-.389+.113*i
      b.box([x,-.233,.516],[i%3===2?.051:.029,.021,.004],m.tape,'soft')
    }
    warning(b,[-.395,-.197,.5158],.067,'lift')
    grab(b,[.087,-.258,.324],.196,.117,.0093,m.aluminum)
    cueSheets(b)
  })
}
