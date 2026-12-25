import {Build,type XYZ} from '../mesh'
import {cover,grab,led,metal as m,screw,studs} from './mechanical'
import {legend,stock,warning} from './markings'
import {line} from './lines'
import {port,toggle} from './ports'
import {annulus} from './rings'
import {hole,sheet,stamp} from './punch'
import {rim} from './shell'

const sides=[-1,1]
const pivot:XYZ=[0,-.136,.053]

// Two different flight configurations, from ISS059-E-099184 and
// ISS073-E-0002614. The visible containers are closed display models.
function cylinder(b:Build,x:number,z:number,r:number){
  b.at([x,-.003+r,z],()=>{
    const h=.057
    b.disc([0,0,0],r-.002,h,0xe58d21,'paint',28)
    b.disc([0,0,0],r,h-.009,0xb8b497,'instrumentGlass',28)
    for(const s of sides){
      annulus(b,[0,0,s*h*.5+.003],r+.0006,r-.004,.006,0xae9d7e,'metal',24)
      b.disc([0,0,s*h*.5],r-.004,.002,0xf5aa38,'paint',24)
      b.hoop([0,0,s*.019],r-.0004,.0016,0xe6e5d7,'metal',24)
    }
    b.box([0,r+.003,-.011],[.013,.012,.014],0xd7d4c7,'metal')
    b.rod([0,r+.002,-.011],[0,r+.013,-.011],.0045,m.blue,'paint',8)
    stock(b,[0,-.014,h*.5+.0015],.029,5)
    b.cable([[0,r+.012,-.011],[-.011,.063,-.021],[-.017,.065,-.039],[-.019,.041,-.045],
      [-.029,-.016,-.042],[-.026,-r,-.027]],.00163,0xc7c2b3,'rubber',14,5)
  })
}

function cartridges(b:Build){
  for(const x of [.041,.114])b.box([x,-.001,-.186],[.008,.013,.308],m.nickel,'metal')
  for(let i=0;i<4;i++)cylinder(b,.077,-.057-i*.084,.035)
  for(let i=0;i<2;i++){
    const z=-.043-i*.156
    b.at([-.084,.032,z],()=>{
      b.box([0,0,0],[.051,.068,.033],0xd88419,'paint',.004)
      for(const s of sides){
        b.box([s*.027,0,0],[.005,.071,.041],m.shell,'metal')
        b.box([0,.033*s,0],[.061,.005,.041],m.aluminum,'metal')
      }
      b.box([0,0,.018],[.057,.068,.004],m.aluminum,'instrumentGlass')
      stock(b,[-.012,.019,.021],.026,i+11)
      studs(b,[0,0,.021],.051,.059,false,.0025)
      b.rod([.013,.034,0],[.013,.044,0],.005,m.blue)
      b.cable([[.013,.043,0],[.029,.051,-.018],[.034,.021,-.038],[.023,-.041,-.036]],
        .00243,m.black,'rubber',10)
    },[0,0,-.226])
    b.box([-.083,-.001,z],[.077,.014,.053],m.iron,'metal')
  }
}

function instrument(b:Build){
  cover(b,[0,.039,-.032],.216,.077,.272,0xb0b3b3,'metal',.008)
  for(const s of sides){
    cover(b,[s*.094,.037,-.026],.019,.082,.014,m.silver,'metal',.002)
    for(const d of sides)screw(b,s*.094,.036+d*.03,-.026,.0036)
    b.box([s*.073,-.002,-.179],[.022,.014,.299],m.aluminum,'metal')
    b.box([s*.107,.031,-.192],[.012,.021,.217],m.nickel,'metal')
  }
  cover(b,[.01,.041,-.028],.13,.051,.007,0xcbccc9,'metal')
  legend(b,[-.009,.049,-.0275],.077,.017,'SABL     UNIT','foil')
  stock(b,[.021,.029,-.0275],.058,17)
  for(let i=0;i<3;i++)led(b,.063,.023+i*.013,-.027,i!==1,0x80e231,.0034)
  port(b,[-.071,.036,-.031],.0078,'blank')
  const points:XYZ[]=[]
  for(let j=0;j<2;j++){
    const z=-.039-j*.119
    points.push([-.109,-.043,z],[-.091,-.035,z],[.053,-.036,z],
      [.107,-.043,z],[.111,-.059,z],[.082,-.068,z],[-.089,-.069,z],
      [-.106,-.062,z-.009],[-.112,-.047,z-.031])
  }
  line(b,[[-.12,-.018,-.084],...points,[-.083,-.052,-.333]],.0045,
    {jacket:'fabric',color:0xdf6b12,ties:[.217,.461,.626,.797],tags:[[.494,'J4']]})
  for(const x of [-.115,.115])b.box([x,-.045,-.199],[.011,.053,.302],m.black,'rubber')
}

