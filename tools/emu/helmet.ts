import {Vector3} from 'three'
import {Build,TAU,Y,Z,type XYZ} from '../interior/mesh'
import {O,alu,steel,thread,black,dark,oring,foam,ivory,white,teflon,
  cover,panel,edge,rivet,lerp,smoothstep} from './textile'

const {sin,cos,sqrt,PI,abs}=Math
const pearl=0xd8d5c9,resin=0xcdcabc,glass=0x241e24
const low=-.185,span=1.427

// The EVVA is a shell over a pressure bubble. All four adjoining
// surfaces reuse the same rim curve, including the padding behind it.
const half=(y:number)=>sqrt(Math.max(.0001,1-(y/(y<0?.247:.208))**2))
const top=(u:number)=>.151-.0914*(2*u-1)**2
const azimuth=(u:number)=>span*(2*u-1)
function face(theta:number,y:number,h=0):XYZ{
  const q=half(y)
  return [(q*.192+h)*sin(theta),y,(q*.211+h)*cos(theta)+.01*smoothstep(-y,.068,.176)]
}
function lip(u:number,h:number):XYZ{
  const [x,y,z]=face(azimuth(u),top(u),h*.458)
  return [x,y+h,z]
}

function glasswork(b:Build){
  panel(b,88,51,(u,v)=>face(azimuth(u),lerp(low,top(u),v)),0xcc9875,'visor')
  for(const s of [-1,1]){
    const side=(t:number,h:number,shift=0)=>{
      const y=lerp(low,top(1)+.048,t)
      return face(s*(span+shift),y,h)
    }
    panel(b,6,31,(u,v)=>side(v,.018*u,-.018+.056*u),0x36342e,'rubber')
    panel(b,5,28,(u,v)=>side(v,.016+.0095*u,.016+.11*u),resin,'paint')
    b.cable(Array.from({length:28},(_,i)=>side(i/27,.007,-.01)),.0025,alu,'metal',36)
    // The sliding edge travels around a pivot, with narrow trim against
    // the raised thermal hood and a wider white pad outside the shell.
    panel(b,6,19,(u,v)=>{
      const y=lerp(-.018,.087,v)
      return face(s*(span+.076-.134*u*v),y,.018+.005*u)
    },pearl,'paint')
  }
  const base=(u:number,h:number)=>face(azimuth(u),low,h)
  panel(b,68,3,(u,v)=>{
    const [x,y,z]=base(u,v*.013)
    return [x,y-v*.004,z]
  },0x807973,'metal')
  b.cable(Array.from({length:44},(_,i)=>base(i/43,.0045)),.0032,alu,'metal',60)
  // Felt gasket and interleaved clear, reflective and opaque shade lips.
  for(const [a,c,r,color] of [[-.002,.014,0,dark],[.013,.023,.0035,alu],
    [.022,.029,.005,0x514b47],[.028,.05,.006,white]]){
    panel(b,58,4,(u,v)=>{
      const [x,y,z]=lip(u,lerp(a,c,v))
      return [x+r*sin(azimuth(u)),y,z+r*cos(azimuth(u))]
    },color,color===alu?'metal':'paint')
  }
  b.cable(Array.from({length:44},(_,i)=>lip(i/43,.014)),.0024,resin,'paint',62)
}

function bonnet(b:Build){
  const hood=(u:number,v:number,r=0):XYZ=>{
    const y=lerp(low-.006,.2077,v)
    const t=lerp(span,TAU-span,u)
    const q=.39*cos(t*9.7+y*68)+.44*cos(t*13-y*45)+.29*sin(22*t+11*y)
    const h=r+.019+.0065*q
    return face(t,y,h)
  }
  panel(b,58,40,hood,white,'soft')
  for(const s of [0,1])edge(b,t=>hood(s,.85*t,.0005),29,.0032)
  for(const t of [.21,.687])edge(b,u=>hood(u,t,.0018),47,.0029,foam)
  edge(b,t=>hood(.5,t,.0018),36,.0033,foam)
  for(const dx of [-.196,.196])edge(b,t=>hood(.5+dx,.761*t,.0016),28,.00223,thread)
  panel(b,57,16,(u,v)=>{
    const [x,y,z]=lip(u,.038)
    const q=1-smoothstep(v,.11,1)
    return [q*x,lerp(y,.214,v),lerp(z,-.011,v)]
  },foam)
  // Wiring cover behind the brow. The folded flap is layered on the
  // envelope and clears the front visor even at its steepest tangent.
  cover(b,[0,.148,-.028],[.338,.118,.22],.04,4,.449,white,(p)=>{
    p.y-=.058*(p.x/.174)**2+.056*(p.z/.137)**2
    p.x*=1+.071*cos(29*p.z)
  },.013)
}

