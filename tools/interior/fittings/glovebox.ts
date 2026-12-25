import {CatmullRomCurve3,Matrix4,Path,Shape,ShapeGeometry,Vector3} from 'three'
import {Build,TAU,square,type XYZ} from '../mesh'
import {metal as m,cover,grab,latch,led,screw,studs,vent} from './mechanical'
import {annulus,ringBolts,turned} from './rings'
import {digits} from './digits'
import {legend,placard,stock,warning} from './markings'
import {dataSocket,port,status,toggle} from './ports'
import {line,patch} from './lines'
import {rim} from './shell'
import {workLight} from './work-light'

const sides=[-1,1]
const W=.453,H=.3185,D=.5
const face=.393,centre=.066
const gold=0xb6994c,steel=0xaaa296

// Six pairs of fan inlets, with a stamped three-spoke guard in front
// of each mesh. The service side faces +z towards the operator.
function filter(b:Build,x:number,y:number,index:number){
  b.at([x,y,-D+.009],()=>{
    b.disc([0,0,0],.048,.003,0x524f45,'rubber',20)
    annulus(b,[0,0,.006],.0475,.044,.004,gold,'metal',20)
    b.disc([0,0,.005],.0078,.003,gold,'metal',11)
    for(let j=0;j<3;j++)b.at([0,0,.004],()=>{
      b.box([.023,0,0],[.045,.0075,.0031],gold,'metal')
    },[0,0,(index*.573+j/3)*TAU])
    b.detail(()=>{
      screw(b,0,0,.0067,.0025,true)
      b.at([0,0,.00185],()=>{
        for(let k=-9;k<=9;k++){
          const u=k*.00456
          const span=2*Math.sqrt(.044**2-u*u)
          b.box([u,0,0],[.00081,span,.00052],m.nickel,'metal')
          b.box([0,u,-.00031],[span,.00083,.00051],m.tungsten,'metal')
        }
      },[0,0,.663])
    })
  })
}
function rear(b:Build){
  b.box([0,0,-D-.008],[.929,.656,.016],steel,'metal')
  for(let k=-1;k<=1;k++){
    const x=k*.251
    cover(b,[x,.263,-D+.004],.241,.075,.004,m.tungsten,'metal')
    b.at([x,.263,-D+.005],()=>{
      vent(b,[0,0,0],.217,.053,true)
      rim(b,[0,0,.013],.241,.076,.013,.008,.014,m.aluminum,'metal',2)
    })
    cover(b,[x,-.168,-D+.007],.217,.218,.008,m.nickel,'metal')
    studs(b,[x,-.168,-D+.007],.201,.203,false)
    for(let i=0;i<4;i++)filter(b,x+(i%2-.5)*.101,-.118-Math.floor(i*.5)*.101,4*k+i)
  }
  cover(b,[-.193,.087,-D+.005],.309,.238,.006,m.aluminum,'metal')
  for(const x of [-.329,-.056])for(const y of [-.014,.188]){
    b.disc([x,y,-D+.027],.0074,.048,m.silver,'metal',9)
    b.disc([x,y,-D+.033],.011,.007,m.nickel,'metal',8)
    b.disc([x,y,-D+.054],.0048,.014,m.iron,'metal',7)
  }
  b.detail(()=>{
    for(let i=-2;i<=2;i++)for(let j=0;j<4;j++)screw(b,-.193+.052*i,.177-.06*j,-D+.005,.0037)
    for(const s of sides)for(let i=0;i<12;i++)screw(b,.426*s,.261-.047*i,-D+.0002,.0046)
  })
  for(let i=0;i<3;i++){
    const y=.161-.089*i
    if(i!==1)port(b,[-.391,y,-D],.014,i===0?'signal':'blank')
    legend(b,[-.394,y+.031,-D+.0007],.068,.012,['EXP POWER','EXP DATA 1','EXP DATA 2'][i],'foil')
  }
  b.disc([.022,.17,-D+.009],.032,.018,m.iron,'metal',16)
  b.disc([.022,.17,-D+.019],.028,.004,m.deck,'metal',18)
  ringBolts(b,[.022,.17,-D+.021],.0235,5,.0032)
  legend(b,[.022,.17,-D+.0215],.037,.012,'GN2')
  for(let i=0;i<2;i++){
    const x=.019+.089*i
    latch(b,x,.111,-D+.001,Math.PI,.0141)
    port(b,[x,.024,-D+.001],.0142,i?'plug':'blank')
    legend(b,[x,.081,-D+.001],.043,.015,i?'VENT':'VAC','foil')
  }
  for(const s of sides){
    // Side transfer locks and smaller ports. These use the same bore
    // profile as the two rings in the front glazing.
    b.at([s*W,-.028,-.254],()=>{
      b.box([0,.028,-.006],[D,.656,.012],0x948f81,'metal')
      b.disc([0,0,.003],.203,.008,m.gun,'metal',40)
      annulus(b,[0,0,.017],.217,.191,.017,m.aluminum,'metal',40)
      annulus(b,[0,0,.018],.193,.181,.01,m.iron,'rubber',36)
      ringBolts(b,[0,0,.017],.205,26,.0044)
      b.disc([0,0,.008],.181,.004,0x787871,'metal',40)
      b.disc([s*.072,-.054,.015],.083,.011,m.tungsten,'rubber')
      b.disc([s*.072,-.054,.021],.079,.01,m.deck,'metal')
      annulus(b,[s*.072,-.054,.026],.087,.079,.009,m.nickel)
      ringBolts(b,[s*.072,-.054,.026],.083,8,.0027)
      port(b,[-s*.128,.228,0],.016,s===-1?'supply':'return')
      grab(b,[0,.136,.012],.103,.029,.0064)
    },[0,-s*Math.PI/2,0])
  }
}

