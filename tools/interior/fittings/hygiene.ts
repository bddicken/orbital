import {Color,SRGBColorSpace} from 'three'
import {Build,Random,TAU,type Paint,type XYZ} from '../mesh'
import {duct} from '../textiles'
import {cover,led,metal as m,screw,vent} from './mechanical'
import {annulus,ringBolts,turned} from './rings'
import {pad,webbing} from './restraints'
import {sheet} from './flexible'
import {line} from './lines'
import {selector} from './ports'
import {firePort,hooks,plug,printed,sheetPanel,stowTag,stud} from './node-panel'
import {quilt} from './quarters-kit'
import {document} from './papers'
import {polygon,stamp} from './punch'
import {tapeNote} from './node-stowage'
import {write} from './thread'

// Waste and Hygiene Compartment, after ISS041-E-080672 (the toilet),
// ISS037-E-026920 and ISS033-E-018848 (the outside of the cabin).
const pair=[-1,1],white=0xe4e2d8,steel=0xb0b2b0,tan=0xb59a72

/** A soft foil or plastic pack with rounded, slightly swollen sides. */
function pack(b:Build,p:XYZ,w:number,h:number,d:number,tint:Paint,name:string,turn=0,ink:Paint=printed,band:Paint=0xf0eee6){
  b.at(p,()=>{
    b.box([0,0,d/2],[w,h,d],tint,'polymer',Math.min(d*.42,.02))
    b.box([0,h*.12,d+.0004],[w*.8,h*.4,.0012],band,'polymer',.0005)
    for(const s of pair)b.box([0,s*(h/2-.001),d*.5],[w*.94,.004,.006],tint,'polymer',.0015)
    b.detail(()=>write(b,[0,h*.12,d+.0011],Math.min(.015,h*.17,w*.72/name.length*1.05),name,ink,{lift:.0002,weight:.18}))
  },[0,0,turn])
}

