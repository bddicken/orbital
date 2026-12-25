import {feed} from '../../../src/station/lab-feed'
import {Build,type XYZ} from '../mesh'
import {cover,grab,latch,led,metal as m,screw,studs,vent} from './mechanical'
import {legend,stock,warning} from './markings'
import {pad} from './restraints'
import {dataSocket,port,toggle} from './ports'
import {line,loops} from './lines'
import {rim} from './shell'
import {experimentCell} from './ryutai-cell'
import {crystalOptics} from './ryutai-optics'
import {Routing} from './routing'
import {wrap} from './wrapping'

const pair=[-1,1]
const ivory=0xdad9d0,alu=0xaeafa7,dull=0x8b8e89

// Left half of the Image Processing Unit has the five aviation
// sockets. Below the screen are six blue-fronted media housings.
// See ISS031-E-140601 and ISS018-E-044235.
function processor(b:Build){
  cover(b,[0,-.032,-.003],.465,.654,.532,0xaaa9a3,'metal')
  cover(b,[0,.122,.017],.46,.343,.023,ivory)
  cover(b,[0,-.206,.011],.46,.305,.018,m.shell)
  studs(b,[0,.122,.017],.433,.321)
  studs(b,[0,-.206,.011],.433,.284)
  b.box([.022,.113,.018],[.304,.239,.007],m.iron,'rubber')
  rim(b,[.022,.113,.025],.318,.253,.007,.015,.014,m.shell,'paint',3)
  rim(b,[.022,.113,.023],.297,.229,.005,.007,.004,m.gun,'rubber',3)
  b.display([.022,.113,.02219],.286,.215,feed.ryutai)
  grab(b,[.022,.269,.017],.133,.021,.0054,m.tungsten)
  for(const s of pair){
    for(let j=-1;j<=1;j++){
      const x=.022+j*.087,y=.113+s*.139
      for(let i=-1;i<=1;i++)b.box([x,y+i*.005,.0175],[.064,.0026,.0017],0x756e65,'metal')
    }
    for(let j=0;j<4;j++){
      const x=.022+(j-1.5)*.087
      screw(b,x,.113+.139*s,.017,.0038)
    }
    b.box([s*.212,-.033,.019],[.028,.046,.011],m.nickel,'metal')
    b.rod([s*.212,-.054,.027],[s*.212,-.012,.027],.0068,alu,'machined',10)
  }
  for(let j=0;j<5;j++){
    const y=.231-.05*j
    if(j<3)port(b,[-.182,y,.017],.013,j===2?'power':'signal')
    legend(b,[-.182,y+.019,.01759],.051,.009,['RGB','VIDEO','MON','LAN','VIDEO 2'][j])
  }
  for(let i=0;i<6;i++){
    const x=.096*(i%2?1:-1),y=-.111-.083*Math.floor(i/2)
    cover(b,[x,y,.023],.164,.066,.016,alu,'metal',.004)
    cover(b,[x,y+.001,.028],.15,.044,.01,m.gun,'rubber',.003)
    cover(b,[x,y,.033],.138,.037,.007,0x265774,'metal',.004)
    b.box([x,y,.036],[.096,.031,.007],0x265e83,'metal')
    b.box([x-.012,y,.041],[.098,.017,.007],0x1d4866,'metal')
    b.box([x+.054,y,.036],[.017,.033,.007],m.aluminum,'metal')
    screw(b,x+.054,y,.04,.0044)
    b.box([x-.009,y-.031,.024],[.069,.012,.028],dull,'metal')
    b.box([x-.009,y-.03,.039],[.043,.007,.004],m.tungsten,'rubber')
    led(b,x-.069,y+.024,.023,i<3)
    b.detail(()=>{
      studs(b,[x,y,.023],.151,.051,false,.00261)
      legend(b,[x+.049,y-.029,.0235],.038,.009,'DR '+(i+1))
      legend(b,[x-.011,y,.04536],.055,.009,'IPU – 0'+(i+1),'blue')
    })
  }
  legend(b,[0,-.335,.01158],.246,.019,'IMAGE PROCESSING UNIT (IPU)')
}

