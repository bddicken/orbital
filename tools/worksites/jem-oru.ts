// Robot-replaceable units on the zenith deck of Kibo's exposed facility.
import {readFileSync} from 'node:fs'
import {Matrix4,Vector3} from 'three'
import {handleSeats,units} from '../exterior/jem-equipment'
import {Blanket} from './blanket'
import {Fixture,Worksite,V,Z,tau,aluminum,brass,charcoal,seal,silver,steel,type XYZ} from './machine'

const both=[-1,1],light=0xdddcd6
const origin:XYZ=[0,0,0]
const radial=(r:number,a:number,z:number):XYZ=>[Math.cos(a)*r,Math.sin(a)*r,z]

// Three tapering openings around the guide. At the crown a narrow
// bridge links the two cheeks, leaving the area underneath open.
function guard(b:Fixture){
  const ring=0xd7ded4
  for(let k=0;k<3;k++){
    const a=-tau/4+k*tau/3
    // [height, inner radius, outer radius, half opening angle]
    const sections=[[.019,.056,.066,.283],[.031,.056,.066,.285],
      [.045,.056,.066,.212],[.055,.057,.065,.172],[.058,.058,.064,.156]]
    const at=([z,r,R,w]:number[],u:number,out:boolean)=>radial(out?R:r,a+w+(tau/3-2*w)*u,z)
    // Let light roll across the turned surfaces. Leave a sharp change
    // of normal where a milled opening cuts into the cylindrical wall.
    const n=16
    function walls(rows:number[][],start:number,steps:number){
      const arc=(outer:boolean)=>rows.map(row=>Array.from({length:steps+1},(_,i)=>
        at(row,(start+(outer?i:steps-i))/n,outer)))
      b.lining(arc(true),ring,'metal',{open:true,vertexLit:true})
      b.lining(arc(false),silver,'machined',{open:true,vertexLit:true})
    }
    walls(sections.slice(0,3),0,n)
    for(const i of [0,n-3])walls(sections.slice(2),i,3)
    for(let j=1;j<sections.length;j++){
      const p=sections[j-1],q=sections[j]
      for(let i=0;i<n;i++){
        const x=i/n,y=(i+1)/n
        // Above the shoulder only narrow arms continue to the bridge.
        if(j>2&&i>=3&&i<n-3)continue
        if(j===2&&i>=3&&i<n-3)
          b.quad(at(q,x,true),at(q,y,true),at(q,y,false),at(q,x,false),aluminum,'machined')
        if(j===4)
          b.quad(at(q,x,true),at(q,y,true),at(q,y,false),at(q,x,false),aluminum,'machined')
      }
      for(const u of j>2?[0,3/n,1-3/n,1]:[0,1]){
        const left=u===0||u===1-3/n
        b.quad(at(p,u,!left),at(p,u,left),at(q,u,left),at(q,u,!left),steel,'machined')
      }
    }
    const edge=(row:number,u:number,out:boolean)=>{
      const [z,r,R,w]=sections[row]
      return radial(out?R:r,a+w*u,z)
    }
    for(let i=-4;i<4;i++){
      const x=i/4,y=(i+1)/4
      b.quad(edge(3,x,true),edge(3,y,true),edge(4,y,true),edge(4,x,true),ring,'metal')
      b.quad(edge(3,y,false),edge(3,x,false),edge(4,x,false),edge(4,y,false),steel,'machined')
      b.quad(edge(4,x,true),edge(4,y,true),edge(4,y,false),edge(4,x,false),aluminum,'machined')
      b.quad(edge(3,y,true),edge(3,x,true),edge(3,x,false),edge(3,y,false),steel,'machined')
    }
  }
}

