import {clipboard} from './fittings/crew-notes'
import {nameplate} from './fittings/nameplate'
import {Matrix4} from 'three'
import {Build, type XYZ, Random, palette as p, TAU, X,Y,Z,outline} from './mesh'
import {handle,bolts,vent,laptop,bag} from './equipment'
import {russianPort,sphericalFace} from './docking'
import {loom,serviceLoop,coiled,terminal} from './harness'
import {label,listCard} from './atlas'
import {russianControls as controls} from './fittings/controls'
import {arm} from './toru'
import {duct} from './textiles'
import {Restraints} from './fittings/cargo-strap'
import {workshop} from './fittings/workshop'
import {deckWindows,type Room} from '../../src/station/layout'

const red=0x843e31,bronze=0x8a6b3a,cream=0xc9b798
const leaf=0x737846,khaki=0x979165
const circle=(d:number,z:number)=>outline(d,d,z,1,64)

function adapterWindow(b:Build){
  const {radius,depth}=deckWindows.nauka!
  const profile=[
    [.648,.014,khaki],[.588,.019,0xc0a588],[.463,.031,0xcbb098],[.421,.087,0x756356],
    [.39,.112,p.alum],[.343,.113,0x8f3e24],[.324,.081,p.gray],[.307,.068,0x5c5344],
    [.301,-.145,0x474745],[.278,-depth+.054,p.silver],[.251,-depth+.04,p.bolt],[.224,-depth+.016,0x453725],[radius,-depth,0x312f2b],
  ]
  for(let i=0;i<profile.length-1;i++){
    const [r,z,c]=profile[i],[v,h]=profile[i+1]
    b.strip(circle(r,z),circle(v,h),c,i<3?'paint':'metal')
  }
  b.disc([0,0,-depth],radius,.003,0xa3c4d7,'window',58)
  for(let i=0;i<28;i++){
    const a=TAU*i/28
    b.disc([.37*Math.cos(a),.37*Math.sin(a),.117],.0075,.01,p.bolt,'metal',6)
    b.disc([.235*Math.cos(a),.235*Math.sin(a),-depth+.029],.006,.009,0x504d48,'metal',6)
  }
  for(const s of [-1,1]){
    handle(b,s*.458,0,.088,.362,p.alum,true)
    b.box([s*.377,-.326,.061],[.224,.081,.075],p.silver,'metal',.009)
    b.rod([s*.43,-.376,.116],[s*.43,-.067,.116],.021,0x302c28)
  }
  nameplate(b,[0,.498,.045],.354,.068,.026,label('ОКНО   •   МЛМ','#d6c093','#343022'))
}

export function adapter(b:Build,room:Room,r:Random){
  const offset=deckWindows.nauka!.offset,span=room.length/2-offset
  b.at([0,0,offset],()=>{
    for(const [id,axis] of [Z,Z.clone().negate(),Y,Y.clone().negate(),X,X.clone().negate()].entries()){
      b.face([0,0,0],axis,id===2||id===3?Z:Y,()=>{
        sphericalFace(b,r,Math.hypot(span,.628),id,axis)
        b.at([0,0,-span],()=>{
          if(id===2)adapterWindow(b)
          else if(id<4){
            const text=['НАУКА','ПРИЧАЛ','','ШЛЮЗОВАЯ КАМЕРА'][id]
            b.local(new Matrix4().makeScale(1,1,id===3?.844:.598),()=>russianPort(b,r,id!==3,text,id,id===3))
          }else{
            b.disc([0,0,-.016],.642,.036,0xc19c71,'paint',52)
            b.hoop([0,0,.029],.595,.026,0x50603b,'paint',42)
            b.box([0,.033,.025],[.69,.669,.096],0xb8b9a2,'paint',.016)
            controls(b,[0,.086,.076],.643,.43,id,true)
            handle(b,0,-.209,.077,.358,p.dark)
            for(const t of [-1,1])handle(b,t*.414,0,.058,.341,p.gray,true)
            b.box([.021,.437,.077],[.337,.093,.138],cream,'paint',.011)
            b.box([.022,.442,.155],[.291,.071,.025],0xffefd7,'lamp',.007)
            b.diffuser([.022,.442,.169],.281,.067,.743,[1,.924,.865])
          }
        })
      })
    }
    duct(b,[[-.349,.139,-.812],[-.432,.274,-.476],[-.566,.404,-.126],[-.548,.33,.389],[-.433,.278,.659]],.083,0xddd7c4)
    for(const s of [-1,1])loom(b,r,[[.404*s,-.456,-.705],[s*.528,-.456,-.449],[s*.626,-.588,.156],[s*.49,-.534,.482],[s*.444,-.296,.712]],.042,4,p.padded)
  })
  const z=room.length*.5
  duct(b,[[.941,.512,z-1.789],[.817,.383,z-1.722],[.312,.189,z-1.546],[.53,.38,z-1.14],
    [.536,.312,z-.837],[.521,.328,z-.484],[.303,.216,z-.075],[.306,.195,z+.345],[.31,.199,z+.655]],.072)
  return offset-span
}