function toilet(b:Build){
  // The solid waste canister is a drawn steel can, clamped to its base.
  b.at([.047,0,.407],()=>b.at([0,0,0],()=>{
    turned(b,[0,0,0],[[.24,-.742],[.24,-.706],[.232,-.7],[.224,-.698],[.224,-.664],[.216,-.656],[.203,-.652],[.203,-.565],[.2065,-.561],[.2065,-.551],
      [.203,-.547],[.203,-.43],[.2065,-.426],[.2065,-.416],[.203,-.412],[.203,-.335],[.197,-.322],[.197,-.292],[.178,-.284],[.178,-.262],[0,-.262],[0,-.742]],steel,'metal',52)
    b.detail(()=>{
      ringBolts(b,[0,0,-.7],.228,24,.0055)
      for(let i=0;i<8;i++){
        const a=TAU*(i+.5)/8
        b.at([.226*Math.cos(a),.226*Math.sin(a),-.681],()=>{
          b.box([0,0,0],[.036,.042,.034],0x8c9091,'metal',.004);b.box([-.006,0,.021],[.03,.018,.012],0xa9acaa,'metal',.003);b.disc([.008,0,.026],.0062,.012,m.nickel,'metal',8)
        },[0,0,a])
      }
      b.at([.05,-.2035,-.48],()=>b.at([0,0,0],()=>write(b,[0,0,.0008],.045,'28',0x4a4e52,{weight:.09,lift:.0004,slant:.5}),[Math.PI/2,0,0]))
    })
  },[-Math.PI/2,0,0]))
  // Seat ring and lid are a single white moulding with a hinged cover.
  const ring=(k:number,y:number,sx=1):XYZ[]=>Array.from({length:44},(_,i)=>{
    const a=TAU*i/44,c=Math.cos(a),s=Math.sin(a),q=1/Math.pow(Math.abs(c)**5+Math.abs(s)**5,1/5)
    return [.047+.163*k*q*c*sx,y,.4-.188*k*q*s]
  })
  b.loft([ring(.88,-.29),ring(.97,-.284),ring(1,-.27),ring(1,-.236),ring(.985,-.229),ring(.95,-.227)],white,'polymer')
  b.loft([ring(.93,-.227),ring(.955,-.222),ring(.96,-.205),ring(.945,-.186),ring(.9,-.176),ring(.6,-.172),ring(.02,-.171)],0xecebe3,'polymer')
  b.loft([ring(.74,-.1716),ring(.72,-.1755),ring(.7,-.1716)],0xd5d3c8,'polymer')
  b.box([.047,-.214,.592],[.092,.022,.018],0xc6c8c5,'polymer',.004)
  b.box([.047,-.211,.602],[.066,.01,.006],0x33383b,'rubber',.002)
  for(const s of pair){
    b.rod([.047+s*.075,-.2,.218],[.047+s*.03,-.2,.218],.0115,0xd2d1c8,'polymer',18)
    b.box([.047+s*.125,-.2,.578],[.021,.036,.012],0x4d5c6d,'polymer',.004)
  }
  b.at([.047,-.1713,.45],()=>b.at([0,0,0],()=>b.detail(()=>{
    b.box([0,0,.0005],[.1,.045,.001],0xf4f2ea);write(b,[0,.008,.0011],.0105,'CLOSE LID',0xb03a2a,{lift:.0002});write(b,[0,-.01,.0011],.0085,'BEFORE FAN OFF',printed,{lift:.0002})
  }),[-Math.PI/2,0,0]))
  // Crossed elastics steady the seat between uses, as in the photograph.
  for(const s of pair){
    line(b,[[.047+s*.2,-.31,.5],[.047+s*.3,-.12,.4],[s*.51,.06,.24]],.0055,{jacket:'fabric',color:0x26292c})
    b.at([.047+s*.2,-.315,.505],()=>{b.hoop([0,0,0],.012,.0028,m.nickel,'metal',16)},[.4,s*.6,0])
    cover(b,[s*.518,.07,.245],.03,.05,.02,m.aluminum,'metal')
    line(b,[[.047+s*.205,-.33,.33],[.047+s*.33,-.52,.4],[s*.49,-.72,.5]],.0055,{jacket:'fabric',color:0x26292c})
    // Bars across the thighs and under the feet hold a visitor in place.
    b.rod([.047+s*.235,-.255,.36],[.047+s*.235,-.255,.55],.0125,0xc9ccca,'metal',20)
    b.sphere([.047+s*.235,-.255,.55],[.0145,.0145,.0145],0x2a2e31,'rubber');b.rod([.047+s*.235,-.255,.38],[.047+s*.19,-.255,.38],.009,m.nickel,'metal',14)
    b.rod([.047+s*.13,-.715,.71],[.047+s*.33,-.715,.71],.014,0xc9ccca,'metal',20)
    b.rod([.047+s*.33,-.715,.71],[.047+s*.33,-.735,.64],.011,m.nickel,'metal',14)
    for(let i=0;i<5;i++)b.rod([.047+s*(.17+i*.027),-.715,.71],[.047+s*(.182+i*.027),-.715,.71],.0168,0x2b2f32,'rubber',18)
  }
}

