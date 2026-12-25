import {CatmullRomCurve3} from 'three'
import {discRadius,spacing,surface} from '../../../src/station/ryutai/bridge'
import {Build,TAU,V,type XYZ} from '../mesh'
import {annulus} from './rings'
import {cover,grab,metal as m,screw,studs} from './mechanical'
import {line} from './lines'
import {legend,stock,warning} from './markings'
import {port} from './ports'
import {Routing} from './routing'
import {observationHatch} from './ryutai-hatch'

const pair=[-1,1]
const center:XYZ=[-.032,.052,-.244]
const paint=0x23282d
const steel=0xb8bbb9
const brass=0xad7331

function bridge(d:Build){
  const n=48,rows:XYZ[][]=[]
  for(let k=0;k<=14;k++){
    const x=k/7-1,r=surface(x)*discRadius*.001
    rows.push(Array.from({length:n},(_,i):XYZ=>{
      const a=i*TAU/n
      return [spacing*.0005*x,r*Math.cos(a),r*Math.sin(a)]
    }))
  }
  d.loft(rows,0xc1dce6,'oil')
  // Transparent heated end disc on the left. The cooling piston on
  // the right runs on two rods either side of the black bellows.
  for(const s of pair){
    d.at([s*.015,0,0],()=>{
      d.disc([0,0,-.002],.015,.004,s<0?0x9fb0ba:m.aluminum,s<0?'instrumentGlass':'machined',32)
      annulus(d,[0,0,-.0036],.0187,.0138,.006,s<0?brass:steel,'machined',26)
      annulus(d,[0,0,-.009],.024,.0132,.0073,m.tungsten,'machined',24)
      d.disc([0,0,-.019],.014,.008,s<0?0x566e79:m.nickel,'metal',18)
      for(let j=0;j<6;j++){
        const angle=j*TAU/6
        screw(d,.02*Math.cos(angle),.02*Math.sin(angle),-.0088,.00178,true)
      }
    },[0,-s*Math.PI/2,0])
  }
  d.rod([.037,0,0],[.101,0,0],.017,m.gun,'metal',20)
  for(let j=0;j<12;j++){
    const x=.036+.0052*j
    d.rod([x,0,0],[x+.0029,0,0],.0198,m.nickel,'machined',18)
  }
  for(const s of pair){
    d.rod([.035,s*.029,0],[.116,s*.029,0],.0028,m.silver,'metal',8)
    d.box([.035,.025*s,0],[.007,.016,.023],steel,'metal')
  }
  // The three flow-field cameras look through the hot disc. Their
  // optical axes meet its centre with a 16° tilt at 120° intervals.
  for(let j=0;j<3;j++)d.at([-.015,0,0],()=>{
    d.at([0,0,0],()=>{
      d.rod([-.084,0,0],[-.048,0,0],.009,paint,'metal',12)
      for(let i=0;i<3;i++)d.rod([-.054-.003*i,0,0],[-.052-.003*i,0,0],.0097,m.tungsten,'metal',12)
      d.rod([-.048,0,0],[-.047,0,0],.0068,0x4c7d93,'metal',12)
      d.box([-.094,0,0],[.03,.019,.019],paint,'metal')
    },[0,0,-16*Math.PI/180])
  },[TAU*j/3,0,0])
  for(const s of pair){
    d.box([s*.01,s*.046,-.009],[.216,.006,.124],paint,'metal')
    d.box([.004,s*.04,.028],[.083,.006,.018],steel,'metal')
    for(const k of pair)screw(d,.004+k*.03,s*.04,.037,.0027)
    d.box([s*.039,0,.039],[.006,.086,.008],steel,'metal')
  }
  d.box([0,0,.039],[.074,.076,.0017],m.silver,'instrumentGlass')
  d.box([0,0,-.033],[.092,.068,.013],0x43565a,'metal')
  d.box([.12,0,-.004],[.042,.086,.097],paint,'metal')
  d.box([.094,0,-.004],[.017,.076,.069],m.nickel,'metal')
  cover(d,[.117,0,.049],.043,.08,.008,paint,'metal',.003)
  studs(d,[.117,0,.049],.031,.069,false,.0023)
  stock(d,[.116,-.011,.04963],.034,6)
  for(const s of pair){
    const x=s<0?-.102:.093
    d.box([x,0,-.067],[.016,.091,.026],m.aluminum,'metal')
    d.box([x,-.079,-.073],[.021,.145,.013],m.tungsten,'metal')
  }
}

