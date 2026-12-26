import {Build,type XYZ} from '../mesh'
import {cover,metal as m,screw,studs} from './mechanical'
import {legend,stock,warning} from './markings'
import {pad,webbing} from './restraints'
import {annulus} from './rings'
import {line,patch} from './lines'
import {port} from './ports'
import {smallKit} from './hand-tools'
import {rim} from './shell'
import {sheet,stamp} from './punch'
import {Path} from 'three'

const pair=[-1,1]
const silver=0xc4c5bc,navy=0x183e65,white=0xd4d6d5,foil=0xc08832

function patchCord(b:Build){
  b.disc([-.238,.213,.018],.052,.004,0x1c5389,'soft',32)
  b.disc([-.238,.213,.02],.044,.004,0x17283b,'soft',32)
  b.detail(()=>{
    b.hoop([-.238,.213,.022],.049,.00092,m.shell,'soft',30)
    legend(b,[-.238,.187,.02254],.052,.012,'ACLS','blue')
    for(const i of [-1,0,1])b.box([-.238,.219+i*.011,.0235],[.022,.009,.002],i===0?m.shell:silver,'soft')
    for(const s of pair){
      b.disc([-.238+.03*s,.214,.0233],.0055,.002,s>0?m.red:0x16869c,'soft',12)
      b.cable([[-.238+s*.031,.205,.023],[-.238+s*.025,.197,.023],
        [-.238-s*.017,.195,.024],[-.238-s*.028,.201,.023]],.00094,s>0?m.blue:m.silver,'soft',9,5)
    }
  })
}

function topBin(b:Build){
  // Vent on the left. Each of the rounded slots is punched out.
  const coverPlate=sheet(.167,.126,.007)
  for(let j=-3;j<=3;j++)for(let i=-1;i<=1;i++){
    const hole=new Path(),x=.049*i,y=.0146*j
    hole.absarc(x+.0162,y,.00445,-Math.PI/2,Math.PI/2,false)
    hole.absarc(x-.0162,y,.00445,Math.PI/2,1.5*Math.PI,false)
    hole.closePath()
    coverPlate.holes.push(hole)
  }
  b.at([-.109,-.001,.012],()=>{
    b.box([0,0,-.013],[.171,.13,.017],m.gun,'metal')
    stamp(b,coverPlate,0,.0031,m.aluminum,'metal',4)
    for(const sign of pair)for(const i of [-1,0,1])
      screw(b,.073*sign,.056*i,.0001,.0034)
  })
  b.at([.105,0,0],()=>{
    rim(b,[0,0,.012],.22,.142,.009,.012,.055,m.nickel,'metal',3)
    b.at([0,0,-.036],()=>smallKit(b))
    const pivot:XYZ=[-.104,.001,.023]
    for(const k of pair){
      b.box([-.113,.001+k*.018,.016],[.013,.014,.011],m.nickel,'metal')
      b.rod([-.104,k*.018-.006,.023],[-.104,k*.018+.006,.023],.0048,m.tungsten,'metal',8)
      screw(b,-.113,.001+k*.018,.022,.00285)
    }
    b.part({name:'LSR toolkit',pivot,axis:[0,1,0],angle:-1.82,shift:[0,0,0],
      seconds:.58,labels:['Open tools','Close tools']},d=>{
      cover(d,[0,0,.022],.197,.127,.008,m.aluminum,'metal',.012)
      cover(d,[-.014,0,.0236],.16,.108,.003,m.shell,'paint',.004)
      legend(d,[-.019,.006,.02412],.091,.015,'TOOL')
      legend(d,[-.019,-.009,.02412],.115,.015,'COMPARTMENT')
      d.box([.073,.003,.025],[.042,.031,.009],m.tungsten,'metal')
      d.box([.073,.003,.032],[.025,.015,.011],m.silver,'metal')
      legend(d,[.073,-.027,.0226],.038,.011,'PULL')
      d.box([-.1,0,.023],[.013,.018,.008],m.nickel,'metal')
      d.rod([-.104,-.009,.023],[-.104,.009,.023],.0056,m.aluminum,'metal',8)
      d.at([0,0,.014],()=>{
        d.box([0,0,.001],[.176,.094,.003],m.aluminum,'metal')
        studs(d,[0,0,.002],.161,.08,false,.0033)
        stock(d,[-.021,-.013,.00286],.067,19)
        d.box([-.074,.004,.004],[.013,.029,.006],m.iron,'rubber')
      },[0,Math.PI,0])
    })
  })
}