function deck(b:Build){
  for(const s of sides){
    b.box([0,(H+.0075)*s,-D*.5],[.918,.015,D],0xa49b89,'metal')
    b.box([s*.222,-H+.0027,-.238],[.435,.0054,.463],0xafa998,'metal')
    b.detail(()=>{
      for(let i=0;i<6;i++)for(let j=0;j<4;j++){
        const z=-.438+.08*i,x=s*(.048+j*.117)
        b.rod([x,-H+.005,z],[x,-H+.0068,z],.0073,m.tungsten,'metal',9)
        b.rod([x,-H+.0068,z],[x,-H+.0073,z],.0035,m.iron,'metal',6)
      }
    })
  }
  for(const x of [-.331,-.254,-.124,-.052,.114,.343]){
    b.box([x,-H+.014,-.267],[.029,.018,.387],m.nickel,'metal')
    b.box([x,-H+.023,-.266],[.013,.003,.377],m.gun,'metal')
    for(const s of sides){
      b.box([x+s*.0089,-H+.027,-.267],[.011,.007,.384],m.silver,'metal')
      b.rod([x,-H+.024,-.267+s*.179],[x,-H+.037,-.267+s*.179],.006,m.nickel,'metal',6)
    }
  }
  for(let j=-1;j<=1;j++){
    const x=j*.228
    b.box([x,H-.006,-.245],[.226,.014,.287],m.iron,'metal')
    b.box([x,H-.013,-.245],[.21,.006,.271],0xcbd4cf,'growLight')
    // Three broad panels in the experiment enclosure have their own
    // supply. The glass, gloves and furnace occlude their actual area.
    b.at([x,H-.0172,-.245],()=>b.diffuser([0,0,0],.193,.249,.139,[.948,1,.972],true),[Math.PI/2,0,0])
    b.detail(()=>{
      for(const s of sides){
        b.box([x+s*.099,H-.016,-.245],[.003,.002,.264],m.deck,'metal')
        b.box([x,H-.016,-.245+s*.129],[.199,.002,.003],m.deck,'metal')
      }
    })
  }
}

