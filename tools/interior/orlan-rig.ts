import {CatmullRomCurve3} from 'three'
import {Build,type Paint,type XYZ,TAU,V,Z} from './mesh'
import {cover,metal as m} from './fittings/mechanical'
import {hole,polygon,stamp} from './fittings/punch'
import {strap} from './fittings/eva-tools'
import {pin} from './fittings/minilab'
import {annulus} from './fittings/rings'

// Elastic cover gathered over a tether or hose. The ruffles are in the
// silhouette, so they stay visible when the light is flat.
export function gathered(b:Build,path:XYZ[],radius:number,tint:Paint,pitch=.0165,sides=8){
  // Resolve the rise and fall of each fold separately. With only a
  // peak and a trough the smooth normals point straight out at both.
  const curve=new CatmullRomCurve3(path.map(V)),n=Math.round(curve.getLength()/pitch)*3
  const frame=curve.computeFrenetFrames(n,false)
  const rows:XYZ[][]=[]
  for(let k=0;k<=n;k++){
    const at=curve.getPointAt(k/n)
    rows.push(Array.from({length:sides},(_,j)=>{
      const a=TAU*j/sides
      const wrinkle=TAU*k/3+.7*Math.sin(a*2+k*.32)+.42*Math.sin(k*.59-a)
      const r=radius*(1+.108*Math.cos(wrinkle)+.064*Math.sin(a*2+k*.46)+.031*Math.sin(k*1.25+j))
      return at.clone().addScaledVector(frame.normals[k],r*Math.cos(a)).addScaledVector(frame.binormals[k],r*Math.sin(a)).toArray()
    }))
  }
  b.loft(rows,tint,'soft')
}
// Locking tether hook: a flat body with an open gate and a swivel.
export function hook(b:Build,at:XYZ,angle:XYZ,tint:Paint=m.silver,scale=1){
  b.at(at,()=>{
    const q=(x:number,y:number):XYZ=>[x*scale,y*scale,0]
    b.cable([q(-.004,0),q(-.017,.022),q(-.017,.062),q(-.003,.082),q(.015,.074),q(.02,.052)],.0052*scale,tint,'metal',14,6)
    b.rod(q(.019,.053),q(.008,.004),.0042*scale,m.nickel,'metal',7)
    b.box([.001*scale,-.008*scale,0],[.026*scale,.026*scale,.012*scale],tint,'metal')
    b.disc([.001*scale,-.028*scale,0],.0085*scale,.012*scale,m.tungsten,'metal',10)
  },angle)
}

// A hook on the tool carrier has a longer flat shank, a pierced swivel
// and a separate gate. The webbing and return cord run through its eye.
function toolHook(b:Build,p:XYZ,angle:XYZ){
  b.at(p,()=>{
    const outline=polygon([[-.011,-.049],[.012,-.049],[.014,-.013],[.022,.011],[.023,.043],
      [.018,.054],[.006,.059],[-.011,.058],[-.019,.051],[-.021,.039],[-.013,.036],
      [-.011,.045],[-.005,.05],[.005,.05],[.012,.044],[.012,.014],[.006,.005],[-.012,-.006]])
    hole(outline,0,-.036,.007)
    stamp(b,outline,.007,.014,m.silver,'metal',7)
    b.rod([-.017,.04,0],[-.008,-.011,0],.0048,m.nickel,'metal',7)
    cover(b,[.016,.007,.006],.009,.036,.014,m.tungsten,'metal',.003)
    b.detail(()=>{
      cover(b,[0,-.013,.008],.023,.023,.004,0xb98737,'metal')
      for(const x of [-.006,.006])pin(b,x,-.019,.007,.0025,m.iron)
      b.disc([-.007,-.006,0],.003,.02,m.gun,'metal',8)
    })
  },angle)
}

// Two back-to-back channels with a pin through each end. The elbows
// fold flat against the front of the suit when tools are stowed.
function link(b:Build,a:XYZ,c:XYZ){
  const along=V(c).sub(V(a)),length=along.length()
  b.face(a,along.normalize(),Z,()=>{
    b.box([0,0,length/2],[.016,.012,length],m.silver,'metal')
    b.detail(()=>b.box([0,.006,length/2],[.007,.002,length-.026],m.tungsten,'metal'))
    for(const z of [0,length]){
      b.rod([0,-.008,z],[0,.008,z],.01,m.nickel,'metal',10)
      b.detail(()=>b.rod([0,.007,z],[0,.01,z],.004,m.iron,'metal',7))
    }
  })
}

