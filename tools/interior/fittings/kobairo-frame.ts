import {Build,type XYZ} from '../mesh'
import {cover,metal as m,screw,studs} from './mechanical'
import {hole,sheet,stamp} from './punch'
import {port} from './ports'
import {line} from './lines'
import {stock} from './markings'
import {pad} from './restraints'

const pair=[-1,1],alu=0xb7b9b3,alloy=0x80847e,dark=0x333639

// The rear service frame is visible between the lift and the sample
// holders. The thin punched flanges have actual clear through holes.
function service(b:Build){
  for(const s of pair){
    const x=-.059+s*.096
    b.at([x,.439,-.504],()=>{
      const path=sheet(.029,.657,.005)
      for(let j=-7;j<=7;j++){
        const y=.042*j
        hole(path,0,y,.0097)
        if(j%3===2)screw(b,.009,y+.015,.0002,.0031)
      }
      stamp(b,path,0,.005,alu,'metal',6)
      b.box([s*.012,-.001,-.038],[.005,.647,.076],m.nickel,'metal')
      b.box([s*.011,0,-.076],[.034,.654,.005],m.tungsten,'metal')
      for(const y of [-.287,-.148,.149,.286]){
        b.box([s*.009,y,-.141],[.038,.018,.135],alloy,'metal')
        screw(b,s*.006,y+.009,.0006,.0029)
      }
    })
  }
  for(const j of [-1,0,1]){
    const y=.451+j*.247
    b.box([-.055,y,-.736],[.296,.048,.089],j?dark:m.tungsten,'metal')
    b.box([-.054,y+.014,-.693],[.29,.018,.018],alloy,'metal')
    cover(b,[-.061,y,-.671],.135,.056,.024,j?alu:m.nickel,'metal')
    studs(b,[-.061,y,-.671],.124,.039)
    if(!j){
      port(b,[-.112,y,-.67],.01,'signal')
      stock(b,[-.06,y,-.6705],.057,5)
      for(const s of pair)b.rod([-.044+s*.011,y,-.675],[-.044+s*.011,y+.119,-.699],.0056,alloy,'metal',8)
    }
  }
  for(const s of pair){
    const x=-.06+s*.029
    const hi:XYZ=[x,.698,-.671],lo:XYZ=[x-.004,.204,-.671]
    port(b,hi,.018,'plug')
    port(b,lo,.016,'plug')
    const path:XYZ[]=[[x,.698,-.624],[x,.672,-.587],[x-.001,.628,-.579],
      [x+.008,.547,-.569],[x+.024,.485,-.556],[x+.033,.407,-.548],[x+.019,.341,-.561],
      [x-.015,.297,-.568],[x-.021,.233,-.581],[x-.004,.204,-.629]]
    line(b,path,.0087,{jacket:'loom',leads:[0x6e726b,0xc5bfab,0xa5a096,0x7a8382],ties:[.214,.74,.872],
      tags:[[s>0?.402:.298,'serial']],index:s+16})
    b.box([x,.714,-.648],[.044,.014,.019],m.aluminum,'metal')
  }
  b.rod([.041,.321,-.697],[.041,.765,-.697],.019,m.nickel,'machined',12)
  for(const y of [.537,.625]){
    b.rod([.041,y,-.697],[.041,y+.016,-.697],.022,m.iron,'metal',12)
    b.rod([.041,y,-.697],[.041,y+.005,-.697],.023,m.silver,'machined',12)
  }
}

// Ribbed crown and lightened side truss as seen from the open magazine.
function enclosure(b:Build){
  for(let j=0;j<4;j++){
    const z=-.152-j*.183
    b.box([-.032,.86,z],[.328,.025,.024],0x606566,'metal')
    b.box([-.032,.849,z],[.336,.005,.037],m.nickel,'metal')
    for(let k=-4;k<4;k++)b.detail(()=>{
      b.disc([.036*k,.859,z+.012],.003,.004,alu,'metal',7)
    })
    pad(b,[-.12,.867,z+.024],.025,.015)
  }
  const x=.212
  for(const y of [.207,.461,.715]){
    b.box([x,y,-.094],[.013,.056,.105],alu,'metal')
    b.box([x-.009,y,-.037],[.017,.048,.022],m.nickel,'metal')
    screw(b,x-.013,y,-.025,.004)
  }
  for(const s of pair){
    b.box([x,.458+s*.309,-.406],[.01,.02,.733],alloy,'metal')
    b.rod([x,.143,-.449+s*.28],[x,.454,-.438],.0068,alloy,'metal',6)
    b.rod([x,.459,-.438],[x,.685,-.449+s*.28],.0068,alloy,'metal',6)
  }
  for(const s of pair){
    b.box([s*.182,.116,-.036],[.043,.048,.066],m.nickel,'metal')
    for(const k of pair)screw(b,s*.182,.116+k*.012,-.003,.00394)
  }
  b.at([0,0,-.035],()=>bridge(b))
}

function bridge(b:Build){
  const p:XYZ=[-.175,.141,-.032]
  b.box([-.175,.121,-.037],[.038,.059,.01],alu,'metal')
  port(b,p,.0097,'plug')
  const q:XYZ=[.109,.131,-.056]
  b.box([.12,.103,-.071],[.056,.067,.03],alloy,'metal')
  port(b,q,.0094,'plug')
  const path:XYZ[]=[[-.175,.141,-.006],[-.17,.12,.006],[-.131,.109,.006],[-.074,.108,.01],
    [.018,.109,.006],[.068,.113,.001],[.102,.121,-.005],[.109,.131,-.031]]
  line(b,path,.0058,{jacket:'loom',leads:[m.tape,m.shell,0x9a9b91,m.tape,m.tape],
    ties:[.189,.278,.531,.686,.866],tie:0xc0bbaa})
  for(const x of [-.029,-.02])b.rod([x,.107,.009],[x+.004,.107,.009],.0078,m.red,'rubber',9)
}

export function kobairoFrame(b:Build){
  service(b)
  enclosure(b)
}