function temperature(b:Build){
  const front=-.217
  cover(b,[.31,.111,front-.008],.228,.36,.273,0x999890,'metal')
  cover(b,[.31,.111,front],.224,.358,.011,0xbeb9ad,'metal')
  studs(b,[.31,.111,front],.211,.344)
  legend(b,[.31,.268,front+.0007],.194,.016,'PROCESS CONTROL MODULE','foil')
  for(let i=0;i<8;i++){
    const y=.231-Math.floor(i/2)*.054-(i>=4?.108:0)
    const x=.267+(i%2)*.089
    digits(b,[x,y,front],.067,.038,['22.2','22.3','24.2','25.7','22.1','21.7','20.0','21.3'][i])
    b.detail(()=>{
      legend(b,[x,y-.0238,front+.00054],.04,.0083,'ZONE '+(i+1),'foil')
      for(let j=-1;j<=1;j++)b.box([x+.014*j,y-.014,front+.007],[.009,.003,.002],0x25535a,'rubber')
    })
  }
  for(let k=0;k<2;k++)toggle(b,[.245+k*.044,.113,front],.0073,k===1)
  stock(b,[.37,.119,front+.00067],.067,4)
  legend(b,[.372,.14,front+.00057],.06,.016,'PCM')
  for(const s of sides){
    b.box([.31+.103*s,.112,front-.136],[.011,.377,.242],m.tungsten,'metal')
    b.rod([.31+.103*s,-.083,front-.092],[.31+.103*s,-H+.025,front-.092],.0125,m.nickel,'metal',8)
  }
  const lead=(index:number):XYZ=>[.16,.253-index*.046,-.269]
  for(let i=0;i<7;i++)b.at([.196,.253-i*.046,-.269],()=>{
    port(b,[0,0,0],i===0?.0147:.013,i===1||i===5?'blank':'plug')
    b.detail(()=>legend(b,[-.049,0,.0007],.04,.011,'CH '+(1+i),'foil'))
  },[0,-Math.PI/2,0])
  const path:XYZ[]=[lead(0),[.091,.25,-.272],[-.064,.228,-.278],[-.148,.186,-.302]]
  for(let i=0;i<17;i++){
    const a=(.681+i/8)*TAU
    path.push([-.111+.08*Math.cos(a),.137+.076*Math.sin(a),-.317-i*.0014])
  }
  path.push([-.216,.098,-.374],[-.338,.113,-.367],[-.396,.078,-.425],[-.391,.072,-.469])
  port(b,[-.391,.072,-D],.014,'plug')
  line(b,path,.0068,{jacket:'braid',color:0xd7d6d1,tags:[[.099,'PCM P1'],[.842,'serial']],ties:[.041,.314,.731]})
  line(b,[lead(2),[.12,.161,-.287],[.074,.183,-.332],[.079,.089,-.391],
    [.116,.04,-.419],[.108,.024,-.461]],.0051,{jacket:'fabric',ties:[.114,.455]})
  line(b,[lead(3),[.112,.115,-.296],[.031,.018,-.334],[-.103,-.034,-.345],[-.25,-.099,-.339],
    [-.29,-.151,-.29]],.0059,{jacket:'loom',ties:[.227,.32,.704],tags:[[.492,'THM 7']]})
  line(b,[lead(4),[.118,.063,-.241],[.136,-.061,-.212],[.251,-.181,-.247],
    [.261,-.272,-.193],[.02,-.289,-.203],[-.011,-.197,-.222]],.0056,
    {jacket:'fabric',ties:[.213,.524,.861],tags:[[.346,'serial']],index:4})
  return lead(6)
}

