import {Build,TAU,V,type XYZ} from '../mesh'
import {rocker} from './controls'
import {metal as m,screw} from './mechanical'
import {annulus,turned} from './rings'
import {hole,sheet,stamp} from './punch'
import {connector,dacron,lamps,lever,manometer,pin,rubberGlove,tag} from './minilab'

const pair=[-1,1]
const pane=0xdfe8e8,white=0xd7dcd9,seal=0x973c2c
const width=.79,back=-.215,front=.185,slope=Math.atan2(.15,.25)

// A loose sleeve gathers behind each clamp, then narrows down to
// the green gauntlet. The hands hang clear of the rack and back wall.
function sleeve(b:Build,side:number){
  const profile=[
    // Depth, radius, offset towards the centre, lift, slack.
    [.012,.099,0,0,0],[.005,.094,0,0,0],[-.012,.092,.001,0,.28],
    [-.034,.087,.003,.001,.67],[-.053,.086,.007,.002,1],
    [-.065,.075,.01,.005,.82],[-.075,.077,.015,.004,.91],
    [-.096,.069,.023,.009,.91],[-.115,.059,.029,.011,.76],
    [-.123,.063,.034,.014,.65],[-.134,.052,.039,.016,.26],[-.144,.045,.042,.017,0],
  ]
  const rows=profile.map(([z,r,x,y,slack],k)=>Array.from({length:28},(_,i):XYZ=>{
    const a=TAU*i/28,phase=a+side*.47+k*.088
    const fold=Math.sin(phase*5+k*.14)+.52*Math.sin(8*a-k*.4)+.23*Math.cos(11*phase)
    const q=r+slack*(.0065*fold+.004*Math.sin(phase*2))
    return [-side*x+q*Math.cos(a),y+q*Math.sin(a),z+slack*(.005*Math.cos(3*a+k*.56)+.0018*fold)]
  }))
  b.loft(rows.reverse(),0xe9e8e0,'soft')
  const wrist:XYZ=[-side*.042,.017,-.137]
  annulus(b,wrist,.051,.041,.02,0xc3d8cc,'polymer',24)
  b.hoop([-side*.042,.017,-.151],.0505,.0018,0x75b6a1,'rubber',24)
  b.at([-side*.036,.017,-.21],()=>rubberGlove(b,side,0x2fae7c,.6,true),[Math.PI/2,0,side*.1])
}

function port(b:Build,s:number){
  turned(b,[0,0,0],[[.128,-.004],[.128,.02],[.124,.024],[.107,.024],
    [.102,.018],[.096,.018],[.096,-.004]],m.silver,'machined',40)
  turned(b,[0,0,0],[[.106,.021],[.106,.026],[.104,.028],[.0975,.028],[.0975,.017]],seal,'rubber',40)
  b.detail(()=>{
    for(let i=0;i<12;i++){
      const a=TAU*i/12
      screw(b,.1155*Math.cos(a),.1155*Math.sin(a),.0239,.0042)
    }
    b.box([s*.09,.099,.025],[.034,.026,.012],0x2a2d2f,'polymer',.003)
  })
  sleeve(b,s)
}

// The transfer port in the sloping pane has a separate, clear lid.
// A hinge on the right and a wire catch opposite hold it on the seal.
function transfer(b:Build){
  annulus(b,[0,0,.011],.109,.091,.016,0xb8c1c4,'metal',40)
  annulus(b,[0,0,.015],.101,.092,.005,seal,'rubber',40)
  turned(b,[0,0,0],[[.104,.014],[.104,.022],[.1,.026],[.091,.026],
    [.091,.02],[.094,.02],[.094,.014]],m.aluminum,'machined',40)
  b.disc([0,0,.0195],.095,.004,pane,'instrumentGlass',40)
  b.detail(()=>{
    for(const s of pair){
      b.box([.109,s*.025,.006],[.025,.015,.011],m.aluminum,'metal')
      b.rod([.114,s*.017,.015],[.114,s*.034,.015],.005,m.nickel,'metal',8)
      b.box([-.11,s*.014,.006],[.021,.009,.013],m.aluminum,'metal')
      b.rod([-.114,s*.014,.011],[-.1,s*.014,.027],.002,m.silver,'metal',6)
    }
    b.rod([.114,-.035,.015],[.114,.035,.015],.0023,m.tungsten,'metal',7)
    b.box([.105,0,.0186],[.023,.03,.008],m.nickel,'metal')
    b.rod([-.1,-.015,.027],[-.1,.015,.027],.002,m.silver,'metal',7)
    b.box([-.116,0,.017],[.015,.04,.006],m.gun,'metal')
  })
}

