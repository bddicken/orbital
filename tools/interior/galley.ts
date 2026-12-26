import {nameplate} from './fittings/nameplate'
import {Build,Random,palette as p,type XYZ} from './mesh'
import {label,listCard,patch} from './atlas'
import {controls} from './fittings/controls'
import {bag,handle,laptop,vent} from './equipment'
import {distribution,loom,terminal} from './harness'
import {provisions} from './fittings/provisions'
import {dispenser} from './fittings/dispenser'
import {fridge} from './fittings/fridge'
import {warmer} from './fittings/warmer'
import {ration} from './fittings/rations'
import {meal} from './fittings/meal'
import {workLight} from './fittings/work-light'
import {ratchet} from './textiles'
const cream=0xe1ded0,trim=0x2c6589,foodGreen=0x112719

function table(b:Build,r:Random){
  // White hook-and-loop strips on a dark green folding worktop.
  b.fitting('Galley table',[.066,-.127,.513],.766,.761,()=>{
    const w=.766,d=.761
    b.box([0,-.031,0],[w,.054,d],p.alum,'metal',.015)
    b.box([0,-.004,0],[w-.024,.015,d-.022],foodGreen,'rubber',.006)
    for(const s of [-1,1]){
      b.box([0,.005,s*.342],[w-.026,.006,.051],cream,'soft')
      b.box([s*.349,.005,0],[.036,.005,d-.021],p.white,'soft')
      b.rod([s*.397,-.039,-.307],[s*.397,-.039,.288],.016,trim)
      for(const t of [-1,1]){
        const x=s*.36
        b.box([x,-.041,t*.29],[.128,.046,.094],0x838584,'metal',.009)
        b.rod([s*.396,-.039,t*.25],[s*.396,-.039,t*.331],.018,p.gray)
        b.box([s*.397,-.04,t*.142],[.039,.035,.072],0xd7cfab,'soft',.003)
        b.rod([s*.327,-.016,t*.294],[s*.327,.012,t*.294],.009,p.bolt)
      }
      b.rod([s*.314,-.04,.226],[s*.314,-.555,-.377],.021,p.alum)
      b.rod([s*.314,-.21,.058],[s*.314,-.485,-.281],.026,p.dark)
      b.box([s*.316,-.55,-.368],[.097,.114,.16],p.silver,'metal',.013)
      b.box([s*.314,-.057,.221],[.093,.058,.082],p.gray,'metal',.01)
      b.rod([s*.224,-.053,.324],[s*.224,-.063,.409],.012,p.gray)
    }
    b.rod([-.237,-.063,.409],[.237,-.063,.409],.014,p.blue)
    for(let j=-1;j<=1;j++){
      b.box([j*.209,.007,0],[.038,.006,d-.069],0xe5e1ce,'soft')
      b.box([0,.008,j*.21],[w-.044,.005,.058],0xe4dfd4,'soft')
      b.box([.309,.012,j*.21],[.044,.005,.034],0xc7c3b4,'soft')
    }
    meal(b)
    for(let i=0;i<3;i++)ration(b,r,[-.185+.175*i,-.149,.412],[.034,0,.039*i-.033],5+i,.86)
    b.box([0,-.081,.414],[.587,.023,.019],0x294936,'soft')
    for(const x of [-.28,.28])b.box([x,-.068,.38],[.036,.089,.086],p.gray,'metal',.008)
  })
}