// Rigid optical bench on the two telescoping guide rails. Tie-down
// loops and conduits between instruments travel with the bench.
function optics(d:Build){
  for(const s of pair){
    d.box([s*.161,-.09,-.26],[.015,.032,.394],m.nickel,'metal')
    d.box([s*.166,-.093,-.263],[.011,.008,.391],steel,'metal')
    d.box([s*.159,-.087,-.066],[.027,.041,.01],steel,'metal')
    screw(d,s*.159,-.088,-.061,.0044)
  }
  d.box([0,-.106,-.258],[.327,.012,.398],m.aluminum,'metal')
  d.box([0,-.094,-.28],[.271,.014,.338],paint,'metal')
  d.box([0,-.093,-.061],[.295,.028,.013],m.tungsten,'metal')
  grab(d,[0,-.09,-.053],.178,.032,.0058,m.nickel)
  d.box([0,.036,-.367],[.301,.251,.047],paint,'metal')
  d.box([-.011,.035,-.334],[.264,.208,.017],m.gun,'metal')
  d.box([.018,.06,-.418],[.228,.194,.069],steel,'metal')
  d.at(center,()=>bridge(d))
  for(const s of pair){
    d.box([.02*s,-.012,-.248],[.182,.014,.097],m.nickel,'metal')
    d.box([s*.105,-.043,-.242],[.02,.107,.129],paint,'metal')
    d.box([s*.149,.027,-.318],[.02,.236,.018],steel,'metal')
    for(let j=-1;j<=1;j++)screw(d,s*.149,.027+.092*j,-.309,.0034)
  }
  // Anodized camera body, drive and cable distribution box.
  cover(d,[.118,.011,-.131],.08,.159,.086,paint,'metal',.006)
  cover(d,[.114,.014,-.128],.063,.151,.009,0x181d20,'metal',.005)
  studs(d,[.114,.014,-.128],.052,.138,false,.00283)
  legend(d,[.113,-.022,-.12757],.047,.016,'MS 30')
  stock(d,[.113,-.039,-.12756],.047,14)
  cover(d,[.049,.143,-.129],.224,.082,.198,m.aluminum,'metal')
  cover(d,[.081,.144,-.122],.144,.071,.011,0x235079,'metal')
  cover(d,[.083,.131,-.119],.12,.029,.006,0x286b94,'metal',.005)
  legend(d,[.083,.13,-.11831],.103,.015,'MS / CONTROL')
  for(const s of pair)screw(d,.079+.057*s,.164,-.1217,.00264)
  cover(d,[-.101,-.044,-.146],.102,.057,.097,paint,'metal')
  studs(d,[-.101,-.044,-.146],.091,.045,false,.0029)
  d.box([-.141,.047,-.246],[.031,.217,.022],paint,'metal')
  for(const s of pair)for(const t of pair){
    const x=s<0?-.14:.151
    d.box([x,.061+t*.108,-.298],[.012,.009,.114],m.nickel,'metal')
  }
  cover(d,[-.119,.132,-.156],.091,.1,.086,paint,'metal')
  legend(d,[-.118,.132,-.1555],.077,.011,'IR CAMERA','dark')
  warning(d,[-.104,-.039,-.1455],.056,'data')
}

// Crinkled amber jackets seen on the overhead jumpers in
// ISS030-E-142784. Raised laps wrap around a soft, irregular profile.
function foil(d:Build,path:XYZ[],r:number){
  const curve=new CatmullRomCurve3(path.map(V))
  const n=Math.ceil(curve.getLength()/.004),sides=11
  const {normals,binormals}=curve.computeFrenetFrames(n,false)
  const rows:XYZ[][]=[]
  for(let i=0;i<=n;i++){
    rows.push(Array.from({length:sides},(_,j)=>{
      const a=j*TAU/sides
      const lap=Math.cos(i*1.33-a)
      const wrinkle=.05*Math.sin(3*a+1.202*i)+.062*Math.sin(5*a+Math.cos(.606*i))
      const radius=r*(1+wrinkle+.098*Math.max(0,lap)**4)
      return curve.getPointAt(i/n).addScaledVector(normals[i],Math.cos(a)*radius)
        .addScaledVector(binormals[i],Math.sin(a)*radius).toArray()
    }))
  }
  d.loft(rows,(i,j)=>Math.cos(i*1.33-j*TAU/sides)>.829?0xa66716:0xca7921,'metal')
  for(const t of [.16,.72]){
    const q=Math.min(.041,.009/curve.getLength())
    d.rod(curve.getPointAt(t-q).toArray(),curve.getPointAt(t+q).toArray(),r*1.196,0xe0a02c,'paint',12)
  }
}