function inset(b:Build,p:XYZ,r=.016){
  b.at(p,()=>{
    b.disc([0,0,.0005],r,.002,m.iron,'metal',14)
    annulus(b,[0,0,.003],r,r*.45,.004,m.aluminum,'metal',14)
    b.disc([0,0,.0016],.328*r,.001,m.seal,'rubber',7)
    b.detail(()=>screw(b,0,0,.0014,.224*r,true))
  })
}

function panels(b:Build){
  for(const i of [0,1]){
    const s=i?1:-1,x=s*.236
    const stops=i?[.646,.469,-.274,-.627]:[.8,.548,-.111,-.627]
    for(let j=0;j<3;j++){
      const y=(stops[j]+stops[j+1])/2,h=stops[j]-stops[j+1]
      cover(b,[x,y,.006],.466,h-.002,.052,m.nickel,'metal',.003)
      cover(b,[x,y,.014],.426,h-.008,.012,white,'paint',.006)
      const start=stops[j]-.028,serial=j+1+i*3
      legend(b,[x-.168,start,.0146],.072,.011,'Panel '+serial)
      stock(b,[x-.168,start-.015,.01469],.069,11+serial)
      // Thin honey-coloured tape across the fastener line has
      // short overlaps and a few raised ends.
      for(const t of pair){
        const px=x+t*.211
        const length=h*(j===1?.363:.226)
        for(const k of pair){
          const cy=y+k*(h*.5-length*.5-.013)
          b.at([px,cy,.0138],()=>{
            b.box([0,0,0],[.023,length,.0022],foil,'metal')
            b.box([.003*t,0,.001],[.003,length,.0013],0xd6a34d,'metal')
            b.detail(()=>{
              for(const g of pair)screw(b,.002,g*.354*length,.001,Math.min(.0034,length*.043),true)
              b.box([t*.008,-.49*length,.0016],[.006,.012,.0014],0xe5b357,'metal')
            })
          },[0,0,.0078*(k*2-t)])
        }
      }
    }
    const mid=i?.158:.205
    for(const k of pair){
      pad(b,[x+.044*k,mid,.014],.021,.346,0xb2b3b0)
      if(i===0)inset(b,[x+.137*k,.004,.014],.017)
      else{
        inset(b,[x+.151*k,.093,.014])
        inset(b,[x+.158*k,-.077,.014])
      }
      for(let n=-6;n<=6;n++)b.detail(()=>screw(b,x+k*.226,.064+n*.115,.006,.0038))
    }
  }
  patchCord(b)
  b.at([.235,.722,0],()=>topBin(b))
  b.at([-.381,.697,.014],()=>{
    cover(b,[0,0,.005],.114,.091,.007,m.tungsten,'metal')
    port(b,[.032,-.019,.005],.013,'blank')
    port(b,[-.012,.011,.005],.017,'blank',-1)
    legend(b,[-.001,-.057,.00053],.067,.012,'CO₂ OUTLET')
    legend(b,[.081,-.029,.00053],.041,.011,'DATA')
  })
  for(const s of pair)pad(b,[-.168,.747+s*.024,.014],.19,.016,m.shell)
  for(const s of pair)pad(b,[-.168+.102*s,.747,.014],.018,.062,m.shell)
  for(const [x,y] of [[.118,.591],[.143,-.131],[-.382,-.516]])
    warning(b,[x,y,.01461],.093,'vent')
  const outlet=(x:number,y:number,caption:string,open:boolean)=>{
    cover(b,[x,y,.02],.145,.111,.009,m.tungsten,'metal',.009)
    cover(b,[x,y,.026],.135,.103,.01,m.aluminum,'metal',.008)
    studs(b,[x,y,.026],.117,.087,false)
    if(open){
      for(let j=0;j<2;j++)for(let i=-2;i<=2;i++)
        b.box([x+i*.017,y-.026+.013*j,.02694],[.013,.009,.003],m.iron,'rubber')
      cover(b,[x,y+.014,.043],.086,.043,.017,m.nickel,'metal')
    }
    cover(b,[x,y-.063,.015],.107,.021,.011,m.shell,'metal',.003)
    legend(b,[x,y-.065,.01574],.093,.013,caption)
  }
  outlet(.141,-.204,'OXYGEN OUTLET',true)
  outlet(-.307,-.415,'AIR OUTLET',false)
  for(const [y,t] of [[.55,.469],[-.119,-.298]]){
    webbing(b,[-.226,y,.02],.499,.056,-.008,navy,.0034,y)
    webbing(b,[.237,t,.02],.466,.048,-.002,navy,.0031,t)
    webbing(b,[.008,(y+t)*.5,.022],y-t+.048,.051,Math.PI/2+.016,navy,.0023,t)
    b.box([-.251,y+.007,.027],[.078,.022,.003],0x755725,'metal')
    legend(b,[-.251,y+.006,.02882],.047,.016,'RESTRAINT','yellow')
  }
  for(const s of pair)for(const y of [-.236,-.352]){
    cover(b,[-.234+s*.204,y,.022],.039,.057,.014,m.aluminum,'metal')
    inset(b,[-.234+s*.204,y,.022],.0131)
    b.detail(()=>{
      for(const t of pair)screw(b,-.234+s*.204,y+t*.021,.022,.00328)
    })
  }
}

