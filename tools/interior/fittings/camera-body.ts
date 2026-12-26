import {Build,TAU,type XYZ} from '../mesh'
import {feed} from '../../../src/station/lab-feed'
import {cover,metal as m,screw} from './mechanical'
import {legend,stock} from './markings'
import {annulus,turned} from './rings'
import {flange,glass,knurl,lens} from './telephoto'

const ink=0x101113,coal=0x212225,body=0x2c2e30,rubber=0x1a1a1c
const pair=[-1,1]

function finder(b:Build){
  // Stepped shoulders of the prism housing. The tapered pentagonal top
  // leaves space for the hot shoe between the two selector wheels.
  const section=(z:number,w:number,h:number):XYZ[]=>[
    [-w,.007,z],[w,.007,z],[w,.031,z],[w*.891,.038,z],[w*.56,h-.001,z],
    [w*.36,h,z],[-w*.36,h,z],[-w*.56,h-.001,z],[-w*.891,.038,z],[-w,.031,z]]
  b.loft([section(-.045,.022,.045),section(-.038,.025,.051),
    section(-.02,.026,.052),section(.012,.025,.051),section(.021,.022,.05)],coal,'polymer')
  b.at([0,.029,-.0449],()=>{
    cover(b,[0,0,.001],.043,.032,.011,ink,'polymer',.007)
    b.detail(()=>legend(b,[0,.005,.00131],.023,.0051,'FX','black'))
  },[0,Math.PI,0])
  b.at([0,.052,-.001],()=>{
    b.box([0,0,0],[.021,.022,.003],ink,'anodized')
    for(const s of pair){
      b.box([s*.009,0,.0019],[.0021,.021,.0036],m.iron,'metal')
      b.box([s*.007,0,.0036],[.005,.021,.00087],m.nickel,'metal')
    }
    b.detail(()=>{
      for(let i=-2;i<=2;i++)b.disc([i*.0021,.003,.0021],.00081,.001,0xb89c71,'metal',8)
    })
  },[-Math.PI/2,0,0])
  b.at([0,.031,.022],()=>{
    cover(b,[0,0,.002],.044,.035,.012,ink,'polymer',.006)
    b.disc([0,0,.002],.013,.0028,0x070c0f,'rubber',28)
    annulus(b,[0,0,.005],.0134,.009,.0036,m.iron,'anodized')
    turned(b,[0,0,0],[[.014,.003],[.015,.006],[.015,.008],[.014,.01],[.012,.011],
      [.0105,.0108],[.009,.0094],[.008,.005],[.008,.003]],rubber,'grip',32)
    glass(b,[0,0,.0059],.0081,.00157)
    b.detail(()=>knurl(b,[.019,.006,.0018],.0039,.005,14))
  })
}

function back(b:Build,prime:boolean){
  // The operating camera uses a live LCD on the same plane as the
  // dormant cover glass. Both bodies have a separate status strip.
  cover(b,[0,-.020,.023],.079,.059,.007,ink,'polymer',.003)
  b.box([0,-.02,.0234],[.0675,.045,.0016],0x090d0f,'polymer',.00075)
  if(prime)b.box([0,-.02,.02446],[.074,.051,.00044],0x111c20,'optical')
  else b.display([0,-.02,.02496],.0673,.04486,feed.viewfinder)
  b.box([0,-.061,.02],[.068,.016,.005],ink,'polymer',.0024)
  b.box([0,-.061,.0225],[.058,.011,.00071],0x37403d,'paint')
  if(!prime)legend(b,[.002,-.061,.023],.049,.01,'RAW    [ 968 ]','foil')
  b.box([0,-.061,.02357],[.059,.012,.00061],0x38464c,'optical')
  for(const [i,key] of ['MENU','WB','QUAL','+','–','i'].entries()){
    const y=.0053-i*.0118
    const x=-.0467
    b.disc([x,y,.0215],.00435,.0054,ink,'polymer',14)
    b.detail(()=>legend(b,[x,y,.02436],.0072,.0034,key,'black'))
  }
  b.at([.055,-.019,.022],()=>{
    b.disc([0,0,0],.014,.006,coal,'polymer',20)
    turned(b,[0,0,0],[[.012,.003],[.011,.006],[.0065,.007],[.005,.004],[.005,.001]],ink,'grip',24)
    b.disc([0,0,.005],.0049,.0045,body,'polymer',16)
    b.detail(()=>{
      legend(b,[0,0,.00751],.006,.0038,'OK','black')
      for(let i=0;i<4;i++)b.at([0,0,0],()=>{
        b.box([0,.009,.0064],[.001,.002,.0005],grey)
      },[0,0,i*TAU*.25])
    })
  })
  for(const y of [.006,-.047,-.06]){
    b.disc([.053,y,.021],.006,.004,ink,'grip',14)
    b.sphere([.053,y,.023],[.0043,.0043,.0025],body,'grip')
  }
  for(const [x,y] of [[.052,.022],[.052,-.078],[-.043,.023]])b.at([x,y,.02],()=>{
    b.box([0,0,0],[.016,.007,.005],ink,'polymer',.0016)
    b.detail(()=>legend(b,[0,0,.00275],x<0?.006:.013,.004,x<0?'▶':'AF-ON','black'))
  })
  stock(b,[-.029,-.088,.0214],.04,prime?17:14)
  for(let i=0;i<3;i++){
    b.box([i*.018-.018,-.075,.021],[.014,.006,.004],ink,'polymer',.001)
    b.detail(()=>legend(b,[i*.018-.018,-.075,.02332],.012,.004,['WB','QUAL','MIC'][i],'black'))
  }
}
const grey=0x909595


