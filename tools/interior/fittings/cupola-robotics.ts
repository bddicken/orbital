import {Euler,Vector3} from 'three'
import {Build,X,Z,type XYZ} from '../mesh'
import {controller} from './hand-controls'
import {services} from './cupola-services'
import {commandPanel,monitor} from './robotics'
import {cover,metal as m,screw,studs} from './mechanical'
import {legend,stock,warning} from './markings'
import {keyboard} from './keys'
import {line} from './lines'
import {annulus} from './rings'
import {pad} from './restraints'
import {port} from './ports'

const frame=0x24272c,ink=0x181b22,alloy=0x838483
const sides=[-1,1]

// The monitor supports on the flight unit are articulated in two places.
// Arrange them in the raised observation pose. The sloping space between
// the two short posts gives access to the shutter drive under window 2.
function link(b:Build,points:XYZ[],r:number){
  for(let i=1;i<points.length;i++)b.rod(points[i-1],points[i],r,frame,'anodized',14)
  for(const p of points){
    b.at(p,()=>{
      b.disc([0,0,0],r*1.45,r*2.2,ink,'anodized',18)
      b.disc([0,0,r*1.1],r*.85,.003,alloy,'machined',14)
      b.detail(()=>screw(b,0,0,r*1.1+.002,.0044,true))
    })
  }
}
function displays(b:Build){
  for(const i of [-1,0,1]){
    const x=.28*i,y=.045-i*i*.016,z=.174+i*i*.062
    const angle:XYZ=[.038,-.441*i,-i*.019]
    const plug=i<0?.059:-.059
    b.at([x,y,z],()=>{
      monitor(b,i+1)
      b.at([plug,-.037,-.062],()=>port(b,[0,0,0],.009,'plug'),[0,Math.PI,0])
    },angle)
    const foot:XYZ=i?[i*.357,-.183,.068]:[.079,-.183,.068]
    const joint:XYZ=[x+(i?i*.025:.056),-.102,z-.077]
    const top:XYZ=[x+(i?-.019*i:.023),y-.048,z-.069]
    link(b,[foot,joint,top],.013)
    b.rod(top,[x,y-.029,z-.046],.015,frame,'anodized')
    const end=i?i*.238:-.039
    // Start in the angled socket's local frame. Lead the bundle around
    // the inside of the elbow so no cable passes through the linkage.
    const rear=(offset:number):XYZ=>new Vector3(plug,-.037,-.062-offset)
      .applyEuler(new Euler(...angle)).add(new Vector3(x,y,z)).toArray()
    const route:XYZ[]=[rear(.022),rear(.038),[end,y-.087,z-.117],
      [end+i*.011,-.116,z-.099],[end,-.158,.042],[end,-.184,.018],
      [end,-.237,.023],[i*.218,-.267,.012],[i*.218,-.267,-.012]]
    line(b,route,.0046,{color:0x8a857f,ties:[.3,.655],tags:[[.48,'MON '+(i+2)]]})
  }
}

// The support computer occupies a separate inclined tray between the
// hand controllers. Exposed hinges tie the screen to the keyboard base.
function laptop(b:Build){
  b.at([.087,-.468,.128],()=>{
    b.at([0,.115,0],()=>{
      cover(b,[0,0,0],.309,.223,.021,frame,'polymer',.006)
      cover(b,[0,.006,.003],.287,.188,.005,0x0d1015,'polymer',.003)
      b.display([0,.006,.00388],.278,.181,3)
      legend(b,[0,-.1,.00056],.099,.013,'PCS  /  CUP','dark')
      for(const side of sides){
        screw(b,.145*side,.102,0,.0026)
        screw(b,.145*side,-.099,0,.0026)
        b.rod([.113*side,-.112,.003],[.137*side,-.112,.003],.008,m.iron,'metal',12)
      }
    },[-.102,0,0])
    b.at([0,-.01,.082],()=>{
      b.box([0,0,-.008],[.315,.172,.018],ink,'polymer',.006)
      keyboard(b,[0,.009,.0013],.299,.126,true)
      // The base is tilted toward the operator. Put the strain relief
      // on the aft edge, where the cable can pass below the hinge.
      b.box([.069,.087,-.009],[.021,.016,.011],m.gun,'rubber',.0013)
      b.rod([.069,.092,-.009],[.069,.103,-.009],.0052,ink,'rubber')
      b.box([0,-.066,.003],[.086,.015,.003],blackPad,'paint',.001)
    },[-1.455,0,0])
  })
}
const blackPad=0x303237

// The two upper saddle clamps wrap the blue rail. The lower standoffs
// seat against the frame under the light-blocking fabric.
function mounts(b:Build,s:number){
  const x=s*.333
  b.at([x,-.208,-.018],()=>{
    annulus(b,[0,0,.016],.0255,.01725,.032,alloy,'metal',24)
    for(const t of sides)annulus(b,[0,0,.013*t+.001],.026,.025,.002,ink,'rubber',24)
  },[0,Math.PI/2,0])
  b.box([x,-.196,.012],[.031,.057,.024],frame,'anodized',.003)
  b.rod([x,-.204,.023],[s*.343,-.183,.067],.0125,frame,'anodized')
  b.detail(()=>{
    for(const dx of sides)screw(b,x+.008*dx,-.216,.024,.0032)
    stock(b,[s*.344,-.183,.093],.026,s+17)
  })
  cover(b,[s*.308,-.453,-.089],.066,.071,.0348,m.iron,'metal',.005)
  studs(b,[s*.308,-.453,-.089],.052,.052,true,.0036)
  b.rod([s*.313,-.453,-.092],[s*.327,-.453,.034],.014,alloy,'metal')
  b.rod([s*.327,-.453,.032],[s*.319,-.453,.064],.0137,ink,'anodized')
  b.disc([s*.318,-.453,.067],.022,.031,frame,'anodized',14)
  screw(b,s*.318,-.453,.083,.0051)
}