// The inclined faces of the three guides slope down towards the centre
// pin. Separate the guide petals at the same azimuths as the windows.
function guides(b:Fixture){
  const profile=[[.012,.009],[.014,.012],[.024,.017],[.034,.025],
    [.045,.036],[.053,.043],[.055,.0435],[.0555,.041],[.0555,.008]]
  const n=16
  for(let k=0;k<3;k++){
    const axis=tau*(k/3-.25)
    const rows=profile.map(([r,z])=>Array.from({length:n+1},(_,i)=>{
      const angle=axis+.0015/r+(tau/3-.003/r)*i/n
      return radial(r,angle,z)
    }))
    // Close the outside and both radial ends without smoothing across
    // the narrow gap from one petal to the next.
    b.lining(rows.slice().reverse(),j=>j<2?steel:j===2?silver:0x8393a1,
      'machined',{open:true,vertexLit:true})
    for(const i of [0,n]){
      const foot=rows.at(-1)![i]
      for(let j=0;j<6;j++){
        const p=rows[j][i],q=rows[j+1][i]
        const a:XYZ=[p[0],p[1],foot[2]],c:XYZ=[q[0],q[1],foot[2]]
        if(i===0)b.quad(a,c,q,p,steel,'machined')
        else b.quad(p,q,c,a,steel,'machined')
      }
    }
  }
  b.turn(origin,[[.011,.006],[.011,.016],[.009,.019],[.009,.031],
    [.007,.034],[.003,.034],[.003,.031],[0,.031]],0xa7a9a8,24,'machined')
}

function toolSocket(b:Fixture){
  b.turn(origin,[[.073,-.009],[.076,-.002],[.076,.004],[.073,.006],
    [.064,.006],[.064,.008],[0,.008]],silver,48,'machined')
  b.turn(origin,[[.067,.006],[.067,.009],[.064,.01],[.064,.012],
    [.066,.013],[.066,.019],[.057,.019],[.057,.01]],0xc2c3b4,48,'machined')
  b.turn(origin,[[.065,.009],[.065,.012]],charcoal,48,'rubber')
  guard(b)
  guides(b)
  for(let i=0;i<6;i++){
    const a=tau*i/6
    const [x,y]=radial(.0715,a,0)
    b.bolt(x,y,.006,.0027)
  }
  // Index on the back of the cylindrical wall. Curve the painted
  // bands with the barrel to keep their ends flush at a grazing angle.
  for(let i=-4;i<4;i++){
    const a=tau/4+i*.075,c=a+.075,r=.0664
    b.quad(radial(r,a,.014),radial(r,c,.014),radial(r,c,.044),radial(r,a,.044),
      i>=-2&&i<2?charcoal:light,'paint')
  }
  // The second index sits directly under the front window.
  b.face([0,-.066,0],V([0,-1,0]),Z,()=>{
    b.box([0,.015,.00025],[.018,.008,.0015],charcoal,'paint')
    b.box([-.012,.015,.00015],[.006,.008,.0015],light,'paint')
    b.box([.012,.015,.00015],[.006,.008,.0015],light,'paint')
  })
}

// All sixteen sockets have the same shape and finish. Keep one local
// mesh for the full, reduced, shadow and contact representations.
export function toolSockets(){
  const site=new Worksite('Kibo tool sockets')
  site.add(0,toolSocket)
  const placements=units.flatMap(pose=>both.map(s=>({
    id:195,matrix:pose.clone().multiply(new Matrix4().makeTranslation(s*.221,0,0)).elements,
  })))
  return {site,placements}
}