// Representative transparent furnace experiment, camera and inspection
// lamp from ISS058-E-028142. Readouts are illustrative.
function experiment(b:Build,lead:XYZ){
  b.box([-.287,-.218,-.294],[.17,.14,.197],m.tungsten,'metal',.005)
  cover(b,[-.287,-.219,-.189],.166,.137,.009,m.nickel,'metal')
  studs(b,[-.287,-.219,-.189],.15,.12)
  legend(b,[-.286,-.215,-.1885],.116,.019,'SUBSA THERMAL')
  stock(b,[-.29,-.243,-.1884],.084,19)
  b.rod([-.21,-.193,-.237],[-.046,-.193,-.237],.028,0xb68143,'metal',18)
  b.rod([-.174,-.193,-.237],[-.056,-.193,-.237],.018,0xd5873c,'lamp',20)
  for(let j=-1;j<=1;j++){
    b.rod([-.164,-.192+j*.018,-.21],[-.045,-.192+j*.018,-.21],.0044,0xffb344,'lamp',10)
  }
  for(const s of sides){
    const x=-.103+s*.067
    b.box([x,-.198,-.239],[.009,.177,.139],0x988670,'metal')
    b.box([-.103,-.196+s*.086,-.239],[.148,.009,.133],0xb19871,'metal')
    for(const t of sides)b.box([-.103,-.198+s*.063,-.239+t*.062],[.132,.008,.008],m.nickel,'metal')
    b.detail(()=>{
      for(let i=-3;i<=3;i++)screw(b,x,-.195+.024*i,-.1689,.0029)
    })
  }
  b.box([-.106,-.199,-.175],[.123,.153,.003],0xe6d5bc,'instrumentGlass')
  b.diffuser([-.104,-.192,-.204],.114,.042,.0059,[1,.377,.059],true)
  b.rod([-.037,-.197,-.222],[-.011,-.197,-.222],.0154,m.nickel,'metal',10)
  b.rod([-.032,-.197,-.222],[-.013,-.197,-.222],.009,0xaf814a,'metal',8)
  b.box([-.218,-.28,-.121],[.239,.021,.072],m.aluminum,'metal')
  b.at([-.204,-.229,-.114],()=>{
    b.box([0,0,0],[.069,.073,.095],m.black,'rubber',.004)
    b.box([0,-.039,0],[.064,.01,.046],m.nickel,'metal')
    b.disc([0,0,-.061],.026,.034,m.gun,'metal')
    b.disc([0,0,-.079],.027,.01,m.seal,'rubber')
    b.disc([0,0,-.084],.022,.003,0x212529,'instrumentGlass')
    dataSocket(b,[0,-.003,.046],.043,9,true)
    b.detail(()=>{
      for(const j of sides)for(const k of sides)screw(b,j*.028,k*.03,.048,.0031)
      b.at([0,.0366,0],()=>stock(b,[0,0,.0005],.052,8),[-Math.PI/2,0,0])
    })
  },[.14,-.499,0])
  line(b,[[-.246,-.244,-.041],[-.286,-.261,-.035],[-.342,-.292,-.087],
    [-.395,-.267,-.239],[-.386,-.04,-.321],[-.32,.066,-.261],[-.256,.141,-.267],
    [-.116,.032,-.263],[.044,.037,-.281],lead],.0049,{ties:[.169,.416,.846],tags:[[.536,'CAM 2']]})
  // An articulated inspection lamp points down at the chamber lid.
  b.rod([.108,-.003,-.357],[.108,-.007,-.201],.008,m.nickel,'metal')
  b.at([.103,-.005,-.206],()=>{
    b.disc([0,0,.004],.016,.089,m.seal,'rubber',17)
    b.disc([0,0,.024],.021,.016,m.nickel,'metal')
    b.disc([0,0,.045],.015,.034,m.gun,'metal')
    b.disc([0,0,-.034],.027,.029,m.gun,'rubber')
    b.disc([0,0,-.051],.021,.004,0xf9db9c,'growLight')
    b.at([0,0,-.054],()=>b.diffuser([0,0,0],.032,.032,.0051,[1,.796,.446],true),[Math.PI,0,0])
    b.detail(()=>{
      for(let j=0;j<6;j++)b.disc([0,0,-.046+j*.0046],.028,.002,m.black,'rubber',21)
      for(let j=0;j<5;j++)b.disc([0,0,.005-j*.005],.018,.002,m.black,'rubber',18)
    })
  },[-1.018,.881,.023])
  b.at([.391,.248,-.006],()=>port(b,[0,0,0],.012,'plug'),[0,Math.PI,0])
  line(b,[[.15,.024,-.19],[.208,.036,-.167],[.329,.084,-.16],[.373,.158,-.124],
    [.394,.231,-.063],[.391,.248,-.039]],.0047,{jacket:'fabric',ties:[.12,.619]})
}

