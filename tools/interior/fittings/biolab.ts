import {Build,outline,type XYZ} from '../mesh'
import {cover,grab,latch,led,metal as m,screw,studs,vent} from './mechanical'
import {legend,stock,warning} from './markings'
import {annulus,ringBolts,turned} from './rings'
import {dataSocket,port,toggle} from './ports'
import {hole,sheet,stamp} from './punch'
import {rim} from './shell'
import {pad} from './restraints'
import {patch} from './lines'
import {columbusBay,pair,bone,blue,alloy,bin,door,patchPanel} from './columbus-shell'

const left=-.23,right=.23
const pale=0xd8d8d1,gray=0xb0b0ac,bronze=0xa58969
function cap(b:Build,p:XYZ,size:number,captive=true){
  b.at(p,()=>{
    const r=size
    b.disc([0,0,.004],r*.985,.011,m.tungsten,'metal',28)
    annulus(b,[0,0,.014],r,.872*r,.0096,m.aluminum,'machined',36)
    turned(b,[0,0,.011],[[.922*r,-.004],[.919*r,.002],[.856*r,.009],[.743*r,.009],
      [.711*r,.006],[.383*r,.006],[.228*r,.008],[.011,.008],[.011,-.004]],gray,'machined',40)
    if(captive){
      b.disc([0,0,.026],.016,.023,m.nickel,'metal',10)
      b.disc([0,0,.039],.013,.011,m.silver,'machined',14)
      b.disc([0,0,.045],.006,.003,m.tungsten,'metal',7)
    }else{
      cover(b,[0,0,.023],.086,.046,.009,m.nickel,'metal')
      grab(b,[0,0,.022],.052,.016,.0049,m.silver)
      stock(b,[0,.042,.018],.046,3)
    }
    for(const t of pair){
      const x=r*.94*t
      b.box([x,0,.019],[.022,.029,.013],m.nickel,'metal')
      screw(b,x,0,.026)
    }
  })
}

function cassette(b:Build){
  cover(b,[0,0,-.256],.399,.237,.026,m.iron,'metal')
  rim(b,[0,0,.004],.403,.242,.028,.019,.264,gray,'metal')
  rim(b,[0,0,.006],.397,.236,.024,.009,.009,m.tungsten,'rubber')
  for(const s of pair){
    const y=s*.089
    b.box([0,y,-.151],[.356,.015,.213],m.iron,'metal')
    b.box([0,y,-.044],[.351,.012,.011],m.nickel,'metal')
    for(const t of pair)b.box([t*.111,0,-.179],[.013,.189,.063],m.tungsten,'metal')
  }
  cover(b,[.078,.004,-.056],.154,.141,.158,0x454a4e,'anodized')
  cover(b,[.078,.005,-.048],.144,.129,.021,m.nickel,'metal')
  studs(b,[.078,.005,-.048],.128,.111)
  stock(b,[.076,.013,-.0474],.077,1)
  dataSocket(b,[.08,-.03,-.047],.09)
  const x=-.106
  cover(b,[x,0,-.043],.117,.164,.181,0x414444,'metal')
  cover(b,[x+.011,0,-.04],.076,.135,.009,m.gun,'rubber')
  for(let j=0;j<5;j++)for(let i=0;i<3;i++){
    const u=x+.011+(i-1)*.023,v=(2-j)*.026
    b.disc([u,v,-.035],.009,.011,0x9f835d,'metal',11)
    b.disc([u,v,-.029],.005,.003,m.iron,'metal',11)
    b.detail(()=>b.disc([u,v,-.0274],.003,.003,0x938261,'machined',9))
  }
  for(const s of pair){
    b.rod([-.02,.076*s,-.172],[-.02,.076*s,-.027],.007,m.nickel,'metal')
    b.disc([-.02,.076*s,-.023],.011,.012,m.aluminum,'machined',16)
  }
  b.cable([[.147,-.039,-.056],[.178,-.021,-.087],[.167,.021,-.105],[.134,.072,-.112],[.064,.092,-.116]],
    .0054,m.seal,'rubber',14)
}

function hatch(b:Build){
  b.fitting('Biolab window',[left,.037,0],.446,.346,()=>{
    // Closed, central inspection pane. The holder is bolted through the
    // white outer face. The underside has a black insulation sheet.
    for(const t of pair){
      cover(b,[t*.21,0,.003],.025,.346,.024,pale,'paint')
      cover(b,[0,.143*t,.005],.403,.055,.023,pale,'paint')
      for(const s of pair)screw(b,.21*t,.135*s,.003)
      b.box([.094*t,.144,.018],[.032,.036,.028],m.nickel,'metal')
      b.rod([t*.075,.137,.038],[t*.111,.137,.038],.007,m.silver,'metal',10)
    }
    cover(b,[0,-.148,.016],.143,.038,.015,m.nickel,'metal')
    b.disc([0,-.148,.02],.012,.011,m.iron,'metal',12)
    cassette(b)
    b.part({name:'Biolab hatch',labels:['Open hatch','Close hatch'],
      pivot:[0,.137,.038],axis:[1,0,0],angle:-1.553,shift:[0,0,0],seconds:.909},d=>{
      // Rings between the bore and the edge keep the light on the face even.
      const edge=(k:number,z:number)=>outline(.071+(.1985-.071)*k,.071+(.1155-.071)*k,z,1-k*.86,64)
      for(const [a,c] of [[0,.3],[.3,.65],[.65,1]])d.strip(edge(c,.032),edge(a,.032),pale,'paint')
      d.strip(edge(1,.015),edge(1,.032),pale,'paint')
      const inner=sheet(.382,.22,.021)
      hole(inner,0,0,.068)
      stamp(d,inner,.017,.008,0x222326,'rubber',24)
      rim(d,[0,0,.011],.374,.214,.018,.009,.005,m.gun,'rubber')
      annulus(d,[0,0,.04],.085,.066,.033,alloy,'machined',42)
      d.disc([0,0,.027],.066,.004,0x6c828b,'instrumentGlass',42)
      annulus(d,[0,0,.038],.067,.062,.018,m.iron,'rubber',38)
      ringBolts(d,[0,0,.04],.079,10,.0037)
      for(const t of pair){
        d.box([t*.061,.119,.026],[.025,.043,.016],alloy,'metal')
        d.rod([t*.074,.137,.038],[t*.049,.137,.038],.0068,alloy,'metal',13)
        screw(d,t*.061,.104,.034)
        stock(d,[.132*t,.064,.0327],.062,t+1)
      }
      d.box([0,-.123,.034],[.084,.048,.013],m.nickel,'metal')
      latch(d,0,-.138,.041,-1.47,.013)
      legend(d,[-.132,-.062,.0327],.066,.018,'BIOLAB')
    })
  })
}

