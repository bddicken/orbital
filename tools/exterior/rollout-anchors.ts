import {Fixture,X,Y,Z,type XYZ} from '../worksites/machine'
import {bays} from '../rollout-trays.mjs'

// Inboard end of the deployed roll-out wing, in the beam frame.
// The thin edges of the end webs and the handling eyes remain visible
// from the handrails behind the beam. Give their openings real depth.
type Edge=[number,number]
const {cos,sin,atan2,hypot,PI}=Math
const sides=[-1,1],rear=X.clone().negate()
const light=0xdbdad3,alloy=0xbdbab3,nickel=0xb3a899,steel=0x878688
const dark=0x373336,black=0x232225,gilt=0xb68b57

function web(b:Fixture,rim:Edge[],hole:Edge[],y:number,width:number,face:number,edge:number){
  const p=([x,z]:Edge,i:number):XYZ=>[x,y+i*.5*width,z]
  for(let i=0;i<rim.length;i++){
    const j=(i+1)%rim.length,a=rim[i],c=rim[j],u=hole[i],v=hole[j]
    b.quad(p(a,-1),p(c,-1),p(v,-1),p(u,-1),face,'metal')
    b.quad(p(c,1),p(a,1),p(u,1),p(v,1),face,'metal')
    b.quad(p(a,-1),p(a,1),p(c,1),p(c,-1),edge,'metal')
    b.quad(p(v,-1),p(v,1),p(u,1),p(u,-1),edge,'metal')
  }
}

function round(w:number,h:number,r:number):Edge[]{
  const points:Edge[]=[]
  for(let i=0;i<4;i++)for(let j=0;j<=4;j++){
    const theta=(i+j/4)*PI/2
    points.push([(i===1||i===2?r-w:w-r)+r*cos(theta),(i>1?r-h:h-r)+r*sin(theta)])
  }
  return points
}

// The two eyes are different. The round one opens toward the cable
// side. The other has a small rectangular socket with a raised surround
// on each face, visible in ISS069-E-018537 and ISS075-E-0262466.
function eyes(b:Fixture,s:number,detail:boolean){
  for(const side of sides){
    const top=side>0,w=top?.039:.034,h=top?.041:.038
    const depth=top?.021:.017
    b.at([-.012,s*2.25,top?.261:-.045],()=>{
      const rim=round(w,h,top?.036:.012)
      // Keep a square heel against the mounting plate.
      for(let i=10;i<20;i++)rim[i]=[(i<15?-1:1)*(w-.001),-h+(i<15?14-i:i-15)*.003]
      const hole:Edge[]=top?rim.map((_,i)=>{
        const a=(i-.5)*PI/10
        return [.017*cos(a),.017*sin(a)]
      }):round(.014,.012,.003)
      const tint=top?alloy:dark
      if(!detail){
        b.box([.006,0,-h-.004],[.087,.103,.022],nickel,'metal')
        web(b,rim,hole,0,depth,tint,top?steel:dark)
        return
      }
      b.corners([.006,0,-h+.007],.07,.084,.004)
      for(const j of sides)b.face([0,j*depth*.5,0],Y.clone().multiplyScalar(j),Z,()=>{
        if(top){
          b.turn([0,0,0],[[.022,-.001],[.022,.001],[.02,.002],[.017,.002],
            [.017,-.001]],nickel,20)
          for(let i=0;i<3;i++){
            const a=(2*i+.5)*PI/3
            b.disc([.028*cos(a),.028*sin(a),.0003],.0028,.001,black,'metal',8)
          }
        }else{
          b.at([0,0,.001],()=>web(b,round(.018,.016,.004),hole,0,.004,steel,black),[-PI/2,0,0])
          for(const k of sides)for(const l of sides)
            b.stud([.018*k,.016*l,.001],.0031,.003,nickel)
          b.disc([0,.027,.0003],.003,.001,black,'metal',8)
        }
      })
    },[top?0:PI,0,0])
  }
}

// A straight part of the linkage in the XZ plane. The ends of the
// channel reach into their mating pieces to preserve the joint at LOD.
function bar(b:Fixture,y:number,a:Edge,c:Edge,w:number,t:number,tint:number){
  const dx=c[0]-a[0],dz=c[1]-a[1]
  b.at([a[0]+dx*.5,y,a[1]+dz*.5],
    ()=>b.box([0,0,0],[hypot(dx,dz),w,t],tint,'metal'),[0,-atan2(dz,dx),0])
}

