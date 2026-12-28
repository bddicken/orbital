import {CatmullRomCurve3,Vector3} from 'three'
import {deckWindows} from '../../../src/station/layout'
import {type Build,TAU,type XYZ} from '../mesh'
import {facets,sheet,type Point} from './flexible'
import {cover,metal as m,screw} from './mechanical'
import {strip} from './nauka-panels'
import {annulus,turned} from './rings'

// MLM pressurised adapter. ISS065-E-299370 shows the dark reveal,
// red locknuts and textile hood. Positive Z is toward the observer,
// positive Y toward the lab. Dimensions in metres.
const {radius:r,depth,sleeve=0}=deckWindows.nauka!
const n=96
const origin:XYZ=[0,0,0]
const olive=0x969989,wine=0x4b353c,turnedSteel=0xb9b9b2
const polar=(a:number,r:number,z:number):XYZ=>[r*Math.cos(a),r*Math.sin(a),z]

function glass(b:Build){
  const seat=-depth
  // Slip the edge of the disc under the seal. The seal alone defines
  // the clear diameter, with the metal retaining sleeve behind it.
  b.disc([0,0,seat],r+.0008,.003,0xbfd1de,'window',n)
  turned(b,origin,[[.241,seat-sleeve],[.241,seat+.027],[.226,seat+.034],
    [r+.004,seat+.034],[r+.0018,seat+.031],[r+.0018,seat+.017],[r+.0024,seat+.016],[r+.0024,seat-sleeve]],
    0x282629,'metal',n)
  annulus(b,[0,0,seat+.012],r+.003,r,.017,0x18181b,'rubber',n)
  annulus(b,[0,0,seat+.018],r+.005,r+.001,.0027,0x8f877d,'metal',n)
  // The dark reddish barrel flares out to a separate stepped ring.
  turned(b,origin,[[.307,seat],[.307,-.021],[.3,-.016],[.287,-.016],
    [.282,-.019],[.237,seat+.05],[.229,seat+.036],[.221,seat+.032],[.221,seat+.026]],
    wine,'spun',n)
  turned(b,origin,[[.314,-.05],[.314,-.01],[.311,-.006],[.297,-.006],
    [.296,-.009],[.296,-.016],[.29,-.017],[.288,-.021],[.288,-.04]],0x363637,'metal',n)
  annulus(b,[0,0,-.011],.297,.293,.007,0x80817d,'machined',n)
  // The two rows have different pitches. Only the outer heads have
  // recesses large enough to resolve in the close view.
  for(let i=0;i<32;i++)b.disc(polar(TAU*(i+.31)/32,.2205,seat+.034),.0027,.0028,m.nickel,'metal',6)
  for(let i=0;i<48;i++){
    const [x,y]=polar(TAU*(i+.4)/48,.304,0)
    b.disc([x,y,-.0062],.0034,.0031,0xada799,'metal',7)
    b.detail(()=>b.disc([x,y,-.0044],.00148,.00072,0x474748,'metal',5))
  }
}

// Four relieved faces leave webs of metal at the attachment sockets.
// The curved floor slopes up to meet the uncut lands at either end.
function quadrant(b:Build){
  const point:Point=(u,v)=>{
    const r=.386+.068*v
    const a=.036+(Math.PI/2-.072)*u
    const s=Math.min(u,1-u)*33,t=Math.min(v,1-v)*3.5
    const z=.057-.009*Math.min(1,s,t)+.0018*v
    return polar(a,r,z)
  }
  sheet(b,36,6,point,0xb5b4b1,'metal',undefined,true)
  const edge:Point=(u,v)=>polar((u-.5)*.072,.386+.068*v,.057+.0018*v)
  sheet(b,3,4,edge,0x94968f,'metal',undefined,true)
  b.disc([.424,0,.0582],.0091,.0035,0x898986,'metal',14)
  b.disc([.424,0,.0601],.0065,.0015,0x282727,'rubber',12)
  b.detail(()=>{
    b.disc([.424,0,.061],.003,.001,0x454641,'metal',10)
    for(const s of [-1,1])b.rod([.438,s*.0045,.0595],[.434,0,.0595],.00084,m.iron,'paint',4)
  })
}