// Insulated feed line and removable servicing jumper at the base.
function waterLine(b:Build){
  for(const [x,y] of [[.361,-.171],[-.146,-.504]]){
    cover(b,[x,y,.02],.086,.084,.008,m.nickel,'metal')
    b.disc([x,y,.035],.037,.038,m.silver,'metal')
    legend(b,[x,y-.052,.0144],.091,.011,'FEED WATER')
  }
  const elbow:XYZ[]=[[.361,-.171,.038],[.369,-.19,.083],[.424,-.257,.099],[.438,-.348,.092],
    [.444,-.455,.082],[.447,-.553,.081],[.452,-.578,.08]]
  line(b,elbow,.0336,{jacket:'fabric',color:navy,ties:[.094,.277,.577,.726,.945],tie:m.tape})
  line(b,[[-.146,-.504,.047],[-.139,-.517,.081],[-.092,-.522,.096]],
    .0345,{jacket:'fabric',color:navy,ties:[.666],tie:m.tape})
  line(b,[[-.089,-.523,.096],[.027,-.521,.107],[.424,-.521,.089]],.0086,{jacket:'braid'})
  line(b,[[.041,-.521,.104],[.231,-.524,.106],[.388,-.528,.095],[.428,-.557,.088]],
    .0343,{jacket:'fabric',color:navy,ties:[.127,.409,.766],tie:m.tape})
  line(b,[[.452,-.578,.081],[.412,-.68,.146],[.293,-.752,.112],[.206,-.747,.052],[.198,-.746,-.008]],
    .0081,{jacket:'braid',tags:[[.511,'serial']]})
  port(b,[.198,-.746,-.048],.0138,'hose')
  b.rod([.043,-.454,.095],[.312,-.454,.095],.0227,m.nickel,'metal',18)
  b.rod([.112,-.454,.095],[.223,-.454,.095],.0235,m.shell,'soft',18)
  legend(b,[.167,-.451,.119],.099,.017,'FSS USE ONLY')
  for(const x of [.092,.185,.269])b.rod([x,-.454,.095],[x+.005,-.454,.095],.0254,0x156d95,'rubber',16)
  for(const side of pair){
    const x=.179+side*.137
    b.rod([x,-.454,.095],[x+.022*side,-.454,.095],.0141,m.aluminum,'metal',6)
    if(side===1)b.rod([x+.018,-.454,.095],[.411,-.449,.092],.011,m.silver,'metal')
    inset(b,[.221+.151*side,-.359,.014],.0114)
  }
  b.rod([.341,-.451,.095],[.341,-.378,.095],.0072,m.aluminum,'metal')
  b.rod([.341,-.426,.095],[.341,-.42,.095],.024,m.black,'rubber',12)
  line(b,[[.022,-.454,.095],[-.039,-.457,.112],[-.233,-.487,.123],[-.33,-.571,.15],
    [-.389,-.673,.106],[-.33,-.742,.066],[-.298,-.752,.03],[-.296,-.752,-.008]],
    .0084,{jacket:'braid',tags:[[.642,'WATER']]})
  port(b,[-.296,-.752,-.048],.0138,'hose')
}

export function lifeSupport(b:Build,w:number,h:number){
  b.fitting('Life Support Rack',[0,0,.129],w,h,()=>{
    b.box([0,0,-.057],[w,h,.018],m.iron,'metal')
    panels(b)
    waterLine(b)
    for(const j of pair){
      patch(b,[j*.391,-.72,-.048],[j*.06,-.706,-.048],[
        [j*.371,-.729,.036],[j*.184,-.694+.009*j,.063],[j*.076,-.702,.042],
      ],.0141,{jacket:'braid',tags:j===1?[[.434,'serial']]:[],index:41},true)
      b.box([j*.459,0,-.022],[.025,h,.052],m.nickel,'metal')
    }
    b.box([0,-.648,-.021],[.932,.035,.065],m.tungsten,'metal')
  })
}