// A loosely stowed sleeve. Material leaves the bore, turns inward and
// folds back on itself. The pleats travel around the crease, so their
// depth and silhouette change as the observer moves along the rack.
function sleeve(b:Build,side:number){
  const n=82,left=side<0,seed=left?2.4:.32
  const rows:XYZ[][]=[]
  const profile=new CatmullRomCurve3([
    [.094,-.043,0],[.081,-.004,-.002],[.075,.023,-.002],
    [left?.059:.068,left?.044:.036,-.009],[left?.047:.059,.04,-.009],
    [.046,.016,-.008],[left?.044:.049,.004,-.012],[.038,-.002,-.012],
    [left?.031:.038,.017,-.008],[.025,.019,-.003],[.018,.012,0],[.013,-.012,0],[0,-.026,0],
  ].map(([r,z,offset])=>new Vector3(r,z,offset)))
  for(let j=0;j<=44;j++){
    const t=j/44,twist=1.74*side*t+.085*Math.sin(1.95*Math.PI*t)
    const v=profile.getPoint(t)
    const lip=Math.pow(Math.sin(t*Math.PI),.64)
    rows.push(Array.from({length:n},(_,k):XYZ=>{
      const a=TAU*k/n,q=a+twist+seed
      const pull=.5+.5*Math.cos((left?3:4)*q+.48*Math.sin(4*a)+.3*Math.cos(7*q))
      const flutes=Math.sin(6*q-.71*Math.cos(2*q)+.58*pull)
      const fine=Math.cos(13*q+2.17*flutes-.37*Math.sin(2*q))
      const fold=.43*flutes+.23*fine+.34*Math.sin(4.08*Math.PI*t+5*q)
      const pinch=(.5+.5*Math.cos((left?4:5)*q+.68*flutes))**3
      const r=v.x+lip*(.0091*fold-.0141*pinch+.011*(pull-.48))
      const x=r*Math.cos(a)+.014*Math.sin(2.29*Math.PI*t)*side+.0078*t*side
      const y=r*Math.sin(a)+v.z+.006*Math.sin(2*Math.PI*t)*side
      const z=v.y+lip*(.011*fold-.009*pinch+.022*(pull-.366))+
        (left?.022:.007)*Math.cos(a+1.285)*lip
      return [x,y,z]
    }))
  }
  b.loft(rows,i=>i>39?0x978470:i<5?0xbcae9d:left?0xd0b9a2:0xdec7b1,'rubber')
}
function portRing(b:Build,s:number){
  b.at([s*.226,-.137,0],()=>{
    annulus(b,[0,0,.001],.147,.112,.016,0x918879,'metal',48)
    turned(b,[0,0,0],[[.145,-.006],[.145,.013],[.142,.018],[.128,.018],[.125,.014],[.113,.01],[.112,-.006]],
      0x3a3530,'metal',52)
    ringBolts(b,[0,0,.018],.136,13,.0043,0)
    annulus(b,[0,0,.009],.125,.107,.03,0x393a3b,'rubber',48)
    turned(b,[0,0,0],[[.113,-.013],[.113,.01],[.109,.012],[.098,.011],[.09,.005],[.09,-.039],[.097,-.041],[.103,-.014]],
      0x92908e,'metal',48)
    annulus(b,[0,0,-.035],.106,.087,.025,0xa69885,'rubber',40)
    for(let j=0;j<4;j++)b.at([0,0,0],()=>{
      b.box([0,.112,.009],[.029,.015,.011],0x8e9091,'metal',.002)
      if(j===0)stock(b,[0,.112,.015],.026,s+7)
      else b.detail(()=>screw(b,0,.112,.014,.0032))
    },[0,0,j*Math.PI/2+.074*s])
    sleeve(b,s)
  })
}

