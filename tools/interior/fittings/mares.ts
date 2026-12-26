import {Build,Random,type XYZ} from '../mesh'
import {bag} from '../textiles'
import {cover,metal as m,screw,studs} from './mechanical'
import {inscription,legend,stock,warning} from './markings'
import {annulus,ringBolts,turned} from './rings'
import {port,dataSocket} from './ports'
import {line} from './lines'
import {webbing} from './restraints'
import {columbusBay,pair,alloy} from './columbus-shell'

const skin=0x948c80,brown=0x797469,wall=0x6e6e69

// Rounded top of the dynamometer and a stepped output hub. The rotor
// axis sits across the seat rail while the assembly is stowed.
function dynamometer(b:Build){
  b.at([.026,.491,-.06],()=>{
    cover(b,[0,.043,.078],.564,.468,.151,skin,'metal',.006)
    for(const x of [-.252,.252])for(let i=-4;i<=4;i++)screw(b,x,.041+i*.049,.078,.0041)
    b.at([0,0,.08],()=>{
      b.rod([-.227,0,0],[.235,0,0],.182,skin,'metal',36)
      for(const s of pair){
        const x=.218*s
        b.at([x,0,0],()=>{
          annulus(b,[0,0,.023],.184,.158,.031,0x999283,'metal',38)
          b.disc([0,0,.034],.153,.043,m.nickel,'machined',36)
          annulus(b,[0,0,.062],.144,.122,.011,m.iron,'metal',36)
          ringBolts(b,[0,0,.062],.134,18,.0047)
          b.disc([0,0,.059],.112,.067,m.tungsten,'metal',32)
          turned(b,[0,0,.074],[[.096,-.004],[.096,.02],[.071,.041],
            [.042,.041],[.042,.025],[.02,.025],[.02,-.016]],m.aluminum,'machined',32)
        },[0,Math.PI*.5*s,0])
        b.box([x,.114,.013],[.024,.154,.17],brown,'metal',.005)
        b.box([x,.174,.091],[.03,.024,.071],m.nickel,'metal')
        b.detail(()=>{
          for(let i=0;i<12;i++){
            const a=(i/11-.5)*Math.PI
            b.at([.186*s,.182*Math.sin(a),.182*Math.cos(a)],()=>{
              screw(b,0,0,0,.0043)
            },[-a,0,0])
          }
        })
      }
      cover(b,[-.016,0,.215],.283,.243,.07,skin,'metal',.006)
      cover(b,[-.016,0,.22],.248,.212,.013,brown,'metal',.006)
      inscription(b,[-.016,.018,.2207],.143,.04,['*MARES','MOTOR UNIT'],alloy)
      stock(b,[-.015,-.055,.22075],.11,3)
      for(const s of pair)for(let i=-6;i<=6;i++)screw(b,-.016+.133*s,i*.017,.216,.003)
      warning(b,[.072,.059,.2209],.057,'impact')
    })
    for(const s of pair){
      const u=s*.238
      b.box([u,-.196,.033],[.047,.127,.17],brown,'metal')
      b.rod([u,-.209,.031],[u,-.255,.031],.039,m.aluminum,'machined',18)
      b.rod([u,.211,.021],[s*.357,.258,-.09],.022,m.aluminum,'metal',14)
    }
  })
}

// Thick annular ridges with a tapered end and a through-bored mount.
function stop(b:Build,p:XYZ,r:number,d:number){
  b.at(p,()=>{
    b.disc([0,0,0],r*.9,d,alloy,'metal',36)
    for(let i=0;i<10;i++){
      const z=d*((i+.2)/10-.45)
      annulus(b,[0,0,z],r,r*.849,d*.045,m.aluminum,'metal',32)
    }
    annulus(b,[0,0,d*.511],r,r*.639,.009,m.nickel,'machined',40)
    b.disc([0,0,d*.517],r*.628,.012,m.tungsten,'metal',36)
    b.disc([0,0,d*.58],r*.311,.021,m.silver,'machined',28)
  })
}

function track(b:Build,x:number,y:number,z:number,length:number,color:number){
  b.at([x,y,z],()=>{
    cover(b,[0,0,0],.141,length,.076,color,'metal',.008)
    cover(b,[0,0,.005],.1,length-.048,.01,wall,'anodized')
    for(const s of pair){
      const x=.062*s
      b.box([x,0,.01],[.011,length-.004,.024],m.nickel,'metal')
      b.rod([x,-length*.497,.017],[x,length*.497,.017],.005,m.silver,'metal',9)
      for(let j=0;j<=13;j++)screw(b,x*.8,length*(j-6.5)*.07,.012,.0029)
    }
    b.detail(()=>{
      for(let j=0;j<74;j++)b.box([0,length*(j-36.5)*.0128,.009],[.031,.004,.006],alloy,'metal')
    })
  })
}