function brackets(b:Build,w:number,h:number,recess=false){
  if(recess){
    b.box([0,0,-.31],[w-.009,h,.036],0x878780,'metal')
    for(const s of [-1,1]){
      b.box([s*.512,0,-.135],[.036,h,.37],0xb5b4aa,'metal')
      b.box([0,s*.803,-.046],[w-.021,.332,.205],0xcdcbc1,'paint')
    }
  }else b.box([0,0,.027],[w-.009,h,.063],0xc9c9c0,'paint',.013)
  for(const s of [-1,1]){
    const x=s*(w*.5-.039)
    b.box([x,0,.083],[.065,h,.079],p.silver,'metal')
    b.box([x,0,.128],[.022,h,.016],p.bolt,'metal')
    for(let j=-5;j<=5;j++)b.disc([x,.173*j,.139],.006,.006,p.silver,'metal',7)
    handle(b,x,.372,.133,.621,trim,true)
  }
}
function dining(b:Build,r:Random,w:number,h:number){
  brackets(b,w,h)
  b.box([.028,0,.082],[w-.195,h-.102,.037],0xe5e0cf,'soft',.028)
  for(let j=-3;j<=3;j++){
    for(const s of [-1,1]){
      b.box([s*.504,j*.216,.101],[.08,.058,.023],0x9c9a90,'soft')
    }
  }
  provisions(b)
  b.fitting('Galley light',[0,0,0],w,h,()=>workLight(b,{
    anchor:[-w*.5+.039,.748,.136],head:[-.277,.51,.586],target:[.081,-.06,.654],
    roll:.17,white:[1,.776,.488],
  }))
  b.at([-.352,.453,.128],()=>{
    b.box([0,0,0],[.212,.318,.114],0xe8e0d2,'paint',.012)
    b.decal([0,0,.059],.193,.302,listCard(1))
  },[0,.079,-.061])
  b.box([-.35,.111,.131],[.197,.168,.119],p.white,'paint',.012)
  vent(b,-.35,.132,.191,.131,.083,6)
  b.rod([-.357,.024,.116],[-.366,.022,.266],.011,p.alum)
  b.rod([-.366,.031,.255],[-.366,-.013,.255],.008,p.gray)
  for(const s of [-1,1])bag(b,r,[s*.354,-.431,.092],.371,.466,.196)
  b.at([.113,-.737,.49],()=>{
    b.box([0,0,0],[.539,.306,.294],0x819045,'soft',.105)
    for(const s of [-1,1]){
      b.box([s*.173,0,0],[.031,.31,.299],0x2f3328,'soft',.013)
      b.rod([s*.173,.145,0],[s*.224,.441,-.308],.011,p.dark,'soft')
    }
    b.decal([0,0,.15],.151,.056,label('PERSONAL STOW','#dfdfc4','#242413',172,44))
  },[0,-.056,.055])
  table(b,r)
}


function appliances(b:Build,r:Random,w:number,h:number){
  brackets(b,w,h,true)
  b.box([-.004,.183,-.204],[w-.227,1.431,.147],0xb1aea4,'metal',.012)
  b.box([-.012,.727,.12],[w-.231,.186,.149],0xcac7be,'metal',.009)
  b.decal([-.274,.773,.195],.39,.05,label('NOD1P4     GALLEY','#efebdc','#33332f',388,52))
  dispenser(b)
  for(const id of [1,2]){
    fridge(b,id)
    warmer(b,id)
  }
  for(const s of [-1,1]){
    b.box([s*.279,-.61,.097],[.504,.552,.107],0xe1ded2,'paint',.009)
    controls(b,[s*.267,-.588,.155],.464,.364,s===1?16:3)
    handle(b,s*.265,-.753,.168,.319,trim)
    for(let j=-2;j<=1;j++)terminal(b,[s*.27+j*.073,-.515,.193],.022)
    loom(b,r,[[s*.27,-.515,.247],[s*.21,-.617,.312],[s*.319,-.81,.25],[s*.536,-.846,.201],[s*.55,-.638,.139]],.023,3)
  }
  distribution(b,r,-.609,h,.169)
}

function insignia(b:Build,r:Random,x:number,y:number,z:number,i:number,d:number){
  b.at([x,y,z],()=>{
    b.box([0,0,0],[d+.006,d+.006,.006],0x162839,'soft',.002)
    b.decal([0,0,.0034],d,d,patch(i%17))
  },[0,0,r.range(-.104,.098)])
}

