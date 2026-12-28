import {Build,outline,TAU,V,Z,type XYZ} from '../mesh'
import {metal as m} from './mechanical'
import {dot} from './fasteners'
import {annulus} from './rings'
import {line} from './lines'
import {polygon,stamp} from './punch'

const shell=0xb6b0aa,flange=0xc1bbb1,edge=0xd9d6cb,lace=0x347264,steel=0x918e87
const radial=(a:number,r:number,z:number):XYZ=>[Math.cos(a)*r,Math.sin(a)*r,z]
// Meridional section from the outer joint to the inner row of bolts.
// The cable runs below use the same surface as the metal spinning.
const shoulder=[
  [.904,.283,edge],[.881,.315,shell],[.841,.391,shell],[.796,.462,shell],
  [.739,.536,shell],[.655,.592,shell],[.596,.614,shell],
]

function fastener(b:Build,a:number,r:number,z:number,large:boolean){
  b.face(radial(a,r,z),Z.clone().negate(),V(radial(a,1,0)),()=>{
    if(large){
      const k=r>.8?.0098:.0116
      b.loft([outline(k,k,-.0005,1,12),outline(k*.87,k*.87,.0013,1,12),
        outline(.005,.005,.0017,1,12)],r>.8?edge:0xcbbb9e,'anodized')
    }
    const face=large?.0023:.0006
    dot(b,0,0,face,large?.0058:.0064,m.gun,10)
    b.detail(()=>{
      dot(b,0,0,face+.0005,.0044,large?m.silver:steel,8)
      dot(b,0,0,face+.001,.00235,m.black,6)
    })
  })
}

export function dome(b:Build,start:number,end:number){
  const bands=[
    [[.931,start+.191,m.tungsten],[.94,start+.226,shell],[.941,.104,shell],[.941,.228,shell],[.936,.263,shell]],
    [[.936,.263,0],[.934,.268,edge],[.903,.268,flange]],
    [[.903,.268,0],[.901,.271,m.nickel],[.9,.278,m.iron],[.904,.283,edge]],
    shoulder,
    [[.596,.614,0],[.593,.618,edge],[.536,.618,flange]],
    [[.536,.618,0],[.532,.623,edge],[.531,.627,m.nickel]],
    [[.531,.627,0],[.528,.63,edge],[.523,.632,shell],[.319,end-.025,shell],[.308,end-.013,shell]],
  ]
  // Clockwise from the hatch. The bounce solver must see the inside
  // face, with normals shared around each tool pass but not its lip.
  let travel=0
  for(const [k,section] of bands.entries()){
    const rows=section.map(([r,z])=>outline(r,r,z,1,96).reverse())
    const color=(j:number)=>section[j+1][2]
    // Two metres per V coordinate keeps the complete axis within the
    // normalized 16-bit UV range, including the flat of the end cap.
    const feed=[travel/2]
    for(let i=1;i<section.length;i++){
      travel+=Math.hypot(section[i][0]-section[i-1][0],section[i][1]-section[i-1][1])
      feed.push(travel/2)
    }
    // Keep the cable and bracket shadows local on broad curved panels.
    if(k===0||k===3||k===6)b.lining(rows,color,'spun',{cuts:[0,12,24,36,48,60,72,84],feed})
    else b.loft(rows,color,'anodized')
  }
  b.fitting('Dome flanges',[0,0,0],1.88,1.88,()=>{
    for(let i=0;i<48;i++){
      const a=i*TAU/48
      for(const j of [-1,0,1])fastener(b,a+j*TAU/192,.919,.268,!j)
      for(const j of [0,1])fastener(b,a+j*TAU/96,.55,.618,!!j)
    }
  })
}

// Depth of a dressed cable over the two flanges and curved shoulder.
function over(x:number,y:number,clearance=.022):XYZ{
  const r=Math.hypot(x,y)
  for(let i=1;i<shoulder.length;i++){
    const [outer,z]=shoulder[i-1],[inner,next]=shoulder[i]
    if(r>=inner)return [x,y,z+(next-z)*(outer-r)/(outer-inner)-clearance]
  }
  return [x,y,.617-clearance]
}

function clip(b:Build,p:XYZ,q:XYZ,wall:XYZ){
  const tangent=V(q).sub(V(p)).normalize(),at=V(p)
  b.rod(p,wall,.0042,m.nickel,'metal',8)
  b.rod(at.clone().addScaledVector(tangent,-.004).toArray(),at.addScaledVector(tangent,.004).toArray(),.0082,lace,'soft')
  b.detail(()=>b.box([p[0]-.006,p[1],p[2]],[.008,.009,.009],lace,'polymer',.001))
}