// The two light units vent through pierced enamel covers. The dark
// grille is set back from the lip of each hole.
function light(b:Build,id:number){
  const enamel=0xc4cdd2
  b.box([0,0,.015],[.073,.269,.032],enamel,'paint',.005)
  b.box([0,.088,.032],[.056,.055,.003],0x252731,'polymer')
  for(const s of pair)b.box([s*.033,0,.032],[.004,.26,.007],enamel)
  const cover=sheet(.074,.27,.004)
  for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
    const x=(i+(j&1)*.5)*.0066,y=j*.0058
    if(x*x+y*y<.021**2)hole(cover,x,.088+y,.0022)
  }
  stamp(b,cover,.037,.002,enamel,'paint',3)
  b.rod([0,-.131,.018],[0,-.161,.018],.0085,0xb7a46a,'metal',10)
  b.detail(()=>{
    b.at([0,-.026,.0377],()=>{
      tag(b,[0,.007,0],.123,.013,'ОСВЕТИТЕЛЬ ОБЩИЙ-'+id,'#c4cdd2','#17191b')
      tag(b,[0,-.007,0],.104,.012,'GENERAL LIGHT-'+id,'#c4cdd2','#17191b')
    },[0,0,Math.PI/2])
    for(const k of pair)screw(b,0,k*.122,.0369,.0038)
    b.rod([0,-.15,.018],[0,-.143,.018],.01,m.nickel,'metal',8)
  })
}

function hood(b:Build){
  const x=width/2
  const profile=[[-.285,back],[-.285,front],[.065,front],[.315,.035],[.315,back]]
  b.box([0,.015,back-.004],[width,.6,.008],0xdde0dc)
  b.box([0,-.291,(back+front)/2],[width,.012,front-back],0xced4d3,'polymer')
  b.quad([-x,.315,.035],[x,.315,.035],[x,.315,back],[-x,.315,back],pane,'instrumentGlass')
  for(const [y,z] of profile)b.rod([.002-x,y,z],[x-.002,y,z],.0075,m.silver,'metal',8)
  for(const s of pair){
    const at=profile.map(([y,z]):XYZ=>[s*x,y,z])
    for(let j=0;j<5;j++){
      const a=V(at[j]),c=V(at[(j+1)%5]),t=.002/a.distanceTo(c)
      b.rod(a.clone().lerp(c,t).toArray(),c.lerp(a,t).toArray(),.0085,m.silver,'metal',8)
    }
    const split:XYZ=[s*x,.065,back]
    for(const corners of [[at[0],at[1],at[2],split],[split,at[2],at[3],at[4]]]){
      const [a,c,d,e]=s<0?corners:corners.reverse()
      b.quad(a,c,d,e,pane,'instrumentGlass')
    }
  }
  // Just one optical surface per window. Stop the acrylic under
  // each flange so no reflection falls across an open glove bore.
  const face=sheet(width,.35)
  for(const s of pair)hole(face,s*.19,-.005,.111)
  b.at([0,-.11,front],()=>stamp(b,face,0,0,pane,'instrumentGlass',20))
  for(const s of pair)b.at([s*.19,-.115,front],()=>port(b,s))
  b.at([0,.19,.11],()=>{
    const lid=sheet(width,Math.hypot(.25,.15))
    hole(lid,0,0,.1)
    stamp(b,lid,0,0,pane,'instrumentGlass',20)
    transfer(b)
    for(const s of pair)b.at([s*.215,0,0],()=>light(b,s<0?1:2))
  },[-slope,0,0])

  // Each lead starts in its lamp socket, passes through two clips
  // on the frame, and plugs into the side of the power supply.
  for(const s of pair){
    b.cable([[s*.215,.063,.207],[s*.219,.044,.214],[s*.25,.028,.203],[s*.33,.03,.199],
      [s*.392,.018,.199],[s*.407,-.03,.189],[s*.407,-.17,.18],[s*.41,-.28,.17],
      [s*.413,-.325,.15],[s*.411,-.345,.13],[s*.397,-.347,.125]],.0034,dacron,'rubber',34,6)
    b.rod([s*.396,-.347,.125],[s*.411,-.347,.125],.0082,m.nickel,'metal',9)
    b.detail(()=>{for(const y of [-.06,-.21])b.box([s*.404,y,.182],[.021,.012,.019],m.gun,'polymer')})
  }
}