function core(b:Build){
  patchPanel(b,left,.728,.446,.136,6,'BIOLAB  •  POWER',1)
  const y=.428
  door(b,left,y,.446,.458,pale)
  for(const s of pair){
    const x=left+.108*s
    const z=y+.119
    cover(b,[x,z,.004],.184,.123,.013,m.nickel,'metal')
    cover(b,[x,z,.007],.176,.116,.004,pale,'paint')
    for(let i=0;i<3;i++){
      const u=x+.049*(i-1)
      toggle(b,[u,z+.023,.007],.0072,i!==1)
      warning(b,[u,z-.026,.0078],.047,'power')
    }
    cap(b,[x,.322,.001],.082,s<0)
  }
  const w=.024
  cover(b,[left,.329,.005],w,.099,.008,0x1b3134,'visor')
  cover(b,[left,.269,.006],w*1.8,.031,.011,m.gun,'rubber')
  door(b,left,-.288,.446,.293,pale)
  cap(b,[left-.108,-.285,.001],.087)
  cover(b,[left+.131,-.265,.005],.135,.191,.007,m.shell,'paint')
  for(const s of pair)pad(b,[left+.131+.04*s,-.222,.005],.022,.034)
  warning(b,[left-.01,-.387,.001],.112)
  door(b,left,-.558,.446,.236,bone)
  cap(b,[left+.094,-.558,.001],.075,false)
  dataSocket(b,[left-.084,-.512,0],.131,15)
  for(const i of [-1,0,1])port(b,[left-.085+i*.047,-.589,0],.014,'blank')
  patchPanel(b,left,-.737,.446,.114,6,'CORE UNIT')
  hatch(b)
}

function manual(b:Build){
  bin(b,right,.667,.257,'BIOGLOVEBOX',11)
  patchPanel(b,right,.463,.446,.141,6,'GLOVEBOX  /  POWER',1)
  // Twin access covers flank the bronze coloured enclosure. The
  // deployed glovebox stands proud of the upper utility strip.
  b.at([right,.196,0],()=>{
    cover(b,[0,0,.157],.443,.381,.18,m.tungsten,'metal',.012)
    cover(b,[0,0,.162],.432,.368,.019,0x5e5952,'anodized')
    cover(b,[0,0,.178],.199,.349,.024,bronze,'metal')
    for(const s of pair){
      const x=.153*s
      cover(b,[x,0,.17],.102,.322,.024,0x6a625b,'metal')
      cap(b,[x,-.022,.172],.057,false)
      screw(b,x,.129,.17)
      screw(b,x,-.129,.17)
      dimple(b,s*.054,.019)
    }
    studs(b,[0,0,.178],.183,.325)
    stock(b,[0,.135,.17876],.098,9)
    led(b,0,-.049,.178,false)
    legend(b,[0,-.134,.17871],.126,.017,'GLOVEBOX','foil')
  })
  door(b,right,-.168,.446,.329)
  cover(b,[right-.037,-.119,.016],.274,.146,.028,0xb5ada4,'metal')
  for(let j=0;j<3;j++){
    const x=right-.124+j*.087
    toggle(b,[x,-.124,.017],.009,true)
  }
  vent(b,[right-.033,-.261,.011],.236,.059,true)
  b.rod([.395,-.266,.037],[.395,-.064,.037],.019,0xb25920,'paint',13)
  for(const s of pair)b.rod([.395,-.163+.093*s,.037],[.395,-.163+.111*s,.037],.0196,m.iron,'rubber',11)
  bin(b,right,-.464,.245,'THERMAL UNIT',12)
  bin(b,right,-.693,.198,'STOWAGE',6)
  patch(b,[.051,-.159,.001],[.094,-.617,.001],[[.068,-.182,.115],[.026,-.268,.094],
    [.047,-.351,.084],[.117,-.427,.144],[.137,-.584,.119]],.0083,{color:m.tape,jacket:'fabric',
      tags:[[.414,'BIO 4']],ties:[.25,.75]})
  grab(b,[.46,.011,.009],.631,.097,.012,blue,true)
}
function dimple(b:Build,x:number,y:number){
  b.disc([x,y,.178],.009,.005,m.iron,'metal',12)
  b.disc([x,y,.182],.005,.004,alloy,'machined',8)
}
export function biolab(b:Build,w:number,h:number){
  columbusBay(b,'Biolab',w,h,.302,()=>{
    core(b)
    manual(b)
  })
}