function windowFrame(b:Build){
  const outer=square(.474,.343,-.039,.014),inner=square(.431,.301,-.039,.091)
  b.strip(outer,square(.474,.343,-.004,.014),m.nickel,'metal')
  b.strip(square(.474,.343,-.004,.014),square(.47,.339,0,.014),m.aluminum,'metal')
  b.strip(square(.47,.339,0,.014),square(.431,.301,0,.091),0x938c7e,'metal')
  b.strip(square(.431,.301,0,.091),inner,m.gun,'metal')
  b.strip(inner,outer,m.nickel,'metal')
  const profiles:[number,number,number][]=[
    [.464,.002,0x4a4136],[.461,.006,0xb3a799],[.448,.007,0x8d8375],
    [.445,.011,0xdcd4c6],[.433,.012,0xbdb7af],[.429,.007,0x524d42],[.425,-.009,m.iron],
  ]
  let last=square(.464,.334,0,.108)
  for(const [r,z,tint] of profiles){
    const next=square(r,r-.13,z,.093+.46*(r-.43))
    b.strip(last,next,tint,'metal')
    last=next
  }
  // Keep the seals, ring gaskets and glove openings clear of the pane.
  const shape=new Shape()
  last.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y))
  shape.closePath()
  for(const s of sides){
    const bore=new Path()
    bore.absarc(s*.226,-.137,.118,0,TAU,true)
    shape.holes.push(bore)
    portRing(b,s)
  }
  b.piece(new ShapeGeometry(shape,24),new Matrix4().makeTranslation(0,0,-.006),0xe2edf1,'instrumentGlass')
  for(const s of sides){
    for(const k of sides){
      const x=.431*s,y=.302*k
      b.disc([x,y,.001],.036,.006,0x777266,'metal',20)
      b.disc([x,y,.006],.029,.008,m.iron,'metal',18)
      if(k===1)latch(b,x,y,.01,s*.75+.75,.015)
      else{
        b.disc([x,y,.013],.024,.014,s===-1?0xb23224:0xe99a21,'paint',24)
        b.disc([x,y,.02],.016,.013,s===-1?m.aluminum:0xcc7111,'metal',16)
        ringBolts(b,[x,y,.004],.032,6,.0029)
      }
    }
    b.box([s*.452,.024,.012],[.034,.058,.026],m.nickel,'metal',.004)
    b.rod([s*.45,-.015,.027],[s*.45,.063,.027],.0065,m.silver,'metal')
    for(const sign of sides){
      const x=sign*(s<0?.164:.252)
      b.box([x,.323*s,.012],[.066,.029,.022],m.tungsten,'metal')
      b.rod([x-.04,.323*s,.023],[x+.04,.323*s,.023],.0074,m.nickel,'metal')
    }
    b.detail(()=>{
      for(let i=-6;i<=6;i++)screw(b,i*.05,s*.315,.0112,.0031)
      for(let i=-4;i<=4;i++)screw(b,s*.446,i*.046,.0086,.0034)
      for(let i=-6;i<=6;i++)screw(b,i*.058,s*.338,-.001,.0041)
    })
  }
}