function shoulder(b:Build){
  // Close the 1.254 m opening of the spherical liner with a shallow
  // dished panel. Its angle changes where it meets the green seat.
  sheet(b,n,6,(u,v)=>polar(u*TAU,.649-.144*v,.021-.019*v+.014*v*v),0xd7b994,'paint')
  turned(b,origin,[[.521,-.006],[.521,.013],[.515,.026],[.506,.031],[.485,.031],
    [.476,.019],[.476,-.006]],0x28502d,'paint',n)
  annulus(b,[0,0,.032],.491,.455,.016,0x251f21,'soft',n)
  turned(b,origin,[[.468,.01],[.468,.034],[.465,.034],[.464,.053],[.46,.061],
    [.454,.061],[.453,.046],[.384,.046],[.384,.057],[.38,.057],[.376,.053],[.376,.018]],
    turnedSteel,'spun',n)
  for(let i=0;i<4;i++)b.at(origin,()=>quadrant(b),[0,0,TAU*i/4])
  turned(b,origin,[[.381,-.036],[.381,.04],[.368,.032],[.34,.009],
    [.323,.002],[.314,.002],[.311,-.003],[.311,-.029]],olive,'metal',n)
  annulus(b,[0,0,.004],.326,.313,.006,0xbab59f,'anodized',n)
  for(let i=0;i<16;i++)b.at(origin,()=>{
    b.disc([.322,0,.004],.0127,.0038,0x7c776a,'metal',12)
    b.disc([.322,0,.009],.0101,.0096,0x9b3b26,'paint',6)
    b.disc([.322,0,.014],.0067,.003,0x75291f,'paint',10)
    b.detail(()=>b.disc([.322,0,.0157],.0028,.00096,0xaba8a0,'metal',8))
    if(i%2===0){
      b.at([.363,0,.028],()=>{
        b.disc(origin,.0095,.004,0xb9b8ae,'metal',12)
        b.disc([0,0,.004],.007,.008,m.nickel,'machined',6)
      },[0,-.645,0])
    }
    // Small rectangles of hook tape receive the edge of the black hood.
    b.at([.341,.044,.014],()=>cover(b,[0,0,.002],.026,.032,.0035,
      i%3===0?0xb1ac95:0xeae3d5,'soft',.002),[0,-.535,.129])
  },[0,0,TAU*i/16+.073])
}

// The dark cloth is peeled back and fastened clear of the sightline.
// It doubles over itself on the left, with a bound edge and little
// squares of loop tape on the underside. It is supported at both ends.
function hood(b:Build){
  const charcoal=0x232326,binding=0x303034
  const cols=78,rows=22
  const curve=new CatmullRomCurve3([[.343,.013],[.329,.074],[.292,.131],[.283,.178],
    [.312,.204],[.387,.199],[.447,.149],[.479,.125],[.511,.11],[.543,.089]]
    .map(([r,z])=>new Vector3(r,z,0)))
  const cloth:Point=(u,v)=>{
    const arc=.782+u*2.57
    const fold=Math.sin(v*Math.PI)
    const a=arc+v*(.101-.208*u)+.022*fold*Math.sin(20*u+2*v)
    // The sloping creases follow tension toward the stitched inner edge.
    const pleat=.009*Math.sin(39*u-4*v)+.004*Math.sin(61*u+5*v)+.018*Math.cos(18*u+v)
    // Tucks converge at the fasteners. Pinch the face of the cloth
    // inward where it doubles back, leaving the bound edges free.
    const pinch=(c:number,w:number)=>Math.exp(-(((u-c)/w)**2))
    const tuck=.038*pinch(.251-.131*v,.031)+.051*pinch(.568+.16*v,.042)
      +.024*pinch(.554+.161*v,.017)+.026*pinch(.85+.049*v,.027)
    const p=curve.getPoint(v)
    const r=p.x+(.015*Math.sin(8*u)-.016*u)*v+(.58*pleat+.012*Math.sin(21*u)+.26*tuck)*fold
    const z=p.y+pleat*(.25*v+fold)+.017*v*Math.sin(7*u+1)-.009*v*v+.017*fold*u-tuck*fold**3
    return polar(a,r,z)
  }
  sheet(b,cols,rows,cloth,charcoal,'canvas',undefined,true)
  const hem=(steps:number,f:(t:number)=>XYZ)=>{
    const path=Array.from({length:steps+1},(_,i)=>f(i/steps))
    b.cable(path,.0038,binding,'soft',steps,6)
  }
  for(const end of [0,1]){
    hem(rows,t=>cloth(end,t))
    hem(cols,t=>cloth(t,end))
  }
  const face=facets(cloth,cols,rows)
  for(const [x,y] of [[.014,.607],[.612,.795],[.951,.582]]){
    const label=(u:number,v:number,lift:number):XYZ=>{
      const p=face(x+u*.028,y+v*.092)
      return [p[0],p[1],p[2]+lift]
    }
    sheet(b,4,4,(u,v)=>label(u,v,.0019),0xbcb9a8,'soft',undefined,true)
    b.detail(()=>sheet(b,4,4,(u,v)=>label(.09+.82*u,.083+.834*v,.0032),0xd7d6ca,'canvas',undefined,true))
  }
  // Tension straps turn down behind the hem to two pads on the liner.
  for(const u of [.116,.722]){
    const [x,y,z]=face(u,1),a=Math.atan2(y,x)
    const r=Math.hypot(x,y)
    b.at(origin,()=>{
      cover(b,[.584,0,.022],.056,.047,.009,0x393735,'soft',.005)
      const strap:Point=(s,t)=>[r-.002+(.585-r)*Math.sin(t*Math.PI*.5),
        (s-.5)*.026,z-(z-.023)*(1-Math.cos(t*Math.PI*.5))]
      sheet(b,3,10,strap,0x232427,'canvas',undefined,true)
      cover(b,[.586,0,.026],.014,.035,.004,0xa79f83,'metal',.002)
      b.detail(()=>screw(b,.599,0,.022,.0038))
    },[0,0,a])
  }
  b.detail(()=>{for(const end of [.012,.988])hem(rows,t=>cloth(end,t))})
}

