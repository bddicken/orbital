import {type Build,palette as p,type Rect} from '../interior/mesh'
import {wingSheet} from './shell'

const rail=0xcacac6,pin=0x96754b

// Keep one membrane for rendering and shadows. The four outer corners
// all touch the inside of the rails. Sample the open sheet too, so the
// occlusion bake keeps that contact shadow close to the frame.
function membrane(b:Build,[u,v,w,h]:Rect){
  const x=[-.419,-.382,0,.382,.419]
  const z=[-.848,-.805,0,.805,.848]
  for(let i=1;i<x.length;i++)for(let j=1;j<z.length;j++){
    const l=x[i-1],r=x[i],t=z[j-1],d=z[j]
    const map:Rect=[u+w*(.5+l/.838),v+h*(.5+t/1.696),w*(r-l)/.838,h*(d-t)/1.696]
    b.quad([l,0,d],[r,0,d],[r,0,t],[l,0,t],0xffffff,'hardware',map)
  }
}

// The interleaved hinge knuckles alternate sides. The wire
// loops stay behind the braces when the leaves are in line.
function hinge(b:Build,s:number,i:number){
  const x=s*.462,y=i===1?.028:-.028
  for(const z of [-1,1]){
    b.rod([x,y,z*.735],[x,y,z*.849],.015,0x665747,'metal',7)
    b.rod([x,y,z*.821],[x,y,z*.846],.026,pin,'metal',8)
    for(const j of [-1,1]){
      b.box([x+j*.021,y*.72,z*(.781+j*.021)],[.065,.042,.036],j===1?rail:p.alum,'metal')
    }
  }
  b.rod([x-.038,-.018,0],[x+.038,-.018,0],.014,p.alum,'metal',6)
  b.rod([x,-.018,0],[x,-.04,0],.014,pin,'metal',6)
  b.cable([[x-s*.063,-.033,-.018],[x,-.078,-.042],[x+s*.06,-.067,-.007],
    [x+s*.081,-.048,.072],[x+s*.034,-.014,.179]],.0065,p.cream,'paint',8,5)
  b.cable([[x+s*.033,-.007,-.19],[x-s*.013,-.043,-.28],[x-s*.019,-.041,-.376],
    [x-s*.034,-.016,-.49]],.005,0xa59075,'metal',6,4)
}

// ISS072-E-838106 and ISS074-E-0825704. Three boxes sit beside
// the centre harness. The last leaf has a smaller box at one corner.
function wiring(b:Build,s:number,last:boolean){
  b.box([0,-.019,0],[.857,.024,.025],rail,'metal')
  b.rod([-.429,-.031,-.017],[.429,-.031,-.017],.0077,0x907d69,'metal',6)
  for(let i=-3;i<=3;i++){
    const x=i*.10475
    b.box([x,-.029,-.004],[.017,.027,.044],i===0?p.silver:p.cream,'metal')
  }
  if(last){
    b.box([-s*.384,-.021,-.703],[.077,.037,.136],0xd4d2c6,'paint')
    b.box([-s*.391,-.041,-.701],[.019,.008,.109],0x979692,'metal')
    b.cable([[-s*.386,-.026,-.652],[-s*.402,-.021,-.538],[-s*.407,-.022,-.29],
      [-s*.376,-.031,-.109],[-s*.393,-.031,-.017]],.0055,0x77634a,'metal',7,4)
    return
  }
  const x=-s*.257
  b.box([x,-.023,.039],[.191,.044,.079],0x98958a,'metal')
  b.box([x,-.046,.04],[.181,.009,.067],0xdddcd1,'paint')
  for(const j of [-1,1]){
    b.box([x+j*.066,-.034,.002],[.026,.025,.039],0xb6b5ad,'metal')
    b.box([x+j*.035,-.02,.087],[.028,.018,.019],pin,'metal')
  }
  b.box([x,-.052,.037],[.022,.005,.006],p.gray,'metal')
  for(const j of [-1,1])b.rod([x+j*.076,-.049,.038],[x+j*.076,-.054,.038],.006,p.bolt,'metal',5)
}

function leaf(b:Build,s:number,i:number,sheet:Rect){
  // Leave a 44 mm gap at each hinge. Stop the cross rails inside
  // their own frame so that adjacent end caps cannot overlap.
  membrane(b,sheet)
  for(const z of [-1,1]){
    b.box([z*.429,0,0],[.022,.046,1.732],rail,'metal')
    b.box([0,0,z*.854],[.843,.041,.018],rail,'metal')
    b.box([0,-.019,z*.442],[.423,.015,.017],0xc2bfb4,'metal')
    for(const j of [-1,1]){
      const angle=Math.atan2(-j*.428,z*.856)
      b.at([j*.214,-.019,z*.428],()=>{
        b.box([0,0,0],[.019,.023,.959],0xcac9c3,'metal')
      },[0,angle,0])
      b.box([j*.10475,-.025,z*.442],[.021,.018,.026],p.silver,'metal')
    }
  }
  wiring(b,s,i===3)
  if(i<3)hinge(b,s,i)
}

function tip(b:Build,s:number){
  // Insulated head, cradle and the short return lead at the outer edge.
  const x=s*(2.092+3*.924+.429)
  b.box([x,-.004,-.83],[.058,.058,.064],p.alum,'metal')
  b.rod([x,0,-.837],[x+s*.042,0,-.979],.013,rail,'metal',7)
  b.rod([x+s*.019,0,-.913],[x+s*.031,0,-.952],.019,pin,'metal',7)
  b.rod([x+s*.022,0,-.977],[x+s*.069,0,-.977],.059,p.silver,'metal',10)
  b.rod([x+s*.066,0,-.977],[x+s*.089,0,-.977],.05,p.white,'paint',10)
  b.cable([[x,-.008,-.66],[x+s*.06,-.015,-.703],[x+s*.076,-.016,-.836],
    [x+s*.047,0,-.934]],.007,0xd3d1c0,'paint',8,5)
  b.rod([x,0,.821],[x+s*.067,0,.853],.009,rail,'metal',6)
  b.rod([x+s*.064,0,.826],[x+s*.064,0,.88],.017,p.cream,'paint',7)
}

export function wings(b:Build,tilt:number){
  const sheet=wingSheet()
  for(const s of [-1,1])b.at([0,0,5.475],()=>{
    b.rod([s*1.036,0,0],[s*1.668,0,0],.046,p.alum)
    b.rod([s*1.097,0,0],[s*1.221,0,0],.126,p.bolt,'metal',12)
    b.rod([s*1.16,0,0],[s*1.346,0,0],.095,p.gray)
    b.rod([s*1.32,0,0],[s*1.38,0,0],.106,p.alum,'metal',12)
    b.rod([s*1.263,0,0],[s*1.293,0,0],.103,pin,'metal',12)
    for(const z of [-1,1]){
      b.rod([s*1.352,0,0],[s*1.664,0,z*.69],.022,rail,'metal',7)
      b.rod([s*1.614,0,z*.585],[s*1.647,0,z*.652],.029,p.alum,'metal',7)
      b.box([s*1.658,0,z*.69],[.049,.061,.089],p.gray,'metal')
    }
    b.cable([[s*1.142,-.071,.066],[s*1.22,-.142,.073],[s*1.404,-.139,.024],
      [s*1.525,-.061,-.013],[s*1.685,-.028,-.017]],.013,0x96856d,'metal',10,5)
    for(let i=0;i<4;i++)b.at([s*(2.092+.924*i),0,0],()=>leaf(b,s,i,sheet))
    tip(b,s)
  },[tilt,0,0])
}