function collection(b:Build){
  // Tan suction hose from the seat to the separator, with a taped joint.
  duct(b,[[-.12,-.25,.34],[-.2,-.24,.34],[-.36,-.31,.32],[-.45,-.21,.29],[-.462,.08,.22],[-.44,.27,.15]],.035,tan,.0125)
  b.box([-.43,.33,.13],[.13,.19,.07],white,'polymer',.016)
  b.at([-.43,.35,.166],()=>{
    annulus(b,[0,0,.006],.047,.039,.008,m.aluminum,'metal',40);b.disc([0,0,.001],.039,.004,0x1d2124,'rubber',32)
    for(let i=0;i<9;i++){const a=i*TAU/9;b.at([.022*Math.cos(a),.022*Math.sin(a),.0035],()=>b.box([0,0,0],[.029,.0055,.0024],0x5b6266,'metal'),[.5,0,a+.4])}
    for(const q of [.012,.022,.031])b.hoop([0,0,.0085],q,.0012,m.nickel,'metal',34)
  })
  // Urine hose with its yellow funnel, clipped on the other wall.
  duct(b,[[.4,-.71,.31],[.455,-.5,.3],[.47,-.2,.3],[.478,.02,.36],[.455,.13,.44]],.0185,0x9aa0a2,.0095)
  b.at([.447,.165,.46],()=>{
    turned(b,[0,0,0],[[.017,-.045],[.0205,-.02],[.024,-.004],[.045,.044],[.0485,.05],[.0465,.052],[.04,.045],[.018,-.001],[0,-.004],[0,-.045]],0xd9b437,'polymer',34)
    turned(b,[0,0,.052],[[.049,-.004],[.049,.004],[.045,.007],[0,.007],[0,-.004]],0xe9e6da,'polymer',34)
    b.box([.02,-.028,.0],[.05,.02,.03],0x33383b,'polymer',.004)
  },[-.9,.15,0])
  cover(b,[.515,.1,.43],.03,.1,.06,m.aluminum,'metal')
}