function locker(b:Build,r:Random,at:XYZ,w:number,h:number,paint:number,i:number){
  b.at(at,()=>{
    b.box([0,0,.037],[w-.009,h-.01,.078],0x4b4b33,'metal')
    b.box([0,0,.069],[w-.019,h-.024,.051],paint,'paint',.006)
    for(const sign of [-1,1]){
      for(const t of [-1,1]){
        const x=sign*(w/2-.054),y=t*(h/2-.046)
        b.box([x,y,.098],[.041,.053,.01],p.bolt,'metal')
        b.disc([x,y,.106],.009,.009,0x4b4b3c,'metal',6)
      }
      b.rod([sign*(w/2-.013),-.062,.096],[sign*(w/2-.013),.062,.096],.011,p.alum)
    }
    b.decal([0,h*.297,.097],.125,.034,label('МЛМ  '+(120+i%8),'#d7b84d','#2c2b26',128,35))
    if(w>.37)handle(b,0,0,.097,w*.43,r.chance(.65)?0xc5bfad:0x312c23)
  })
}
function workstation(b:Build,r:Random,w:number){
  b.box([0,.195,.092],[w,.921,.163],0x61644f,'metal',.015)
  controls(b,[0,.356,.175],w*.94,.516,0)
  for(let i=0;i<2;i++){
    const x=(i-.5)*.441
    b.at([x,.279,.227],()=>{
      b.box([0,0,0],[.425,.303,.056],0x494e51,'metal',.012)
      b.box([0,.012,.031],[.407,.272,.014],0x212327,'rubber',.008)
      b.display([0,.011,.041],.392,.252,i===0?2:3)
      for(let k=0;k<5;k++)b.disc([.152-k*.019,-.136,.037],.006,.006,p.alum,'metal',8)
      b.box([-.133,-.136,.037],[.016,.005,.004],0x83b175,'lamp')
      b.signal([-.133,-.136,.0395],.0035,0x83b175)
    },[.033,-Math.sign(x)*.106,0])
  }
  b.box([0,.518,.198],[.571,.082,.067],0x30343b,'rubber')
  b.decal([0,.519,.233],.529,.064,label('ERA   /   МАНИПУЛЯТОР','#233d4c','#e9eeec',336,44))
  b.box([0,-.226,.311],[w*.945,.038,.493],0x767873,'metal',.01)
  b.box([0,-.196,.385],[w*.915,.027,.315],0xa9ab9d,'paint')
  laptop(b,[0,-.002,.289],[.046,.011,.006],{foot:[.076,-.121,.173],elbow:[.108,-.081,.227]},0,1,-1.6)
  for(const s of [-1,1]){
    const x=s*.338
    b.rod([x,-.211,.457],[x,-.487,.139],.016,p.silver)
    b.rod([x,-.181,.394],[x,-.132,.394],.057,0x232527,'rubber',24)
    b.rod([x,-.134,.396],[x,-.013,.371],.014,0x2b2f31)
    b.sphere([x,-.014,.371],[.029,.047,.031],0x383838,'rubber')
    b.box([x,-.183,.341],[.139,.048,.229],0x858883,'metal',.009)
    b.box([x,-.147,.278],[.043,.033,.026],p.gold,'paint',.006)
    b.box([x,-.146,.326],[.044,.033,.026],0xb44331,'paint',.004)
    b.box([x,-.161,.47],[.116,.071,.091],0x413f39,'rubber',.018)
    loom(b,r,[[x,.338,.182],[s*.472,.273,.195],[s*.481,.148,.279],[s*.473,.013,.248],[s*.44,-.427,.219],[s*.315,-.481,.141],[s*.251,-.376,.06]],.023,3,p.black)
  }
  controls(b,[0,.046,.18],.717,.136,4)
  vent(b,0,-.429,.121,.429,.18)
}
function bioBox(b:Build,r:Random,w:number){
  b.box([0,.086,.097],[w,1.297,.197],0x7e8480,'metal',.02)
  b.box([0,.076,.207],[w*.916,.862,.073],0x3a4343,'rubber',.025)
  b.box([0,.264,.24],[w*.868,.397,.025],0x42605b,'visor',.009)
  b.box([0,.064,.261],[w*.942,.033,.052],p.alum,'metal')
  b.box([0,.459,.296],[w*.893,.019,.092],p.alum,'metal')
  b.box([0,.448,.303],[w*.824,.004,.041],0xd5f1e5,'growLight')
  b.at([0,.445,.303],()=>b.diffuser([0,0,0],w*.817,.039,.086,[.748,1,.881],true),[Math.PI/2,0,0])
  for(const s of [-1,1]){
    const x=s*w*.218
    b.disc([x,-.138,.271],.159,.112,0x777d7a,'metal',32)
    b.hoop([x,-.138,.333],.151,.017,p.alum,'metal',38)
    b.disc([x,-.138,.341],.126,.022,0x23282c,'rubber',30)
    b.hoop([x,-.138,.358],.099,.016,0x363736,'rubber',32)
    b.hoop([x,-.138,.362],.078,.009,0x535653,'rubber',32)
    for(let n=0;n<13;n++)b.disc([x+.149*Math.sin(n*TAU/13),-.138+.149*Math.cos(n*TAU/13),.351],.005,.01,0x51534f,'metal',6)
    handle(b,s*w*.436,.115,.247,.577,0x999b93,true)
    controls(b,[s*.208,-.435,.203],.366,.126,3)
  }
  for(let i=0;i<6;i++){
    const x=(i-2.5)*w*.133
    const z=.282
    b.rod([x,.101,z],[x,.271,z],.021,0x9bad99,'metal',12)
    b.rod([x,.103,z],[x,.163,z],.022,r.pick([0xa6c073,0xbc855e,0x8f924a,0x73bab1]),'paint')
    b.rod([x,.261,z],[x,.287,z],.024,0xc6cbc4,'paint')
  }
  b.box([0,.098,.287],[w*.837,.044,.102],p.alum,'metal',.009)
  b.box([0,.56,.231],[.654,.088,.109],0x4b4e49,'metal')
  b.decal([0,.56,.288],.629,.076,label('ПЕРЧАТОЧНЫЙ БОКС','#38464b','#f0f3ed',364,45))
  b.box([0,.263,.347],[w*.828,.363,.009],0xb9dcd6,'window')
}