// The offset instrument support leaves the aperture clear. Its dark
// knuckle, white cylindrical housing and yellow lead sit beside the
// stowed hood in ISS065-E-299370. No loose camera is fixed over the view.
function instrument(b:Build){
  const black=0x1c2023,sleeve=0xf2f0e7,tape=0x993f14,yellow=0xdcae39
  const base:XYZ=[-.393,-.154,.063]
  const axis=new Vector3(-.66,-.457,.596).normalize()
  const up=new Vector3(-.246,.924,.261).normalize()
  const elbow=new Vector3(...base).addScaledVector(axis,.189)
  const socket=new Vector3(-.012,-.049,.104).applyAxisAngle(new Vector3(0,0,1),.31).add(new Vector3(...base))
  b.at(base,()=>{
    cover(b,[0,0,.019],.145,.153,.036,0xb3b2a5,'metal',.019)
    cover(b,[0,0,.069],.118,.133,.054,m.shell,'paint',.011)
    for(const side of [-1,1]){
      screw(b,side*.059,.063,.019,.005)
      screw(b,side*.059,-.063,.019,.005)
      b.box([side*.058,.0,.047],[.007,.083,.034],0xc4c3b7,'metal',.003)
    }
    b.disc([-.012,-.049,.073],.012,.01,m.iron,'metal',10)
    b.disc([-.012,-.049,.087],.009,.022,0x907950,'machined',10)
    b.disc([-.012,-.049,.099],.005,.01,m.tungsten,'metal',12)
    b.detail(()=>{
      for(const x of [-.046,.046])for(const y of [-.054,.054])screw(b,x,y,.069,.0032)
      cover(b,[.035,-.012,.0697],.025,.049,.001,0xbcb8ae,'metal',.0015)
      for(let j=0;j<9;j++)
        b.box([.035,-.031+j*.0047,.0706],[j%2?.014:.019,.0018,.0009],m.iron,'paint')
    })
  },[0,0,.31])
  b.face(base,axis,up,()=>{
    // Collar under the pivot, then a removable cylinder with two clamp rings.
    b.disc([0,0,.099],.041,.15,0xaab9ba,'paint',24)
    b.disc([0,0,.151],.043,.018,m.iron,'machined',24)
    b.disc([0,0,.187],.047,.061,black,'anodized',24)
    b.disc([0,0,.232],.039,.036,m.nickel,'machined',24)
    b.disc([0,0,.217],.042,.006,m.silver,'machined',24)
    b.disc([0,0,.252],.041,.009,0xb3ada7,'metal',24)
    b.disc([0,0,.277],.038,.045,sleeve,'paint',24)
    b.disc([0,0,.3],.039,.005,0xd2d2c9,'paint',24)
    turned(b,[0,0,.301],[[.03,0],[.03,.089],[.029,.094],[.025,.097],[.018,.097],[.017,.094],
      [.017,0]],sleeve,'paint',24)
    b.disc([0,0,.394],.018,.004,0xc6c7c3,'paint',20)
    b.disc([0,0,.396],.012,.003,0xe3e0d7,'paint',16)
    cover(b,[0,-.027,.331],.047,.028,.058,0xd8d6c9,'paint',.005)
    b.disc([.011,-.028,.352],.0095,.045,0x969180,'machined',14)
    b.disc([.011,-.028,.375],.0086,.013,m.iron,'metal',12)
    b.detail(()=>{
      b.disc([0,0,.254],.042,.003,m.silver,'machined',24)
      b.disc([0,0,.297],.0386,.0018,0x827c68,'rubber',24)
      b.disc([0,0,.316],.0305,.002,0xbcb7ac,'metal',24)
      for(let i=0;i<6;i++){
        const a=i*TAU/6,[x,y]=polar(a,.034,0)
        b.disc([x,y,.304],.0039,.004,i%2?0x932b27:m.nickel,'metal',7)
        if(i%2)b.at(origin,()=>b.box([.0382,0,.297],[.003,.006,.014],0xa12e24,'paint'),[0,0,a])
      }
      b.rod([.0,.035,.18],[.0,.062,.18],.011,m.nickel,'machined',16)
      b.rod([.0,.062,.18],[.0,.094,.18],.016,black,'rubber',18)
      b.rod([.0,.054,.18],[.019,.078,.142],.004,m.aluminum,'machined',10)
      b.rod([.018,.077,.144],[.023,.085,.131],.0061,black,'rubber',12)
      for(const side of [-1,1]){
        b.rod([side*.034,0,.185],[side*.059,0,.185],.007,m.nickel,'machined',12)
        b.rod([side*.052,0,.185],[side*.082,0,.185],.009,black,'rubber',12)
      }
    })
  })
  const tip=new Vector3(-.393,.037,.244)
  const stem=(t:number)=>elbow.clone().lerp(tip,t).toArray()
  b.rod(stem(0),stem(1),.018,black,'anodized',16)
  for(const t of [.17,.34,.87])b.rod(stem(t),stem(t+.04),.0225,m.aluminum,'machined',16)
  b.rod(stem(-.04),stem(.17),.032,black,'anodized',18)
  b.rod(stem(.81),stem(1.03),.034,black,'polymer',18)
  b.rod(stem(.95),[-.45,.026,.295],.016,m.gun,'metal',16)
  b.rod([-.433,.03,.281],[-.454,.026,.302],.041,black,'rubber',20)
  b.detail(()=>{
    const a=new Vector3(-.454,.026,.302)
    b.face(a.toArray(),new Vector3(-.021,-.004,.021).normalize(),up,()=>{
      b.disc([0,0,.0008],.032,.004,m.gun,'polymer',24)
      b.disc([0,0,.0032],.011,.002,black,'anodized',16)
      for(let i=0;i<10;i++)b.disc(polar(TAU*i/10,.039,-.01),.0043,.018,black,'rubber',8)
    })
  })
  const exit=new Vector3().crossVectors(up,axis).normalize()
  const plug=new Vector3(...base).addScaledVector(axis,.381).addScaledVector(exit,.011)
    .addScaledVector(new Vector3().crossVectors(axis,exit),-.028).toArray()
  b.cable([plug,[-.682,-.374,.301],[-.687,-.392,.223],[-.626,-.369,.158],[-.603,-.351,.117]],
    .0039,yellow,'rubber',25,7)
  b.cable([socket.toArray(),[-.392,-.217,.192],[-.377,-.259,.177],[-.378,-.299,.088],[-.39,-.365,.046],[-.315,-.444,.029]],
    .0031,yellow,'rubber',21,7)
  const points:XYZ[]=[[-.638,-.407,.159],[-.596,-.352,.124],[-.53,-.327,.053],[-.424,-.36,.031],
    [-.297,-.461,.029],[-.132,-.506,.024],[.018,-.523,.025],[.18,-.496,.028],[.33,-.409,.031],
    [.487,-.29,.028],[.61,-.257,.059],[.68,-.272,.136]]
  const path=new CatmullRomCurve3(points.map(p=>new Vector3(...p)))
  b.cable(points,.0076,tape,'soft',58,8)
  b.cable(points.map(([x,y,z])=>[x,y+.007,z+.007]),.0036,0xdcdacc,'rubber',58,6)
  // Clamps where the loom turns onto the green seam ribs.
  for(const t of [0,1]){
    const end=path.getPointAt(t)
    const normal=new Vector3(0,0,.78).sub(end).normalize()
    b.face(end.toArray(),normal,new Vector3(0,1,0),()=>{
      cover(b,[0,0,.003],.057,.049,.044,0x575953,'rubber',.009)
      cover(b,[0,0,.008],.06,.021,.009,m.aluminum,'metal',.004)
      for(const s of [-1,1])screw(b,s*.023,0,.008,.0042)
    })
  }
  for(let i=0;i<17;i++){
    const t=(i+.32)/17
    const a=path.getPointAt(t-.003),c=path.getPointAt(t+.003)
    b.rod(a.toArray(),c.toArray(),.0101,i%3?0xd5cdb8:0x743517,'soft',9)
    if(i%3===0){
      const p=path.getPointAt(t)
      b.disc([p.x,p.y,p.z-.011],.013,.021,0xaaa087,'metal',10)
    }
  }
}

export function adapterWindow(b:Build){
  b.fitting('Nauka observation window',origin,1.3,1.3,()=>b.at(origin,()=>{
    glass(b)
    shoulder(b)
    hood(b)
    instrument(b)
    cover(b,[0,-.559,.022],.284,.045,.011,0x938974,'paint',.004)
    strip(b,0,-.559,.022,.27,.036,'ОКНО  •  МЛМ')
    for(const s of [-1,1])screw(b,s*.137,-.559,.022,.0037)
  },[0,0,Math.PI]))
}