function harness(d:Build){
  const routing=new Routing()
  const jumper=(a:XYZ,e:XYZ,via:XYZ[],r:number,coat:'amber'|'grey'|'steel',id:string)=>{
    const k=r*1.79
    port(d,a,k,'plug')
    port(d,e,k,'plug')
    routing.add([[a[0],a[1],a[2]+k*2.65],...via,[e[0],e[1],e[2]+k*2.65]],r*1.13,path=>{
      if(coat==='amber')foil(d,path,r)
      else line(d,path,r,{jacket:coat==='grey'?'insulation':'braid',color:coat==='grey'?0x95a9b5:0xa4a8a7,
        tags:[[.324,id]],ties:[.194,.686],tie:0x24272b})
    })
  }
  jumper([-.028,.147,-.129],[-.144,.108,-.156],[
    [-.031,.152,-.051],[-.089,.172,-.04],[-.143,.156,-.061],
  ],.0081,'amber','A')
  jumper([-.028,.115,-.129],[-.088,.108,-.156],[
    [-.043,.117,-.091],[-.093,.155,-.078],[-.117,.119,-.086],
  ],.0062,'amber','B')
  jumper([-.144,.156,-.156],[.121,.059,-.128],[
    [-.148,.188,-.108],[-.111,.202,-.084],[.018,.204,-.076],[.103,.168,-.082],[.132,.092,-.081],
  ],.0059,'grey','J04')
  jumper([-.09,.157,-.156],[.091,.041,-.128],[
    [-.087,.178,-.083],[-.01,.178,-.037],[.004,.13,-.038],[.039,.064,-.078],
  ],.0048,'grey','DATA')
  jumper([-.14,-.058,-.146],[.116,-.054,-.128],[
    [-.142,-.035,-.068],[-.062,-.027,-.04],[.054,-.044,-.049],[.106,-.056,-.066],
  ],.0053,'steel','SUP')
  jumper([-.066,-.033,-.146],[.094,-.055,-.128],[
    [-.05,-.057,-.09],[.023,-.058,-.076],[.063,-.041,-.065],
  ],.0042,'grey','R01')
  const {which,gap}=routing.render()
  if(gap<0)throw Error('FPEF jumpers '+which+' overlap by '+(-1000*gap)+' mm')
}

export function experimentCell(b:Build){
  const behind=observationHatch(b,true)
  cover(b,[0,-.192,-.018],.367,.116,.506,m.nickel,'metal')
  cover(b,[0,-.192,-.01],.344,.104,.012,0xaaa89a,'metal')
  studs(b,[0,-.192,-.01],.324,.083)
  for(let j=0;j<4;j++){
    const x=(j-1.5)*.068
    port(b,[x,-.18,-.01],j===2?.017:.013,j===1||j===2?'signal':'power')
    b.detail(()=>legend(b,[x,-.15,-.0095],.051,.01,['POWER','VIDEO','CONTROL','STROBE'][j],'foil'))
  }
  legend(b,[0,-.23,-.00945],.104,.013,'FPEF / CU','foil')
  for(const s of pair){
    b.box([s*.182,-.09,-.267],[.016,.04,.502],m.tungsten,'metal')
    b.box([s*.181,-.09,-.264],[.013,.01,.506],m.silver,'metal')
    for(const j of [-2,-1,0,1,2])screw(b,s*.178,j*.047,-.519,.004)
  }
  // Stow the cable chain along the ceiling, above the moving cell.
  const fixed:XYZ=[.115,.228,-.182],moving:XYZ=[-.023,.228,-.413]
  b.box([.115,.237,-.196],[.027,.026,.032],m.gun,'rubber')
  b.box([.115,.247,-.216],[.074,.009,.052],steel,'metal')
  b.part({name:'Ryutai optical bench',behind,labels:['Extend cell','Stow cell'],
    pivot:center,axis:[0,0,1],shift:[0,0,.351],angle:0,seconds:1.03,
    carrier:{fixed,moving,lead:.036}},d=>{
    d.box([-.023,.183,-.429],[.018,.099,.023],steel,'metal')
    d.box([-.023,.228,-.427],[.027,.021,.029],m.gun,'rubber')
    optics(d)
    harness(d)
  })
}