function scofPanel(b:Build){
  cover(b,[0,-.239,.002],.466,.239,.536,m.deck)
  cover(b,[0,-.168,.018],.448,.086,.02,ivory)
  cover(b,[0,-.285,.014],.447,.14,.016,m.shell)
  studs(b,[0,-.168,.018],.428,.068)
  studs(b,[0,-.285,.014],.425,.122)
  for(let j=0;j<4;j++){
    const x=(j-1.5)*.084
    b.box([x,-.171,.021],[.069,.026,.007],m.gun,'rubber')
    b.box([x,-.171,.025],[.062,.02,.002],0x2c2d27)
    legend(b,[x,-.146,.01856],.071,.009,['TEMP 1','TEMP 2','STAGE','FOCUS'][j])
    b.detail(()=>{
      for(const k of pair)screw(b,x+.038*k,-.17,.018,.0024)
      for(const k of [-1,0,1])b.box([x+.013*k,-.171,.027],[.009,.001,.001],0x879577)
    })
  }
  for(let j=0;j<7;j++){
    const x=(j-3)*.041+.042
    for(const s of pair)toggle(b,[x,-.274+s*.022,.014],.0056,j%3===0||s<0,j===0||j===6)
    b.detail(()=>legend(b,[x,-.318,.01454],.029,.009,'SW '+(j+1)))
    led(b,x,-.232,.014,j===2||j===6,0x52bb6a,.0027)
  }
  port(b,[-.179,-.254,.014],.013,'signal')
  port(b,[-.135,-.254,.014],.013,'blank')
  dataSocket(b,[-.157,-.312,.014],.067,15)
  legend(b,[.011,-.339,.01462],.161,.013,'MICROSCOPE CONTROL')
  legend(b,[.019,-.203,.01856],.131,.013,'SCOF')
}

// The upper right locker and its capped front panel. The four white
// covers and their retaining wires project well past the keypad.
function upperPanel(b:Build){
  cover(b,[0,.759,.006],.466,.263,.542,m.shell)
  cover(b,[0,.759,.017],.457,.251,.016,ivory)
  for(let j=0;j<7;j++){
    const x=.069*(j-3)
    for(const s of pair)b.detail(()=>screw(b,x,.759+.112*s,.017,.00326))
  }
  for(let i=0;i<5;i++){
    const x=-.17+(i%3)*.155,y=.81-.101*Math.floor(i/3)
    pad(b,[x,y,.017],.063,.029,m.tungsten)
    pad(b,[x,y,.02],.057,.024,ivory)
  }
  cover(b,[-.101,.684,.071],.218,.111,.057,m.shell)
  studs(b,[-.101,.684,.071],.198,.089)
  stock(b,[-.078,.697,.07162],.081,4)
  pad(b,[-.156,.681,.071],.062,.023)
  for(const s of pair)latch(b,.173,.745+.051*s,.017,1.571*s,.012)
  cover(b,[0,.461,.006],.466,.314,.54,m.deck)
  cover(b,[0,.461,.019],.454,.304,.021,ivory)
  studs(b,[0,.461,.019],.434,.281)
  legend(b,[-.005,.584,.01948],.153,.02,'PCRF')
  stock(b,[-.139,.586,.01954],.078,16)
  cover(b,[-.001,.521,.027],.251,.069,.011,m.shell)
  for(const s of pair){
    b.box([-.073+.021*s,.514,.028],[.029,.017,.003],m.gun,'rubber')
    toggle(b,[-.173,.5+s*.029,.019],.007)
  }
  b.box([.003,.526,.029],[.071,.028,.004],m.black,'rubber')
  legend(b,[.083,.525,.028],.071,.02,'DISPLAY','foil')
  for(let j=0;j<8;j++)led(b,-.114+.028*j,.477,.019,j===0||j===5,0x57af6a,.0042)
  cover(b,[.158,.506,.028],.069,.071,.012,alu,'metal')
  for(let i=0;i<16;i++){
    const x=.158+.015*(i%4-1.5),y=.506+.015*(1.5-Math.floor(i/4))
    b.box([x,y,.031],[.013,.013,.007],m.ceramic)
    b.detail(()=>legend(b,[x,y,.03491],.009,.009,'789-456+123.0CSE'[i]))
  }
  cover(b,[.024,.425,.028],.393,.081,.014,m.deck)
  cover(b,[.024,.425,.032],.38,.074,.008,m.shell)
  studs(b,[.024,.425,.032],.362,.058)
  for(const k of pair)latch(b,-.046+k*.063,.428,.032,k<0?.28:2.96,.011)
  stock(b,[-.055,.433,.03261],.064,15)
  for(let i=0;i<4;i++){
    const x=.026+(i%2)*.121,y=.426-Math.floor(i/2)*.069,z=i<2?.032:.019
    port(b,[x,y,z],.022,'blank',i%2===0?-1:1)
    b.box([x,y,.087],[.068,.044,.066],0xe0ddcf,'soft',.013)
    b.box([x+.022,y,.076],[.026,.048,.037],m.tape,'soft',.005)
    legend(b,[x,y,.12056],.049,.014,'PS0'+(5+i))
    b.detail(()=>{
      const w=x+.047*(i%2===0?1:-1),v=y+(i===0?.022:-.006)
      b.cable([[x+.029,y,.08],[w+.005,v-.006,.126],[w,v,.132],[w,v,.105]],.0018,m.nickel,'metal',9)
      b.at([w,v,.106],()=>{
        b.disc([0,0,0],.017,.013,m.tungsten,'metal',12)
        b.disc([0,0,.007],.014,.002,0x993827,'rubber',14)
      },[.3*i,-.224*i,-.34])
    })
  }
  port(b,[-.171,.351,.019],.012,'signal')
  port(b,[-.108,.351,.019],.012,'blank')
  port(b,[-.065,.351,.019],.012,'blank')
}