function upper(b:Build){
  cover(b,[0,.479,.359],.943,.132,.49,m.tungsten,'metal')
  cover(b,[0,.48,.365],.921,.124,.013,m.deck)
  const z=.365
  const names=['MAIN','EXPT','FAN 1','FAN 2','FAN 3','UV','LIGHT','VIDEO','PUMP','GN2']
  for(const [i,name] of names.entries()){
    const x=-.422+i*.0512
    toggle(b,[x,.474,z],.0072,i!==5&&i!==8,false)
    grab(b,[x-.024,.475,z],.084,.031,.0037,m.nickel,true)
    led(b,x,.496,z,i!==5&&i!==8,0x78c021,.0035)
    legend(b,[x,.518,z+.0007],.043,.013,name,'foil')
    b.detail(()=>legend(b,[x,.443,z+.0007],.027,.01,'OFF','foil'))
  }
  for(const x of [.065,.279])grab(b,[x,.48,z],.085,.033,.0042,m.nickel,true)
  cover(b,[.17,.481,z+.004],.166,.092,.005,0x353731,'metal')
  b.box([.17,.48,z+.0049],[.147,.067,.002],0x524f3a,'rubber')
  for(let j=0;j<2;j++){
    digits(b,[.169,.495-j*.028,z+.006],.094,.026,j?' 23.5':'- 10.2',0xb48937)
    for(const s of sides)b.box([.17+s*.059,.495-j*.028,z+.007],[.012,.015,.006],m.nickel)
  }
  for(let k=0;k<2;k++)status(b,[.336+.073*k,.481,z],.068,.09,k?
    ['MIX','LIGHT','COOL','EXPT','ALARM']:['STBY','MAIN','FAN 1','FAN 2','FAN 3'],k?14:30,true)
  studs(b,[0,.479,z],.902,.106)
  cover(b,[0,.68,.182],.943,.257,.304,m.nickel,'metal')
  for(const k of sides){
    cover(b,[k*.234,.687,.19],.462,.207,.017,k===-1?m.shell:m.deck)
    studs(b,[k*.234,.687,.19],.44,.182)
  }
  legend(b,[0,.562,.183],.656,.026,'MICROGRAVITY SCIENCE GLOVEBOX (MSG)')
  vent(b,[-.252,.714,.191],.327,.085,true)
  for(let i=0;i<4;i++)port(b,[-.386+i*.092,.625,.19],.0188,(['supply','return','signal','blank'] as const)[i])
  warning(b,[-.119,.624,.1907],.068,'vent')
  for(const [i,x] of [.051,.132,.211,.297].entries()){
    if(i>1)port(b,[x,.723,.19],.0163,i===2?'blank':'power')
    dataSocket(b,[x,.643,.19],.055,9)
  }
  stock(b,[.391,.744,.191],.087,3)
  placard(b,[.39,.661,.191],.093,.069,2)
  patch(b,[.051,.723,.19],[.132,.723,.19],[[.057,.697,.31],[.014,.636,.371],[-.069,.635,.407],
    [-.085,.691,.408],[-.012,.718,.409],[.129,.734,.328]],.0085,{jacket:'loom',tags:[[.422,'serial']],ties:[.221,.558,.783]})
}

