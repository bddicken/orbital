import {Build,TAU,type XYZ} from '../mesh'
import {cover,metal as m,screw,studs} from './mechanical'
import {legend,stock,warning} from './markings'
import {line,plumbing} from './lines'
import {port} from './ports'
import {annulus,turned} from './rings'

const frame=0x27282a,black=0x141618
const pair=[-1,1]

// View from the Node 3 hatch, ISS028-E-017077. Three jacketed elbow
// connectors sit under the control panel at considerably different scales.
function elbow(b:Build,x:number,y:number,r:number,key:number){
  const turn=2.13*r,z=3.75*r
  const path:XYZ[]=[[0,0,1.22*r]]
  for(let i=0;i<=10;i++){
    const t=i*TAU/40
    path.push([0,turn*(Math.cos(t)-1),z-turn*(1-Math.sin(t))])
  }
  path.push([0,-3.38*r,z])
  b.at([x,y,0],()=>{
    b.disc([0,0,r*.253],1.46*r,.58*r,m.iron,'metal',8)
    annulus(b,[0,0,.76*r],1.42*r,.93*r,.29*r,m.nickel,'metal',24)
    b.disc([0,0,1.01*r],r*1.16,r*.78,m.nickel,'metal',18)
    b.disc([0,0,1.315*r],r*1.211,r*.135,black,'rubber',18)
    b.cable(path,r,0xa4a29c,'metal',24,18)
    b.at([0,-3.32*r,z],()=>{
      const profile=[[1.1,-.55],[1.17,-.434],[1.17,-.33],[1.09,-.28],[1.09,.018],
        [1.22,.101],[1.22,.58],[1.146,.77],[1.146,1.34],[.993,1.48],[.67,1.56],[.67,-.55]]
      turned(b,[0,0,0],profile.map(row=>row.map(s=>r*s)),m.silver,'metal',24)
      annulus(b,[0,0,.95*r],1.172*r,.93*r,.212*r,key===3?m.red:m.blue,'metal',22)
      b.detail(()=>{
        for(let i=0;i<3;i++)annulus(b,[0,0,(i*.134+.17)*r],1.236*r,1.19*r,.053*r,m.nickel,'metal',24)
      })
    },[Math.PI/2,0,0])
    legend(b,[0,2*r,.0006],.021,.01,'J'+key,'black')
  })
  return [x,y-4.79*r,z] as XYZ
}


function cables(b:Build){
  b.at([-.245,-.591,.154],()=>{
    cover(b,[0,0,.002],.32,.215,.009,frame,'anodized',.005)
    studs(b,[0,0,.002],.303,.196,false,.0036)
    b.at([0,0,.002],()=>{
      for(const [i,x] of [-.071,.018,.096].entries()){
        const r=[.017,.0148,.0112][i]
        const [u,y,z]=elbow(b,x,.041,r,3+2*i)
        const socket:XYZ=[x+.041,-.069+i*.012,0]
        const gauge=r*.69
        port(b,socket,gauge*1.29,'plug')
        line(b,[[u,y+.003,z],[u,y-.012,z],[x+.012,y-.024,z+.001],
          [x+.031,y-.026,z],[socket[0],socket[1],gauge*4.37],[socket[0],socket[1],gauge*3.26]],gauge,
          {jacket:i===2?'tracer':'braid',tags:i===1?[[.51,'W5']]:[],ties:[.183]})
      }
    })
    stock(b,[-.115,-.029,.00223],.064,21)
    for(const s of pair)screw(b,.15*s,.047,.002,.0031)
  },[Math.PI/2,0,0])
}

