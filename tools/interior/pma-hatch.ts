import {Build,TAU,type XYZ} from './mesh'
import {label} from './atlas'
import {cover,metal as m} from './fittings/mechanical'
import {rivet,dot} from './fittings/fasteners'
import {polygon,stamp} from './fittings/punch'
import {annulus,ringBolts,turned} from './fittings/rings'
import {write} from './fittings/thread'

const sides=[-1,1]
const grey=0x9b9c99,top=1.049,bottom=.559,half=.667

// Only the lower part of the open hatch projects below the overhead
// closeout. A rolled metal edge curves into the two broad shoulders.
function leaf(b:Build){
  const outline=(z:number,inset=0)=>{
    const loop:XYZ[]=[]
    for(let i=0;i<4;i++){
      const radius=i<2?.057:.246
      const cx=(i===0||i===3?1:-1)*(half-radius)
      const cy=i<2?top-radius:bottom+radius
      const n=i<2?5:13
      for(let j=0;j<=n;j++){
        const a=TAU*.25*(i+j/n)
        loop.push([cx+(radius-inset)*Math.cos(a),cy+(radius-inset)*Math.sin(a),z])
      }
    }
    return loop
  }
  const front=outline(.175,.026),back=outline(.083,.013)
  b.loft([back,outline(.093,.002),outline(.112),outline(.154),outline(.17,.009),front],
    i=>i===0?m.tungsten:i===3?m.aluminum:grey,'metal')
  stamp(b,polygon(front),.175,0,grey)
  // The rear surface is visible on the way back out of the tunnel.
  stamp(b,polygon(back),.084,.001,0x878885)
  for(const s of sides){
    cover(b,[s*.585,.883,.089],.084,.21,.088,m.iron,'metal')
    cover(b,[s*.68,.89,.133],.047,.221,.103,m.nickel,'metal')
    b.rod([s*.613,.95,.139],[s*.714,.95,.139],.017,m.aluminum,'metal',12)
    for(const y of [.811,.973])rivet(b,s*.68,y,.133,.007)
  }
}

function grip(b:Build){
  // Crossbar, pivot pins and the small keeper between the two plates.
  b.fitting('Hatch pull',[-.063,.815,.175],.332,.183,()=>{
    cover(b,[0,-.009,.002],.306,.123,.0021,0x7d7f7e,'metal',.015)
    b.rod([-.129,-.047,.071],[.129,-.047,.071],.0162,m.aluminum,'metal',20)
    b.rod([-.102,-.047,.071],[.102,-.047,.071],.0172,0xc4c5bf,'metal',20)
    b.rod([-.14,.035,.041],[.14,.035,.041],.006,m.iron)
    for(const s of sides){
      cover(b,[s*.118,.013,.012],.057,.115,.011,m.nickel,'metal')
      for(const k of [-1,1]){
        cover(b,[s*.118+k*.019,.022,.044],.009,.061,.034,m.aluminum,'metal',.003)
        rivet(b,s*.118,k*.043+.01,.012,.005)
      }
      b.rod([s*.118,.035,.041],[s*.118,-.047,.071],.0138,m.nickel,'metal',10)
      b.rod([s*.093,.035,.041],[s*.142,.035,.041],.012,m.tungsten,'metal',12)
      b.rod([s*.105,-.047,.071],[s*.134,-.047,.071],.0198,m.nickel,'metal',14)
      b.detail(()=>{
        b.rod([s*.134,-.047,.071],[s*.138,-.047,.071],.011,m.iron,'metal',6)
        b.rod([s*.137,.035,.041],[s*.145,.035,.041],.009,m.silver,'metal',6)
      })
    }
    b.cable([[.117,.055,.025],[.126,.12,.016],[.174,.151,.008],[.293,.152,.008],
      [.409,.145,.008],[.455,.122,.008],[.486,.034,.008],[.495,-.013,.011]],.004,m.gun,'rubber',28)
    for(const x of [.184,.365])cover(b,[x,.149,.015],.009,.028,.015,m.aluminum,'metal',.002)
  })
}

function wheel(b:Build){
  b.fitting('Hatch crank',[.389,.755,.175],.179,.234,()=>{
    annulus(b,[0,0,.011],.077,.044,.011,m.silver,'metal',32)
    ringBolts(b,[0,0,.011],.066,8,.0058)
    turned(b,[0,0,0],[[.046,.006],[.056,.021],[.056,.049],[.051,.057],[.041,.057],
      [.038,.053],[.038,.013],[.032,.008]],m.gun,'metal',28)
    b.disc([0,0,.038],.038,.021,0x1e1f20,'rubber',28)
    b.at([0,0,0],()=>{
      b.rod([0,-.043,.033],[0,-.114,.033],.012,m.iron)
      b.rod([0,-.067,.033],[0,-.118,.033],.021,0x191919,'rubber',14)
      b.rod([0,-.118,.033],[0,-.123,.033],.017,m.nickel,'metal',12)
    },[0,0,.175])
    b.detail(()=>{
      for(let i=0;i<24;i++){
        const a=i*TAU/24
        dot(b,.046*Math.sin(a),.046*Math.cos(a),.0576,.0016,m.silver,5)
      }
      b.box([.013,0,.049],[.021,.003,.0018],m.silver,'paint')
      for(const s of sides)b.rod([.026,0,.049],[.018,s*.006,.049],.0019,m.silver,'metal',5)
    })
  })
}

export function stowedHatch(b:Build){
  leaf(b)
  grip(b)
  wheel(b)
  for(const x of [-.412,-.154,.042,.32])dot(b,x,.629,.1764,.027,0xd8c995,20)
  for(const x of [-.207,.165,.245])cover(b,[x,.715,.1769],.033,.039,.0021,0xd3d1c4,'soft',.002)
  b.decal([-.041,.949,.1764],.094,.054,label('EXIT','#f7f3ed','#a12c24',112,54))
  b.fitting('Hatch placard',[-.402,.797,.175],.17,.13,()=>{
    cover(b,[0,0,.003],.16,.125,.003,0xc2c3b9,'metal',.005)
    b.detail(()=>{
      write(b,[0,.045,.0032],.0105,'CLOSING HATCH',0x20262b,{lift:.0001,weight:.19})
      for(const [i,text] of ['PULL LEAF DOWN','GUIDE INTO TRACK','TURN CRANK FULLY','CHECK BOTH FLAGS'].entries())
        write(b,[-.068,.02-i*.0205,.0032],.0082,(i+1)+'  '+text,0x20262b,{align:'left',lift:.0001})
    })
  })
}