// Black and white targets for the arm's cameras. The white spot projects
// above the annulus so that the two coincide only from straight ahead.
function target(b:Fixture,x:number){
  const pale=0xf5f3ec
  b.at([x,-.114,0],()=>{
    b.panel([0,.017,.006],[.025,.049,.018],aluminum,.004,.001,'machined')
    b.panel([0,.004,.016],[.027,.032,.012],steel,.003,.0007,'anodized')
    b.panel([0,0,.022],[.069,.04,.004],light,.004,.0006)
    b.panel([0,0,.0243],[.064,.036,.001],0x101012,.003,.00018)
    b.turn(origin,[[.0077,.0246],[.0077,.0252],[.005,.0252],[.005,.0246]],pale,24,'paint')
    b.disc([0,0,.0355],.0026,.022,seal,'rubber',12)
    b.disc([0,0,.0467],.0029,.001,pale,'paint',12)
    b.detail(()=>{
      for(const s of both)b.disc([s*.022,0,.0248],.002,.0008,pale,'paint',12)
      b.quad([-.005,.015,.0251],[0,.009,.0251],[.005,.015,.0251],[0,.013,.0251],pale)
    })
  })
}

// The raised cheek is on the outside of each pair. The lower web
// stops short of the foot so the two mounting screws remain accessible.
function retainer(b:Fixture,side:number){
  const finish=0x80705e
  b.box([0,0,-.4406],[.0596,.0356,.0348],finish,'anodized')
  b.box([0,-.003,-.416],[.0596,.0296,.015],0x584e43,'anodized')
  for(const s of both){
    const z=s===side?-.204:-.265
    b.box([s*.028,0,(z-.4232)*.5],[.0036,.0356,z+.4232],finish,'anodized')
    b.detail(()=>{
      b.face([s*.016,.0118,-.416],V([0,1,0]),Z,()=>{
        b.turn(origin,[[.006,-.0005],[.0054,.002],[.0025,.002],[.002,.0001],[0,.0001]],0x565043,8,'metal')
      })
    })
  }
  // Front plate, stepped up on one side to catch the approaching box.
  const rows:XYZ[][]=[]
  for(const [z,lo,hi] of [[-.4085,-.0262,.0262],[-.265,-.0262,.0262],[-.265,.001,.0262],[-.204,.001,.0262]]){
    const l=side>0?lo:-hi,r=side>0?hi:-lo
    rows.push([[r,.0178,z],[l,.0178,z],[l,.014,z],[r,.014,z]])
  }
  for(const j of [0,2]){
    b.strip(rows[j],rows[j+1],finish,'anodized')
    const q=rows[j+1]
    b.quad(q[0],q[1],q[2],q[3],0x9a8876,'metal')
  }
}

// Two straps run down each face into the guide brackets. Fold the
// end over the round edge so there is no unsupported tab in silhouette.
function straps(b:Fixture){
  for(let i=0;i<4;i++)b.at(origin,()=>{
    const r=i%2?.3004:.2006
    // The strips run slightly inboard of the centres of the guides.
    const [a,c,d]=[[-.0996,.1000,.2329],[-.1037,.0958,.3324],
      [-.1002,.0970,.2306],[-.0958,.1038,.3330]][i]
    for(const s of both){
      b.at([s<0?a:c,d,0],()=>retainer(b,s))
      b.at([s*.088,r,0],()=>{
        const profile=[[.003,-.398],[.003,-.012],[.002,-.007],[-.001,-.003],
          [-.006,.0006],[-.012,.002],[-.033,.002]]
        const rows=profile.map(([y,z],i)=>{
          const [a,c]=profile[Math.max(0,i-1)],[d,e]=profile[Math.min(profile.length-1,i+1)]
          const t=.0038/Math.hypot(d-a,e-c),u=(e-c)*t,v=(a-d)*t
          return [[-.011,y-u,z-v],[.011,y-u,z-v],[.011,y,z],[-.011,y,z]] as XYZ[]
        })
        for(let k=1;k<rows.length;k++)b.strip(rows[k-1],rows[k],0x554e45,'anodized')
        const p=rows.at(-1)!
        b.quad(p[0],p[1],p[2],p[3],steel,'anodized')
        b.detail(()=>{
          for(const z of [-.035,-.103,-.168,-.228]){
            b.rod([0,.002,z],[0,.004,z],.0032,silver,'metal',8)
          }
          b.stud([0,-.024,.0022],.0037,.0017,steel)
        })
      })
    }
  },[0,0,i*tau/4])
}