function leaves(b:Fixture,s:number,detail:boolean){
  for(const outer of [false,true]){
    const y=s*(outer?2.44:.033)
    if(!detail){
      // The ears on both ends of the beam have the same profile. The
      // centre pair shares the joint between the two folding halves.
      const rim:Edge[]=[[.044,.02],[.24,-.078],[.257,-.061],[.257,.273],[.241,.289],[.044,.194]]
      const hole:Edge[]=[[.077,.085],[.15,.045],[.157,.052],[.157,.161],[.15,.168],[.077,.13]]
      for(const j of sides)web(b,rim,hole,y+j*.022,.006,outer?alloy:dark,steel)
      b.box([.053,y,.106],[.034,.052,.178],alloy,'metal')
      bar(b,y,[.054,.028],[.24,-.066],.043,.011,nickel)
      bar(b,y,[.054,.182],[.239,.272],.043,.011,nickel)
      b.box([.248,y,.106],[.019,.043,.317],outer?steel:dark,'metal')
      for(const [x,z] of [[.232,-.015],[.173,.106],[.232,.231]])
        b.rod([x,y-.027,z],[x,y+.027,z],.021,nickel,'metal',12)
      b.box([.178,y,.106],[.025,.042,.166],black,'metal')
      if(outer)continue
      const x=s>0?.244:.209
      b.rod([x-.017,0,.268],[x+.017,0,.268],.019,nickel,'metal',16)
      b.box([x,.016*s,.258],[.03,.033,.027],steel,'metal')
      if(s>0){
        b.rod([.183,0,.268],[.267,0,.268],.009,dark,'metal',12)
        b.rod([.23,-.015,-.044],[.23,.015,-.044],.019,gilt,'metal',12)
      }
      continue
    }
    // A pair of narrow stiffeners on the exposed plate and the three
    // retaining collars. Keep the opposite faces clear at the fold.
    const front=y+.025*s
    bar(b,front,[.067,.045],[.225,-.033],.004,.009,light)
    bar(b,front,[.067,.168],[.225,.246],.004,.009,light)
    for(const [x,z] of [[.232,-.015],[.173,.106],[.232,.231]]){
      b.face([x,y+.027*s,z],Y.clone().multiplyScalar(s),Z,()=>{
        b.turn([0,0,0],[[.016,-.001],[.016,.003],[.014,.004],[0,.004]],steel,16)
        b.bolt(0,0,.004,.007)
      })
    }
    for(const z of [.036,.18])b.bolt(.057,y+s*.026,z,.005,Y.clone().multiplyScalar(s))
    if(outer)continue
    const x=s>0?.267:.183
    b.face([x,0,.268],X.clone().multiplyScalar(s),Z,()=>{
      b.disc([0,0,.001],.014,.005,light,'metal',16)
      b.bolt(0,0,.0035,.006)
    })
  }
}

// Lower half of the centre latch. The offset between the socket and
// the socket plate is measured from the paired fittings on the wing.
function latch(b:Fixture,s:number,detail:boolean){
  const y=.728*s
  if(!detail){
    b.box([-.005,y,.001],[.088,.108,.022],alloy,'metal')
    b.at([-.009,y,-.052],()=>{
      const rim=round(.038,.053,.013)
      for(let i=10;i<20;i++)rim[i][1]-=.026
      web(b,rim,round(.016,.016,.014),0,.031,nickel,steel)
    })
    b.rod([-.009,.696*s,-.107],[-.009,.747*s,-.107],.027,alloy,'metal',18)
    return
  }
  for(const j of sides){
    for(const k of sides)
      b.bolt(-.005+.035*k,y+.044*j,-.01,.004,Z.clone().negate())
    const normal=Y.clone().multiplyScalar(j)
    b.face([-.009,y+.0155*j,-.052],normal,Z,()=>{
      b.turn([0,0,0],[[.02,-.001],[.02,.001],[.018,.003],
        [.016,.003],[.016,-.001]],dark,18)
    })
    b.face([-.009,(s===j?.747:.696)*s,-.107],normal,Z,()=>{
      b.turn([0,0,0],[[.022,-.001],[.022,.002],[.02,.004],[.011,.004],
        [.01,.002],[0,.002]],steel,18)
      b.bolt(0,0,.002,.006)
    })
  }
}

function ribs(b:Fixture,s:number,detail:boolean){
  for(const a of [.108,.826,1.649,2.367]){
    const y=a*s
    if(!detail){
      b.box([.033,y,.002],[.047,.022,.019],nickel,'metal')
      b.box([.054,y,-.093],[.008,.022,.192],alloy,'metal')
      bar(b,y,[.053,-.185],[.074,-.205],.022,.009,gilt)
      b.box([.206,y,-.205],[.267,.022,.009],nickel,'metal')
      b.box([.338,y,-.197],[.009,.022,.021],alloy,'metal')
      if(a>.2&&a<2.25)continue
      bar(b,y,[.053,-.004],[.133,-.143],.007,.02,dark)
      bar(b,y,[.126,-.139],[.321,-.203],.007,.021,dark)
      bar(b,y,[.108,-.101],[.108,-.206],.007,.022,steel)
      continue
    }
    b.box([.048,y,-.095],[.006,.005,.18],steel,'metal')
    b.box([.207,y,-.21],[.226,.005,.005],steel,'metal')
    for(const j of sides){
      for(const z of [-.033,-.157])b.bolt(.05,y+.007*j,z,.0027,rear)
      for(const x of [.093,.211,.319])b.bolt(x,y+.007*j,-.2095,.0027,Z.clone().negate())
    }
  }
  for(const a of [.488,1.238]){
    const y=a*s,end=a<1?-.148:-.169
    if(!detail){
      b.box([.035,y,.003],[.04,.024,.018],nickel,'metal')
      bar(b,y,[.05,.004],[.055,end],.025,.007,nickel)
      bar(b,y,[.019,.002],[.052,end+.043],.004,.019,steel)
    }else{
      for(const j of sides)b.bolt(.035,y+.007*j,-.006,.003,Z.clone().negate())
    }
  }
}

