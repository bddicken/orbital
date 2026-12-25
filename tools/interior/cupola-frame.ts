import {Vector3} from 'three'
import {Build,TAU,type Paint,type XYZ} from './mesh'
import {label} from './atlas'
import {around,pane,plate,ringGlass,round,sideFrame,sideGlass} from '../cupola-geometry'
import {cos30,domeGlass,domeStep,pinPhase} from '../../src/station/cupola'

const black=0x13161a,dark=0x222428,oxide=0x393b3f,silver=0xb1b5b9,
  pewter=0x7e8081,blue=0x11649b,hose=0x479cba,tape=0xe3ded3,amber=0xc36212
const tau=TAU
const half=Math.PI*.5
const sides=[-1,1]
const seals=0x9f4023
const pos=(r:number,a:number,z:number):XYZ=>[r*Math.cos(a),r*Math.sin(a),z]

// A turned head, a washer and a recessed drive. Omit the hidden end
// faces and use eight sides for the small parts below the trim surface.
function fastener(b:Build,p:XYZ,r:number,finish:Paint){
  const [x,y,z]=p
  b.disc([x,y,z],r,.0025,finish,'metal',9)
  b.disc([x,y,z-.002],r*.68,.003,silver,'metal',8)
  b.disc([x,y,z-.00355],r*.349,.00054,0x303237,'metal',6)
}
function tag(b:Build,at:XYZ,text:string,angle=0,w=.048,h=.011){
  b.at(at,()=>b.decal([0,0,0],w,h,label(text,'#e1e4df','#1f2427',Math.round(31*w/h),32)),[0,Math.PI,angle])
}
function amberTab(b:Build,x:number,y:number,z:number,angle=0){
  b.at([x,y,z],()=>{
    b.box([0,.002,0],[.012,.041,.0011],amber,'paint')
    b.box([0,-.009,-.0008],[.0184,.014,.001],0xea9225,'paint')
    b.disc([0,-.009,-.002],.0038,.0016,0x8b430f,'metal',10)
    b.box([0,.009,-.001],[.002,.014,.0006],0xfaac33)
  },[0,0,angle])
}