function spring(b:Build,a:XYZ,c:XYZ,turns:number){
  const along=V(c).sub(V(a)),length=along.length()
  b.face(a,along.normalize(),Z,()=>{
    const n=turns*9
    b.cable(Array.from({length:n+1},(_,i):XYZ=>{
      const t=i/n,angle=t*turns*TAU,r=.014*Math.min(1,i/4,(n-i)/4)
      return [r*Math.cos(angle),r*Math.sin(angle),length*t]
    }),.0019,0xe3d7d6,'polymer',n,5)
    for(const z of [0,length-.013])b.rod([0,0,z],[0,0,z+.013],.0049,0xbb7031,'metal',8)
  })
}

// Different stowage states on the two stands. Reference photos show
// different combinations of cords, restraints and hardware between EVAs.
export function carrier(b:Build,id:number,stripe:number){
  const rail:XYZ=[-.027,-.144,.273]
  cover(b,[-.03,-.135,.248],.074,.084,.042,m.aluminum,'metal')
  cover(b,[-.03,-.135,.267],.052,.055,.029,m.tungsten,'metal')
  b.rod([-.073,-.144,.272],[.014,-.144,.272],.008,m.silver,'metal',12)
  for(const s of [-1,1]){
    const x=-.03+s*.021
    b.box([x,-.134,.267],[.012,.048,.024],m.nickel,'metal')
    b.detail(()=>{for(const k of [-1,1])pin(b,-.03+s*.028,-.135+k*.033,.248,.0036)})
    b.cable([[.126*s,-.16,.181],[.125*s,-.196,.238],[.087*s,-.192,.241],[.085*s,-.155,.189]],.005,m.silver,'metal',10,6)
  }
  if(id===1){
    const pivot:XYZ=[.116,-.235,.33],tip:XYZ=[-.077,-.27,.35]
    link(b,rail,pivot)
    link(b,pivot,tip)
    toolHook(b,tip,[.17,-.23,1.07])
    gathered(b,[[.203,-.103,.16],[.183,-.174,.244],[.193,-.293,.292],[.241,-.407,.28],
      [.231,-.501,.275],[.084,-.484,.284],[.057,-.374,.303]],.014,stripe,.0145,7)
    toolHook(b,[.056,-.33,.31],[.08,.28,-.21])
    strap(b,[[.121,-.189,.231],[.13,-.236,.275],[.068,-.291,.302],[.049,-.323,.315]],.022,0xd2c6ac)
    b.detail(()=>{
      spring(b,[-.104,-.193,.24],tip,3)
      spring(b,[.106,-.191,.24],[.051,-.307,.308],3)
      strap(b,[[-.029,-.158,.264],[-.077,-.207,.298],[-.168,-.295,.306],[-.212,-.266,.249],[-.184,-.132,.187]],.023,0xe3d6ba)
    })
  }else{
    gathered(b,[[-.198,-.093,.177],[-.25,-.175,.261],[-.291,-.278,.302],[-.273,-.354,.289],
      [-.173,-.352,.278],[-.149,-.393,.251]],.014,stripe,.013,8)
    b.rod([-.143,-.405,.246],[-.158,-.365,.266],.016,m.nickel,'metal',12)
    gathered(b,[[-.205,-.101,.157],[-.133,-.127,.238],[-.049,-.109,.293],
      [.085,-.085,.265],[.204,-.068,.162]],.0098,0xbc7028,.014,6)
    // Small inspection camera in a foil collar.
    cover(b,[-.112,-.065,.253],.074,.069,.066,0xc68e32,'metal')
    cover(b,[-.112,-.065,.26],.045,.041,.01,m.iron,'metal')
    annulus(b,[-.112,-.065,.269],.016,.011,.011,m.gun,'metal',16)
    b.disc([-.112,-.065,.264],.012,.006,0x172329,'polymer',14)
    link(b,rail,[.022,-.273,.316])
    toolHook(b,[.03,-.294,.321],[-.22,.076,-2.89])
    strap(b,[[.121,-.163,.208],[.153,-.22,.289],[.17,-.274,.312],[.117,-.347,.303],
      [.041,-.324,.311],[.019,-.267,.313]],.023,0xded4c0)
    b.detail(()=>{
      spring(b,[-.092,-.193,.238],[.021,-.274,.319],4)
      hook(b,[.095,-.266,.273],[-.44,.09,-.145])
    })
  }
}