function carriage(b:Build,id:number){
  // Short, removable shelf with raised edges and cooling perforations.
  const tray=sheet(.269,.327,.006)
  for(let k=-3;k<=3;k++)for(let i=-5;i<=5;i++)
    hole(tray,.035*k,.027*i,.00325)
  b.at([0,-.0065,-.178],()=>stamp(b,tray,0,.0026,0x3c3c3f,'metal',3),[-Math.PI/2,0,0])
  for(const s of sides){
    b.box([.133*s,-.016,-.178],[.004,.019,.324],m.gun,'metal')
    b.box([.131*s,-.025,-.178],[.009,.003,.322],m.iron,'metal')
  }
  b.box([0,-.02,-.014],[.269,.027,.0043],m.gun,'metal')
  b.box([0,-.017,-.341],[.267,.022,.004],m.iron,'metal')
  b.at([-.019,-.02,-.01134],()=>{
    legend(b,[0,.005,0],.073,.011,'SABL Short Tray')
    stock(b,[-.017,-.005,.0002],.039,11+id)
  },[0,0,id===1?Math.PI:0])
  if(id===1)cartridges(b)
  else instrument(b)
}

// A perforated lining on three sides with illumination behind the
// ceiling holes. Wall and floor guides carry the shelf's side channels.
function chamber(b:Build,id:number){
  rim(b,[0,0,.012],.344,.3,.013,.022,.043,m.ceramic,'paint',3)
  rim(b,[0,0,-.015],.301,.257,.004,.012,.023,m.shell,'paint',3)
  rim(b,[0,0,-.034],.286,.237,.005,.005,.372,m.seal,'metal',3)
  b.box([0,0,-.408],[.301,.247,.016],m.deck,'metal')
  cover(b,[0,.006,-.395],.251,.165,.012,0xa2a4a0,'metal')
  annulus(b,[.028,.017,-.386],.039,.035,.011,m.tungsten,'metal',22)
  b.disc([.028,.017,-.389],.034,.011,m.deck,'paint',22)
  grab(b,[.028,.017,-.384],.056,.013,.004,m.aluminum,true)
  legend(b,[-.067,.047,-.394],.075,.014,'AIR RETURN','foil')
  for(const s of sides){
    b.box([s*.136,-.033,-.204],[.013,.007,.362],m.tungsten,'metal')
    b.box([s*.139,-.012,-.204],[.004,.032,.362],m.iron,'metal')
    b.box([s*.135,-.055,-.053],[.004,.034,.047],0xbf7b34,'metal')
    for(const d of sides){
      screw(b,s*.152,d*.14,.012,.0056)
      screw(b,s*.114,d*.14,.012,.0044,true)
    }
  }
  b.box([0,-.108,-.211],[.275,.004,.398],m.gun,'metal')
  const ceiling=sheet(.273,.35)
  for(let i=-4;i<=4;i++)for(let j=-5;j<=5;j++)
    hole(ceiling,.0291*i,.0298*j,.00248)
  b.at([0,.107,-.212],()=>stamp(b,ceiling,0,0,0x3d3e42,'metal',3),[Math.PI/2,0,0])
  b.box([0,.109,-.21],[.274,.0022,.36],id===1?0xc0d9ff:0xaabbde,'growLight')
  // Average the small holes in the perforated shield into a much dimmer
  // emitting plane just below it. The perforations remain visible above.
  b.at([0,.1063,-.212],()=>b.diffuser([0,0,0],.246,.322,.0126,[.667,.786,1],true),[Math.PI/2,0,0])
  b.detail(()=>{
    for(const s of sides){
      const liner=sheet(.34,.207)
      for(let j=-5;j<=5;j++)for(let k=-2;k<=2;k++)hole(liner,.0295*j,.036*k,.00233)
      b.at([.137*s,0,-.21],()=>stamp(b,liner,0,0,0x414147,'metal',3),[0,-s*Math.PI/2,0])
    }
  })
}