function service(b:Build){
  cover(b,[0,-.634,-.108],.942,.535,.428,m.iron,'metal')
  for(const s of pair){
    const x=s*.234
    cover(b,[x,-.483,.001],.462,.231,.126,alu,'metal')
    cover(b,[x,-.483,.011],.452,.221,.016,m.shell)
    studs(b,[x,-.483,.011],.429,.207)
    cover(b,[x,-.672,-.027],.463,.137,.089,m.tungsten,'metal')
    cover(b,[x,-.672,-.014],.455,.124,.017,m.deck)
    studs(b,[x,-.672,-.014],.434,.103)
    b.box([s*.457,-.809,-.058],[.024,.126,.113],m.aluminum,'metal')
    for(let j=0;j<5;j++){
      const px=.088*(j-2)+x
      port(b,[px,-.681,-.014],.017,j===3?'signal':'blank',s)
      b.detail(()=>legend(b,[px,-.642,-.01342],.062,.013,'PWR '+(j+1)))
    }
    for(let j=0;j<4;j++){
      const px=.118*(j-1.5)+x
      if(j!==1&&j!==2)port(b,[px,-.818,-.108],.025,j===3?'return':'supply',s)
    }
    grab(b,[x,-.872,-.047],.383,.041,.006,m.silver)
    for(const k of pair)b.box([x+.194*k,-.873,-.078],[.033,.037,.062],dull,'metal')
  }
  vent(b,[.255,-.476,.011],.302,.15,true)
  for(let i=0;i<3;i++)toggle(b,[.051,-.418-.052*i,.011],.006,i>0)
  warning(b,[.041,-.564,.01142],.061,'power')
  legend(b,[-.211,-.401,.01149],.163,.018,'RYUTAI   /   JAXA')
  for(let k=0;k<4;k++){
    const x=-.367+.093*k
    port(b,[x,-.516,.011],.018,k===2?'signal':'power')
    legend(b,[x,-.483,.01156],.036,.011,'P'+(k+1))
  }
  dataSocket(b,[-.073,-.433,.011],.062,9)
  for(const s of pair)latch(b,-.215+.153*s,-.567,.011,-1.57,.011)
}

