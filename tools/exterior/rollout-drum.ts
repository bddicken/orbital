import {Fixture,Z,X,type XYZ} from '../worksites/machine'
import {releaseMark} from './graphics'

// Drum ends in the deployed iROSA frame. The drive pin, spring arm
// and two pairs of rollers follow the IGOAL linkage. ISS069-E-018597
// shows the open webs, ribbed wheels, straps and projecting release.
const {atan2,cos,sin,hypot,PI}=Math
const sides=[-1,1]
const light=0xd2d0c9,nickel=0xb8ad98,steel=0x958d80,dark=0x393637
const brass=0xba986e,black=0x25262a
const tube=2.7082,pin=-.20065,offset=.37565
const reach=hypot(pin,offset)
const seats=[[-.034,.053],[-.414,.041]]

// The two arms are handed. In this frame Z is out along the drum
// axis, with the centre of the bearing on the origin in XY.
function crank(b:Fixture,s:number,detail:boolean){
  const angle=atan2(s*offset,pin)
  const level=(x:number)=>3.014+.010*x/reach
  if(!detail){
    // An open web runs between the polished face and the inner rail.
    // Terminate the ribs in the rails, just below their exposed faces.
    b.at([0,0,0],()=>{
      const rib=(a:number,p:number,c:number,q:number,w:number,h:number,color:number)=>{
        const length=hypot(c-a,q-p)
        b.at([.5*(a+c),0,.5*(p+q)],()=>b.box([0,0,0],[length,w,h],color,'metal'),
          [0,-atan2(q-p,c-a),0])
      }
      const end=reach-.0185
      for(const side of sides)
        rib(0,level(0)+side*.013,end,level(end)+side*.013,.044,.004,side>0?light:dark)
      const station=(i:number)=>.02+(end-.045)*i/10
      const joint=(i:number)=>level(station(i))+(i%2?-.0125:.0125)
      for(let i=0;i<10;i++)rib(station(i),joint(i),station(i+1),joint(i+1),.043,.0032,dark)
      b.disc([0,0,level(0)-.006],.023,.036,dark,'metal',20)
      b.disc([0,0,level(0)+.013],.023,.005,light,'metal',20)
      b.turn([reach,0,level(reach)],[[.020,-.016],[.0295,-.016],[.0295,.016],
        [.018,.016],[.018,-.016]],dark,20)
    },[0,0,angle])
    b.turn([pin,s*offset,0],[[0,tube-.043],[.0207,tube-.043],[.0207,3.017],
      [.018,3.017],[.018,2.992],[0,2.992]],brass,20)
    return
  }
  for(let i=0;i<8;i++){
    const t=angle+i*PI/4
    const x=.016*cos(t),y=.016*sin(t)
    if(i%2)b.bolt(x,y,level(0)+.0155,.0029)
    else b.disc([x,y,level(0)+.0156],.0017,.0007,black,'metal',9)
  }
  b.disc([0,0,level(0)+.0156],.0036,.0007,black,'metal',12)
  b.turn([pin,s*offset,3.039],[[.0228,-.002],[.0228,.002],[.0218,.003],
    [.017,.003],[.017,-.025]],nickel,24)
  b.turn([pin,s*offset,3.039],[[.0171,-.024],[.009,-.03],[0,-.03]],0x735539,24)
  // Pull pin and retaining collar on the outside of the arm.
  b.at([0,0,0],()=>{
    const x=reach*.44
    b.disc([x,0,level(x)],.016,.026,dark,'metal',14)
    b.turn([x,0,level(x)+.015],[[.0105,-.002],[.0105,.006],[.008,.006],
      [.008,.019],[.007,.02],[.007,.023],[.008,.023],[.008,.035],
      [.006,.036],[.004,.036],[.004,.030],[0,.030]],light,16)
    // The single rear link sits to the left of R1 and right of R2
    // when facing the two stowed tips in KSC-20260811-PH-RCR01_0187.
    const mark=reach*.55
    b.at([mark,0,level(mark)+.01555],()=>{
      b.decal([0,0,0],.0186,.0186,releaseMark(s>0?1:2))
    },[0,-atan2(.01,reach),-PI/2])
  },[0,0,angle])
}

// A short bar of the planar linkage. Y is the distance from the axis
// on the back of the tube. All the pivots run parallel to the pin.
function link(b:Fixture,s:number,x:number,y:number,u:number,v:number,z:number,w:number,t:number,color:number){
  b.at([(x+u)*.5,s*(y+v)*.5,z],()=>b.box([0,0,0],[hypot(u-x,v-y),w,t],color,'metal'),
    [0,0,s*atan2(v-y,u-x)])
}