// Everyday supplies on the side walls. `s` picks the wall. The local frame
// faces into the cabin, with its x axis running fore and aft.
function supplies(b:Build){
  b.at([-.5335,0,.42],()=>{
    sheetPanel(b,[0,.33,.004],.56,.92);sheetPanel(b,[0,-.5,.004],.56,.7)
    b.at([.03,.37,.005],()=>{
      // Polished metal mirror: glass is not allowed loose in the cabin.
      cover(b,[0,0,.008],.23,.3,.008,0x9ba1a3,'metal',.012);cover(b,[0,0,.0092],.206,.276,.002,0xdfe3e4,'metal',.008)
      for(const s of pair)for(const t of pair)b.detail(()=>screw(b,s*.107,t*.142,.0078,.0035))
      // Brushes, paste and a comb under one elastic.
      cover(b,[0,-.23,.006],.27,.105,.006,0x5b7288,'soft',.008)
      for(let i=0;i<3;i++)b.at([-.09+i*.027,-.226,.013],()=>{
        b.box([0,-.012,0],[.0085,.105,.006],[0x2b6ea6,0xb8433a,0x3c8a5c][i],'polymer',.002);b.box([0,.051,.0045],[.0105,.021,.009],0xf1f0ea,'soft',.0015)
      },[0,0,.03*Math.sin(i*4)])
      pack(b,[.025,-.225,.007],.036,.096,.02,0xf1f0ea,'PASTE',.03,0x2b6ea6)
      b.at([.088,-.225,.012],()=>{b.box([0,0,0],[.022,.09,.0035],0x23272b,'polymer',.001);b.detail(()=>{for(let i=0;i<13;i++)b.box([-.0145,-.04+i*.0066,0],[.011,.0034,.0026],0x23272b,'polymer')})})
      webbing(b,[0,-.222,.031],.27,.017,0,0x24282c,.004)
    })
    pack(b,[-.2,.45,.005],.1,.16,.045,0xb9d4dc,'WIPES',.03,0x1f4f7d);pack(b,[-.2,.26,.005],.1,.15,.04,0xd9dcd8,'DRY WIPES',-.04)
    tapeNote(b,[-.19,.12,.005],'LAST ONE? REFILL',.0082,.03)
    // Two towels, each on its owner's clip.
    for(const [i,c] of [0xdad7cb,0x55708c].entries()){
      const x=-.13+i*.26,fold=(u:number,v:number):XYZ=>[x+(u-.5)*(.16-.03*Math.cos(v*3)),-.2-v*.36,.026+.013*Math.sin(u*15+i*2)*(.25+.75*v)+.008*Math.cos(u*7)]
      const rows=Array.from({length:13},(_,j)=>{const top=Array.from({length:19},(_,k)=>fold(k/18,j/12));return [...top,...top.toReversed().map(([a,q,z]):XYZ=>[a,q,z-.007])]})
      b.loft(rows.map(row=>row.toReversed()),(r)=>r===10?(i?0xb9c6d2:0x8a99a6):c,'soft')
      b.box([x,-.196,.024],[.05,.03,.026],m.gun,'polymer',.004);tapeNote(b,[x,-.155,.005],['AIKO','JON'][i],.012,.02)
    }
  },[0,Math.PI/2,0])
  b.at([.5335,0,.42],()=>{
    sheetPanel(b,[0,.4,.004],.56,.78);sheetPanel(b,[0,-.42,.004],.56,.84)
    // Control plate with the numbered steps the crew follows.
    b.at([-.08,.44,.005],()=>{
      cover(b,[0,0,.022],.27,.29,.022,0xc7c8c2,'paint',.01)
      b.detail(()=>{write(b,[0,.123,.0223],.0125,'WHC CONTROL',printed,{lift:.0002,weight:.18});for(const s of pair)for(const t of pair)screw(b,s*.124,t*.134,.022,.0038)})
      selector(b,[-.07,.047,.022],.026,.7,m.gun)
      b.detail(()=>{for(let i=0;i<3;i++){const a=2.4-i*.85;write(b,[-.07+.047*Math.cos(a),.047+.044*Math.sin(a),.0223],.0078,['OFF','FAN','AUTO'][i],printed,{lift:.0002})}})
      const lamps:[string,Paint,boolean][]=[['SEPARATOR',0x4fbf67,true],['PRETREAT',0x4fbf67,true],['TANK FULL',0xd4902f,false],['CHECK HOSE',0xc4402f,false]]
      for(const [i,[text,c,on]] of lamps.entries()){
        led(b,.02,.083-i*.027,.022,on,c,.0045);b.detail(()=>write(b,[.032,.083-i*.027,.0223],.0078,text,printed,{align:'left',lift:.0002}))
      }
      cover(b,[0,-.075,.0235],.235,.1,.002,0xeeece2,'polymer',.004)
      b.detail(()=>{for(const [i,text] of ['1  FAN ON  WAIT FOR GREEN','2  LIFT LID  OPEN BAG','3  USE FOOT AND THIGH BARS','4  SEAL BAG  CLOSE LID'].entries())
        write(b,[-.108,-.043-i*.0205,.0237],.0076,text,i?printed:0xb03a2a,{align:'left',lift:.0002})})
    })
    // Gloves in a box, roll of tissue on a peg, bags for the canister.
    b.at([.19,.55,.005],()=>{
      b.box([0,0,.045],[.115,.215,.09],0x7ba4c4,'polymer',.006);cover(b,[0,.01,.0915],.052,.105,.003,0x1d2226,'rubber',.02)
      b.detail(()=>{write(b,[0,-.083,.0905],.0125,'GLOVES',0xf2f3ef,{lift:.0002,weight:.18})})
      const r=new Random(88);for(let i=0;i<3;i++)b.at([r.range(-.01,.01),.012+r.range(-.03,.03),.095],()=>b.box([0,0,0],[.032,.03,.018],0xc9dbe6,'polymer',.008),[r.range(-.4,.4),r.range(-.4,.4),r.range(-1,1)])
    })
    b.at([.19,.29,.005],()=>{
      turned(b,[0,0,.056],[[.056,-.05],[.057,-.048],[.057,.048],[.056,.05],[.021,.05],[.02,.046],[.02,-.05]],0xeeede5,'soft',40)
      b.rod([0,0,0],[0,0,.125],.009,m.aluminum,'metal',18);b.disc([0,0,.122],.019,.006,m.gun,'polymer',24)
      b.box([.03,-.075,.09],[.055,.06,.0014],0xf3f2ea,'soft')
    })
    pack(b,[-.12,-.18,.005],.13,.18,.05,0x3b4046,'WASTE BAGS',.02,0xf0eee6,0xb8433a);pack(b,[.05,-.2,.005],.12,.15,.035,0xc8b483,'LINERS',-.05)
    webbing(b,[-.03,-.19,.064],.36,.024,0,0x2d5684,.004)
    hooks(b,[[-.22,-.4],[-.18,-.4],[.2,-.43],[.1,-.62]],.004);stowTag(b,.2,-.6,.004,'0307');plug(b,[-.18,-.62,.004],.03)
  },[0,-Math.PI/2,0])
}