function filter(b:Build){
  b.box([0,.21,-.135],[.17,.17,.162],0xe6e5da,'paint',.006)
  b.at([0,.2,-.054],()=>{
    b.box([0,0,.0017],[.14,.122,.004],0x746f67,'polymer')
    for(const s of pair){
      b.box([0,s*.064,.006],[.158,.01,.014],white)
      b.box([s*.074,0,.006],[.01,.12,.014],white)
    }
    b.detail(()=>{
      // Accordion folds held between the rails and the wire guard.
      const edge=(i:number,y:number):XYZ=>[(i-19)*.0036,y,i%2?.009:.002]
      for(let i=0;i<38;i++)
        b.quad(edge(i,-.06),edge(i+1,-.06),edge(i+1,.06),edge(i,.06),0xddd7c4,'soft')
      for(let k=-2;k<=2;k++)b.rod([-.072,k*.021,.011],[.072,k*.021,.011],.0011,m.nickel,'metal',6)
      for(const s of pair){
        b.rod([s*.042,-.062,.0125],[s*.042,.062,.0125],.0012,m.nickel,'metal',6)
        for(const k of pair)screw(b,s*.073,k*.064,.013,.003)
      }
    })
  })
  for(const s of pair){
    b.rod([s*.33,-.286,-.17],[s*.33,.316,-.17],.0032,dacron,'polymer',6)
    b.rod([s*.33,-.28,-.17],[s*.082,.13,-.17],.0026,dacron,'polymer',6)
    b.rod([s*.33,.02,-.17],[s*.33,.02,.186],.0026,dacron,'polymer',6)
  }
}

function tubeRack(b:Build){
  // All seven vials pass through both shelves. A rubber collar on
  // the upper shelf grips each neck just below the screw cap.
  const rack=sheet(.168,.055)
  for(let i=-3;i<=3;i++)hole(rack,i*.0232,0,.0088)
  b.at([.07,-.274,-.12],()=>{
    for(const y of [.038,.07])b.at([0,y,0],()=>stamp(b,rack,0,.003,white,'polymer',6),[-Math.PI/2,0,0])
    b.box([0,.002,0],[.172,.006,.055],m.nickel,'metal')
    for(const s of pair)b.box([s*.083,.036,0],[.004,.071,.057],white,'polymer')
    for(let i=0;i<7;i++)b.at([(i-3)*.0232,0,0],()=>{
      annulus(b,[0,0,.071],.0096,.0071,.0035,0x526366,'rubber',12)
      b.disc([0,0,.055],.0074,.101,pane,'instrumentGlass',12)
      const h=[.048,.041,.058,.037,.045,.053,.052][i]
      b.disc([0,0,.005+h/2],.0064,h,[0xb1473e,0xcdb256,0xb9c7b2][i%3],'polymer',10)
      b.disc([0,0,.104],.0088,.016,i%2?0x2f6da2:m.ceramic,'polymer',12)
      b.disc([0,0,.0948],.008,.0032,i%2?0x31527d:0xa6afaa,'polymer',12)
    },[-Math.PI/2,0,0])
  })
}