function roller(b:Fixture,s:number,i:number,detail:boolean){
  const [x,half]=seats[i]
  // Seat the *inside* edge on the actual open tube. The two pairs
  // have different spacings so their shafts sit at different depths.
  const y=.2223+Math.sqrt(.0896**2-(half-.007)**2)+.0375
  if(!detail)b.disc([x,s*y,0],.0055,half*2+.017,steel,'metal',10)
  for(const j of sides){
    const z=j*(i?.023:.032)
    if(!detail){
      b.disc([x,s*y,j*half],.0385,.014,steel,'metal',20)
      if(i){
        link(b,s,x,y,pin-.006,offset,z,.024,.007,nickel)
        link(b,s,pin-.097,offset-.015,pin,offset,j*.026,.029,.014,steel)
      }else{
        link(b,s,x,y,-.182,.345,z,.012,.008,light)
        link(b,s,-.182,.345,pin,offset,z,.026,.006,nickel)
        link(b,s,-.182,.345,-.154,.402,z,.011,.005,steel)
        link(b,s,-.154,.402,pin,offset,z,.023,.007,nickel)
        link(b,s,-.154,.402,.020,.368,z,.012,.008,light)
        link(b,s,.020,.368,x,y,z,.012,.008,light)
      }
      b.disc([x,s*y,z],.010,.010,nickel,'metal',12)
      continue
    }
    // A shallow recess with three pressed stiffeners and a bright lip.
    b.at([x,s*y,j*half],()=>{
      b.turn([0,0,0],[[.038,-.001],[.038,.008],[.0365,.009],
        [.0355,.009],[.0355,.0069]],nickel,24)
      b.disc([0,0,.008],.007,.004,light,'metal',14)
      b.bolt(0,0,.01,.0046)
      for(let k=0;k<3;k++)b.at([0,0,0],()=>{
        b.box([.021,0,.0077],[.030,.0014,.0021],light,'metal')
      },[0,0,.1+2*PI*k/3])
    },[j===1?0:PI,0,0])
    if(i)continue
    for(const [x,y,u,v] of [[-.182,.345,-.034,.336],[-.154,.402,.02,.368]]){
      for(const k of [0,.22,.45,.67,1]){
        const a=x+(u-x)*k,c=y+(v-y)*k
        if(k===0||k===1)b.disc([a,s*c,z],.008,.010,nickel,'metal',12)
        if(k!==1||x!==-.182)b.bolt(a,s*c,z+j*(k===0||k===1?.005:.004),
          k===0||k===1?.0041:.0022,Z.clone().multiplyScalar(j))
      }
    }
  }
}

function follower(b:Fixture,s:number,detail:boolean){
  for(const j of sides){
    if(!detail)b.disc([pin,s*offset,j*.0315],.028,.011,nickel,'metal',18)
    else b.at([pin,s*offset,j*.037],()=>{
      b.turn([0,0,0],[[.025,-.002],[.025,.003],[.024,.004],[.0202,.004]],light,20)
      if(j<0)b.bolt(0,0,.006,.008)
    },[j===1?0:PI,0,0])
  }
  for(const i of [0,1])roller(b,s,i,detail)
  // Articulated black band between the two cross pins. Keep a narrow
  // relieved line across every pad instead of using a solid disc.
  const point=(t:number,z:number,h:number):XYZ=>[
    -.154+.174*t,s*(.402-.034*t+(.148+4*h)*t*(1-t)+h),z,
  ]
  if(!detail){
    for(const [x,y] of [[-.154,.402],[.02,.368]])b.disc([x,s*y,0],.007,.068,nickel,'metal',12)
    for(let i=0;i<12;i++){
      const a=i/12,c=(i+1)/12
      b.quad(point(a,-.024,0),point(c,-.024,0),point(c,.024,0),point(a,.024,0),dark,'metal')
    }
  }else for(let i=0;i<12;i++)for(let j=0;j<2;j++){
    const a=(i+.025)/12,c=(i+.975)/12,z=(j-1)*.024+.0004,v=z+.0232
    const color=i%3===0?0x464449:0x525055
    b.quad(point(a,z,.0016),point(c,z,.0016),point(c,v,.0016),point(a,v,.0016),color,'metal')
    b.quad(point(a,z,.0016),point(c,z,.0016),point(c,z,0),point(a,z,0),dark,'metal')
    b.quad(point(a,v,0),point(c,v,0),point(c,v,.0016),point(a,v,.0016),dark,'metal')
  }
}