// Each lap follows the shoulder with a small stand-off from the previous
// one. Ties span the entire bundle, back to the clips on the shell.
function coil(b:Build,x:number,y:number,w:number,h:number,phase:number,turns:number){
  function point(t:number):XYZ{
    const a=phase+TAU*t*Math.sign(turns)
    const r=1+.036*Math.sin(3*a+phase)-.029*Math.cos(2*a+.66)+.014*Math.sin(t*1.5)
    return over(x+r*w*Math.cos(a),y+r*h*Math.sin(a),.019+.016*t)
  }
  const n=Math.ceil(Math.abs(turns)*31)
  const path=Array.from({length:n+1},(_,i)=>point(i/n*Math.abs(turns)))
  b.cable(path,.0054,0xd4d4cf,'soft',Math.ceil(n*1.43),7)
  for(const t of [.048,.364,.713]){
    const first=point(t),last=point(t+Math.floor(Math.abs(turns)-t))
    const back=over(first[0],first[1],-.003)
    clip(b,first,point(t+.005),back)
    const across=V(point(t+.005)).sub(V(first)).cross(Z).normalize()
    const down=V(last).sub(V(first)).normalize()
    const corner=(p:XYZ,s:number,d:number):XYZ=>V(p).addScaledVector(across,s*.007).addScaledVector(down,d*.0064).toArray()
    b.cable([corner(first,-1,-1),corner(first,-1,1),corner(last,-1,-1),corner(last,-1,1),
      corner(last,0,1.18),corner(last,1,1),corner(last,1,-1),corner(first,1,1),corner(first,1,-1),
      corner(first,0,-1.2),corner(first,-1,-1)],.0027,lace,'soft',24,5)
  }
  return [path[0],path[n]]
}

export function serviceLoops(b:Build){
  const [a,c]=coil(b,.257,.674,.138,.104,1.57,-4.32)
  const [d,e]=coil(b,.479,.563,.099,.094,2.51,3.3)
  const jacket={jacket:'fabric',color:0xd4d4cf,tie:lace} as const
  line(b,[[.02,.879,.184],[.015,.882,.224],[.045,.872,.302],over(.126,.836),over(.21,.804),a],.0054,{...jacket,ties:[.21,.7]})
  line(b,[c,over(.379,.625,.069),d],.0054,jacket)
  const lead:XYZ[]=[e,over(.507,.462,.058),over(.568,.391,.037),over(.573,.304),over(.549,.2),
    over(.532,.08,.03),over(.541,-.102,.023),over(.55,-.258),over(.581,-.425),over(.643,-.51),
    over(.698,-.551),[.74,-.558,.193],[.744,-.562,.092]]
  line(b,lead,.0058,{...jacket,ties:[.16,.47,.69,.95]})
  for(const i of [3,5,7,9])clip(b,lead[i],lead[i+1],over(lead[i][0],lead[i][1],-.005))
}

// The two small dark fittings are set into winged brackets on different
// rings. Their white pigtails lead back to the common bundle.
function fitting(b:Build,a:number,r:number,z:number){
  b.face(radial(a,r,z),Z.clone().negate(),V(radial(a,1,0)),()=>{
    const wing=polygon([[-.045,-.008],[-.038,-.012],[.038,-.012],[.045,-.008],
      [.045,.006],[.038,.011],[.025,.011],[.018,.032],[-.018,.032],[-.025,.011],[-.038,.011],[-.045,.006]])
    stamp(b,wing,.004,.006,0xb1a387,'anodized')
    b.box([0,.01,.011],[.026,.04,.015],m.black,'polymer',.004)
    annulus(b,[0,.001,.024],.011,.008,.006,steel,'metal',14)
    b.sphere([0,.001,.022],[.008,.008,.005],0x322939,'metal')
    b.rod([0,.027,.012],[0,.044,.012],.008,m.gun,'metal')
    b.rod([0,.033,.012],[0,.041,.012],.009,0x22546a,'anodized')
    b.detail(()=>{
      for(const s of [-1,1]){
        b.box([s*.017,.011,.012],[.005,.04,.019],steel,'metal',.002)
        annulus(b,[s*.036,0,.009],.008,.004,.006,m.nickel,'metal',10)
        dot(b,s*.036,0,.005,.004,m.gun,6)
        dot(b,s*.006,.022,.019,.0026,edge,8)
      }
    })
  })
  return radial(a,r+.042,z-.012)
}

export function ringLeads(b:Build){
  const inner=fitting(b,-TAU*23/96,.55,.618)
  const outer=fitting(b,-.336,.89,.268)
  const lead:XYZ[]=[inner,over(.043,-.626,.013),over(.087,-.69),over(.194,-.758),over(.268,-.794),
    over(.364,-.793),[.404,-.8,.222],radial(-.994,.886,.189)]
  line(b,lead,.0056,{jacket:'fabric',color:0xdeddd4,ties:[.4,.67,.88],tie:lace})
  clip(b,lead[3],lead[4],over(.194,-.758,-.003))
  line(b,[outer,radial(-.38,.926,.249),radial(-.42,.92,.207),radial(-.46,.915,.196),
    radial(-.52,.912,.22),radial(-.59,.89,.193)],.0056,{jacket:'fabric',color:0xdeddd4,ties:[.35,.81],tie:lace})
}