// Dishes, lids and retaining clip all share the axis of the stack.
function cultures(b:Build){
  b.at([.24,-.285,-.03],()=>{
    b.disc([0,0,.002],.05,.006,m.nickel,'metal',24)
    for(let i=0;i<3;i++){
      const z=.005+i*.013
      turned(b,[0,0,z],[[.043,.0004],[.043,.01],[.041,.01],[.041,.002],[0,.002],[0,.0004]],pane,'instrumentGlass',24)
      b.disc([0,0,z+.0042],.04,.005,[0xc99c63,0xd8c79c,0xb56a4a][i],'polymer',24)
      annulus(b,[0,0,z+.012],.044,.0405,.0048,white,'polymer',24)
      b.disc([0,0,z+.0114],.042,.0018,pane,'instrumentGlass',24)
    }
    for(const s of pair)b.box([s*.0449,0,.024],[.003,.014,.046],m.silver,'metal')
    b.box([0,0,.0447],[.091,.012,.0028],m.aluminum,'metal')
  },[-Math.PI/2,0,0])
}

// Portable Glavboks-S in Rassvet, with the removable sample tray
// and the pressure indicator between the two sleeve ports.
export function glovebox(b:Build){
  hood(b)
  filter(b)
  b.box([-.02,-.28,-.06],[.36,.011,.211],0xb7bcbb,'metal')
  b.detail(()=>{
    b.box([-.065,-.218,-.13],[.09,.115,.07],0xc3cbc9,'paint',.004)
    manometer(b,[-.065,-.2,-.096],.027,.46,{unit:'Па',top:250,name:'РАЗРЕЖ'})
    lever(b,-.085,-.258,-.095);lever(b,-.045,-.258,-.095,false)
    tubeRack(b)
    cultures(b)
  })
  // The external harness mates with the middle of the three connectors.
  b.at([0,-.35,0],()=>{
    b.box([0,0,-.02],[width+.01,.108,.39],0xaeb8bd,'paint',.007)
    b.at([0,0,.1749],()=>{
      for(const [i,x] of [-.335,-.295,-.255].entries())rocker(b,[x,.013,0],.03,.034,i<2,i<2?0x2f8c56:0xb23327,true)
      b.box([-.14,.009,.002],[.075,.075,.004],m.black,'rubber')
      connector(b,[.02,.005,0],.0165,'green');connector(b,[.09,.005,0],.0165,'mated')
      connector(b,[.17,.005,0],.013,'steel')
      b.detail(()=>{
        for(let i=-3;i<=3;i++)b.box([-.14,.009+i*.0095,.0056],[.066,.003,.004],0x393c3f,'polymer')
        b.disc([-.14,.009,.0079],.014,.002,0x232628,'polymer',14)
        for(let i=0;i<3;i++){
          b.disc([-.06,.028-i*.026,.006],.0082,.012,m.black,'polymer',10)
          b.box([-.06,.031-i*.026,.0123],[.0012,.006,.001],m.ceramic)
        }
        tag(b,[.31,.028,.0008],.12,.018,'ГЛАВБОКС-С','#d9dbd6')
        tag(b,[.31,.004,.0008],.12,.0125,'БЛОК ПИТАНИЯ 27 В','#aeb8bd','#15181a')
        lamps(b,[.31,-.022,0],.036,['СЕТЬ','ВЕНТ','СВЕТ'],0b101)
        for(const s of pair)for(const k of pair)pin(b,s*.385,k*.044,0,.0036)
      })
    })
  })
}
