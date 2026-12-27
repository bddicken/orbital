import {ExtrudeGeometry,Matrix4,Shape} from 'three'
import {type Build,TAU,V,X,Y,Z,palette as p,type XYZ} from '../interior/mesh'
import {Fairing,Opening} from './fairing'
import {polar,shell} from './shell'

// Looking aft, with the hinge at twelve o'clock. The dark ports, the
// optics on one side and the shape of the hinge are particularly clear
// in ISS063-E-021563 and ISS070-E-075419. Positive Z runs into the ship.
const white=0xe6e7e2,steel=0x94989b,graphite=0x323336
const seal=1.035
function shield(r:number){
  const u=(r-.695)/(seal-.695)
  return .045+.084*u+.224*u*u
}
function seatOnShield(b:Build,r:number,a:number,fn:()=>void){
  const slope=(shield(r+.0001)-shield(r-.0001))/.0002
  b.face(polar(r,a,shield(r)),V(polar(slope,a,-1)).normalize(),V(polar(1,a,slope)),fn)
}

function navigation(b:Build,deck:Fairing){
  const axis=20*deck.step
  const sensor=new Opening(deck,deck.cut(16,24,.897,seal),axis,.962,3.2).plane()
  sensor.rim(.14,.055,0,white,'paint',true)
  sensor.rim(.137,.052,.003,0xa6a199,'metal')
  sensor.rim(.133,.05,.003,p.black,'rubber')
  sensor.rim(.116,.041,.004,0x1e2229,'paint',true)
  sensor.rim(.075,.028,.004,0x1e2229,'paint',true)
  sensor.close(.004,0x1e2229,'paint',true)
  for(const s of [-1,1]){
    seatOnShield(b,.963,axis+s*.051,()=>{
      b.disc([0,0,.002],.033,.013,0x53433d,'metal',16)
      b.disc([0,0,.008],.027,.006,0x13181f,'metal',16)
      b.disc([0,0,.011],.021,.003,0x233041,'metal',16)
    })
    for(const j of [-1.5,-.5,.5,1.5]){
      const x=j*.053
      seatOnShield(b,.962+s*.044,axis+x,()=>b.disc([0,0,.003],.0045,.007,p.alum,'metal',6))
    }
    for(const j of [-1,0,1]){
      seatOnShield(b,.962+j*.024,axis+s*(.127-.009*Math.abs(j)),()=>b.disc([0,0,.003],.0045,.007,p.alum,'metal',6))
    }
  }
  const eye=new Opening(deck,deck.cut(22,26,.695,.897),24*deck.step,.79).plane()
  eye.rim(.055,.055,0,white,'paint',true)
  eye.rim(.052,.052,.006,steel,'metal')
  eye.rim(.046,.046,.008,p.dark,'metal')
  eye.rim(.042,.042,.003,p.black,'rubber')
  eye.close(.021,0x1c252d,'visor')
  seatOnShield(b,.834,19.3*deck.step,()=>{
    b.box([0,0,.01],[.137,.072,.032],0xd6d5ce,'paint',.011)
    for(const x of [-.041,.041]){
      b.box([x,0,.027],[.029,.047,.009],steel,'metal',.004)
      for(const s of [-1,1])b.disc([x,.011*s,.033],.009,.005,0x20232b,'rubber',10)
    }
  })
}

function forwardDeck(b:Build){
  // The IDA projects inside the collar. The pale annular shield rolls
  // down to it, with only a short band of exposed metal at the joint.
  shell(b,[[.001,.689],[.011,.701],[.025,.701],[.028,.693],[.045,.695]],0xa9a8a3,'metal',144)
  shell(b,[[.353,seal],[.353,1.067],[.36,1.075],[.379,1.075]],0x93392a,'rubber',144)
  const deck=new Fairing(b,144,[.695,.75,.81,.87,.897,.921,.963,1.012,seal],(_,r)=>r,{faceZ:shield})
  // The lips follow the shield. The bells point along the axis even
  // though that makes the shaded wall deeper on the inboard side.
  for(const column of [-60,-12,12,60]){
    const port=new Opening(deck,deck.cut(column-4,column+4,.695,.963),column*deck.step,.816).plane()
    port.rim(.117,.117,0,white,'paint',true)
    port.rim(.115,.115,.006,0xd3c3ab,'metal')
    port.rim(.109,.109,.006,0xa3907d,'metal')
    port.rim(.106,.106,-.004,0x685c50,'metal')
    port.rim(.104,.104,{z:.234},0x403b37,'metal')
    port.rim(.071,.071,{z:.295},0x746055,'metal')
    port.rim(.057,.057,{z:.316},0x302d2c,'metal')
    port.close({z:.35},0x151618,'rubber')
  }
  navigation(b,deck)
  for(const side of [0,72]){
    const a=side*deck.step
    const well=new Opening(deck,deck.cut(side-3,side+3,.695,.87),a,.761,4).plane()
    well.rim(.073,.061,0,white,'paint',true)
    well.rim(.068,.056,-.005,0x887c69,'metal')
    well.rim(.064,.051,{z:.104},0x433d38,'metal')
    well.close({z:.105},p.black,'rubber')
    seatOnShield(b,.759,a,()=>{
      b.box([0,0,-.027],[.094,.075,.038],0x847969,'metal',.005)
      b.box([0,0,-.006],[.066,.047,.009],side?graphite:0x9a4236,'metal')
    })
  }
  // A recessed mounting pocket prevents the hinge foot from crossing
  // the shoulder, including where the fixed lugs emerge from the well.
  const hinge=new Opening(deck,deck.cut(30,42,.695,seal),Math.PI/2,.865,6).plane()
  hinge.rim(.18,.151,0,white,'paint',true)
  hinge.rim(.17,.144,{z:.317},0xc6c6c0)
  hinge.close({z:.317},0xd6d6ce)
  deck.cover(white)
}

