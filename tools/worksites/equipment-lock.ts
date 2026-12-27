// Quest's Equipment Lock. The eight pairs of pressings in ISS072-E-487415
// follow the cone between the cylindrical belt and the Crew Lock. Its
// radial handrails and the short ones around the outer flange stay in
// the original assembly, along with the pressure shell behind the plates.
import {BufferGeometry,Float32BufferAttribute,Matrix4} from 'three'
import {Fixture,Worksite,V,X,Y,tau,steel,silver,aluminum,brass,seal,type XYZ} from './machine'
import {inboardShields} from '../exterior/quest'
import {toolboxes,toolFace} from '../exterior/quest-mounts'
import {questOrigin} from '../../src/station/quest'

const slope=.362
const z=(r:number)=>4.338+slope*(2.108-r)
const half=tau/16
const mean=1.68
const across=9
const arc=3
const along=9

// Work in radial distance and arc length at the middle radius. Both
// pockets have their own rounded corners. The rolled outer lip is one
// continuous U on each half, meeting its neighbour at the centre rib.
function pressing(b:Fixture,side:number,skin:number){
  const point=(r:number,s:number,h:number):XYZ=>{
    const a=s*side/mean
    return [r*Math.cos(a),r*Math.sin(a),z(r)+h]
  }
  const rim=(d:number,low:number,r:number,h:number)=>{
    const high=half*mean-d-.006
    const end=(sign:number)=>{
      const x=sign>0?2.111-d:1.244+d
      const pts:XYZ[]=[]
      for(let i=0;i<=arc;i++){
        const a=i*Math.PI/(2*arc)
        pts.push(low?point(x-sign*r*(1-Math.sin(a)),low+r*(1-Math.cos(a)),h):point(x,r*i/arc,h))
      }
      for(let i=1;i<along;i++)pts.push(point(x,low+r+(high-low-2*r)*i/along,h))
      for(let i=0;i<=arc;i++){
        const a=i*Math.PI/(2*arc)
        pts.push(point(x-sign*r*(1-Math.cos(a)),high-r*(1-Math.sin(a)),h))
      }
      return pts
    }
    const left=end(-1),right=end(1)
    const bridge=(row:number)=>{
      const corners=[left[row],right[row]]
      const a=Math.hypot(...corners[0].slice(0,2)),c=Math.hypot(...corners[1].slice(0,2))
      const s=Math.atan2(corners[0][1]*side,corners[0][0])*mean
      return [left[row],...Array.from({length:across-1},(_,i)=>point(a+(c-a)*(i+1)/across,s,h)),right[row]]
    }
    const outline=[...right,...bridge(left.length-1).slice(1,-1).reverse(),...left.slice().reverse()]
    const open=outline.length-1
    outline.push(...bridge(0).slice(1,-1))
    return {outline,open,low,h,grid:()=>left.map((_,j)=>bridge(j))}
  }
  // Retain the true conical normals on the large fields. A polygon
  // normal on these patches breaks the reflected light into spokes.
  function sheet(rows:XYZ[][],width:number,paint:number){
    const vertices=rows.flat(),n=rows[0].length,indices:number[]=[]
    for(let i=1;i<rows.length;i++)for(let j=0;j<width;j++){
      const a=(i-1)*n+j,c=(i-1)*n+(j+1)%n
      if(side>0)indices.push(a,c,c+n,a,c+n,a+n)
      else indices.push(a,c+n,c,a,a+n,c+n)
    }
    const geometry=new BufferGeometry()
    geometry.setAttribute('position',new Float32BufferAttribute(vertices.flat(),3))
    geometry.setAttribute('normal',new Float32BufferAttribute(vertices.flatMap(([x,y])=>{
      const k=slope/Math.hypot(x,y)
      return V([x*k,y*k,1]).normalize().toArray()
    }),3))
    geometry.setIndex(indices)
    b.piece(geometry,new Matrix4(),paint,'metal')
  }
  let last=rim(0,0,.016,-.038)
  const step=(d:number,low:number,r:number,h:number,color:number)=>{
    const next=rim(d,low,r,h)
    const a=last.outline,c=next.outline,count=low?a.length:last.open
    if(h===last.h)sheet([a,c],count,color)
    else for(let i=0;i<count;i++){
      const j=(i+1)%a.length
      if(side>0)b.quad(a[i],a[j],c[j],c[i],color,'metal')
      else b.quad(a[j],a[i],c[i],c[j],color,'metal')
    }
    last=next
  }
  step(0,0,.016,-.002,0x787570)
  step(.004,0,.016,0,0xcacac7)
  step(.061,0,.041,0,skin)
  step(.067,0,.039,.003,0xa8aaac)
  step(.077,0,.032,.012,0xbdbfbd)
  step(.084,0,.028,.0135,0xe1e0db)
  step(.141,.023,.027,.0135,skin)
  step(.146,.028,.024,.011,0x999d9f)
  step(.158,.04,.017,.002,0xb8bab9)
  step(.164,.046,.014,.001,0xd3d3cf)
  sheet(last.grid(),across,skin)
}