function forwardRacks(b:Build,r:Random,w:number,h:number,side:number){
  brackets(b,w,h)
  const tier=side>0
  if(tier){
    b.box([0,.164,.116],[w-.193,1.431,.097],p.white,'paint',.021)
    let id=0
    for(let i=-3;i<=3;i++)for(let j=0;j<7;j++){
      if(Math.abs(i)<=1&&j>=1&&j<=4)continue
      if(Math.abs(i)===3&&j===0)continue
      const y=.771-j*.18
      insignia(b,r,.145*i,y,.172,id++,r.range(.097,.128))
    }
    laptop(b,[-.017,.26,.364],[-.068,-.093,.013],0,1.1)
    b.rod([0,.157,.171],[.024,.171,.371],.027,p.alum)
    b.box([.027,-.654,.156],[.931,.449,.139],0xa29e93,'metal',.01)
    controls(b,[.005,-.643,.228],.875,.36,4)
    handle(b,-.246,-.746,.237,.304,trim)
    distribution(b,r,.538,h,.156)
    nameplate(b,[-.024,.909,.086],.277,.047,.03,label('N1P3   /   SSC','#e9e7de','#2b2e2d',202,32))
    for(const s of [-1,1]){
      b.cable([[s*.151,.113,.386],[s*.199,.044,.432],[s*.317,-.086,.328],[s*.398,-.324,.194]],.008,p.black)
    }
  }else{
    for(let i=0;i<3;i++){
      const x=(i-1)*.354
      b.box([x,.114,.126],[.349,1.418,.188],0xd8d8d3,'paint',.01)
      for(let j=0;j<3;j++){
        const y=.546-j*.446
        controls(b,[x,y,.222],.331,.41,(4*i+j+1)%16)
        handle(b,x,y+.181,.22,.223,p.silver,false,.008)
      }
      bag(b,r,[x,-.698,.215],.347,.35,.216)
      b.rod([x,.893,.048],[x,.893,.212],.011,trim)
    }
    b.rod([-.517,.893,.212],[.517,.893,.212],.016,trim)
    b.box([0,.012,.31],[.395,.405,.193],0x181e23,'rubber',.028)
    b.box([.003,.004,.403],[.356,.374,.025],0x313b3e,'metal',.009)
    vent(b,.003,.026,.421,.281,.221,18)
    for(let i=0;i<4;i++){
      const x=-.409+i*.062
      b.cable([[x,.65,.227],[x+.019,.433,.351],[x+.018,.086,.409],[x-.05,-.408,.292],[x-.04,-.419,.219]],.007,i%2?p.black:cream)
    }
    b.box([0,-.836,.411],[1.06,.041,.027],p.navy,'rubber')
    for(const x of [-.524,.524])b.rod([x,-.833,.409],[x,-.816,.075],.013,p.silver)
  }
}
export function galleyWall(b:Build,r:Random,w:number,h:number,section:number,side:number){
  if(section===0){
    if(side>0)appliances(b,r,w,h)
    else dining(b,r,w,h)
  }else forwardRacks(b,r,w,h,side)
}

export function unityPanel(b:Build,r:Random,w:number,h:number,up:boolean,section:number){
  const color=up?0xc9c5b6:0xb9bab4
  b.box([0,0,.019],[w-.017,h-.008,.062],color,'paint',.009)
  const middle=section===1||section===2
  if(middle){
    const cols=up?4:3
    const full=w-.053
    for(let i=0;i<cols;i++){
      const x0=full/cols*(i-.5*(cols-1))
      for(let j=0;j<2;j++){
        const y=(j-.5)*h*.499
        const a=full/cols-.011,q=h*.499-.012
        b.box([x0,y,.073],[a,q,.065],up?0xd1ccba:0xd3d4cc,'paint',.011)
        if(up){
          for(const sx of [-1,1])for(const sy of [-1,1]){
            b.box([x0+sx*a*.376,y+sy*q*.344,.112],[.052,.048,.016],0xa9a697,'soft')
          }
          b.decal([x0,y,.1063],.137,.046,label('N1  O'+(i+1),'#e7e3da','#303838',104,34))
          if(r.chance(.264))b.decal([x0,y+.123,.113],a*.567,.139,listCard(i%3))
        }else{
          b.box([x0,y,.109],[.27,.211,.012],r.chance(.8)?0xbc863a:0xb7bcad,'soft')
          b.at([x0+r.range(-.025,.025),y+r.range(-.012,.015),.117],()=>{
            b.decal([0,0,0],.103,.142,listCard(i+j))
          },[0,0,r.range(-.119,.072)])
          for(const sx of [-1,1]){
            const x=x0+sx*a*.414
            b.box([x,y,.115],[.052,q-.057,.023],p.gray,'metal')
            b.box([x,y,.132],[.033,q-.086,.014],0x212828,'rubber')
            for(const v of [-1,1])b.box([x,y+v*.082,.142],[.044,.092,.033],p.bolt,'metal',.006)
          }
        }
      }
    }
    if(up){
      const y=section===1?-.471:.471
      handle(b,0,y,.115,1.26,trim,false,.019)
    }else{
      const path:XYZ[]=[[0,-h/2,.08],[.001,-.444,.127],[0,.036,.131],[.002,.446,.128],[0,h/2,.079]]
      ratchet(b,path,.045,p.gray,false,.53)
    }
  }else{
    b.box([0,0,.062],[w-.092,h-.085,.032],p.white,'paint',.01)
    for(let j=-1;j<=1;j++){
      bag(b,r,[.59*j,.037,.08],.572,.716,r.range(.125,.262),r.range(-.057,.057))
    }
    handle(b,0,.492,.121,1.042,p.blue)
    if(up){
      for(const x of [-.677,-.455,-.255,.249,.465,.697])b.box([x,-.448,.094],[.209,.122,.023],0xd8e5ed,'lamp')
    }
  }
}