// The cover has a rounded crown and a steeper skirt than a paraboloid.
// Invert z = -height * (1 - q) * (1 + .5 q), q = (r/rim)^2, so the
// inset catch and its reveal can share the actual skin at every row.
const height=.906,rim=1.066
function radius(z:number,k=.5){
  return rim*Math.sqrt(Math.max(0,(Math.sqrt((1-k)**2+4*k*(1+z/height))-1+k)/(2*k)))
}
const notch=[-.164,-.122,-.083,-.045,0]
const cutout=(i:number)=>i>=21&&i<27
const inside=(z:number)=>radius(z,.3)-.04+.018*(1+z/.5)**2
function outside(b:Build){
  const edge=-.584,r=radius(edge)
  shell(b,Array.from({length:11},(_,i)=>{
    const y=r*i/10,q=(y/rim)**2
    return [-height*(1-q)*(1+.5*q),y]
  }),white,'paint',96)
  const rows=[edge,-.524,-.462,-.398,-.33,-.269,-.211,...notch]
  const cone=new Fairing(b,96,rows,(_,z)=>radius(z))
  // Form the return inside the hinge cutout. Keep the bottom edge
  // open for the pivot. The two walls use the same meridians.
  const cut=cone.cut(21,27,notch[0],0)
  for(const [i,[a,z]] of cut.entries()){
    const [t,u]=cut[(i+1)%cut.length]
    if(z===0&&u===0)continue
    b.quad(polar(radius(z),a,z),polar(radius(u),t,u),
      polar(inside(u),t,u),polar(inside(z),a,z),steel,'metal')
  }
  const catchPlate=new Opening(cone,cone.cut(-26,-22,-.211,-.045),-Math.PI/2,-.122,5)
  catchPlate.rim(.117,.071,0,white,'paint',true)
  catchPlate.rim(.113,.068,-.002,0xc7bcae,'metal')
  catchPlate.rim(.105,.058,.004,0xd7d5cc)
  catchPlate.rim(.091,.042,.006,0xe7e5dc)
  catchPlate.rim(.084,.035,-.007,steel,'metal')
  catchPlate.rim(.078,.032,-.027,graphite,'metal')
  catchPlate.close(-.027,0x16171a,'rubber')
  for(const side of [0,48]){
    // Two short lines of plugs on the flank in ISS065-E-281806.
    for(const col of [side-2,side,side+2])for(const z of [-.524,-.33]){
      const t=rows[rows.indexOf(z)+1]
      const bead=new Opening(cone,cone.cut(col,col+1,z,t),(col+.5)*cone.step,(z+t)/2)
      bead.rim(.015,.014,0,white,'paint',true)
      bead.rim(.012,.011,.002,0xd5cebe)
      bead.close(.003,0xe6e5dd)
    }
  }
  cone.cover(white)
}

function lining(b:Build){
  // The pale circular back of the cover is deep inside the bowl. The
  // perimeter is thin enough to leave the return of the lip visible.
  const wall=[...notch].reverse().concat(-.225,-.292,-.393,-.45,-.5)
  const ring=(z:number,r=inside(z))=>Array.from({length:96},(_,i)=>polar(r,i*TAU/96,z))
  b.loft([ring(0,rim),ring(0)],(_,i)=>cutout(i)?undefined:0xb9bcbb,'metal')
  b.loft(wall.map(z=>ring(z)),(j,i)=>wall[j]>notch[0]&&cutout(i)?undefined:
    i%12<6?0xd6d8d4:0xd1d4d1,'paint')
  shell(b,[[-.5,inside(-.5)],[-.493,.716],[-.49,.708],[-.49,.693]],0xbebdb5,'metal',96)
  shell(b,[[-.49,.693],[-.505,.689],[-.506,.676],[-.491,.673]],graphite,'rubber',96)
  shell(b,[[-.491,.673],[-.491,.64],[-.498,.63],[-.556,.625],[-.58,.612]],0xd9d8cf,'paint',96)
  shell(b,[[-.58,.612],[-.596,.586],[-.606,.45],[-.611,.22],[-.612,0]],0xc5c9c9,'paint',96)
  for(let i=0;i<16;i++){
    const a=TAU*(i+.5)/16
    b.at(polar(.615,a,-.546),()=>{
      b.box([0,0,0],[.023,.093,.043],0x5d5952,'metal')
      for(const s of [-1,1]){
        b.box([-.001,s*.049,.008],[.031,.018,.061],steel,'metal')
        b.disc([.041,s*.034,.054],.008,.004,0x847c70,'metal',8)
      }
    },[0,0,a])
  }
  for(const s of [-1,1]){
    // Two tie plates across the well, following the slant of the wall.
    const channel=[[.003,.032],[.003,-.032],[-.013,-.032],[-.013,-.023],
      [-.008,-.021],[-.008,.021],[-.013,.023],[-.013,.032]]
    b.loft([-.079,-.122,-.164,-.225,-.292,-.393,-.45,-.496].map(z=>
      channel.map(([d,y]):XYZ=>[s*(inside(z)+d),s*y,z])),(_,i)=>i===4?p.alum:0x888984,'metal')
    b.box([s*.971,0,-.122],[.018,.079,.025],p.alum,'metal')
    b.box([s*.715,0,-.49],[.082,.094,.027],steel,'metal')
    for(const y of [-.029,.029])b.disc([s*.707,y,-.475],.009,.007,p.bolt,'metal',6)
  }
}