function coldStore(b:Build,r:Random,w:number,h:number){
  const size=Math.min(w*.89,.91)
  b.box([0,.021,.071],[size,h*.902,.147],0x757a7d,'metal',.016)
  for(const sign of [-1,1]){
    const x=sign*size*.238
    b.box([x,.056,.154],[size*.417,h*.76,.109],0x91462f,'paint',.016)
    b.at([x,.063,.218],()=>bolts(b,size*.166,h*.349,0))
    b.box([x,.052,.221],[size*.281,h*.072,.037],0x354044,'metal')
    b.decal([x,.051,.242],size*.226,.048,label(sign===1?'−20.0°C':'+04.0°C','#172927','#a9dbb8',146,40))
    handle(b,x,.274,.206,.194,p.bolt)
    vent(b,x,-.346,.216,size*.296,h*.137)
    serviceLoop(b,r,x-.061,-.103,.221,.13,1,2)
  }
  b.decal([0,h*.418,.149],.524,.062,label('ТЕРМОСТАТ','#1d3642','#ecebe0'))
}

function storageBay(b:Build,r:Random,w:number,h:number,i:number,side:number){
  for(let k=0;k<3;k++){
    const y=(1-k)*h*.295
    locker(b,r,[0,y,0],w,h*.294,k===0?cream:k===1?khaki:red,i+k)
  }
  if(i===1||i===5||i===7&&side<0){
    const load=new Restraints(b)
    for(const s of [-1,1])bag(b,r,[0,s*h*.17,.176],w*.84,h*.298,.28,s*.061)
    for(const s of [-1,1])load.strap([s*.31,-h*.389,.071],[s*.321,h*.409,.075],.034,0x676951)
  }else{
    b.box([w*.216,.052,.129],[w*.37,.412,.106],0x666856,'metal',.013)
    controls(b,[w*.216,.052,.184],w*.346,.344,2,true)
    coiled(b,r,[-.233,.084,.163],.126,p.black)
    b.decal([-.189,h*.26,.101],.183,.241,listCard('samples'))
  }
}
function electrolysis(b:Build,r:Random,w:number,h:number){
  b.box([0,0,.026],[w*.937,h*.867,.074],0x4d5045,'metal')
  for(const s of [-1,1]){
    const x=w*.25*s
    b.box([x,.073,.079],[w*.428,1.152,.082],0x898f6d,'metal',.008)
    b.rod([x,-.43,.284],[x,.53,.284],.132,0x888c84,'metal',32)
    for(const t of [-1,1]){
      const y=t*.461+.05
      b.sphere([x,y,.284],[.132,.073,.132],p.alum,'metal')
      b.rod([x,y,.284],[x,y+.139*t,.284],.03,bronze,'metal',12)
      b.rod([x,y-.114*t,.291],[x,y-.023*t,.291],.138,p.bolt,'metal',32)
      b.box([x,y-t*.068,.429],[.077,.079,.026],p.gray,'metal')
      b.disc([x,y-t*.071,.443],.014,.009,p.alum,'metal',6)
    }
    b.rod([x,-.037,.284],[x,.045,.284],.133,s===1?0x346c80:0xba6836,'paint',28)
    b.decal([x,.151,.419],.173,.075,label(s===1?'O2  •  1':'O2  •  2'))
    loom(b,r,[[x,.621,.282],[x,.694,.323],[s*.097,.682,.335],[s*.064,.554,.249],[s*.086,.126,.153]],.029,3,p.padded)
    b.cable([[x,-.53,.282],[x,-.632,.263],[s*.384,-.635,.201],[s*.449,-.576,.056]],.017,bronze,'metal',14)
  }
  b.box([0,-.771,.162],[.75,.279,.288],0x889280,'metal',.015)
  controls(b,[0,-.734,.31],.632,.138,3)
  b.decal([0,-.859,.31],.396,.051,label('КИСЛОРОД','#2b525b','#e4e3d2'))
}