function trap(b:Build,i:number){
  const gl=sideGlass,lo=domeGlass.tangent-domeGlass.sideHeight*.5,hi=domeGlass.tangent+domeGlass.sideHeight*.5
  // Matte black trim and the silicone bedding just beyond the scratch pane.
  b.strip(pane(gl+.006,.0004),pane(gl+.017,.0004),seals,'rubber')
  b.strip(pane(gl+.006,.0003),pane(gl+.007,.0003),0xe16c37,'rubber')
  b.strip(pane(gl-.0025,.033),pane(gl-.0022,.034),0x686c71,'metal')
  around(pane(gl-.0024,.0277),.0408,(x,y,z,a,k)=>{
    if((k+2)%7===0)b.at([x,y,z-.0013],()=>b.box([0,0,0],[.020,.014,.003],pewter,'metal',.0014),[0,0,a])
    fastener(b,[x,y,z-((k+2)%7===0?.003:0)],.0062,(k+2)%7===0?dark:pewter)
    if(k%3===0&&Math.abs(x)>.078){
      const dx=.012*Math.cos(a),dy=.012*Math.sin(a)
      tag(b,[x+dx,y+dy,z-.0008],String(k+1),-a,.0068,.0069)
    }
  })
  tag(b,[0,hi+.025,gl-.0038],'CUP1 W'+(i+1),0,.058,.014)
  tag(b,[-.158,lo-.056,plate-.001],'Lwr Pnl '+(i+1))
  amberTab(b,0,hi-.004,gl-.008)
  amberTab(b,0,lo+.004,gl-.008,Math.PI)
  for(const s of sides){
    b.box([s*.224,lo-.057,plate-.002],[.028,.021,.006],s>0?oxide:0x615e57,'soft',.002)
    b.box([s*.146,lo-.061,plate-.003],[.073,.014,.008],black,'paint')
    tag(b,[s*.146,lo-.061,plate-.0078],(s>0?'L':'R')+' Lwr Pnl '+(i+1),0,.061,.0102)
    b.box([s*.115,lo-.118,plate-.012],[.11,.028,.018],dark,'metal',.003)
    for(const j of sides)fastener(b,[s*.115+j*.044,lo-.118,plate-.021],.005,pewter)
    if(i!==3&&i!==4){
      b.box([s*.287,lo-.029,gl-.004],[.036,.025,.007],oxide,'metal',.0029)
      b.disc([s*.287,lo-.029,gl-.014],.009,.019,pewter)
      b.disc([s*.287,lo-.029,gl-.025],.007,.004,0x494a4b)
    }
  }
  // The frame's service fitting and the braided electrical line alongside
  // the lower retaining screws. The barrel sits off the optical surface.
  const s=-1
  b.at([s*.23,lo-.025,gl-.01],()=>{
    b.box([0,0,0],[.044,.03,.02],pewter,'metal',.004)
    b.disc([0,0,-.018],.016,.022,silver,'metal',8)
    b.disc([0,0,-.032],.011,.019,pewter)
    b.hoop([0,0,-.04],.01,.0016,silver,'metal',18)
    b.cable([[0,0,-.04],[0,-.023,-.061],[s*.021,-.039,-.062],[s*.046,-.04,-.062]],.009,pewter,'metal',8,8)
    b.rod([s*.035,-.04,-.062],[s*.052,-.04,-.062],.011,silver,'metal',10)
    b.cable([[s*.048,-.04,-.062],[s*.088,-.047,-.064],[s*.115,-.061,-.072],
      [s*.122,-.093,-.063],[s*.103,-.139,-.04],[s*.099,-.15,.006]],.0068,hose,'rubber',19)
    b.rod([s*.069,-.044,-.062],[s*.093,-.049,-.065],.0076,tape,'soft',9)
    b.disc([s*.099,-.15,.028],.016,.024,black,'rubber',14)
    b.disc([s*.099,-.15,.015],.012,.012,silver,'metal',8)
    b.disc([s*.099,-.15,.006],.009,.012,pewter,'metal',12)
    b.at([s*.122,-.093,-.064],()=>{
      b.box([0,0,0],[.043,.026,.003],tape,'soft')
      tag(b,[0,0,-.002],'W'+(i+1)+' J2',0,.029,.011)
    },[.4,0,s*.22])
  })
}

const slope=new Vector3(-.5/cos30,0,cos30).normalize()
const inward=new Vector3(-slope.z,0,slope.x)
function spar(b:Build,i:number){
  b.face([plate,0,plate/2],inward,slope,()=>{
    // A short blue grip fits between the two adjacent trapezoidal panes.
    b.box([0,-.018,.006],[.044,.42,.016],dark,'metal',.005)
    b.box([0,-.015,.015],[.031,.391,.004],black,'paint')
    for(const s of sides){
      const y=-.018+.141*s
      b.box([0,y,.026],[.042,.048,.022],pewter,'metal',.004)
      b.disc([0,y,.041],.017,.028,silver,'metal',10)
      b.disc([0,y,.056],.013,.014,pewter,'metal',14)
      b.sphere([0,y,.059],[.015,.015,.014],silver,'metal')
      b.rod([0,y,.059],[0,y-.026*s,.059],.015,silver,'metal',12)
      b.rod([0,y-.021*s,.059],[0,y-.025*s,.059],.0155,pewter,'metal',12)
      for(const t of sides)b.disc([0,y+.019*t,.038],.0033,.005,black,'metal',6)
      b.disc([0,y+.042*s,.0195],.006,.006,pewter,'metal',8)
    }
    b.rod([0,-.136,.059],[0,.1,.059],.0138,blue,'metal',20)
    if(i===1||i===4){
      b.rod([0,-.113,.059],[0,-.092,.059],.0144,0x1b2026,'soft',18)
      b.box([.012,-.105,.064],[.019,.025,.013],black,'rubber',.0027)
    }
    b.decal([0,.197,.0177],.038,.012,label('HR'+(i+1),'#e4e3df','#252727',88,30))
    b.box([0,-.274,.01],[.062,.071,.028],oxide,'metal',.006)
    b.disc([0,-.274,.027],.021,.02,black,'metal',18)
    b.disc([0,-.274,.038],.016,.007,pewter,'metal',10)
    b.disc([0,-.274,.042],.009,.004,dark,'metal',12)
  })
}