function connections(b:Build){
  const routing=new Routing()
  for(const s of pair){
    const x=.234*s
    const start:XYZ=[x-.059,-.818,-.108],end:XYZ=[x+.059,-.818,-.108]
    port(b,start,.024,'hose')
    port(b,end,.024,'hose',-1)
    const path:XYZ[]=[[x-.059,-.818,-.041],[x-.073,-.805,.09],
      [x-.057*s,-.711,.181],[x+.085*s,-.68,.198],[x+.132*s,-.792,.121],
      [x+.063,-.827,.042],[x+.059,-.818,-.041]]
    if(s<0){
      path[2]=[x-.113,-.691,.182]
      path[3]=[x+.056,-.613,.19]
      path[4]=[x+.106,-.688,.147]
    }
    routing.add(path,.018,guide=>wrap(b,guide,.016,s<0?0xbbc0c6:0xd9d8ce,s<0?'RETURN':'SUPPLY'))
  }
  for(const s of pair){
    const x=-.42,y=s<0?.031:.081
    const last:XYZ=[s<0?-.406:-.258,-.431,.011]
    const p:XYZ=[x,y,.017]
    port(b,p,.013,'plug')
    port(b,last,.013,'plug')
    const via:XYZ[]=s<0?[[-.444,y-.011,.117],[-.473,-.144,.162],[-.436,-.332,.111]]:
      [[-.433,.089,.106],[-.45,-.098,.173],[-.455,-.28,.18],[-.304,-.384,.16]]
    routing.add([[x,y,.051],...via,[last[0],last[1],.046]],.0078,guide=>{
      line(b,guide,.0069,{jacket:'loom',leads:s<0?[m.tape,0xa23825,0xa2442b,m.ceramic]:[m.iron,m.black,0x696c6b],
        ties:[.15,.37,.69,.87],tie:m.tape,tags:[[.53,s<0?'IPU 2':'IPU 1']]})
    })
  }
  const data:XYZ=[.42,.531,.019],end:XYZ=[.405,-.565,.011]
  port(b,data,.0117,'plug')
  port(b,end,.0117,'plug')
  routing.add([[.42,.531,.048],[.481,.536,.136],[.497,.391,.144],[.48,.214,.119],
    [.478,-.156,.148],[.465,-.393,.159],[.427,-.517,.116],[.405,-.565,.041]],.0069,
    path=>line(b,path,.0059,{jacket:'loom',leads:[m.tape,0x97281c,m.tape,0xb33c15],
      ties:[.16,.31,.49,.59,.91],tags:[[.213,'P503'],[.732,'serial']],tie:m.ceramic}))
  const coil=loops([-.074,-.617,.114],.092,.073,2.03,.012,.937)
  port(b,[-.205,-.432,.011],.009,'plug')
  port(b,[.181,-.563,.011],.009,'plug')
  routing.add([[-.205,-.432,.034],[-.18,-.478,.12],[-.068,-.493,.117],
    ...coil,[.088,-.512,.122],[.175,-.528,.113],[.181,-.563,.034]],.0056,
    path=>line(b,path,.0046,{jacket:'insulation',color:0x393738,ties:[.116,.315,.584,.774,.906],tags:[[.219,'J16']]}))
  const {gap,which}=routing.render()
  if(gap<0)throw Error('Ryutai service lines '+which+' overlap by '+(-1000*gap)+' mm')
}

export function ryutai(b:Build,w:number,h:number){
  b.fitting('Ryutai',[0,0,.129],w,h,()=>{
    b.box([0,0,-.551],[.94,1.802,.008],m.iron,'metal')
    b.box([0,.27,-.264],[.009,1.253,.541],dull,'metal')
    b.at([-.238,0,0],()=>{
      b.at([0,.596,0],()=>experimentCell(b))
      processor(b)
    })
    b.at([.238,0,0],()=>{
      upperPanel(b)
      b.at([0,.09,0],()=>crystalOptics(b))
      scofPanel(b)
    })
    service(b)
    connections(b)
  })
}