function disconnect(b:Build){
  b.face([0,-.204,.007],Y,Z.clone().negate(),()=>{
    const rings=[
      [.17,.017,-.008,white],[.173,.006,.002,resin],[.172,.004,.006,0x86383a],
      [.17,.009,.012,alu],[.163,.007,.019,0x4d4c47],[.159,.018,.027,pearl],
    ]
    for(const [r,d,z,color] of rings)b.disc([0,0,z],r,d,color,color===white?'soft':'metal',64)
    for(let i=0;i<26;i++){
      const a=TAU*(i+.5)/26
      const x=cos(a),y=sin(a)
      b.rod([.168*x,.168*y,.013],[.172*x,.172*y,.013],.0029,0x515050,'metal',7)
    }
  })
  // Two clips and a latch line on the metal neck disconnect.
  for(const s of [-1,1]){
    b.at([s*.105,-.204,.14],()=>{
      b.box(O,[.068,.031,.017],resin,'paint',.004)
      b.box([0,0,.01],[.047,.012,.005],0x817d74,'metal')
      b.box([.007*s,.002,.013],[.016,.009,.004],0xc8a442,'metal')
      for(const x of [-.028,.028])rivet(b,[x,.003,.01],.0036)
    },[0,s*.681,0])
  }
}

function pivot(b:Build,s:number){
  b.face([s*.197,-.032,.012],new Vector3(s,0,0),Y,()=>{
    for(const [z,d,r,c] of [[0,.04,.036,dark],[.011,.025,.039,foam],[.024,.008,.033,alu],
      [.03,.009,.031,pearl],[.039,.014,.024,resin],[.045,.009,.019,white]]){
      b.disc([0,0,z],r,d,c,c===alu?'metal':'paint',32)
    }
    b.box([-s*.012,.034,.035],[.026,.062,.015],white,'paint',.006)
    b.box([-s*.016,.062,.034],[.036,.02,.016],resin,'paint',.005)
    b.disc([-s*.016,.063,.046],.006,.014,steel,'metal')
    b.hoop([0,0,.049],.016,.0012,thread,'paint',20)
    if(s>0){
      b.at([.009,-.086,-.008],()=>{
        b.disc(O,.043,.019,thread,'paint')
        b.disc([0,0,.013],.036,.012,ivory,'paint')
        b.disc([0,0,.023],.031,.013,foam)
        b.rod([-.029,.013,.032],[.015,.03,.032],.006,oring,'rubber')
        b.rod([-.027,.014,.032],[-.043,.026,.023],.005,oring,'rubber')
        b.rod([-.015,.02,.03],[.006,.025,.03],.006,0x642b27,'rubber')
      },[-.236,0,0])
    }
  })
  // Soft skirt at the lower edge protects the slide mechanism.
  b.cable([[s*.201,-.061,.025],[s*.206,-.11,.023],[s*.173,-.138,.029],
    [s*.166,-.18,.041],[s*.14,-.194,.079]],.017,ivory,'soft',24,9)
}

function camera(b:Build,r:number,active=false){
  b.box([0,0,0],[2.66*r,2.32*r,.014],0x2a2725,'paint',.003)
  b.disc([0,0,.007],r,.011,dark,'metal')
  b.disc([0,0,.013],r*.877,.004,0x111114,'rubber')
  b.hoop([0,0,.015],r*.766,.00084,0x685339,'metal',19)
  b.sphere([0,0,.015],[r*.68,r*.68,r*.272],glass,'metal')
  b.sphere([0,0,.014],[r*.44,r*.44,r*.414],0x1c1732,'metal')
  b.sphere([.27*r,.294*r,.018],[r*.105,r*.14,.00056],0x94765d,'metal')
  if(active){
    b.disc([.996*r,-1.524*r,.008],.0033,.0064,oring,'metal')
    b.disc([.996*r,-1.524*r,.012],.0019,.002,0x6bde36,'paint')
  }
}