function grip(b:Build){
  // Cross sections perpendicular to the grip axis, slightly pinched
  // beneath the shutter finger, ending in a wide vertical-shooting base.
  const rows=[
    [-.1023,.0001,.0001],[-.102,.012,.014],[-.098,.021,.029],[-.09,.023,.034],
    [-.071,.022,.034],[-.042,.021,.032],[-.014,.019,.031],
    [.001,.018,.03],[.011,.018,.027],[.017,.02,.031],
    [.024,.019,.031],[.029,.017,.027],[.032,.014,.022],[.033,.009,.016],[.0335,.0001,.0001],
  ].map(([y,rx,rz])=>Array.from({length:30},(_,i):XYZ=>{
    const signed=(q:number)=>Math.sign(q)*Math.pow(Math.abs(q),.617)
    const a=TAU*i/30
    return [.075+signed(Math.cos(a))*rx,y,-.025-signed(Math.sin(a))*rz]
  }))
  b.loft(rows,j=>j>=9?coal:rubber,'grip')
  b.box([.078,-.014,.008],[.033,.09,.03],rubber,'grip',.01)
  b.box([.017,-.089,-.009],[.152,.028,.057],rubber,'grip',.009)
  // Red inlay, release button and ridged command dial.
  b.cable([[.053,.014,-.038],[.057,.014,-.05],[.066,.015,-.055],[.087,.014,-.054],
    [.093,.011,-.047],[.095,.007,-.031]],.00172,0x993020,'rubber',18,9)
  b.at([.073,.031,-.043],()=>{
    b.disc([0,0,0],.011,.004,ink,'polymer',24)
    annulus(b,[0,0,.0028],.0097,.0056,.0026,m.iron,'metal',20)
    b.sphere([0,0,.003],[.0065,.0065,.0023],m.gun,'polymer')
  },[-1.918,0,0])
  b.at([.075,.019,.016],()=>knurl(b,[0,0,0],.01,.0067,21),[-Math.PI/2,0,0])
  b.at([.079,-.084,-.034],()=>knurl(b,[0,0,0],.01,.0067,21),[0,Math.PI/2,0])
}


function controls(b:Build){
  b.at([-.042,.034,-.009],()=>{
    b.disc([0,0,0],.0185,.007,ink,'anodized',24)
    knurl(b,[0,0,.005],.017,.006,36)
    b.disc([0,0,.009],.0159,.004,coal,'polymer',24)
    b.detail(()=>{
      for(let i=0;i<4;i++){
        const a=i*TAU/4
        const x=.008*Math.cos(a),y=.008*Math.sin(a)
        b.disc([x,y,.011],.005,.0017,ink,'rubber',12)
        legend(b,[x,y,.0121],.007,.0033,['MODE','BKT','AF','ISO'][i],'black')
      }
    })
  },[-Math.PI/2,0,0])
  b.at([.051,.032,-.003],()=>{
    cover(b,[0,0,.003],.045,.028,.007,coal,'polymer',.003)
    b.box([0,0,.00342],[.04,.022,.001],0x47504a)
    b.box([0,0,.00416],[.041,.023,.00036],0xffffff,'optical')
    for(const s of pair)b.disc([s*.013,.02,.001],.004,.004,body,'polymer',14)
  },[-Math.PI/2,0,0])
}

// The film plane is the origin. The lens points down local -Z, and the
// hand grip is on the photographer's right.
export function cameraBody(b:Build,prime:boolean,mounted=true){
  b.box([.013,-.028,-.004],[.148,.124,.048],coal,'polymer',.012)
  b.box([.012,-.064,-.013],[.146,.065,.046],rubber,'grip',.012)
  b.box([-.046,-.018,-.012],[.034,.092,.048],rubber,'grip',.008)
  b.box([0,.026,-.007],[.044,.044,.053],coal,'polymer',.007)
  b.box([0,-.006,-.028],[.083,.089,.029],coal,'anodized',.009)
  b.disc([0,0,-.041],.036,.007,m.iron,'metal',32)
  annulus(b,[0,0,-flange],.034,.028,.0036,m.aluminum,'metal')
  grip(b)
  finder(b)
  controls(b)
  back(b,prime)
  for(const s of pair){
    b.at([s<0?-.061:.093,.013,-.015],()=>{
      b.box([0,0,0],[.009,.017,.018],body,'polymer',.002)
      b.hoop([s*.007,.001,0],.0058,.00146,m.nickel,'metal',14)
    })
  }
  b.detail(()=>{
    for(const i of [-1,0,1])b.at([-.063,-.02+i*.024,-.006],()=>{
      b.box([0,0,0],[.029,.022,.0021],ink,'rubber',.001)
      legend(b,[0,0,.00113],.021,.007,['HDMI','USB','MIC'][i+1],'black')
    },[0,-Math.PI/2,0])
    for(const s of pair)screw(b,s*.053,-.09,.02,.0016,true)
    legend(b,[.036,-.088,.021],.028,.009,prime?'SSC 4':'SSC 1')
  })
  if(mounted)lens(b,prime)
}