function frame(b:Build){
  track(b,.152,-.223,.096,.871,brown)
  b.at([.16,.055,.161],()=>{
    cover(b,[0,0,0],.217,.315,.091,skin,'metal',.011)
    studs(b,[0,0,0],.189,.286)
    b.at([0,.086,.021],()=>{
      stop(b,[0,0,.1],.064,.157)
      b.rod([-.076,0,0],[.076,0,0],.057,m.nickel,'metal',22)
    },[0,-.439,0])
    for(const s of pair){
      const u=s*.078
      port(b,[u,-.092,0],.015,'blank')
      b.disc([u,.072,.004],.016,.027,m.iron,'metal',8)
    }
    stock(b,[.002,-.089,.001],.092,4)
  })
  b.at([-.168,-.206,.035],()=>{
    track(b,0,0,.031,.924,brown)
    const x=.108
    b.box([-x,0,-.023],[.074,.943,.083],skin,'metal',.007)
    for(const v of [-.411,-.079,.274]){
      b.box([-.067,v,.032],[.174,.069,.037],m.nickel,'metal')
      for(const t of pair)screw(b,-.061+t*.046,v,.051,.005)
    }
    cover(b,[-.051,-.273,.106],.294,.303,.044,0x292c2f,'rubber',.009)
    stock(b,[-.053,-.28,.10674],.112,5)
    for(const t of pair)for(const s of pair)b.box([-.051+t*.099,-.273+s*.122,.107],
      [.077,.026,.009],0x434549,'soft',.005)
    for(const v of [-.496,.477])b.rod([-.134,v,.01],[.065,v,.016],.022,m.nickel,'metal',18)
  },[.063,0,-.31])
  // Folded leg brace rests against the inboard side of the seat.
  b.at([.313,-.427,.033],()=>{
    b.rod([0,-.211,0],[0,.211,0],.033,brown,'metal',14)
    b.rod([0,-.198,.014],[0,-.198,.133],.033,alloy,'metal',14)
    stop(b,[0,-.198,.181],.044,.124)
    b.rod([0,.182,.016],[-.117,.182,.016],.041,brown,'metal',16)
    b.rod([0,.06,0],[0,.06,.114],.025,m.silver,'machined',16)
    annulus(b,[0,.06,.126],.036,.021,.017,m.aluminum,'machined')
  },[0,0,.052])
}

export function mares(b:Build,w:number,h:number){
  columbusBay(b,'MARES',w,h,.391,()=>{
    const r=new Random(971)
    for(const s of pair){
      const x=.354*s
      cover(b,[x,0,-.279],.114,1.567,.111,m.tungsten,'metal')
      for(let j=-3;j<4;j++){
        const y=.206*j
        b.box([x,y,-.142],[.031,.046,.287],m.nickel,'metal')
        screw(b,x,y,.003,.006)
      }
      b.box([x,0,-.051],[.054,1.507,.084],skin,'metal')
      for(let i=0;i<3;i++)bag(b,r,[.144*s,-.532+i*.456,-.373],.242,.394,i===2?.153:.211,s*.03)
      b.box([.393*s,.702,-.033],[.081,.134,.067],m.nickel,'metal')
      b.rod([.392*s,.699,0],[.294*s,.602,.083],.034,alloy,'machined',14)
    }
    dynamometer(b)
    frame(b)
    b.at([-.31,.201,.131],()=>{
      cover(b,[0,0,.012],.234,.157,.089,0x175478,'anodized')
      cover(b,[0,0,.019],.202,.128,.011,0xbcbeb6,'paint')
      port(b,[-.059,-.013,.02],.019,'blank')
      dataSocket(b,[.009,-.008,.02],.071)
      port(b,[.076,-.013,.019],.015,'plug')
      legend(b,[0,.036,.0197],.155,.017,'MARES   •   INTERFACE','foil')
      line(b,[[.076,-.013,.058],[.113,.02,.102],[.133,.087,.131],
        [.086,.175,.097],[-.042,.158,.094],[-.066,.105,-.023]],.009,
        {jacket:'braid',tags:[[.314,'J3']],ties:[.662]})
    },[-.232,.177,-.263])
    for(const s of pair){
      const x=s*.408
      b.rod([x,-.736,-.056],[x,-.736,.117],.018,m.nickel,'metal')
      b.rod([x,.346,0],[x,.346,.179],.015,m.nickel,'metal')
      line(b,[[x,-.736,.117],[s*.211,-.461,.202],[s*.041,-.133,.184],[-s*.177,.03,.226],
        [-s*.351,.213,.244],[-x,.346,.179]],.0037,{jacket:'braid',ties:[.171,.728]})
    }
    // Each strap end folds around a transverse pin in the seat track.
    for(const s of pair){
      const x=-.19+s*.23,y=-.381-s*.007
      b.box([x,y,.056],[.018,.053,.22],brown,'metal',.005)
      b.box([x+s*.028,y,-.04],[.068,.053,.026],m.nickel,'metal',.003)
      for(const t of pair)b.box([x,y+.02*t,.168],[.016,.01,.024],alloy,'metal')
      b.rod([x,y-.026,.173],[x,y+.026,.173],.005,m.aluminum,'machined',10)
    }
    webbing(b,[-.19,-.381,.172],.46,.023,-.031,0x333539,-.013)
    line(b,[[.368,.724,-.136],[.394,.653,.088],[.42,.366,.164],[.383,.202,.242],[.21,.033,.246],
      [.066,-.01,.229],[.178,-.111,.192],[.336,-.117,.058]],.0064,
      {jacket:'tracer',ties:[.36,.674],tags:[[.229,'MARES']]})
  },false)
}