const dcpAngle=-1.072
const dcpOrigin:XYZ=[-.263,-.452,.201]
function powerLines(b:Build){
  for(const j of [0,1]){
    const x=.104+.043*j
    const px=x+dcpOrigin[0]
    const toDesk=(d:number):XYZ=>new Vector3(x,d,-.041)
      .applyAxisAngle(X,dcpAngle).add(new Vector3(...dcpOrigin)).toArray()
    const plug:XYZ=[px+.017,-.27,-.035]
    port(b,plug,.012,'plug',j?1:-1)
    b.at(toDesk(.107),()=>port(b,[0,0,0],.012,'plug'),[dcpAngle-Math.PI/2,0,0])
    line(b,[toDesk(.136),toDesk(.161),[px+.004,-.386,.017],[px+.019,-.348,.013],
      [px+.022,-.293,.021],[plug[0],plug[1],.016],[plug[0],plug[1],-.004]],.0062,
      {jacket:j?'tracer':'loom',color:j?m.iron:m.bone,tags:[[.556,j?'DATA':'PWR']],ties:[.29,.81]})
  }
  port(b,[.126,-.269,-.035],.0082,'plug')
  const rear=(y:number):XYZ=>new Vector3(.069,y,-.009)
    .applyAxisAngle(X,-1.455).add(new Vector3(.087,-.478,.21)).toArray()
  line(b,[rear(.101),rear(.117),[.177,-.456,.046],[.169,-.406,.019],[.128,-.368,.032],
    [.117,-.32,.042],[.126,-.269,.016],[.126,-.269,-.014]],.00395,
    {jacket:'tracer',ties:[.18,.57,.828],tags:[[.428,'PCS']]})
}

function deck(b:Build){
  b.rod([-.381,-.184,.067],[.381,-.184,.067],.016,ink,'anodized',16)
  for(const s of sides){
    mounts(b,s)
    b.box([s*.344,-.183,.067],[.054,.053,.051],frame,'anodized',.005)
    b.rod([s*.317,-.183,.066],[s*.317,-.499,.064],.014,frame,'anodized')
    b.rod([s*.324,-.504,.058],[s*.304,-.503,.253],.011,ink,'anodized')
    b.rod([s*.311,-.503,.124],[s*.317,-.457,.068],.0095,alloy,'metal')
    b.detail(()=>studs(b,[s*.344,-.183,.093],.034,.033,false,.0033))
  }
  // Signal inputs and a short loom that feeds the support computer.
  cover(b,[0,-.277,-.035],.535,.076,.047,frame,'anodized',.008)
  studs(b,[0,-.277,-.035],.511,.059)
  for(const i of [-1,0,1]){
    port(b,[.218*i,-.267,-.035],.0093,'plug')
    legend(b,[.218*i,-.298,-.0347],.054,.011,'CH '+(i+2),'foil')
  }
  b.rod([-.317,-.31,-.034],[.317,-.31,-.034],.012,ink,'anodized')
  for(const s of sides)b.rod([s*.317,-.297,.064],[s*.317,-.31,-.039],.012,frame,'anodized')
  b.box([.175,-.522,.175],[.501,.058,.242],frame,'anodized',.007)
  b.box([.161,-.52,.295],[.516,.034,.015],ink,'rubber',.006)
  b.box([-.245,-.555,.154],[.336,.072,.222],frame,'anodized',.006)
  powerLines(b)
  b.at(dcpOrigin,()=>{
    b.box([0,0,-.04],[.375,.214,.068],ink,'anodized',.009)
    commandPanel(b)
  },[dcpAngle,0,0])
  b.rod([-.307,-.283,.079],[-.164,-.283,.079],.011,alloy)
  b.at([-.222,-.287,.129],()=>controller(b,-1),[-.032,.104,0])
  b.at([.322,-.464,.218],()=>controller(b,1),[-1.43,-.144,0])
  b.box([.322,-.562,.203],[.124,.124,.126],alloy,'metal',.006)
  warning(b,[.318,-.583,.267],.084,'lift')
  stock(b,[.129,-.522,.3038],.081,19)
  for(const [x,w] of [[-.056,.041],[.012,.055],[.218,.031],[.312,.062],[.383,.023]]){
    pad(b,[x,-.521,.30237],w,.027)
  }
  for(const x of [-.087,.059,.19,.261,.36,.404])screw(b,x,-.52,.30243,.0034,true)
}

export function robotics(b:Build){
  b.face([.65,0,0],X.clone().negate(),Z,()=>{
    b.fitting('Cupola robotic workstation',[0,0,0],.886,.756,()=>{
      deck(b)
      services(b)
      displays(b)
      laptop(b)
    })
  })
}