function shoulder(b:Fixture){
  for(let i=0;i<8;i++){
    const a=(i+.5)*tau/8
    b.at([0,0,0],()=>{
      for(const side of [-1,1])pressing(b,side,i%3===0?0xcfceca:0xcacbca)
      const mount=(r:number,t:number,h:number,fn:()=>void)=>{
        const x=Math.cos(t),y=Math.sin(t)
        b.face([r*x,r*y,z(r)+h],V([x*slope,y*slope,1]).normalize(),V([x,y,0]),fn)
      }
      // Small amber identification strips, the two screw clusters on
      // the rib and the turn fasteners near the four corners.
      b.detail(()=>{
        for(const s of [-1,1]){
          mount(1.277,s*(half-.035),0,()=>stud(b))
          mount(2.073,s*(half-.023),0,()=>stud(b))
          for(const r of [1.429,1.951])mount(r,s*.007,.0135,()=>{
            b.stud([0,0,.001],.006,.004,steel)
          })
          mount(s<0?1.275:2.081,s*.201,0,()=>{
            b.box([0,0,.0003],[.154,.039,.003],0xa6987c,'anodized')
            b.tag([0,0,.0023],.149,.034,'A/L','port',s<0?Math.PI:0)
          })
        }
      })
    },[0,0,a])
  }
  // The stepped lip and joint between the equipment and crew locks.
  b.turn([0,0,0],[[1.249,4.615],[1.249,4.652],[1.243,4.658],[1.206,4.658],
    [1.201,4.655],[1.198,4.647],[1.045,4.647],[1.045,4.628]],0xb8b9b9,96)
  b.turn([0,0,0],[[1.204,4.652],[1.204,4.655],[1.197,4.655],[1.197,4.645]],0x5d6064,96,'rubber')
  b.turn([0,0,0],[[1.068,4.641],[1.068,4.663],[1.056,4.673],[1.036,4.673],
    [1.036,4.737],[1.044,4.737],[1.044,4.76]],0x9fa3a4,96)
  b.turn([0,0,0],[[1.044,4.756],[1.069,4.758],[1.077,4.763],[1.077,4.775],
    [1.071,4.781],[1.047,4.782],[1.041,4.79],[1.008,4.821],[.975,4.853],
    [.929,4.897],[.92,4.91],[.92,4.92],[.913,4.926],[.901,4.926],
    [.901,4.937],[.887,4.94],[.887,4.95]],0xb4b6b7,112)
  b.turn([0,0,0],[[1.044,4.778],[1.045,4.782],[1.04,4.793],[1.03,4.793]],0x5e5a50,112)
  for(let i=0;i<48;i++){
    const a=(i+.5)*tau/48
    b.bolt(1.225*Math.cos(a),1.225*Math.sin(a),4.658,.0075)
  }
}
function stud(b:Fixture){
  b.turn([0,0,0],[[.014,-.002],[.014,.002],[.011,.004],[.008,.004],[.008,.012],[0,.012]],0x99968b,10)
  b.box([0,0,.011],[.023,.006,.007],brass,'metal')
}

// Four independently hinged doors on a common mounting tray. Look along
// -X as in S112-E-05101. The knuckles open away from the centre split.
function hinge(b:Fixture){
  for(const z of [-.063,-.019]){
    b.box([0,0,z],[.071,.008,.03],silver,'metal')
    for(const x of [-.024,.024])b.rod([x,0,z],[x,.006,z],.004,steel,'metal',6)
  }
  for(let i=0;i<3;i++){
    const x=(i-1)*.023
    b.rod([x-.011,.008,-.041],[x+.011,.008,-.041],.0083,i===1?steel:aluminum,'machined',10)
  }
  b.rod([-.039,.008,-.041],[.039,.008,-.041],.0035,brass,'metal',8)
}

