import {Matrix4} from 'three'
import {Build,type Paint,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {cover,gauge,grab,latch,led,locker,metal as m,screw,studs} from './mechanical'
import {legend,placard,stock,warning} from './markings'
import {line,patch} from './lines'
import {dataSocket,port,status,toggle} from './ports'

const pair=[-1,1]
const top=.013

// Locker dimensions in metres. Fit the standard four frames to their
// rack rails, leaving a black shadow line between moving front covers.
export function face(b:Build,tint:Paint=m.shell,hinged=true){
  cover(b,[0,0,.006],.467,.341,.016,m.gun,'metal',.008)
  cover(b,[0,0,top],.461,.335,.011,tint,'paint',.019)
  for(const s of pair){
    for(const i of pair){
      if(!hinged||i>0)latch(b,s*.21,i*.147,top,Math.atan2(i*.55,-s),.0131)
      else screw(b,s*.217,i*.149,top,.0061,true)
    }
    b.detail(()=>{
      for(let j=-2;j<=2;j++)screw(b,j*.076,s*.153,top,.00283)
      for(let j=-2;j<=2;j++)screw(b,s*.222,j*.049,top,.0032)
    })
  }
  if(hinged){
    b.box([0,-.155,top+.001],[.384,.024,.0037],m.aluminum,'metal')
    for(let j=-6;j<=6;j++){
      const x=j*.029
      b.rod([x-.0142,-.166,top+.0054],[x+.0142,-.166,top+.0054],
        .00584,j%2?m.nickel:m.aluminum,'metal',7)
      if(j%2===0)b.detail(()=>screw(b,x,-.153,top+.0028,.00298))
    }
  }
}

// Two separate steps down to the face. The gap casts a line of shadow
// under the lip and the bezel surrounds the LCD with real walls.
export function lcd(b:Build,p:XYZ,w:number,h:number,mode:'sleep'|'green'|'active'|'amber'='sleep'){
  b.at(p,()=>{
    const metal=mode==='green'||mode==='amber'
    cover(b,[0,0,.0035],w+.008,h+.008,.005,metal?0x9e9d8d:m.iron,'metal',.009)
    b.box([0,0,.004],[w,h,.0021],metal?0x353d25:0x282f37,'rubber')
    for(const s of pair){
      b.box([s*(w*.5-.002),0,.006],[.004,h,.004],m.seal,'rubber')
      b.box([0,s*(h*.5-.002),.006],[w,.004,.004],m.gun,'rubber')
    }
    // Only the pixels under the bezel are printed.
    b.decal([0,0,.0054],w-.007,h-.007,tile('LCD '+mode,280,156,g=>{
      const gradient=g.createLinearGradient(0,0,42,156)
      const asleep=mode==='sleep',green=mode==='green',amber=mode==='amber'
      gradient.addColorStop(0,asleep?'#222a31':green?'#425036':amber?'#3c2d1b':'#173443')
      gradient.addColorStop(1,asleep?'#3f4751':green?'#667253':amber?'#382a17':'#14232e')
      g.fillStyle=gradient;g.fillRect(0,0,280,156)
      if(asleep)return
      g.fillStyle=green?'#969d75':amber?'#edab4a':'#85bbb4'
      g.font='bold 17px monospace'
      const copy=green?['MODE    AUTO   01','RUN     0042:19','TEMP    +19.6 C','PWR      1   RUN','RETURN  +21.0 C','CTRL    NOMINAL']:
        amber?['UNIT B        ON','CH A       29.2 V','CH B       28.6 V','BUS          RUN','RELAY         ON','FAULT          0']:
        ['SYSTEM      READY','A  24.3    0.903','B  21.6    0.922','FLOW       2.310','ΔP            OK','RECORDING  19360']
      for(let i=0;i<copy.length;i++)g.fillText(copy[i],11,21+24*i,258)
      g.fillStyle='#00000017'
      for(let y=0;y<156;y+=3)g.fillRect(0,y,280,1)
    }))
  })
}

// EXPRESS 4 on-orbit layout, drawn against NASA ISS022-E-015850.
// Specimen locker with the isolated command display and a serial panel.
export function specimen(b:Build){
  face(b,0xd8d4c8,false)
  const z=top+.004
  cover(b,[.019,0,z],.245,.294,.007,0xc5c1b2,'paint',.015)
  cover(b,[.019,.004,.036],.207,.184,.029,0xc2c0b5,'paint',.005)
  cover(b,[.019,.008,.041],.202,.167,.009,m.shell)
  lcd(b,[.019,.002,.041],.146,.111)
  legend(b,[.019,.072,.0416],.141,.01,'TOUCH SCREEN TO ACTIVATE')
  legend(b,[.016,.14,z+.0005],.184,.0113,'BIOTECHNOLOGY SPECIMEN')
  grab(b,[.016,.118,z],.136,.021,.0049)
  studs(b,[.019,.008,.041],.19,.154)
  for(const s of pair){
    grab(b,[.219*s,0,top],.135,.029,.005,m.aluminum,true)
    legend(b,[.019+s*.095,.121,z+.001],.031,.013,'OPEN','foil')
    const x=.017+s*.065
    b.box([x,-.13,.02],[.037,.034,.013],m.gun,'rubber')
    b.detail(()=>{
      for(const i of pair)b.box([x,-.13+i*.01,.03],[.034,.01,.009],m.black,'rubber')
      b.cable([[x,-.143,.033],[x-s*.033,-.139,.036],[x-s*.044,-.127,.033],
        [x-s*.031,-.117,.031],[x,-.117,.033]],.00197,m.black,'rubber',9,5)
    })
  }
  cover(b,[-.118,.035,.042],.028,.132,.038,0xcac4b6,'metal',.006)
  for(const s of pair)screw(b,-.118,.036+s*.055,.042,.0046)
  status(b,[-.17,.043,top],.054,.079,['POWER','FANS','PURGE'],3)
  dataSocket(b,[-.174,-.025,top],.048,9)
  port(b,[-.172,-.072,top],.0103,'signal')
  port(b,[.17,.099,top],.0119,'blank')
  legend(b,[.171,.123,top+.00047],.044,.012,'INLET')
  toggle(b,[-.117,-.063,top],.0063,true)
  warning(b,[-.184,-.104,top+.00045],.042,'power')
  stock(b,[-.134,.144,top+.00047],.059,24)
  cover(b,[.173,-.026,.024],.043,.154,.014,m.aluminum,'metal')
  b.detail(()=>{
    for(const s of pair)screw(b,.174,-.026+s*.067,.024)
    legend(b,[-.118,-.094,top+.0004],.04,.009,'MASTER')
    legend(b,[-.175,-.008,top+.0004],.045,.009,'SERIAL')
    b.disc([-.18,.139,.0144],.011,.004,m.red,'paint',12)
    b.disc([-.18,.139,.0167],.008,.002,m.aluminum,'metal',12)
  })
}
export function gasSupply(b:Build){
  face(b,0xdad7c9)
  // Deep instrument well, gas supply dials staggered to clear the manifold.
  cover(b,[0,-.077,.016],.399,.106,.007,0x605f59,'metal')
  cover(b,[0,-.077,.018],.393,.099,.004,0xa6a49b,'metal')
  legend(b,[0,-.121,.01848],.137,.012,'GAS SUPPLY MODULE','foil')
  for(const [i,x] of [-.167,-.109,-.055,.016,.083,.156].entries()){
    const y=i===0||i===5?-.094:-.072
    const r=i===0||i===5?.0178:.0219
    gauge(b,[x,y,.018],r,[.296,.485,.572,.378,.683,.308][i],i%2===0?400:100)
    b.detail(()=>{
      legend(b,[x,y+.027,.01839],.041,.0079,'CYL '+(i+1),'foil')
      screw(b,x,-.133,top,.0025)
    })
  }
  port(b,[-.16,-.05,.018],.0094,'blank',-1)
  toggle(b,[-.127,-.109,.018],.0052,false,false)
  for(const s of pair)cover(b,[s*.116,.047,.028],.212,.125,.019,0xe4e1d5,'paint',.01)
  b.box([0,-.016,.026],[.418,.019,.021],0xbeb39e,'soft')
  for(let k=-1;k<=1;k++){
    const x=k*.139
    cover(b,[x,0,.045],.027,.277,.038,m.shell,'paint',.004)
    for(const i of pair)screw(b,x,.124*i,.045,.0038)
  }
  b.at([.173,-.028,.05],()=>{
    b.box([0,0,0],[.133,.082,.0032],m.tape,'soft')
    placard(b,[0,0,.0021],.128,.078,0)
    b.box([.056,0,.003],[.007,.085,.0017],m.iron,'rubber')
  },[0,0,-Math.PI/2-.019])
  stock(b,[-.127,.128,top+.0005],.055,9)
}

export function experiment(b:Build){
  face(b,0xdedbcf)
  for(const s of [-1,0,1]){
    const x=s*.14
    cover(b,[x,.002,.017],.122,.241,.009,m.iron,'metal',.016)
    cover(b,[x,.002,.0187],.117,.236,.006,0xbabcb6,'metal',.017)
    b.detail(()=>studs(b,[x,.002,.019],.094,.209,false,.0029))
  }
  // The vertical tie bars are raised over a partially exposed cold plate.
  cover(b,[0,.103,.025],.109,.024,.009,m.black,'rubber')
  b.box([0,.098,.026],[.088,.005,.004],m.nickel,'metal')
  for(const s of pair){
    const x=s*.07
    cover(b,[x,.006,.037],.031,.254,.033,m.shell)
    for(const i of pair)screw(b,x,.006+.116*i,.037,.0033)
  }
  stock(b,[-.143,.143,.01343],.062,5)
  status(b,[-.161,.069,.019],.077,.05,['POWER','LASER'],3)
  warning(b,[-.166,.005,.01913],.058,'data')
  warning(b,[.163,.032,.01913],.058,'data')
  legend(b,[.138,.081,.01913],.085,.014,'DECLIC')
  lcd(b,[.139,.102,.019],.055,.023)
  dataSocket(b,[-.165,-.065,.019],.049)
  grab(b,[-.036,-.006,.024],.135,.031,.0075,0xe8e6dc,true)
  for(const [i,y] of [-.082,.064].entries()){
    legend(b,[-.107,y+.029,.0191],.058,.01,i?'SUPPLY':'RETURN','foil')
    legend(b,[.027,y+.025,.0191],.051,.009,'SENSOR '+(1+i),'foil')
  }
  port(b,[.023,-.008,.019],.015,'blank')
  for(const i of pair)port(b,[.117+i*.038,-.079,.019],.013,'blank',i)
  b.detail(()=>{
    for(let j=-2;j<=2;j++)screw(b,j*.052,.145,top,.0032)
    b.box([0,.15,.015],[.156,.026,.005],0xaaa9a0,'soft')
    legend(b,[.139,.059,.01921],.073,.008,'EXPERIMENT')
  })
}

export function electronics(b:Build){
  face(b,m.shell)
  for(const [i,x] of [-.135,.005,.135].entries()){
    cover(b,[x,.003,.016],.113,.233,.008,m.iron,'metal',.011)
    cover(b,[x,.003,.0176],.11,.23,.004,0xc8c7bb,'paint',.01)
    legend(b,[x,.107,.018],.088,.009,['STATUS','INSERT','EXPERIMENT'][i],'foil')
    b.detail(()=>studs(b,[x,.003,.018],.098,.213,false,.0025))
  }
  const data=['OFF','READY','RUN','ALARM']
  for(let i=0;i<4;i++){
    const y=.09-i*.021
    for(const s of pair)led(b,-.135+s*.035,y,.018,i===2||s===1&&i===1,i===3?0xc93418:0x60c66b,.0046)
    legend(b,[-.135,y,.0182],.042,.01,data[i],'foil')
  }
  grab(b,[-.162,-.056,.019],.089,.034,.012,m.aluminum,true)
  toggle(b,[-.104,-.075,.018],.0067)
  led(b,-.104,-.04,.018,true)
  legend(b,[-.105,-.026,.018],.043,.009,'POWER','foil')
  legend(b,[.005,-.053,.018],.093,.01,'EXPRESS RACK','foil')
  legend(b,[.135,-.051,.018],.071,.01,'J1   POWER','foil')
  warning(b,[-.011,.078,.018],.053,'power')
  port(b,[-.018,.073,.022],.012,'blank')
  port(b,[.034,-.085,.018],.016,'power')
  stock(b,[-.14,.139,top+.00047],.074,16)
}

// Water pair, power, experiment umbilicals and the coiled data
// cable pass one another on different planes in front of the rack.
function runs(b:Build){
  for(const i of [0,1]){
    const upper:XYZ=[.129,.092+i*.146,.019]
    const lower:XYZ=[.046-.091*i,-.318,.014]
    patch(b,upper,lower,[
      [.11,upper[1],.087],[-.081,upper[1]-.047,.119+i*.018],
      [-.189-.029*i,-.028,.145+i*.01],[-.192-.027*i,-.163,.143+i*.019],
      [-.138-.029*i,-.261+i*.007,.131+i*.022],[lower[0]-.029,-.333+i*.018,.099+i*.012],
    ],.0086,{jacket:'braid',tags:[[.16,i?'SUPPLY':'RETURN'],[.883,'serial']],index:9+i},true)
  }
  for(const [s,point] of [-1,1].map((s):[number,XYZ]=>[s,[.251,.164+.071*s,.02]])){
    const lower:XYZ=[.24+.031*s,-.179,.02]
    const y=point[1],d=s<0?.079:.126
    patch(b,point,lower,[
      [.269,y-.017,d*.85],[.315,y-.067,d],[.375+.019*s,-.005,d+.013],
      [.363+.016*s,-.071,d+.022],[.27+.033*s,-.131,d],[lower[0],-.164,d*.804],
    ],.0113,{jacket:'fabric',color:s>0?0xd7d1c2:0xb5b5ad,tags:[[s>0?.59:.305,'serial']],index:s+2},true)
  }
  patch(b,[.401,.161,.022],[.403,-.239,.022],[
    [.418,.138,.078],[.455,.036,.102],[.462,-.059,.098],[.395,-.103,.079],
    [.354,-.17,.069],[.395,-.24,.063],
  ],.0096,{jacket:'fabric',tags:[[.368,'J4   J2']]},true)
  patch(b,[.212,-.257,.018],[.371,.161,.02],[
    [.232,-.285,.094],[.316,-.32,.118],[.45,-.258,.129],[.478,-.17,.115],
    [.466,.051,.129],[.412,.119,.095],
  ],.0091,{jacket:'loom',leads:[0x377763,m.shell,0x457951,0xe8e2da,m.ceramic],
    tags:[[.15,'W 0218']],ties:[.214,.399,.5,.691,.737,.88]})
  // A slack instrument lead is stowed in a loop above the avionics.
  line(b,[[.164,-.329,.067],[.028,-.31,.178],[-.021,-.212,.185],[-.025,-.092,.186],
    [.03,-.002,.177],[.161,.019,.18],[.288,.011,.188],[.371,-.059,.167],
    [.417,-.217,.167],[.353,-.327,.169],[.238,-.329,.184],[.112,-.314,.155],[.085,-.291,.049]],
  .0076,{jacket:'loom',leads:[0xe3ded3,0xd5d4c7,0xf3f0e6,0xd7d5c8,0xe4e1d7],
    ties:[.09,.124,.215,.236,.27,.322,.418,.501,.591,.633,.701,.792,.867],
    tags:[[.161,'serial'],[.593,'DATA  1']],index:17})
  for(const x of [.164,.085])port(b,[x,x>.1?-.329:-.291,.013],.0143,'plug')
  b.detail(()=>{
    for(const s of pair){
      b.at([-.196,-.23,.162],()=>{
        b.box([0,s*.023,0],[.017,.012,.043],m.seal,'soft')
        b.box([0,0,s*.02],[.017,.053,.009],m.seal,'soft')
      },[0,0,-.5])
    }
  })
}

export function expressPack(b:Build,w:number,h:number){
  if(h/w>1.134){
    // Behind a deployable plant chamber the middle two lockers are
    // closed. Keep the hoses on the visible edges of that rack.
    b.box([0,0,0],[w,h,.012],m.gun,'metal')
    for(const s of pair)for(const j of [-1,0,1])
      locker(b,[s*.25*w,j*h/3,.006],w*.5-.004,h/3-.005,j+2+s*3)
    return
  }
  b.box([0,0,-.003],[w,h,.008],m.seal,'metal')
  b.local(new Matrix4().makeScale(w/.94,h/.69,1),()=>{
    b.at([-.235,.1725,0],()=>specimen(b))
    b.at([.235,.1725,0],()=>experiment(b))
    b.at([-.235,-.1725,0],()=>gasSupply(b))
    b.at([.235,-.1725,0],()=>electronics(b))
    runs(b)
  })
}
