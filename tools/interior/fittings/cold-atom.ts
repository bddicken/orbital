import {Build,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {cover,grab,latch,led,metal as m,screw,studs,vent} from './mechanical'
import {legend,stock,warning} from './markings'
import {pad} from './restraints'
import {line,loops,patch,plumbing} from './lines'
import {dataSocket,port,toggle} from './ports'
import {coolantPin,dataPin,powerPin} from './utilities'
import {lcd} from './express'

const pair=[-1,1]
const enamel=0xdcdedc
const ink=[0x31815a,m.shell,m.ceramic,0x336b4f,0x92332b]
const white=[m.ceramic,m.tape,m.shell,0xaaa99f,m.ceramic]

// EXPRESS 7 in Destiny. The small electronics box in the row above
// and the large science instrument below are separate units.
function atomMark(b:Build){
  b.decal([-.373,-.155,.02055],.106,.11,tile('Cold Atom Lab',148,146,g=>{
    const field=g.createRadialGradient(93,51,12,78,74,85)
    field.addColorStop(0,'#5eacc4');field.addColorStop(.42,'#255470');field.addColorStop(1,'#0b293d')
    g.fillStyle=field;g.fillRect(0,0,148,146)
    g.strokeStyle='#c6dbdf';g.lineWidth=1.5
    for(const a of [.13,1.19,2.21]){
      g.beginPath();g.ellipse(74,50,43,13,a,0,Math.PI*2);g.stroke()
      g.fillStyle='#e6ebe4';g.beginPath();g.arc(74+43*Math.cos(a),50+43*Math.sin(a),3,0,Math.PI*2);g.fill()
    }
    g.fillStyle='#e8f5ea';g.font='bold 35px Helvetica';g.textAlign='center'
    g.fillText('CAL',74,124)
    g.font='9px Helvetica';g.fillText('Cold Atom Laboratory',74,139)
  }))
}

function bigBox(b:Build){
  cover(b,[0,0,.009],.934,.53,.081,m.nickel,'metal')
  cover(b,[0,0,.02],.928,.524,.021,enamel)
  for(const t of pair){
    for(let j=0;j<=9;j++)screw(b,(j-4.5)*.099,t*.249,.02,.0042)
    for(let j=-2;j<=2;j++)screw(b,t*.451,j*.082,.02,.0042)
    for(let j=-2;j<=2;j++)screw(b,-.089+t*.089,.104*j,.02,.0049)
  }
  legend(b,[.14,.077,.02044],.213,.031,'Cold Atom Lab')
  legend(b,[.071,.207,.02051],.123,.015,'Science Instrument')
  stock(b,[.08,.187,.02067],.086,21)
  atomMark(b)
  for(const x of [-.27,.052])for(const t of pair)pad(b,[x,(x>0?.161:-.156)+.04*t,.02],.054,.051,0xd6d7d4)
  cover(b,[-.089,0,.023],.145,.45,.006,0xc8c9c6)
  cover(b,[-.089,.003,.025],.141,.445,.005,0xd4d4d3)
  legend(b,[-.047,.087,.02554],.067,.01,'Power Status')
  const terms=['CAMERAS','NORMAL','RF MODULE','LASER AMP','CONTROL','FANS','PSU','BUS','IFACE','COOLER','ON','AUX']
  cover(b,[-.033,.012,.027],.019,.137,.003,0x45505a,'metal',.003)
  for(let k=0;k<12;k++){
    const y=.072-.01091*k
    led(b,-.033,y,.027,k>=8,0x307fea,.0037)
    b.detail(()=>legend(b,[-.068,y,.02564],.046,.0081,terms[k]))
  }
  b.detail(()=>{
    legend(b,[-.064,-.074,.0256],.079,.009,'BLUE    STANDBY')
    legend(b,[-.06,-.085,.0256],.087,.009,'GREEN   SCIENCE')
    legend(b,[.134,-.182,.02056],.107,.018,'Magnetometer')
  })
  // Right-hand brass manifold with two turned unions.
  const gold=0x96753e
  cover(b,[.389,-.104,.076],.082,.147,.06,gold,'metal',.004)
  b.disc([.389,-.104,.082],.033,.036,0xb69152,'metal',16)
  b.disc([.389,-.104,.103],.023,.012,gold,'metal',8)
  studs(b,[.389,-.104,.076],.071,.127,false,.0033)
  b.rod([.389,-.192,.053],[.389,.074,.053],.018,gold,'metal',10)
  for(const y of [.033,.079]){
    b.rod([.389,y-.012,.053],[.389,y+.012,.053],.021,m.nickel,'metal',6)
    b.rod([.389,y,.053],[.369,y,.077],.009,m.tungsten,'metal')
  }
  b.rod([.391,.026,.053],[.327,.026,.053],.017,m.nickel,'metal',6)
  port(b,[.334,.026,.02],.0223,'blank')
  b.box([.389,.148,.05],[.053,.103,.059],m.tungsten,'metal')
  b.box([.389,.176,.056],[.054,.056,.061],0xbf8625,'metal')
  port(b,[.389,.122,.08],.017,'signal')
  port(b,[-.344,.1,.02],.0185,'blank')
  cover(b,[-.351,.177,.05],.193,.048,.037,m.ceramic)
  warning(b,[-.361,.177,.05062],.084,'impact')
  for(const s of pair){
    const x=s<0?-.087:.392
    const y=s<0?.257:.317
    b.box([x,y,.062],[.073,.047,.087],m.nickel,'metal')
    b.rod([x,y-.055,.107],[x,y+.029,.107],.03,m.aluminum,'metal',14)
    for(const k of pair)b.rod([x,y+k*.032-.005,.107],[x,y+k*.032,.107],.0312,k===1?gold:m.tungsten,'metal',14)
    plumbing(b,[[x,y-.024,.107],[x,y-.112,.107],[x+.045,y-.112,.107]],.0114)
  }
  // Tight rewind of the sensor cable next to the magnetometer.
  patch(b,[.254,.123,.02],[.289,-.132,.02],[
    [.266,.111,.051],[.318,.046,.079],...loops([.22,-.045,.097],.076,.071,2.31,.0083,1.24),
    [.275,-.012,.106],[.299,-.063,.106],[.297,-.128,.067],
  ],.00368,{jacket:'insulation',color:0x1a1c21,ties:[.154,.572,.822],tags:[[.286,'IF  5']]})
}

function electronics(b:Build){
  cover(b,[0,0,.019],.461,.298,.092,m.shell)
  legend(b,[.135,.113,.0195],.111,.016,'Power Electronics')
  cover(b,[-.02,.091,.068],.181,.051,.056,m.ceramic)
  b.box([.065,.092,.054],[.012,.051,.043],m.aluminum,'metal')
  for(const s of pair)screw(b,.066,.092+s*.015,.077,.0032)
  for(const s of pair){
    b.disc([s*.17,.028,.034],.039,.032,m.gun,'rubber',14)
    b.disc([s*.17,.028,.061],.022,.027,m.nickel,'metal',9)
    dataSocket(b,[s*.103,-.096,.019],.069,15)
    for(const t of pair)screw(b,s*.216,t*.131,.019,.0051)
  }
  cover(b,[0,-.09,.025],.108,.052,.014,m.aluminum,'metal')
  dataSocket(b,[0,-.09,.026],.073,15,true)
  legend(b,[0,-.054,.01953],.085,.011,'TELEMETRY')
  for(const x of [-.047,.047]){
    port(b,[x,.04,.019],.012,'blank')
    b.disc([x,.04,.035],.0127,.005,0xb6762b,'metal',7)
  }
  legend(b,[-.146,.116,.01963],.098,.015,'Cold Atom Lab')
  stock(b,[.172,.083,.01953],.071,16)
  for(const j of pair)b.at([j*.015,-.031,.02],()=>screw(b,0,0,0,.0029))
}

function ductCase(b:Build){
  cover(b,[0,0,.01],.462,.301,.069,m.shell)
  for(const s of pair){
    const x=-.058+s*.083
    const z=s>0?.172:.151
    cover(b,[x,.012,z],.154,.198,z+.002,m.aluminum,'metal',.007)
    cover(b,[x,.012,z+.003],.146,.193,.006,0x9c9c94,'metal',.004)
    legend(b,[x+.012,.022,z+.00356],.055,.014,s<0?'EXHAUST':'INLET')
    studs(b,[x,.012,z+.003],.132,.169)
    pad(b,[x-.028,-.03,z+.003],.041,.033,m.shell)
  }
  cover(b,[.162,.002,.014],.113,.211,.006,m.deck)
  lcd(b,[.162,.041,.014],.08,.041)
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    const x=.132+i*.02,y=-.002-j*.02
    b.box([x,y,.018],[.02,.019,.008],m.black,'rubber')
    b.box([x,y,.025],[.011,.01,.009],m.ceramic)
    b.detail(()=>legend(b,[x,y,.02991],.01,.009,String(i+4*j),'foil'))
  }
  for(const j of pair){
    toggle(b,[.16+j*.021,.089,.013],.006)
    latch(b,.208*j,.127,.01,j<0?-.47:3.76,.012)
  }
  b.box([-.013,-.126,.015],[.388,.02,.009],m.aluminum,'metal')
  for(let i=0;i<12;i++){
    const x=(i-5.5)*.032-.013
    b.rod([x-.015,-.134,.023],[x+.015,-.134,.023],.0055,i%2?m.tungsten:m.silver,'metal',9)
  }
}
function payloads(b:Build){
  b.at([-.235,.155,0],()=>ductCase(b))
  b.at([-.235,-.155,0],()=>electronics(b))
  for(const i of pair){
    const y=.155*i
    cover(b,[.235,y,.012],.463,.302,.083,i>0?m.shell:0xdeddd6)
    for(const s of pair)for(const t of pair)screw(b,.235+.211*t,y+.133*s,.012,.00459,true)
  }
  cover(b,[.061,.156,.023],.087,.277,.017,m.nickel,'metal')
  legend(b,[.219,.168,.0125],.201,.026,'FIBER OPTICS')
  legend(b,[.214,.195,.0126],.143,.017,'MADE IN SPACE')
  stock(b,[.201,.251,.01241],.097,18)
  for(const side of pair)port(b,[.147,.084+side*.033,.012],.0151,'blank')
  vent(b,[.351,.163,.012],.13,.171,true)
  cover(b,[.07,-.142,.016],.076,.198,.006,m.deck)
  for(const s of pair){
    toggle(b,[.071,-.142+s*.046,.016],.0081,s>0)
    port(b,[.375,-.154+.047*s,.012],.0181,s>0?'signal':'power')
    b.disc([.375,-.154+.047*s,.034],.012,.007,s<0?m.red:m.green,'paint',11)
  }
  grab(b,[.23,-.153,.012],.132,.033,.0043)
  // Laminated routing note in a clear sleeve.
  b.at([.213,-.072,.019],()=>{
    b.box([0,0,0],[.176,.104,.005],m.tape,'soft')
    legend(b,[0,.023,.003],.152,.023,'CAL  Fiber Optic')
    legend(b,[0,-.014,.003],.138,.018,'Do not re-route')
    b.box([0,0,.00395],[.19,.115,.0015],m.silver,'instrumentGlass')
  },[-.043,.006,.094])
}