// A pair of profiled side plates carries each end of the cross shaft.
// All outlines here are in the hinge plane, extruded along its pin.
function plate(b:Build,x:number,w:number,outline:number[][],color:number){
  const shape=new Shape()
  for(const [i,[y,z]] of outline.entries())i?shape.lineTo(y,z):shape.moveTo(y,z)
  shape.closePath()
  const g=new ExtrudeGeometry(shape,{depth:w-.004,bevelThickness:.002,bevelSize:.002,bevelSegments:1})
  b.piece(g,new Matrix4().makeBasis(Y,Z,X).setPosition(x-w/2+.002,0,0),color,'metal')
}

const pivot=1.117,pinZ=.285,seat=.353
export const lidAxis:XYZ=[0,pivot,pinZ]
export const lidTurn=115*Math.PI/180
function hinge(b:Build){
  b.box([0,.86,.308],[.313,.202,.026],0xbdbdb4,'paint',.012)
  b.box([0,.917,.288],[.312,.138,.019],graphite,'metal',.006)
  for(const s of [-1,1]){
    for(const y of [.792,.861])b.disc([s*.094,y,y>.8?.276:.288],.022,.017,p.dark,'metal',8)
    plate(b,s*.143,.025,[[.874,.291],[.89,.261],[1.091,.238],[1.141,.241],
      [1.162,.273],[1.149,.308],[1.108,.323],[1.045,.284]],0x595b60)
    b.rod([s*.127,pivot,pinZ],[s*.16,pivot,pinZ],.043,steel,'metal',16)
    b.rod([s*.163,pivot,pinZ],[s*.174,pivot,pinZ],.024,0x76716a,'metal',6)
  }
  b.rod([-.168,pivot,pinZ],[.168,pivot,pinZ],.029,p.dark,'metal',18)
  b.rod([-.071,pivot,pinZ],[.071,pivot,pinZ],.04,0x757571,'metal',16)
  b.box([0,.966,.266],[.083,.139,.045],0x494945,'metal',.009)
  b.rod([0,1.02,.262],[0,1.099,.284],.026,0xc3b8a5,'metal',12)
}

function arms(b:Build){
  b.box([0,.712,-.447],[.216,.049,.089],0x9b998e,'metal',.01)
  b.box([0,.775,-.363],[.115,.082,.143],graphite,'metal',.01)
  for(const s of [-1,1]){
    plate(b,s*.1,.031,[[.679,-.462],[.743,-.458],[.91,-.163],
      [1.135,-.107],[1.157,-.067],[1.131,-.025],[1.079,-.025],[.959,-.09],
      [.826,-.127]],0x676763)
    b.rod([s*.076,pivot,pinZ-seat],[s*.124,pivot,pinZ-seat],.049,0x4b4b4b,'metal',16)
    b.rod([s*.114,.733,-.416],[s*.13,.733,-.416],.023,p.alum,'metal',8)
    b.rod([s*.113,.877,-.146],[s*.125,.877,-.146],.016,p.bolt,'metal',6)
  }
  b.rod([-.114,.733,-.416],[.114,.733,-.416],.024,steel,'metal',12)
  b.rod([-.108,.877,-.146],[.108,.877,-.146],.032,p.dark,'metal',12)
  b.rod([0,.752,-.414],[0,.857,-.201],.041,0x595953,'metal',12)
  b.rod([0,.856,-.201],[0,.882,-.139],.021,p.silver,'metal',12)
}

export function nose(b:Build,cover=b){
  forwardDeck(b)
  hinge(b)
  cover.at(lidAxis,()=>{
    // Rotate about the external pin, with the closed rim concentric
    // with the capsule and resting on the red perimeter seal.
    cover.at([0,-pivot,seat-pinZ],()=>{
      outside(cover)
      lining(cover)
      arms(cover)
    })
  },[lidTurn,0,0])
}