// Individual stitches only enter the close trim mesh. Interpolate each
// edge from the same end points used for the tape on the rolled hem.
function hems(b:Fixture,bag:Blanket){
  for(const s of both){
    const v=s*.174,side=s*.006,half=.277
    bag.tape(b,2,1,'u',v,-half,half,.019,light,.0011)
    const count=Math.round(2*half/.07)
    for(let i=0;i<count;i++){
      const x=half*(i*2/count-1),d=half*2/count
      const end=(u:number)=>bag.at(2,1,u,v+side,.0015).p
      const left=end(x),right=end(x+d)
      for(let j=0;j<10;j++){
        if(Math.abs(Math.abs(x+d*(j+.5)/10)-.088)<.014)continue
        const p=left.clone().lerp(right,(j+.19)/10),q=left.clone().lerp(right,(j+.81)/10)
        b.quad([p.x,p.y-.0009,p.z],[q.x,q.y-.0009,q.z],
          [q.x,q.y+.0009,q.z+.0007],[p.x,p.y+.0009,p.z+.0007],0xf7f6ec,'tautTape')
      }
    }
  }
}

// The blanket fits against the foot plates and the two metal flanges.
// Most of the relaxed cloth is on the vertical sides, between bands.
function cover(b:Fixture,i:number,feet:Vector3[]){
  const bag=new Blanket({size:[.6008,.4012,.4004],seed:2.5+i*1.46,step:.044,
    taut:true,round:.012,puff:.003,crease:.004,color:0xd8d5cc,
    seams:[[-.126,-.088,.088,.126],[-.15,.15],[-.164,.158,.172]],
    warp:p=>{
      // Reinforcement patches sit on the surface, including at the two
      // handle feet. Pull the depth of the folds down as they approach a
      // bonded patch, leaving a loose skirt along the edges of the unit.
      if(p.z>.18&&Math.abs(p.x)<.289&&Math.abs(p.y)<.189){
        const d=Math.min(Math.max(Math.abs(p.x)-.1,Math.abs(p.y)-.162),
          Math.hypot(Math.abs(p.x)-.221,p.y)-.076,
          Math.max(Math.abs(p.x+.148)-.077,Math.abs(p.y-.135)-.018),
          Math.max(Math.abs(Math.abs(p.x)-.223)-.046,Math.abs(p.y+.153)-.018))
        p.z+=(.2002-p.z)*Math.max(0,Math.min(1,1-d/.032))
      }
      // The edge tape is drawn tight where each strap bends over it.
      const near=(u:number)=>Math.max(0,Math.min(1,(.041-Math.abs(Math.abs(u)-.088))/.024))
      if(Math.abs(p.y)>.19&&Math.abs(p.z)<.187)p.y+=(Math.sign(p.y)*.2006-p.y)*near(p.x)
      if(Math.abs(p.x)>.29&&Math.abs(p.z)<.187)p.x+=(Math.sign(p.x)*.3004-p.x)*near(p.y)
    },
  })
  b.at([0,0,-.2001],()=>{
    bag.draw(b)
    b.detail(()=>{
      hems(b,bag)
      for(const s of both){
        for(const z of [.172,.156,-.166]){
          bag.tape(b,1,s,'v',z,-.283,.283,.01,light,.0012)
          bag.tape(b,0,s,'u',z,-.182,.182,.01,light,.0012)
        }
        for(const t of both){
          bag.tape(b,1,s,'u',t*.264,-.178,.18,.023,light,.00135)
          for(const z of [.154,-.157])bag.on(b,1,s,z,t*.266,()=>{
            b.turn(origin,[[.0065,-.001],[.0055,.002],[.002,.002],[0,.0008]],steel,8)
          })
          // Short reinforced patches on the flanks, visible between
          // adjacent units from the window.
          bag.tape(b,1,s,'u',t*.063,-.045,.113,.021,0xd4d2c9,.0011)
        }
        bag.tape(b,2,1,'v',s*.112,-.088,.09,.019,light,.002)
      }
    })
  })
  // The carry handle and data strip have separate backing patches.
  b.panel([0,0,-.0004],[.184,.148,.0026],light,.007,.0004,'tautTape')
  b.panel([-.148,.135,0],[.128,.021,.002],light,.004,.0003,'tautTape')
  const tag=i===2?'JEF PDB-001':i===3?'JEF PDB-002':'JEF R-ORU'
  b.tag([-.148,.135,.00155],.116,.018,tag,'stencil',Math.PI)
  b.detail(()=>{
    // Short running stitches follow the clipped corners of the patch.
    for(const s of both){
      for(let j=0;j<2;j++){
        const count=j?19:24
        const end=(u:number,v:number,z:number):XYZ=>j?[s*v,u,z]:[u,s*v,z]
        for(let k=0;k<count;k++){
          const x=(k-count*.5)*.007,d=j?.087:.069
          const a=x+.001,c=x+.0058
          const points=[end(a,d-.0009,.0015),end(c,d-.0009,.0015),
            end(c,d+.0009,.002),end(a,d+.0009,.002)]
          if((j===0)!==(s>0))points.reverse()
          b.quad(points[0],points[1],points[2],points[3],0xf5f4eb,'tautTape')
        }
      }
    }
    for(const {x,y} of feet){
      b.turn([x,y,0],[[.036,-.004],[.035,.0012],[.028,.0018],[.0275,-.003]],light,28,'tautTape')
    }
    for(const s of both){
      b.panel([s*.223,-.153,0],[.058,.015,.002],0xc6c0ac,.002,.0003,'tautTape')
      b.tag([s*.223,-.153,.00148],.052,.011,'JEF','serial',Math.PI)
      for(const t of both)b.turn([s*.267,t*.152,0],
        [[.007,-.005],[.006,.0015],[.005,.0024],[.002,.0024],[0,.001]],silver,10,'metal')
    }
  })
}