// The grooves in the face of each end cap are tangent to the centre
// boss. The four curved panels stop inside the narrow dark outer lip.
function cap(b:Fixture,s:number){
  b.turn([0,0,0],[[.128,2.988],[.128,2.992],[.126,2.993],[.041,2.993],[.041,2.99]],
    0xb89e72,48)
  b.turn([0,0,0],[[.037,2.996],[.037,2.998],[.035,2.999],[.027,2.999]],light,36)
  const angle=atan2(s*offset,pin)
  const point=(r:number,f:number,h:number):XYZ=>{
    const t=angle+s*(-.29+Math.asin(.026/r)-Math.asin(.026/.125))+f*PI/2
    return [r*cos(t),r*sin(t),h]
  }
  for(let i=0;i<4;i++){
    const edge=(outer:boolean,t:number,h:number)=>point(outer?.125:.045,
      i+(outer?.012+.976*t:.032+.936*t),h)
    const top=2.9945,back=2.9925
    for(let j=0;j<12;j++){
      const t=j/12,v=(j+1)/12
      b.quad(edge(false,t,top),edge(true,t,top),edge(true,v,top),edge(false,v,top),nickel,'metal')
      for(const rim of [true,false]){
        const a=rim?t:v,c=rim?v:t
        b.quad(edge(rim,a,back),edge(rim,c,back),edge(rim,c,top),edge(rim,a,top),steel,'metal')
      }
    }
    for(const t of [0,1]){
      b.quad(edge(false,t,back),edge(true,t,back),edge(true,t,top),edge(false,t,top),steel,'metal')
      for(const r of [.052,.119]){
        const a=r>.1?.038:.082
        const p=point(r,i+(t===0?a:1-a),top)
        // Skip the access sector directly beneath the arm.
        if(p[0]*pin+p[1]*offset*s>0&&Math.abs(p[1]*pin-p[0]*offset*s)<reach*.024)continue
        b.bolt(...p,.0022)
      }
    }
  }
}

// Two offset leaves unfold against one another. The projecting hinge
// axis is parallel to the long booms, 273 mm above the drum centres.
function bridge(b:Fixture,detail:boolean){
  for(const s of sides){
    const rail=(x:number,z:number,u:number,v:number,y:number,w:number,d:number,tint:number)=>{
      b.at([s*(x+u)*.5,y,(z+v)*.5],()=>{
        b.box([0,0,0],[hypot(u-x,v-z),d,w],tint,'metal')
      },[0,-atan2(v-z,s*(u-x)),0])
    }
    const hinge=(profile:[number,number][],tint:number,n=18)=>{
      b.at([0,0,.2728],()=>b.turn([0,0,0],profile,tint,n),[0,s*PI*.5,0])
    }
    if(!detail){
      for(const j of sides){
        const y=.011*j
        // Broad shoes seat inside the recessed ends of both drums.
        b.box([s*.059,y,.044],[.119,.016,.118],nickel,'metal')
        rail(.100,.081,j===1?.073:.055,.272,y,.022,.015,steel)
        rail(.013,.1,.043,.264,y,.017,.014,light)
        rail(.01,.102,.11,.102,y,.018,.014,brass)
        rail(.040,.253,j===1?.078:.061,.253,y,.019,.016,nickel)
      }
      b.rod([s*.116,0,.061],[s*.116,0,.253],.007,steel,'metal',10)
      rail(.08,.206,.116,.235,.008,.016,.013,nickel)
      b.box([s*.116,0,.231],[.022,.03,.013],nickel,'metal')
      hinge([[0,.034],[.0195,.034],[.0195,.042],[.017,.042],[.017,.068],
        [.0195,.068],[.0195,.076],[0,.076]],steel)
    }else{
      for(const j of sides){
        const y=.011*j
        // Crossed webs taper toward the pair of knuckles.
        rail(.019,.112,j===1?.071:.055,.245,y,.004,.005,light)
        rail(.098,.106,.041,.246,y,.004,.004,brass)
        rail(.038,.206,.078,.206,y,.006,.009,nickel)
      }
      hinge([[.018,.075],[.018,.078],[.016,.079],[.008,.079],
        [.008,.083],[.006,.084],[0,.084]],light,24)
      hinge([[.017,.048],[.0178,.049],[.0178,.06],[.017,.061]],dark,24)
      b.bolt(s*.084,0,.2728,.0048,X.clone().multiplyScalar(s))
      b.turn([s*.116,0,.245],[[.009,0],[.009,.009],[.008,.011],[0,.011]],light,12)
      b.bolt(s*.116,0,.256,.0048)
    }
  }
}

function linkage(detail:boolean){
  const b=new Fixture(0)
  for(const s of sides)b.at([0,0,0],()=>{
    crank(b,s,detail)
    if(detail)cap(b,s)
    b.at([0,0,tube],()=>follower(b,s,detail))
  },[-s*PI*.5,0,0])
  bridge(b,detail)
  return b
}
export const drumArms=()=>linkage(false)
export const drumFittings=()=>linkage(true)