export function hygieneInterior(b:Build){
  b.at([0,0,.0978],()=>{
    for(const [x,y,w,h] of [[-.27,.41,.52,.66],[.27,.41,.52,.66],[0,-.33,1.06,.8]])sheetPanel(b,[x,y,.003],w,h,{depth:.004})
    document(b,[.045,.4,.0035],.2,.27,'BEFORE YOU GO',['1  FAN ON','2  CHECK THE HOSE SEAL','3  BAG IN PLACE','','AND AFTER','4  TWIST AND SEAL BAG','5  WIPE SEAT  RIM','6  LOG THE COUNT','*FULL?  CALL HOUSTON'],{hold:'pins',turn:.015})
    vent(b,[-.17,.55,.003],.15,.12,true);firePort(b,[.33,.2,.003],'NOD3F4-H1',-1);tapeNote(b,[.3,.6,.004],'CANISTER 14 OF 30',.0105,.02)
    hooks(b,[[-.36,.24],[-.32,.24],[.42,.52]],.003)
  })
  b.at([0,.8195,.41],()=>{
    sheetPanel(b,[-.26,0,.003],.51,.58,{depth:.004});sheetPanel(b,[.26,0,.003],.51,.58,{depth:.004})
    vent(b,[.3,.15,.003],.26,.13,true);vent(b,[-.3,.15,.003],.26,.13,true)
  },[Math.PI/2,0,0])
  toilet(b);collection(b);supplies(b)
}

/** The outer walls. One faces the treadmill, the other the next hatch. */
export function hygieneShell(b:Build){
  b.at([.5815,0,.395],()=>{
    sheetPanel(b,[0,.44,.004],.62,.84);sheetPanel(b,[0,-.43,.004],.62,.86)
    b.at([0,0,.004],()=>{
      // Somebody in Expedition 33 stuck a smile on this wall. It is still up.
      const arc=(q:number,k:number)=>Array.from({length:15},(_,i):[number,number]=>{const a=Math.PI*(1.12+.76*i/14);return [.12+q*Math.cos(a),k+q*Math.sin(a)]})
      stamp(b,polygon([...arc(.075,.03),...arc(.082,.052).toReversed()]),.0012,.001,0x1c1f22,'soft')
      firePort(b,[-.19,.74,0],'NOD3F5-H1');stowTag(b,.02,.74,0,'0311');vent(b,[.16,.68,.002],.17,.1,true)
      hooks(b,[[-.22,.55],[-.18,.55],[-.05,.38],[.22,.45],[-.24,.1],[.23,-.1],[-.08,-.14],[-.25,-.35],[.2,-.38],[.16,-.38],[-.1,-.62],[.24,-.66]],0)
      document(b,[-.12,.3,.0005],.15,.2,'T2 RUN LOG',['MARA   5.1 KM   70 PCT','JON    4.0 KM   75 PCT','AIKO   6.2 KM   65 PCT','YURI   5.0 KM   80 PCT','LENA   3.4 KM   60 PCT','*WIPE BELT AFTER USE'],{hold:'tape',curl:.7,turn:-.03})
      // A towel rail and spare bungees for runners.
      cover(b,[.02,-.25,.02],.42,.035,.02,m.aluminum,'metal')
      for(let i=0;i<3;i++)line(b,[[-.12+i*.1,-.25,.028],[-.13+i*.1,-.38,.04],[-.115+i*.1,-.5,.03],[-.1+i*.1,-.38,.042],[-.11+i*.1,-.25,.032]],.0055,{jacket:'tracer',color:[0x25476e,0x7a2c26,0x24282c][i]})
      write(b,[.02,-.25,.0203],.011,'HARNESS BUNGEES',printed,{lift:.0002})
      plug(b,[.2,-.76,0],.028)
    })
  },[0,Math.PI/2,0])
  b.at([-.5815,0,.395],()=>{
    // Tan quilt with blue piping keeps the noise of the fans in.
    quilt(b,[0,.42,.002],.6,.82,4,5,.014,tan);quilt(b,[0,-.42,.002],.6,.82,4,5,.014,0xae936b)
    for(const s of pair){
      for(const t of pair)b.rod([t*.302,s*.42-.41,.008],[t*.302,s*.42+.41,.008],.006,0x24507c,'soft',10)
      for(const t of pair)b.rod([-.302,s*.42+t*.412,.008],[.302,s*.42+t*.412,.008],.006,0x24507c,'soft',10)
      for(const t of [-.2,0,.2])b.at([t,s*.42+.36,.013],()=>pad(b,[0,0,0],.05,.03,0xd9cfb4))
    }
    b.box([0,.08,.018],[.17,.05,.003],0xe9e5d8,'soft');b.detail(()=>write(b,[0,.08,.0197],.018,'WHC',printed,{lift:.0002,weight:.18}))
  },[0,-Math.PI/2,0])
}