function fixtures(b:Fixture){
  straps(b)
  for(const s of both){
    target(b,s*.223)
    // Guide pins at the near corners, just outside the black targets.
    b.turn([s*.28,-.112,0],[[.014,-.004],[.014,.004],[.006,.005],
      [.005,.035],[.004,.037],[0,.037]],aluminum,14,'paint')
  }
  // Service port in the short side. Leave a dark recess between
  // the centre pin and the inner wall of the coupling.
  b.face([-.299,0,-.05],V([-1,0,0]),Z,()=>{
    b.turn(origin,[[.023,-.006],[.023,.004],[.02,.006],[.016,.006],[.016,.018],
      [.013,.019],[.011,.017],[.011,.004],[0,.004]],silver,20,'machined')
    b.disc([0,0,.006],.01,.004,seal,'rubber',16)
    b.disc([0,0,.009],.004,.007,brass,'metal',12)
  })
}

export function exchangeUnits(){
  const site=new Worksite('Kibo exchange units')
  const pads=new Map<number,Vector3[]>()
  const paths=JSON.parse(readFileSync('.work/rail-paths.json','utf8')).habitat
  for(const span of paths){
    const end=(i:number)=>new Vector3().fromArray(span,i).multiplyScalar(.001)
    const match=handleSeats(end(0),end(3))
    if(!match)continue
    if(pads.has(match.unit))throw Error('Ambiguous Kibo handle '+match.unit)
    pads.set(match.unit,match.feet)
  }
  for(const [i,pose] of units.entries()){
    const feet=pads.get(i)
    if(!feet)throw Error('Missing Kibo handle '+i)
    site.add(196,b=>b.local(pose,()=>cover(b,i,feet)))
    site.add(195,b=>b.local(pose,()=>fixtures(b)))
  }
  return site
}