function jumpers(b:Build){
  const top=.357,bottom=-.426
  const data=(i:number,y=bottom):XYZ=>[dataPin[i],y,.0064]
  const power=(i:number,y=bottom):XYZ=>[powerPin[i],y,.0064]
  for(const i of [0,1]){
    const x=.061,y=.097+.117*i
    patch(b,[i?dataPin[2]:powerPin[2],top,.0064],[x,y,.023],[
      [.149+.099*(1-i),.386,.093],[.093+.06*(1-i),.32,.118-i*.027],
      [.038,.231-i*.011,.093+i*.044],[.061,y,.075],
    ],.0084,{jacket:'loom',leads:ink,ties:[.163,.412,.659,.859],
      tags:[[.374,i?'W202':'serial']],index:4})
  }
  patch(b,data(1,top),[-.125,.288,.01],[
    [-.219,.354,.085],[-.168,.322,.116],[-.123,.296,.074],
  ],.0071,{jacket:'fabric'})
  patch(b,power(1,top),[-.024,.099,.011],[
    [-.151,.362,.101],[-.082,.312,.134],[-.038,.224,.139],[-.001,.133,.089],
  ],.00776,{jacket:'loom',leads:ink,ties:[.199,.364,.502,.877],tags:[[.59,'28 VDC']]})
  patch(b,[coolantPin[0],.36,.005],[-.407,-.127,.071],[
    [-.065,.357,.091],[-.286,.38,.154],[-.465,.332,.196],[-.493,.113,.215],
    [-.495,-.102,.177],[-.432,-.132,.151],
  ],.0119,{jacket:'braid',tags:[[.411,'serial']],index:13},true)
  patch(b,[coolantPin[1],.36,.005],[-.065,-.127,.071],[
    [.063,.371,.076],[.18,.366,.146],[.503,.244,.17],[.515,-.107,.13],
    [.384,-.267,.098],[.056,-.321,.127],[-.078,-.217,.144],[-.069,-.138,.142],
  ],.0111,{jacket:'braid',tags:[[.661,'serial']],index:2},true)
  // Data lead runs down to the connector at the elbow of the panel.
  port(b,data(2),.0141,'plug')
  line(b,[[-.235,-.245,.064],[-.238,-.25,.119],[-.182,-.27,.134],
    [.039,-.328,.135],[.115,-.413,.112],[.126,-.426,.042]],.00731,
    {jacket:'fabric',tags:[[.416,'DATA']]})
  patch(b,data(0),[-.396,-.646,.02],[
    [-.417,-.445,.093],[-.436,-.524,.12],[-.419,-.597,.151],[-.386,-.642,.1],
  ],.0096,{jacket:'braid',tags:[[.324,'serial']],index:7})
  patch(b,power(0),[-.279,-.641,.02],[
    [-.359,-.427,.104],[-.372,-.481,.149],...loops([-.249,-.599,.157],.108,.122,1.94,.0174,2.37),
    [-.319,-.554,.121],[-.266,-.643,.094],
  ],.0087,{jacket:'loom',leads:white,ties:[.094,.11,.168,.211,.258,.313,.358,.396,.427,.481,.535,.581,.635,.702,.763,.829,.881,.945]})
  patch(b,power(2),[.301,-.893,.02],[
    [.196,-.443,.083],[.254,-.471,.116],[.284,-.554,.138],[.305,-.726,.126],
    [.306,-.869,.097],[.299,-.907,.072],
  ],.0081,{jacket:'fabric',tags:[[.619,'serial']],index:1,ties:[.184,.673,.867]})
  for(const i of [0,1]){
    const x=i?.392:-.087,y=i?-.537:-.597
    const r=.0114
    port(b,[coolantPin[i],-.423,.005],.0172,'hose')
    line(b,[[coolantPin[i],-.423,.054],[coolantPin[i]+.012,-.415,.102],
      [i?.201:.099,-.416,.157+i*.023],[i?.407:.057,-.523,.15],
      [x+.064,y,.11],[x+.042,y,.107]],r,{jacket:'braid',ties:[.196,.89],tags:i?[[.337,'FLEX']]:[]})
    b.rod([x+.043,y,.107],[x+.069,y,.107],.0142,0x9a7139,'metal',9)
  }
  patch(b,data(1),[-.386,-.244,.019],[
    [-.228,-.434,.071],[-.276,-.405,.118],[-.389,-.298,.141],[-.403,-.244,.11],
  ],.0066,{jacket:'loom',leads:white,ties:[.22,.384,.58,.776],tags:[[.672,'serial']],index:5})
  patch(b,data(3),[.439,-.643,.02],[
    [.308,-.424,.087],[.335,-.493,.136],...loops([.365,-.537,.171],.123,.077,1.88,.011,.773),
    [.442,-.528,.134],[.441,-.642,.079],
  ],.0049,{jacket:'insulation',color:m.black,ties:[.22,.409,.561,.787],tags:[[.127,'serial']]})
  grab(b,[0,-.742,.014],.971,.231,.0134,0x135e85)
  b.rod([-.245,-.742,.245],[.085,-.742,.245],.0138,0x3d555b,'metal')
  // One jumper to either side of the retaining rail.
  patch(b,[-.428,-.923,.02],[.334,-.607,.021],[
    [-.416,-.912,.072],[-.319,-.851,.193],[-.161,-.761,.263],[-.059,-.731,.275],
    [.144,-.736,.259],[.233,-.7,.193],[.313,-.63,.084],
  ],.0038,{jacket:'insulation',color:m.black,ties:[.363,.476,.594],tags:[[.092,'J8']]})
}

export function coldAtom(b:Build){
  payloads(b)
  b.at([0,-.742,0],()=>bigBox(b))
  jumpers(b)
}