// Air inlet behind a protective wire grille. Keep the rotor and hub
// below the guard. The front face has negative space between the vanes.
function blower(b:Build,x:number,y:number){
  b.at([x,y,0],()=>{
    cover(b,[0,0,.008],.101,.101,.011,black,'polymer',.006)
    b.disc([0,0,.008],.046,.0021,0x08090b,'rubber',36)
    annulus(b,[0,0,.019],.05,.045,.011,m.gun,'anodized',36)
    b.disc([0,0,.012],.0138,.0095,m.iron,'anodized',20)
    b.disc([0,0,.017],.0088,.0014,m.straw,'metal',18)
    for(let i=0;i<9;i++)b.at([0,0,.012],()=>{
      b.at([.027,0,0],()=>{
        b.box([0,0,0],[.031,.012,.0019],m.gun,'polymer',.00086)
      },[-.48,0,.324])
    },[0,0,TAU*i/9])
    for(let i=1;i<=7;i++)b.hoop([0,0,.021],.00633*i,.00097,m.nickel,'metal',32)
    for(const s of pair)b.rod([-.044,-s*.044,.023],[.044,s*.044,.023],.00126,m.silver,'metal')
    for(const s of pair)for(const t of pair){
      b.disc([s*.044,t*.044,.016],.0042,.013,m.iron,'metal',8)
      screw(b,s*.044,t*.044,.022,.0034)
    }
  })
}
function supply(b:Build){
  b.at([.055,-.579,.172],()=>{
    cover(b,[0,0,0],.232,.212,.034,frame,'anodized')
    studs(b,[0,0,0],.214,.196)
    blower(b,.05,-.043)
    b.at([.004,.047,.027],()=>{
      cover(b,[0,0,0],.144,.067,.031,0x225273,'paint',.0044)
      studs(b,[0,0,0],.132,.057,false,.0023)
      legend(b,[0,.014,.00038],.064,.012,'PWR  ASSY','foil')
      stock(b,[-.032,-.014,.00034],.051,3)
      b.at([.028,0,.001],()=>b.box([0,0,0],[.013,.079,.002],m.tape,'soft'),[0,0,.585])
    })
    for(const s of pair){
      port(b,[-.07,-.053+.023*s,0],.011,'plug',s)
      b.at([.076*s,.043,.012],()=>port(b,[0,0,0],.0068,'plug'),[0,s*Math.PI/2,0])
    }
    line(b,[[-.094,.043,.012],[-.109,.042,.014],[-.123,.011,.032],[-.106,-.016,.05],
      [-.082,-.029,.056],[-.07,-.03,.045],[-.07,-.03,.027]],.0035,{color:m.black,ties:[.216,.648]})
    line(b,[[.094,.043,.012],[.106,.046,.019],[.121,.04,.029],[.114,.008,.042],[.031,.009,.057],
      [-.035,-.009,.057],[-.08,-.062,.064],[-.07,-.076,.045],[-.07,-.076,.026]],.0037,
      {color:m.bone,jacket:'loom',ties:[.24,.434,.612]})
    b.at([-.017,-.047,.00026],()=>warning(b,[0,0,0],.055,'vent'),[0,0,Math.PI/2])
  },[Math.PI/2,0,0])
}

function exchanger(b:Build){
  b.at([.219,-.587,.178],()=>{
    cover(b,[0,0,0],.079,.174,.038,m.tungsten,'metal',.006)
    studs(b,[0,0,0],.067,.16)
    stock(b,[0,.065,.0003],.046,12)
    for(const s of pair){
      const x=s*.0175
      port(b,[x,.026,0],.0114,'hose')
      b.disc([x,-.022,.005],.0118,.014,m.nickel,'metal',12)
      plumbing(b,[[x,.026,.03],[x,.026,.057],[x,-.022,.057],[x,-.022,.012]],.0073,m.silver)
      annulus(b,[x,.026,.038],.0093,.0069,.004,s>0?m.red:m.blue,'metal',16)
    }
    line(b,[[-.018,-.062,0],[-.018,-.062,.019],[-.003,-.059,.039],[.016,-.055,.033],[.018,-.058,.003]],
      .0049,{jacket:'braid'})
  },[Math.PI/2,0,0])
}

export function services(b:Build){
  cables(b)
  supply(b)
  exchanger(b)
}