function lower(b:Build){
  cover(b,[0,-.547,.139],.944,.531,.263,m.iron,'metal')
  cover(b,[-.189,-.363,.327],.563,.168,.19,0x706d66,'metal')
  cover(b,[-.19,-.379,.333],.533,.103,.009,m.tungsten,'metal')
  legend(b,[-.188,-.307,.328],.477,.022,'POWER DISTRIBUTION AND CONVERSION BOX')
  b.box([-.192,-.406,.334],[.515,.027,.004],m.deck)
  for(let i=0;i<13;i++){
    const x=-.425+.0391*i
    b.box([x,-.356,.352],[.032,.041,.038],m.gun,'rubber',.004)
    b.at([x,-.356,.372],()=>b.box([0,0,0],[.02,.035,.009],m.black,'rubber'),[i===4||i===9?.278:-.278,0,0])
    led(b,x,-.4,.337,i!==4&&i!==9,0xb8c734)
    b.detail(()=>legend(b,[x,-.414,.3365],.027,.008,'CB'+(i+1)))
  }
  studs(b,[-.19,-.379,.333],.524,.086)
  // Two protective circuit-board windows and a circular airlock cover.
  for(let i=0;i<2;i++){
    const x=.19+.181*i
    cover(b,[x,-.426,.224],.173,.289,.086,m.iron,'metal')
    rim(b,[x,-.426,.264],.178,.287,.013,.012,.043,m.nickel,'metal',3)
    b.box([x,-.427,.227],[.161,.263,.005],0x334332)
    for(let j=0;j<4;j++){
      const y=-.333-.061*j
      b.box([x,y,.234],[.151,.009,.016],j&1?m.gun:0x3c704d)
      for(let k=0;k<3;k++){
        b.box([x+(k-1)*.043,y+.021,.233],[.031,.019,.011],m.seal,'rubber')
        led(b,x+(k-1)*.043,y-.014,.23,j===0&&k!==i,0x89ae54,.0024)
      }
      b.cable([[x-.069,y,.241],[x-.039,y-.022,.254],[x+.039,y+.02,.251],[x+.07,y,.241]],.0026,
        j%2?0x497443:m.iron,'rubber',12)
    }
    b.quad([x-.081,-.561,.263],[x+.081,-.561,.263],[x+.081,-.291,.263],[x-.081,-.291,.263],
      0x828688,'instrumentGlass')
    studs(b,[x,-.426,.264],.165,.263)
  }
  b.disc([.293,-.515,.285],.103,.044,m.tungsten,'metal',32)
  annulus(b,[.293,-.515,.318],.099,.084,.02,m.nickel)
  b.disc([.293,-.515,.309],.084,.015,m.gun,'rubber',32)
  ringBolts(b,[.293,-.515,.318],.091,8,.0044)
  legend(b,[.293,-.486,.3175],.086,.018,'FILTER')
  grab(b,[.293,-.529,.317],.113,.038,.008)
  cover(b,[-.187,-.626,.199],.569,.344,.06,m.tungsten,'metal')
  cover(b,[-.193,-.623,.205],.548,.323,.007,m.deck)
  studs(b,[-.193,-.623,.205],.513,.301)
  cover(b,[.292,-.694,.216],.34,.219,.077,m.nickel,'metal')
  for(let j=0;j<2;j++){
    for(let i=0;i<6;i++){
      const x=-.399+.081*i,y=-.519-j*.102
      if(i!==j*4&&i!==5)port(b,[x,y,.206],.022,i===2?'signal':i===3?'blank':i%2?'return':'supply')
      legend(b,[x,y+.038,.206],.04,.013,'J'+(i+16+j*6))
    }
  }
  patch(b,[-.399,-.519,.205],[-.075,-.621,.205],[
    [-.364,-.545,.334],[-.142,-.584,.347],[-.084,-.692,.333],[-.237,-.751,.369],
    [-.343,-.69,.377],[-.228,-.631,.394],[-.11,-.609,.344],
  ],.0127,{jacket:'loom',ties:[.247,.509,.664,.838],tags:[[.146,'J16'],[.613,'serial']]})
  patch(b,[.006,-.519,.205],[.006,-.621,.205],[
    [.086,-.525,.363],[.126,-.666,.342],[.217,-.707,.301],[.318,-.637,.33],
    [.171,-.599,.387],[.011,-.622,.319],
  ],.0098,{jacket:'braid',ties:[.127,.778],tags:[[.421,'MSG 28V']]})
  grab(b,[-.183,-.73,.206],.378,.055,.009)
  vent(b,[.287,-.712,.218],.228,.094)
  for(const s of sides)latch(b,.287+.145*s,-.731,.217,s*.7)
}

export function glovebox(b:Build,w:number,h:number){
  b.fitting('Microgravity Science Glovebox',[0,0,0],w,h,()=>{
    b.at([0,centre,face],()=>{
      rear(b)
      deck(b)
      const lead=temperature(b)
      experiment(b,lead)
      windowFrame(b)
    })
    upper(b)
    lower(b)
    workLight(b,{anchor:[.512,.573,.148],head:[.318,.474,.603],target:[.036,.064,.237],roll:-.178})
  })
}