export function labSide(b:Build,r:Random,w:number,h:number,s:number,i:number){
  const inner=w-.131
  b.box([0,0,.014],[w-.022,h,.038],0x4a4534,'metal')
  for(const side of [-1,1]){
    const x=(w-.063)*side*.5
    b.box([x,0,.072],[.056,h,.137],i<5?leaf:bronze,'metal')
    for(let j=0;j<9;j++)b.disc([x,h*((j+.5)/9-.5),.148],.008,.012,0xbbb9a0,'metal',6)
    b.rod([x,-h*.433,.173],[x,h*.41,.173],.013,0xa9aa9a)
    b.rod([x,h*.41,.172],[x,h*.41,.111],.015,0x797c70)
  }
  if(i===0&&s===1)workshop(b,inner)
  else if(i===2&&s===1)bioBox(b,r,inner)
  else if(i===3&&s===1)coldStore(b,r,inner,h)
  else if(i===2&&s===-1)electrolysis(b,r,inner,h)
  else if(i===4&&s===-1)workstation(b,r,inner)
  else if(i===7&&s===1){
    b.box([0,0,.073],[inner,h*.866,.134],0x5c543d,'rubber',.023)
    b.box([0,.006,.162],[inner*.95,h*.859,.113],0xc7bd98,'paint',.026)
    handle(b,inner*.279,.023,.216,.31,0x353934,true)
    b.decal([-.033,.297,.221],.322,.064,label('КАЮТА  /  МЛМ','#d4cdab','#343321'))
    clipboard(b,[-.18,.053,.2185],.148,.211,listCard('personal'))
    for(const t of [-1,1])vent(b,0,t*h*.33,.219,inner*.411,.139,9)
  }else if(i===6&&s===-1){
    for(const t of [-1,1]){
      const x=t*inner*.235
      locker(b,r,[x,0,.022],inner*.463,h*.807,0x9f5438,2)
      b.box([x,.127,.143],[.243,.549,.076],0x43352b,'metal',.017)
      b.box([x,.102,.186],[.163,.456,.027],0x252323,'rubber')
      for(let j=0;j<4;j++){
        b.rod([x-.06,(j-1.5)*.11+.105,.217],[x+.06,(j-1.5)*.11+.105,.217],.024,0x998465,'metal')
      }
      nameplate(b,[x,.482,.126],.329,.061,.011,label('ПЕЧЬ   /   '+(t===1?1:2),'#ebe1c4','#442c1c',156,36))
      terminal(b,[x,-.337,.147],.034,p.gray)
      serviceLoop(b,r,x-.061,-.352,.153,.121,1,2)
    }
  }else storageBay(b,r,inner,h,i,s)
  if(i%3===0){
    const x=s*.437
    loom(b,r,[[x,-h*.465,.09],[x*.913,-.481,.214],[x,.017,.168],[x,.519,.237],[x*.891,h*.482,.113]],.031,4,0xe5e0cc)
  }
  if(i===3&&s===-1){
    arm(b,[[.398,.625,.099],[.292,.447,.14],[.088,.382,.132]])
    laptop(b,[.073,.471,.241],[.135,-.164,.032],{pin:[.088,.382,.132]},1,1.054)
  }
}
export function labDeck(b:Build,w:number,h:number,i:number){
  b.box([0,0,.012],[w+.003,h+.004,.043],leaf,'metal')
  b.box([0,0,.024],[w-.052,h-.029,.041],0x32352f,'rubber',.014)
  const width=w*.599
  b.box([0,0,.048],[width,h-.009,.024],0x47483e,'soft')
  for(const s of [-1,1]){
    b.box([s*width*.496,0,.06],[.016,h-.005,.011],red,'soft')
    b.box([s*w*.394,0,.054],[w*.151,h-.041,.031],0x727663,'paint')
    for(const t of [-1,1])b.disc([s*w*.394,t*h*.379,.076],.016,.021,p.bolt,'metal',6)
    if(i%2===0)handle(b,s*w*.394,.042,.069,.339,0x969886,true)
  }
}