function door(b:Build,id:number){
  cover(b,[0,0,.046],.317,.27,.03,m.shell,'paint',.012)
  b.box([0,0,.025],[.304,.259,.018],m.ceramic,'soft',.006)
  // The thermal plug and its gasket remain visible on the lowered door.
  b.at([0,0,.016],()=>{
    rim(b,[0,0,.001],.3,.254,.009,.01,.006,0xc7c4b5,'rubber',3)
    b.box([0,0,0],[.278,.226,.011],0xe6e4d8,'soft',.005)
    studs(b,[0,0,.0015],.29,.244,false,.0031)
  },[0,Math.PI,0])
  for(const s of sides){
    const x=.123*s
    b.disc([x,.116,.054],.0138,.019,m.aluminum,'metal',16)
    b.disc([x,.116,.064],.0126,.004,m.silver,'metal',16)
    b.box([x,.116,.0663],[.02,.002,.0009],m.iron,'metal')
    legend(b,[x,.094,.04642],.047,.009,'UNLOCKED','foil')
    grab(b,[0,s*.121,.046],.112,.025,.0049,m.shell)
    b.box([x,-.122,.05],[.019,.026,.008],m.black,'rubber')
    for(const end of sides)screw(b,x+.005*end,-.119,.054,.0027)
    b.rod([x-.01,pivot[1],pivot[2]],[x+.01,pivot[1],pivot[2]],.006,m.tungsten,'metal',10)
  }
  // A dark touchscreen under the reflecting glass, as in the
  // on-orbit views. The screen and its recessed sides move together.
  cover(b,[0,-.002,.05],.218,.17,.007,m.black,'rubber',.004)
  rim(b,[0,-.002,.06],.214,.165,.004,.014,.013,0x25282a,'rubber',4)
  b.box([0,-.002,.051],[.189,.141,.003],0x282c32,'paint')
  b.quad([-.093,-.07,.053],[.093,-.07,.053],[.093,.066,.053],[-.093,.066,.053],0xc5ccdb,'instrumentGlass')
  warning(b,[.043,.098,.04651],.067,'cold')
  legend(b,[-.034,.103,.04646],.073,.012,'SABL   S/N '+id)
  stock(b,[-.047,.09,.04643],.044,id+14)
  // Woven tab, with a small standing loop over the right edge.
  const path=[[.123,.075,.045],[.132,.071,.068],[.131,0,.079],[.132,-.07,.069],[.123,-.076,.045]]
  const loop=path.map(([x,y,z],k):XYZ[]=>{
    const a=path[Math.max(0,k-1)],b=path[Math.min(path.length-1,k+1)]
    const dy=b[1]-a[1],dz=b[2]-a[2],t=.002/Math.hypot(dy,dz)
    return [[x+.009,y,z],[x-.009,y,z],[x-.009,y-dz*t,z+dy*t],[x+.009,y-dz*t,z+dy*t]]
  })
  b.loft(loop,(_,j)=>j===0?m.ceramic:m.shell,'soft')
}

function controller(b:Build){
  cover(b,[-.17,0,.013],.126,.301,.089,m.shell,'paint',.014)
  cover(b,[-.162,-.033,.018],.093,.113,.008,m.ceramic)
  grab(b,[-.188,-.035,.018],.109,.032,.0045,m.aluminum,true)
  for(let k=-1;k<=1;k++){
    const y=-.033+k*.029
    b.box([-.162,y,.023],[.016,.014,.011],m.black,'rubber')
    b.box([-.162,y,.029],[.012,.009,.002],m.gun,'metal')
    legend(b,[-.14,y,.0184],.021,.009,'J'+(6-k))
    b.detail(()=>{
      if(k<1)b.cable([[-.162,y,.027],[-.156,y+.008,.039],[-.178,y+.019,.037],[-.16,y+.027,.028]],.0008,0xe4bd52,'rubber',10,5)
    })
  }
  toggle(b,[-.139,-.124,.013],.006)
  led(b,-.139,-.104,.013,true)
  port(b,[-.182,-.123,.013],.0114,'blank',-1)
  legend(b,[-.139,-.143,.01348],.039,.008,'POWER')
  for(const [x,t] of [[-.203,'POWER J1'],[-.147,'DATA J2']] as const){
    legend(b,[x,.067,.01346],.046,.009,t)
    legend(b,[x,.139,.01346],.046,.009,t==='DATA J2'?'MTL INLET':'MTL OUT')
  }
  for(const y of [-.13,.031,.134])screw(b,-.221,y,.013,.0041)
}

export function sabl(b:Build,id:1|2){
  const name='SABL '+id
  controller(b)
  b.at([.061,0,0],()=>{
    chamber(b,id)
    for(const s of sides)for(const sign of sides){
      const x=.123*s+.014*sign
      b.rod([x-.003,pivot[1],pivot[2]],[x+.003,pivot[1],pivot[2]],.006,m.black,'metal',10)
      b.box([x,-.144,.033],[.006,.008,.041],m.gun,'metal')
      b.rod([x,-.145,.051],[x,pivot[1],.053],.003,m.gun,'metal',8)
    }
    b.part({name,pivot,axis:[1,0,0],angle:1.59,shift:[0,0,0],
      seconds:.85,labels:['Open incubator','Close incubator']},d=>door(d,id))
    b.part({name:name+' tray',behind:name,pivot:[0,-.02,-.013],axis:[1,0,0],angle:0,
      shift:[0,0,.237],seconds:.94,labels:['Extend tray','Stow tray']},d=>carriage(d,id))
  })
}