/** One tread of the running belt. Two paths down the middle are worn. */
export function belt(b:Build){
  const r=new Random(3119),n=25,pitch=.057
  for(let i=0;i<n;i++){
    const y=(i-(n-1)/2)*pitch,tone=r.range(-.05,.05),scuff=r.range(0,9)
    const ring=(z:number,h:number,w:number):XYZ[]=>[[w,h,z],[-w,h,z],[-w,-h,z],[w,-h,z]]
    b.at([0,y,.2445],()=>{
      b.strip(ring(0,.0262,.346),ring(.014,.0262,.346),0x2c4128,'rubber')
      b.strip(ring(.014,.0262,.346),ring(.0165,.0243,.344),0x567a4b,'rubber')
      // Two shallow grooves divide the grip. Shoes have polished the paint
      // along two paths, unevenly from tread to tread.
      const tint=(u:number,v:number)=>{
        const x=(u-.5)*.688,side=Math.exp(-(((Math.abs(x)-.092)/.062)**2))
        const wear=side*(.26+.17*Math.sin(i*1.7+scuff)+.08*Math.sin(x*70+i*3))+.05*Math.sin(x*23+scuff)
        const c=(a:number,d:number)=>Math.min(1,Math.max(0,(a+(d-a)*Math.max(0,wear))*(1+tone+.03*v)))
        return new Color().setRGB(c(.235,.56),c(.385,.63),c(.205,.49),SRGBColorSpace)
      }
      for(const [lo,hi] of [[-.0243,-.0125],[-.0085,.0085],[.0125,.0243]])
        sheet(b,20,1,(u,v)=>[(u-.5)*.688,lo+(hi-lo)*v,.0165],tint,'rubber')
      for(const s of pair){
        const g=s*.0105
        b.quad([-.344,g-.002,.0165],[.344,g-.002,.0165],[.344,g-.0008,.0152],[-.344,g-.0008,.0152],0x26381f,'rubber')
        b.quad([-.344,g-.0008,.0152],[.344,g-.0008,.0152],[.344,g+.0008,.0152],[-.344,g+.0008,.0152],0x1d2b19,'rubber')
        b.quad([-.344,g+.0008,.0152],[.344,g+.0008,.0152],[.344,g+.002,.0165],[-.344,g+.002,.0165],0x26381f,'rubber')
      }
    })
    b.detail(()=>{for(const s of pair)for(const t of pair)stud(b,s*.328,y+t*.0165,.261,.0042,i+t)})
  }
}