function ring(b:Build){
  const z=ringGlass
  // Orange polymer spacers interrupted by black packing blocks in the
  // air gap. Reflection in the pane is handled by the renderer.
  const sleeve=(r:number,from:number,to:number,color:Paint)=>
    b.strip(round(r,z+from),round(r,z+to),color,'rubber')
  sleeve(.35285,.026,.005,seals)
  sleeve(.35281,.008,.005,0xe67840)
  sleeve(.35278,.031,.026,0x29272a)
  sleeve(.35282,.052,.031,0x414851)
  for(let j=0;j<96;j++)b.at([0,0,0],()=>{
    b.box([.353,0,z+.041],[.0027,.006,.018],black,'paint')
  },[0,0,j*tau/96])
  const r=.3826
  for(let i=0;i<56;i++){
    const a=i*tau/56+.015
    const bracket=i%4===0
    if(bracket)b.at(pos(r,a,z-.003),()=>{
      b.box([0,0,0],[.017,.025,.0035],0x868580,'metal',.0013)
    },[0,0,a])
    fastener(b,pos(r,a,z-(bracket?.0055:.0024)),.0064,bracket?oxide:pewter)
    if(i%2===0)tag(b,pos(r,a+.05,z-.0028),String(i+1),-a-half,.007,.006)
    if(i%14===0)amberTab(b,...pos(.35,a+.049,z-.007),a-half)
  }
  tag(b,pos(.381,Math.PI*1.5,z-.007),'CUP1  W7',0,.056,.013)
  for(const j of [0,1,3,4,5])b.at([0,0,0],()=>{
    b.disc([.419,0,z],.017,.04,oxide)
    b.disc([.419,0,z-.021],.0143,.009,silver,'metal',12)
    b.disc([.419,0,z-.032],.0108,.013,pewter)
    b.disc([.419,0,z-.039],.0083,.002,dark)
    b.disc([.419,0,z-.041],.005,.003,silver,'metal',6)
    if(j%2===0)b.cable([[.414,0,z-.043],[.428,.018,z-.052],[.41,.044,z-.042],
      [.396,.034,z-.024],[.417,0,z-.028]],.00153,0x136ca8,'rubber',18,5)
  },[0,0,(j+.5)*domeStep])
  // A pressure sensing hose on the opposite side from the W7 drive.
  b.at([0,0,0],()=>{
    b.box([.38,0,.421],[.023,.052,.01],pewter,'metal',.004)
    b.disc([.383,0,.4],.014,.036,silver,'metal',12)
    b.cable([[.383,0,.39],[.383,0,.374],[.386,.015,.363],[.39,.036,.363]],.009,
      silver,'metal',9,10)
    b.rod([.39,.03,.363],[.391,.049,.363],.011,pewter)
    b.cable([[.39,.04,.363],[.422,.056,.353],[.466,.039,.341],
      [.489,.022,.321],[.528,.01,.286]],.0066,hose,'rubber',20)
    b.rod([.4,.05,.36],[.42,.056,.353],.0075,tape,'soft',8)
    b.at([.45,.045,.341],()=>{
      b.box([0,0,0],[.049,.031,.003],0xe09b9a,'soft')
      b.at([0,0,-.002],()=>b.decal([0,0,0],.048,.029,label('P7  J1','#efa6a1','#422d2b',88,38)),[0,Math.PI,0])
    },[-.21,.62,-.37])
  },[0,0,pinPhase+Math.PI])
}

export function cupolaFrame(b:Build){
  ring(b)
  for(let i=0;i<6;i++){
    b.at([0,0,0],()=>sideFrame(b,()=>trap(b,i)),[0,0,i*domeStep])
    b.at([0,0,0],()=>spar(b,i),[0,0,(i+.5)*domeStep])
  }
}