function lampBox(b:Build,s:number){
  b.at([s*.23,.073,.012],()=>{
    b.box(O,[.081,.168,.176],0x8c8c85,'metal',.014)
    cover(b,[0,.004,-.011],[.089,.177,.173],.015,32+s,.283,white)
    edge(b,t=>[s*.043,-.016+sin(5*t)*.001,lerp(-.09,.064,t)],10,.0015)
    b.at([0,-.012,.086],()=>{
      b.box(O,[.08,.116,.017],alu,'metal',.005)
      b.box([0,0,.009],[.075,.112,.008],oring,'rubber',.003)
      b.box([0,0,.012],[.072,.108,.007],0xc4c3b9,'metal',.003)
      b.box([0,0,.016],[.058,.088,.002],0xb0aca1,'metal',.001)
      for(const y of [-.047,.047])for(const x of [-.03,.03]){
        rivet(b,[x,y,.015],.00365)
        rivet(b,[x*.757,y*.794,.017],.00281)
      }
      for(const v of [-1,1]){
        b.at([0,.021*v,.018],()=>{
          b.disc(O,.0179,.004,dark,'metal')
          b.hoop([0,0,.002],.0164,.0013,alu,'metal',24)
          b.disc([0,0,.0024],.0155,.003,0x989791,'metal')
          b.hoop([0,0,.003],.0125,.002,white,'metal',24)
          b.disc([0,0,.004],.011,.003,0x7e7974,'metal')
          b.disc([0,0,.0054],.0063,.003,0xfff0b7,'paint')
          b.sphere([0,0,.004],[.0152,.0152,.0042],v>0?0xdbe5e0:0xfcf0c7,'lamp')
        })
      }
    })
    const larger=s<0
    b.at([0,.071,.08],()=>{
      b.box(O,[.076,larger?.057:.047,.044],steel,'metal',.009)
      b.box([0,0,.021],[.069,larger?.051:.041,.011],alu,'metal',.004)
      for(const x of [-.028,.028])rivet(b,[x,-.014,.026],.0031)
      b.at([0,.004,.026],()=>camera(b,larger?.016:.0118,larger))
    })
    if(larger){
      b.at([-.013,-.095,.068],()=>{
        b.box(O,[.059,.048,.083],0x797974,'metal',.004)
        b.disc([0,0,.044],.015,.012,0xb3b1a3,'metal')
        for(const y of [-.017,.017])for(const x of [-.022,.022])rivet(b,[x,y,.042],.0037)
      })
    }
    b.box([0,-.094,-.05],[.066,.028,.065],alu,'metal',.006)
    // Cloth strain relief around the lamp power cable and mounting plate.
    b.cable([[s*.023,-.079,-.047],[s*.033,-.116,-.08],[s*.017,-.14,-.138],
      [s*.027,-.166,-.204]],.0092,teflon,'soft',17,7)
    b.box([-s*.032,.004,.019],[.044,.116,.136],resin,'paint',.01)
    cover(b,[s*.021,-.002,-.151],[.079,.143,.11],.014,49+s,.31,white)
    for(const j of [-1,1]){
      edge(b,t=>[s*.059,.065*j+.0021*cos(t*10),-.149+(t-.5)*.098],11,.00177)
    }
    b.cable([[0,.072,-.028],[-.023*s,.083,-.091],[-.043*s,.085,-.158],
      [-.068*s,.051,-.191]],.014,ivory,'soft',19,7)
  },[.141,s*.077,s*.106])
}

function brow(b:Build){
  // Curved camera bracket below a lapped, stitched cover. Its lower
  // edge sweeps over the separate eyeshades on both sides.
  const profile=(u:number,v:number,offset:number):XYZ=>{
    const x=2*u-1,k=abs(x),rim=smoothstep(k,.66,1)
    const lower=.178-.066*x*x-.016*rim
    const upper=.215-.014*rim-.01*rim*smoothstep(x,.461,.737)
    return [.163*x,lerp(lower,upper,v),.177+offset-.052*x*x]
  }
  panel(b,43,6,(u,v)=>profile(u,v,0),pearl,'paint')
  for(const s of [0,1]){
    panel(b,44,5,(u,v)=>profile(u,s,-.055*v),s?ivory:oring,s?'soft':'paint')
    panel(b,6,10,(u,v)=>profile(s,v,-.066*u),alu,'metal')
    edge(b,t=>profile(t,s,.00016),38,.00172,s?thread:resin)
    edge(b,t=>profile(s,t,.0008),9,.00219,thread)
  }
  const flap=(u:number,v:number):XYZ=>{
    const [x,y,z]=profile(u,1,0),d=smoothstep(v,.374,1)
    const k=abs(2*u-1)
    return [x*(1-.081*v),y-.076*d+.009*sin(PI*v)+.00274*sin(u*19+v*3)*v
      +.00171*v*sin(34*v+17*u)-.036*smoothstep(k,.61,1)*v,lerp(z,-.155,v)]
  }
  panel(b,38,29,flap,white)
  for(const s of [0,1]){
    panel(b,4,34,(u,v)=>{
      const [x,y,z]=flap(s,v)
      return [x,y-lerp(.028,.061,v)*u,z]
    },ivory)
    edge(b,t=>flap(s,t),25,.00267,thread)
    edge(b,t=>flap(s?.897:.103,t),26,.00152,foam)
  }
  edge(b,t=>flap(t,.671),30,.00257,thread)
  panel(b,33,14,(u,v)=>{
    const [x,y,z]=flap(u,1)
    return [x*(1-.27*v),y-.102*v,z+.034*v]
  },foam)
  for(const s of [0,1]){
    panel(b,17,8,(u,v)=>{
      const [x,y,z]=flap(s,u)
      return [x*.998,y-.099*v-.007,z-.017*v]
    },white)
  }
  b.at([.143,.154,.14],()=>camera(b,.0121),[.018,.433,0])
  b.at([-.131,.163,.144],()=>{
    b.box(O,[.031,.031,.014],foam,'paint',.004)
    b.box([0,0,.007],[.025,.024,.009],pearl,'paint',.004)
  },[0,-.47,.28])
  b.disc([-.101,.18,.158],.006,.009,dark,'metal')
  b.disc([-.101,.18,.163],.004,.005,black,'rubber')
}

export function helmet(b:Build){
  b.at([0,1.578,-.046],()=>{
    glasswork(b)
    bonnet(b)
    disconnect(b)
    for(const side of [-1,1]){
      pivot(b,side)
      lampBox(b,side)
    }
    brow(b)
  },[0,PI,0])
}