// The four paired rolls on either side of the fold are visible
// between the six straps in ISS065-E-145092. Register them to the
// measured divisions in the back of the perforated tray.
function rolls(b:Fixture,s:number,detail:boolean){
  if(!detail){
    b.box([.165,1.237*s,-.134],[.025,2.2,.015],dark,'metal')
    b.rod([.179,.151*s,-.138],[.179,2.346*s,-.138],.006,gilt,'metal',10)
  }
  const ends:Edge[]=[[.104,-.033],[.146,-.075]]
  for(const row of [.189,.826,1.649,2.285]){
    const y=s*row
    if(!detail){
      b.box([.059,y,.025],[.038,.142,.034],steel,'metal')
      for(const [x,z] of ends)
        b.rod([x,y-.06,z],[x,y+.06,z],.0275,light,'metal',16)
      for(const j of sides){
        const v=y+.058*j
        bar(b,v,[.06,.022],[.17,-.127],.009,.04,dark)
        bar(b,v,[.059,-.097],[.158,-.129],.009,.017,alloy)
        bar(b,v,[.059,-.107],[.092,-.03],.009,.013,nickel)
      }
      continue
    }
    for(const j of sides){
      const n=Y.clone().multiplyScalar(j)
      const v=y+.058*j
      for(const [x,z] of ends){
        b.face([x,v,z],n,Z,()=>{
          b.turn([0,0,0],[[.027,-.009],[.028,-.009],[.0295,-.007],
            [.0295,-.003],[.02,-.003]],nickel,18)
          b.disc([0,0,.005],.012,.006,steel,'metal',12)
          b.bolt(0,0,.008,.005)
        })
      }
      b.bolt(.078,y+.043*j,.024,.0045,X)
      b.rod([.174,v,-.124],[.179,v,-.145],.007,nickel,'metal',10)
      bar(b,v,[.065,-.009],[.079,-.171],.007,.008,gilt)
      bar(b,v,[.077,-.168],[.145,-.205],.007,.009,steel)
    }
  }
  // Captive clips at the unloaded ends. Register the strap stops
  // directly to the six pick-up points used by the laminate.
  for(const [start,end,offset] of bays){
    const middle=(start+end)*.5
    for(const j of sides){
      const y=s*(middle+j*offset)
      if(!detail){
        b.box([.058,y,.01],[.04,.086,.018],steel,'metal')
        continue
      }
      b.box([.083,y,-.003],[.011,.066,.024],light,'metal')
      b.rod([.083,y-.036,-.011],[.083,y+.036,-.011],.006,steel,'metal',10)
      for(const k of sides)b.bolt(.078,y+.037*k,.01,.0035,X)
    }
  }
}

// The grey patches are split in three across the beam with a small
// uncoated border. The heads along each edge sit on a continuous lip.
function tiles(b:Fixture,s:number){
  b.face([-.058,0,.105],rear,Z,()=>{
    for(const j of sides){
      b.box([-1.884*s,.087*j,0],[2.185,.017,.008],alloy,'metal')
      for(let i=0;i<29;i++)b.bolt(-s*(.82+i*.076),.087*j,.004,.0037)
    }
    for(let i=0;i<4;i++){
      const x=-s*(.959+.307*i)
      b.box([x,0,0],[.302,.146,.007],light,'metal')
      for(const j of [-1,0,1])b.panel([x,j*.048,.004],[j===0?.293:.268,j===0?.029:.047,.002],
        j===0?0x787979:0x707176,.003,.00045,'metal')
      b.corners([x,0,.0035],.284,.124,.0032)
    }
    for(const y of [2.165,2.398,2.572,2.769,2.936]){
      b.turn([-s*y,0,0],[[.016,-.003],[.016,.003],[.015,.004],[.01,.004],
        [.009,.001],[0,.001]],steel,14)
      b.bolt(-s*y,0,.001,.0055)
    }
  })
}

export function anchors(b:Fixture,s:number,detail:boolean){
  eyes(b,s,detail)
  leaves(b,s,detail)
  ribs(b,s,detail)
  latch(b,s,detail)
  rolls(b,s,detail)
  if(detail)tiles(b,s)
}