function catchLever(b:Fixture){
  b.box([0,0,-.063],[.011,.061,.091],steel,'metal')
  b.box([.007,0,-.063],[.009,.039,.068],0x9ca1a3,'metal')
  b.rod([.016,-.026,-.069],[.016,.026,-.069],.008,aluminum,'machined')
  b.box([.019,0,-.099],[.009,.021,.069],0xd1be88,'anodized')
  b.box([.005,0,-.015],[.016,.037,.013],silver,'metal')
  for(const y of [-.015,.015])b.rod([.016,y,-.071],[.016,y,-.016],.003,aluminum)
  b.rod([.016,-.018,-.016],[.016,.018,-.016],.003,aluminum)
}

function toolbox(b:Fixture,id:number){
  const outer=id===1
  const shell=outer?0xb6a581:0xb7b6aa,lid=outer?0xc4b391:0xc6c3b4
  b.panel([0,0,-.209],[.667,.864,.34],shell,.017,.005,'anodized')
  b.panel([0,0,-.036],[.659,.856,.008],seal,.014,.001,'rubber')
  for(const s of [-1,1]){
    const y=s*.217
    b.panel([0,y,-.017],[.67,.427,.034],lid,.013,.004,'anodized')
    // Keep the four original, climbable, recessed grips and their feet.
    const number=(s>0)===outer
    b.detail(()=>{
      for(const x of [-.25,.25])b.at([x,s*.43,0],()=>hinge(b),[0,0,s>0?0:Math.PI])
      for(const k of [-1,1]){
        b.at([k*.334,y-s*.119,0],()=>catchLever(b),[0,0,k===1?0:Math.PI])
        for(let i=0;i<6;i++)
          b.stud([k*.304,y+s*(.047+.026*i),0],.0031,.0036,steel)
      }
      const a=number?0:Math.PI
      b.at([0,y-.14*s,0],()=>{
        b.box([0,0,.00045],[.322,.063,.0016],0xbbad8f,'paint')
        b.tag([0,0,.00175],.31,.059,number?'TOOLBOX '+id:'AIRLOCK','case')
      },[0,0,a])
      if(number){
        b.tag([outer?-.224:.224,y,.0005],.149,.123,'NASA','badge',Math.PI/2)
        b.tag([0,y+s*.093,.0005],.11,.036,'A/L '+id,'serial',Math.PI/2)
      }else b.tag([outer?-.24:.24,y,.0005],.217,.062,'OCEANEERING','port',-Math.PI/2)
      for(const x of [-.118,.118]){
        b.disc([x,y,0],.029,.003,0xd4d3cd,'metal',16)
        for(const k of [-1,1])b.stud([x,y+k*.019,.0015],.0038,.004,steel)
      }
    })
    for(const k of [-1,1])b.bolt(.307*(outer?-1:1),y+s*(.157+.016*k),0,.006)
    // The hinges and toggle catches sit on the rails of the box.
    b.box([0,s*.431,-.205],[.64,.008,.012],0x998b76,'metal')
  }
}

function toolTray(b:Fixture){
  b.panel([0,0,-.009],[2.203,1.145,.018],0xb5b1a0,.014,.003,'anodized')
  for(const s of [-1,1]){
    b.box([0,s*.563,0],[2.176,.016,.008],silver,'metal')
    b.detail(()=>{
      for(let j=-12;j<=12;j++){
        for(const r of [.468,.505,.539])b.stud([j*.085,s*r,0],.004,.0045,0xe2ddcc)
      }
      for(let j=-6;j<=6;j++)for(const d of [.108,.079,1.033,1.064])
        b.stud([s*d,j*.072,0],.004,.004,steel)
    })
    for(let i=-5;i<=5;i++)b.bolt(i*.199,s*.525,0,.005)
  }
}

export function equipmentLock(){
  const site=new Worksite('Quest equipment lock')
  site.add(1,b=>{
    b.at([questOrigin.x+.004,questOrigin.y,0],()=>shoulder(b))
    inboardShields(b)
    b.at(questOrigin.toArray(),()=>{
      b.turn([0,0,0],[[.882,-.682],[.902,-.682],[.907,-.678],[.907,-.655],
        [.905,-.651],[.895,-.65],[.886,-.65]],0xb3b5b3,112)
    })
    b.face([-3.419,-4.85,6.065],X,Y,()=>toolTray(b))
    for(const [i,z] of toolboxes.entries())b.face([toolFace,-4.85,z],X,Y,()=>toolbox(b,i+1))
  })
  return site
}
