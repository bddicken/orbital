import {BufferGeometry,Color,Float32BufferAttribute,MathUtils,Matrix4,Shape,ShapeGeometry,Vector2} from 'three'
import type {Fixture} from '../worksites/machine'
import {Build,V,Y,Z,outline,palette as p,type XYZ} from '../interior/mesh'
import {blanketPivot,questOrigin,cutDepth} from '../../src/station/quest'
import {label} from './graphics'
import {bearing,lockRails,collarRails} from './lock-rails.mjs'

const barrel=.901
const steel=0xbcc0c2
const circle=(r:number,z:number)=>outline(r,r,z,1,112)
const D=(r:number,z:number)=>circle(r,z).map(([x,y])=>[x,Math.min(y,r-cutDepth),z] as XYZ)
const up=V([0,0,1])
const first=-.662,last=1.17
const radial=(a:number,t:number,r=barrel):XYZ=>[Math.sin(a)*r,t,Math.cos(a)*r]
const corner=Math.PI/3

// Plan view of the four pressed shields in KSC-01pp0956. The rail
// centre lines run along the two edges of each quadrant. Round the
// corners with arcs tangent to both the straight edge and the rim.
function quadrant(outer:number,inner:number,gap:number,r:number,z:number){
  const points:XYZ[]=[]
  const arc=(x:number,y:number,radius:number,a:number,b:number,n:number,start=1)=>{
    for(let i=start;i<=n;i++){
      const t=a+(b-a)*i/n
      points.push([x+radius*Math.cos(t),y+radius*Math.sin(t),z])
    }
  }
  const y=gap+r,h=Math.PI/2
  const a=Math.asin(y/(outer-r)),b=Math.asin(y/(inner+r))
  const x=(outer-r)*Math.cos(a),u=(inner+r)*Math.cos(b)
  arc(x,y,r,-h,a,6,0)
  arc(0,0,outer,a,h-a,36)
  arc(y,x,r,h-a,2*h,6)
  arc(y,u,r,2*h,3*h-b,5,0)
  arc(0,0,inner,h-b,b,12)
  arc(u,y,r,2*h+b,3*h,5)
  return points
}

function shield(b:Fixture,index:number){
  // Trace the gasket, folded perimeter and the shallow pressed recess
  // as one surface. Triangulate the curved centre without a fan across
  // the inner radius, where the plate is concave.
  const skin=index%2?0xcececa:0xcbccca
  const contours:[number,number,number,number,number,number][]=[
    [.812,.201,.066,.017,-.028,0x66676a],
    [.812,.201,.066,.017,-.021,0x818283],
    [.808,.205,.070,.016,-.019,0xb8b8b2],
    [.804,.209,.074,.015,-.013,0xd7d7d2],
    [.797,.216,.081,.014,-.011,skin],
    [.722,.285,.137,.015,-.011,0xdcdcd4],
    [.716,.291,.143,.014,-.008,0x9b9b98],
    [.711,.296,.148,.014,-.008,0xbebebb],
    [.692,.315,.167,.015,-.021,0xa3a4a4],
    [.688,.319,.171,.015,-.022,skin],
  ]
  let edge:XYZ[]=[]
  for(const [a,d,w,r,z,c] of contours){
    const next=quadrant(a,d,w,r,z)
    if(edge.length)b.strip(edge,next,c)
    edge=next
  }
  const outline=new Shape(edge.map(([x,y])=>new Vector2(x,y)))
  b.piece(new ShapeGeometry(outline),new Matrix4().makeTranslation(0,0,edge[0][2]),skin)
  const angle=Math.PI*.329
  b.at([.761*Math.cos(angle),.761*Math.sin(angle),-.011],()=>{
    b.box([0,0,.0006],[.157,.037,.0016],0xaba79e,'paint')
    b.decal([0,0,.0021],.151,.033,label('A/L • '+(index+1)))
  },[0,0,angle-Math.PI/2])
  for(const a of [.147,Math.PI/4,Math.PI/2-.147]){
    b.bolt(.789*Math.cos(a),.789*Math.sin(a),-.011,.0044)
  }
  for(const a of [.403,Math.PI/2-.403])b.bolt(.238*Math.cos(a),.238*Math.sin(a),-.011,.0044)
}

function endPlate(b:Fixture){
  // The four radial handholds and all eight flared feet belong to the
  // station GLB. The feet land 20.84 mm behind the end of the barrel.
  // A fan would interpolate the occlusion at the bolt and outer rim
  // all the way across the open channels between the four shields.
  const backing:[number,number][]=[[0,-.05],[.896,-.05],[.896,-.0265]]
  for(const r of [.873,.84,.811,.787,.73,.635,.54,.445,.35,.255,.199,.161,.131,.102,0])
    backing.push([r,-.0265])
  b.turn([0,0,0],backing,0xbcbebd,144,'paint')
  b.turn([0,0,0],[[.886,-.042],[.905,-.042],[.91,-.037],[.91,-.014],[.907,-.012],
    [.907,.002],[.903,.006],[.889,.007],[.886,.004],[.886,-.004],[.885,-.014],
    [.871,-.014],[.867,-.019],[.856,-.021],[.854,-.027]],0xc7c9c7,160)
  b.turn([0,0,0],[[.886,.003],[.888,.004],[.888,.007],[.886,.007]],0x656260,160,'rubber')
  b.turn([0,0,0],[[.107,-.029],[.107,-.020],[.104,-.017],[.087,-.017],
    [.086,-.015],[.071,-.015],[.067,-.012],[.067,-.008],[.064,-.005],
    [.055,-.005],[.053,-.008],[.049,-.008]],0xb5b5b3,80)
  b.disc([0,0,-.011],.051,.009,0xdad9d2,'paint',64)
  b.disc([0,0,-.005],.027,.006,0x999894,'metal',40)
  b.bolt(0,0,-.002,.011)
  for(let i=0;i<4;i++){
    b.at([.002,-.0005,0],()=>{
      shield(b,i)
      for(const r of [.15,.816]){
        b.turn([r,0,0],[[.036,-.027],[.036,-.024],[.034,-.022],[.032,-.022],
          [.031,-.0207],[0,-.0207]],0x989795,32)
      }
    },[0,0,Math.PI/4+i*Math.PI/2])
  }
  for(let i=0;i<16;i++){
    const a=(i+.5)*Math.PI/8
    b.bolt(.878*Math.cos(a),.878*Math.sin(a),-.014,.0058)
  }
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    b.bolt(.08*Math.cos(a),.08*Math.sin(a),-.015,.0066)
  }
}

// Use the actual cylindrical normal even where a cutout or seam makes
// one triangle much narrower than its neighbour. These strips can be
// open (the centre of a panel) or closed (the skirt around the hatch).
function skin(b:Build,a:XYZ[],d:XYZ[],color:number,closed=true){
  const index:number[]=[],normal:number[]=[]
  const n=a.length
  for(let i=0;i<(closed?n:n-1);i++){
    const j=(i+1)%n
    index.push(i,j,i+n,i+n,j,j+n)
  }
  const mesh=new BufferGeometry()
  const vertices=[...a,...d]
  for(const [x,,z] of vertices){
    const r=Math.hypot(x,z)
    normal.push(x/r,0,z/r)
  }
  mesh.setIndex(index)
  mesh.setAttribute('position',new Float32BufferAttribute(vertices.flat(),3))
  mesh.setAttribute('normal',new Float32BufferAttribute(normal,3))
  b.piece(mesh,new Matrix4(),color,'metal')
}

function panel(b:Fixture,i:number,j:number,y0:number,y1:number){
  const step=Math.PI/6,mid=corner+(i+.5)*step
  const w=barrel*step/2,h=(y1-y0)/2
  const surface=(x:number,y:number,z:number)=>radial(mid+x/barrel,(y0+y1)/2+y,barrel+z)
  const line=(u:number,y:number,z:number)=>{
    const row:XYZ[]=[]
    for(let k=0;k<=12;k++)row.push(surface(u*(k/6-1),y,z))
    return row
  }
  // Follow the turned edge down to the gasket. A single pressed plate
  // replaces the separate overlapping faces of the stock panel.
  function perimeter(inset:number,z:number,chamfer:number){
    const u=w-inset,v=h-inset,k=chamfer
    return [...line(u-k,-v,z),surface(u,-v+k,z),surface(u,v-k,z),
      ...line(u-k,v,z).reverse(),surface(-u,v-k,z),surface(-u,-v+k,z)]
  }
  const tone=(i+j)%3===0?0xc8c8c6:0xc3c4c4
  const frame=[
    perimeter(.0028,-.0093,.005),perimeter(.0028,-.0015,.005),
    perimeter(.0045,0,.005),perimeter(.031,0,.013),
    perimeter(.034,.002,.013),perimeter(.038,.002,.013),perimeter(.049,-.006,.009),
    perimeter(.052,-.0065,0),
  ]
  const colors=[0x636464,0xaaa9a7,0xc5c5c0,0xe4e4df,0xc9c9c6,0xa5a6a5,tone]
  skin(b,line(w,-h,-.009),line(w,h,-.009),0x606160,false)
  for(let k=0;k<colors.length;k++){
    const a=frame[k],d=frame[k+1]
    if(k===2||k===4)skin(b,a,d,colors[k])
    else b.strip(a,d,colors[k],'metal')
  }
  const u=w-.052,v=h-.052
  skin(b,line(u,-v,-.0065),line(u,v,-.0065),tone,false)
  for(const x of [w-.018,.018-w])for(const y of [h-.018,.018-h]){
    b.bolt(...surface(x,y,-.0001),.0066,V(radial(mid+x/barrel,0,1)))
  }
  if(j>=0&&(i+2*j)%4===1)b.face(surface(0,.51*h,-.0065),V(radial(mid,0)),Y,()=>{
    // Back the marker with a shallow carrier. A flat decal by itself
    // would lift more than 2 mm clear of the round surface at the ends.
    b.box([0,0,0],[.138,.037,.0054],0xaaa79e,'metal',.0015)
    b.decal([0,0,.0031],.133,.032,label('A/L C'+(j+1)+'–'+(i+1)))
  })
}

function mountingPlates(b:Fixture,rails=lockRails){
  for(const {angle,start,end,eye} of rails){
    const outward=V(radial(angle,0,1))
    for(const sign of [1,-1]){
      const z=sign>0?start:end
      const y=z+(eye?-.0318:.003)*sign
      b.face(radial(angle,y,bearing),outward,Y,()=>{
        if(eye){
          b.panel([0,0,-.012],[.051,.103,.024],0xacaead,.005,.0015,'metal')
          for(const s of [-1,1])b.bolt(0,.044*s,0,.0048)
        }else{
          b.turn([0,0,0],[[.038,-.024],[.038,-.007],[.035,-.004],[.033,-.004],
            [.032,-.001],[.031,0],[0,0]],0xb6b7b3,32)
        }
      })
    }
  }
}
// The blanket swings about a single transverse pin. Interleave the
// hinge leaves on that same axis so the closed and open meshes agree.
const hy=blanketPivot.z-questOrigin.z,hz=questOrigin.y-blanketPivot.y
function hinge(b:Fixture,s:number,moving:boolean){
  const ax=(x:number):XYZ=>[s*x,hy,hz]
  const ends=[.078,.114,.156,.184,.232,.26,.3,.333]
  if(!moving){
    b.axis(ax(.069),ax(.342),length=>{
      b.turn([0,0,0],[[0,0],[.011,0],[.013,.002],[.013,.007],[.009,.007],
        [.009,length-.007],[.013,length-.007],[.013,length-.002],[.011,length],[0,length]],p.bolt,32)
    })
  }
  for(let i=moving?1:0;i<ends.length-1;i+=2){
    const a=ends[i]+.0008,d=ends[i+1]-.0008,x=s*(a+d)/2,w=d-a-.006
    b.axis(ax(a),ax(d),t=>{
      b.turn([0,0,0],[[.0103,0],[.0155,0],[.017,.0015],[.017,t-.0015],
        [.0155,t],[.0103,t],[.0103,0]],moving?steel:p.alum,32)
    })
    if(moving){
      b.box([x,hy-.045,hz+.031],[w,.092,.014],0xd5d6d0,'metal',.003)
      b.box([x,hy-.011,hz+.021],[w,.022,.018],steel,'metal',.002)
      for(const y of [.447,.479]){
        b.disc([x,y,hz+.0385],.008,.002,0x908d83,'metal',20)
        b.disc([x,y,hz+.041],.0055,.004,p.alum,'metal',6)
      }
    }else{
      b.box([x,hy+.004,1.002],[w+.009,.031,.064],0xb8bab9,'metal',.0035)
      b.box([x,hy+.009,1.037],[w,.022,.032],p.alum,'metal',.003)
      for(const z of [.982,1.01])b.bolt(x,hy+.0195,z,.007,Y)
    }
  }
}

function threshold(b:Fixture){
  // Unroll the barrel before interpolating toward the D-shaped hole.
  // Uniform angular spacing keeps the long triangles off the shoulders.
  const split=.594
  const apron=outline(corner,(split-first)/2,0,0,112)
  for(let k=0;k<=28;k++)apron[14+k][0]=corner*(1-k/14)
  const foot=D(.653,0).map(([x,y])=>[Math.asin(x/barrel),y] as const)
  let prior:XYZ[]=[]
  for(let j=0;j<=26;j++){
    const t=j/26
    const row=apron.map(([a,y],n)=>radial(a*(1-t)+foot[n][0]*t,(y+(split+first)/2)*(1-t)+foot[n][1]*t))
    if(j)skin(b,prior,row,0xbfc0bf)
    prior=row
  }
  b.loft([prior,D(.641,.944)],0xa5a59d,'metal')
  const sections=[
    [.641,.944,steel],[.637,.957,0xc7c9cc],[.628,.971,0xdedbd0],[.621,.984,0x737778],
    [.619,1.016,0xcbd0d1],[.615,1.032,p.alum],[.606,1.039,0xe6e6df],
    [.581,1.039,p.alum],[.576,1.027,p.rubber],[.567,1.027,0x68584e],[.564,1.037,p.alum],
    [.534,1.037,0xd7cba8],[.527,1.033,0xe6e0d3],[.519,1.011,0xd0c7ae],
    [.519,.969,0xc8c5b4],[.51,.963,0x70665d],[.51,.951,p.alum],
    [.512,.902,0x9b9c98],[.516,.898,p.bolt],[.518,.877,p.silver],
    // The last step meets the crew-lock coaming. Recess the barrel
    // behind the latch rollers and end before the sweep of the door.
    [.518,.812,0xbcb8ab],[.521,.807,0x4d5559],[.521,.791,0xb5b6b2],
    [.535,.78,p.gray],[.535,.746,0x66635f],[.531,.742,p.alum],
    [.5055,.742,0x858683],[.5055,.738,0x7f807e],[.509,.736,steel],
  ]
  for(let i=1;i<sections.length;i++){
    const [r0,z0]=sections[i-1],[r,z,c]=sections[i]
    b.loft([D(r0,z0),D(r,z)],c,'metal')
  }
  // A striker on either side of the roller. The flat at the hinge
  // is inset by the same amount as the D-shaped opening.
  for(let i=0;i<6;i++)b.at([0,0,0],()=>{
    const r=.523-(i===3?cutDepth:0)
    b.box([r,0,.739],[.033,.092,.008],0xafa99c,'metal')
    b.box([r+.008,0,.758],[.008,.089,.04],0x7e7973,'metal')
    b.box([r,0,.789],[.029,.087,.028],p.alum,'metal',.004)
    b.box([r-.004,0,.7735],[.019,.049,.004],0x858179,'metal')
    for(const s of [-1,1]){
      b.bolt(r-.005,s*.032,.775,.0048,Z.clone().negate())
      b.box([r-.010,s*.032,.818],[.011,.014,.053],0xaaa9a3,'metal',.002)
    }
  },[0,0,(i/3-.5)*Math.PI])
  for(const [k,[x,y]] of D(.593,1.041).entries())if(k%2===0){
    b.bolt(x,y,1.039,.0085)
  }
  for(const s of [-1,1]){
    hinge(b,s,false)
    b.at([s*.671,.185,.897],()=>{
      b.box([0,0,-.076],[.078,.095,.112],0x989b9c,'metal',.008)
      b.panel([0,0,0],[.095,.114,.059],0x81878b,.011,.002,'metal')
      b.panel([0,0,.043],[.078,.08,.032],p.alum,.008,.002,'metal')
      b.corners([0,0,.0295],.071,.094,.005)
      b.turn([0,0,0],[[.028,.058],[.028,.062],[.026,.064],[.026,.068],
        [.024,.07],[.018,.07],[.016,.068],[.016,.06],[0,.06]],0x919595,36)
      b.disc([0,0,.061],.015,.002,0x434442,'rubber',32)
      b.turn([0,0,0],[[.011,.061],[.011,.066],[.009,.068],[0,.068]],0xb3aa95,6)
      b.bolt(0,0,.068,.006)
    },[0,s*.641,0])
  }
  // Sample along the circumferential seams. Stray vertices just inside
  // a band would extend its ambient occlusion in spikes across the shell.
  const row=(y:number,r=barrel)=>Array.from({length:85},(_,k)=>radial(corner*(k/42-1),y,r))
  const rows=[split,.629,.635,.644,.654,.663,.678,.69,.704,.71,.74,.787,.811,.83,
    .852,.89,.938,.99,1.03,1.058,1.08,1.093,1.102,1.111,last-.042]
  for(let i=1;i<rows.length;i++)skin(b,row(rows[i-1]),row(rows[i]),0xbfc0bf,false)
  for(const y of [.644,1.102]){
    const strip=[row(y-.007,.9),row(y-.005,.904),row(y+.005,.904),row(y+.007,.9)]
    for(let k=0;k<3;k++)skin(b,strip[k],strip[k+1],k===1?0xc4c5bf:0x898b87,false)
  }
  const [u,v,w,h]=label('CREW LOCK','#9f3822','#efe2c0')
  for(let j=0;j<12;j++){
    const a=(j-6)*.196/(12*barrel),d=(j-5)*.196/(12*barrel)
    b.quad(radial(a,.72,.9018),radial(d,.72,.9018),radial(d,.772,.9018),
      radial(a,.772,.9018),0xffffff,'print',[u+w*j/12,v,w/12,h])
  }
}
// Continue the same pressed shield stock across the inboard bay. The
// hatched part of the barrel is a separate mesh with a moving blanket.
export function inboardShields(b:Fixture){
  b.face(questOrigin.toArray(),Y.clone().negate(),Z,()=>{
    mountingPlates(b,collarRails)
    for(let i=0;i<12;i++)panel(b,i,-1,-1.471,first)
  })
}

export function crewBarrel(b:Fixture){
  b.face(questOrigin.toArray(),Y.clone().negate(),Z,()=>{
    threshold(b)
    mountingPlates(b)
    const edges=[first,-.18,.295,.693,last-.042]
    for(let i=0;i<8;i++)for(let j=0;j<4;j++)panel(b,i,j,edges[j],edges[j+1])
    for(const y of [first+.058,.691,last-.045]){
      b.face([0,y,0],Y,up,()=>b.turn([0,0,0],[[.891,-.008],[.903,-.008],[.905,-.006],[.905,.006],[.903,.008],[.891,.008]],0xadafad,144))
    }
    b.face([0,last,0],Y,up.clone().negate(),()=>endPlate(b))
  })
}

const patchSites=[-1,1].flatMap(side=>[-1,0,1].map(k=>{
  const a=.77*k,c=side*Math.cos(a),s=Math.sin(a)
  return {x:.516*c,y:.516*s,c,s}
}))

function surface(x:number,y:number,face:number):XYZ {
  const k=Math.min(1,Math.hypot(x,y)/.601)
  const edges=Math.max(k,1-(.501-y)*7)
  const v=y+.013*Math.sin(2.1+3.5*x+y)
  const crease=.0061*Math.sin(21*v+2.8*x)+.0036*Math.sin(31*x+5*v)+.0021*Math.sin(62*x-15*v)
    +.0022*Math.sin(73*v+Math.sin(x*17))+.0016*Math.sin(63*x+46*y+1.7*Math.cos(24*v))
  const bunch=.0045*Math.sin(93*y+38*x)*Math.pow(k,3)
  let height=.011+(.011+crease)*(1-.782*edges)+bunch
  if(face>0&&k>.705){
    for(const site of patchSites){
      const a=x-site.x,b=y-site.y
      if(Math.abs(a)>.084||Math.abs(b)>.084)continue
      const u=Math.abs(a*site.s-b*site.c)-.046
      const v=Math.abs(a*site.c+b*site.s)-.037
      height=MathUtils.lerp(.0135,height,MathUtils.smoothstep(Math.max(u,v),0,.02))
    }
  }
  return [x,y,1.0685+face*height]
}

function sewing(b:Build,face:number){
  for(const side of [-1,1]){
    const x=side*.132
    const w=face>0?.018:.021
    const length=.397
    const p=(x:number,y:number,lift=.0028):XYZ=>{
      const [u,v,z]=surface(x,y,face)
      return [u,v,z+face*lift]
    }
    const strip=(a:number,d:number,lo:number,hi:number,lift:number,color:number)=>{
      const l=face>0?a:d,r=face>0?d:a
      b.quad(p(l,lo,lift),p(r,lo,lift),p(r,hi,lift),p(l,hi,lift),color,'soft')
    }
    for(let i=0;i<66;i++){
      const lo=-length+2*length*i/66
      const hi=lo+2*length/66
      for(let j=-2;j<2;j++){
        const a=x+w*j/2,d=a+w/2
        strip(a,d,lo,hi,.0028,face===1?0xd3ccbe:0xe0d9c9)
      }
      for(const s of [-1,1]){
        const sx=x+s*(w-.005)
        strip(sx-.0007,sx+.0007,lo,hi-.0025,.0034,0xaca58f)
      }
    }
    for(const s of [-1,1]){
      const y=s*.387
      const [,,z]=surface(x,y,face)
      b.box([x,y,z+.003*face],[2*w,.01,.005],0xc4beb0,'soft',.002)
    }
  }
  for(const t of [.98,.93]){
    const path=D(.597*t,0).map(([x,y])=>{
      const [u,v,z]=surface(x,y,face)
      return [u,v,z+face*.003] as XYZ
    })
    path.push(path[0])
    b.cable(path,.0034,t>.95?0xd9d1b7:0xded9c9,'soft',152,6)
  }
}
// The cloth is compressed under each reinforced patch and eyelet.
function patches(b:Fixture){
  for(const {x,y,c,s} of patchSites){
    b.face([x,y,surface(x,y,1)[2]],Z,V([c,s,0]),()=>{
      b.box([0,0,.0005],[.086,.072,.009],0xb9b6ac,'soft',.004)
      b.box([0,0,.003],[.077,.065,.007],0xd1cec3,'soft',.003)
      b.turn([0,0,0],[[.016,.005],[.016,.007],[.013,.009],[.009,.009],
        [.007,.008],[.006,.0065],[0,.0065]],0x948976,24)
      b.disc([0,0,.008],.005,.0025,0x605645,'metal',6)
    })
  }
}

// The silver frame and folding pull are visible from inside Quest.
// Seat the inner lip against the arched edge of the padded blanket.
function innerCover(b:Fixture){
  const frame=0xa4a49c
  const section=[[.589,1.058],[.589,1.047],[.585,1.043],[.519,1.043],[.515,1.047],[.515,1.06]]
  for(let i=1;i<section.length;i++){
    const [r,d]=section[i-1],[u,z]=section[i]
    b.strip(D(u,z),D(r,d),i===3?frame:steel,'metal')
  }
  for(const [k,[x,y]] of D(.556,1.043).entries())if(k%5===0){
    b.disc([x,y,1.043],.006,.002,0x656564,'metal',10)
    b.disc([x,y,1.0416],.0038,.002,steel,'metal',6)
  }
  for(const side of [-1,1])b.at([side*.491,0,1.044],()=>{
    b.box([0,0,0],[.068,.084,.008],0xb09e85,'metal',.003)
    b.rod([-.019,0,-.006],[.013,0,-.006],.007,0x777671)
    for(const s of [-1,1])b.disc([.021,s*.031,-.005],.004,.003,p.bolt,'metal',6)
  },[0,0,side*.047])
  // Reinforced tab spanning the hook-and-loop fastener. The grip
  // folds down inside the clear bore, away from the sealing surfaces.
  b.face([0,-.415,1.045],Z.clone().negate(),V([0,-1,0]),()=>{
    b.box([0,.025,0],[.116,.162,.014],0xa6a5a1,'soft',.005)
    b.box([0,0,.009],[.117,.053,.009],0x91918d,'metal',.003)
    for(const s of [-1,1]){
      b.box([s*.042,0,.025],[.018,.026,.031],steel,'metal',.003)
      b.rod([s*.031,0,.029],[s*.054,0,.029],.007,p.bolt)
      b.rod([s*.042,0,.029],[s*.055,-.061,.058],.007,steel)
      for(const k of [-1,1])b.disc([s*.05,.019*k,.014],.0045,.003,p.bolt,'metal',6)
    }
    b.rod([-.059,-.061,.058],[.059,-.061,.058],.011,0x736443,'rubber',14)
    b.box([0,.053,.009],[.082,.034,.005],0xd9d4c6,'soft')
    b.decal([0,.053,.012],.068,.02,label('A/L','#ece1ca','#443428'))
  })
}

// Soft grab loops, abrasion patches and eyelets around the outer binding.
function binding(b:Fixture){
  for(let j=0;j<96;j++){
    const a=(j+.5)*Math.PI/48,c=Math.cos(a),s=Math.sin(a)
    const x=.571*c,y=.571*s
    if(y>.461)continue
    const z=surface(x,y,1)[2]
    b.disc([x,y,z+.0018],.007,.003,0xb9af99,'soft',10)
    b.disc([x,y,z+.0036],.0035,.0018,0x898373,'metal',7)
  }
  for(const sign of [-1,1])b.at([.457*sign,-.177,1.087],()=>{
    for(const s of [-1,1]){
      b.box([0,.083*s,0],[.036,.061,.012],0xc0b69d,'soft',.003)
      b.disc([0,.099*s,.007],.006,.003,0x908477,'metal',8)
    }
    const rows=Array.from({length:27},(_,i)=>{
      const t=i/26,y=-.079+.158*t,z=.005+.058*Math.sin(Math.PI*t)**.76
      const x=.015*sign*Math.sin(Math.PI*2*t)
      return [[x-.011,y,z],[x+.011,y,z],[x+.011,y,z-.0035],[x-.011,y,z-.0035]] as XYZ[]
    })
    b.loft(rows,0xe5e2cf)
  },[0,0,-sign*.37])
}

// Six triangular sectors, with one additional sample on each edge
// per ring. Keeping the stitches near 15 mm apart avoids slivers and
// a pinwheel of competing normals at the centre of the blanket.
function padding(b:Build,face:number){
  const rings=40,positions=surface(0,0,face),indices:number[]=[],rim:XYZ[]=[]
  const canvas=new Color(0xe6e4dd),edge=new Color(0xddd8cc)
  const colors:number[]=canvas.toArray()
  const triangle=(a:number,c:number,d:number)=>face>0?indices.push(a,c,d):indices.push(a,d,c)
  const at=(r:number,k:number)=>r?1+3*r*(r-1)+k%(6*r):0
  for(let r=1;r<=rings;r++){
    const t=r/rings
    const color=canvas.clone().lerp(edge,MathUtils.smoothstep(r,rings-3,rings-2))
    for(let i=0;i<6*r;i++){
      const a=Math.PI*i/(3*r)
      const x=.598*t*Math.cos(a),y=.598*Math.sin(a)
      // Blend the flattened side into the round centre without
      // collapsing entire rows at the straight edge of the coaming.
      const xyz=surface(x,t*y-t*t*Math.max(0,y-(.598-cutDepth)),face)
      positions.push(...xyz)
      colors.push(...color.toArray())
      if(r===rings)rim.push(xyz)
      const sector=Math.floor(i/r),inside=i-sector
      triangle(at(r-1,inside),at(r,i),at(r,i+1))
      if(i%r<r-1)triangle(at(r-1,inside),at(r,i+1),at(r-1,inside+1))
    }
  }
  const cloth=new BufferGeometry()
  cloth.setAttribute('position',new Float32BufferAttribute(positions,3))
  cloth.setAttribute('color',new Float32BufferAttribute(colors,3))
  cloth.setIndex(indices)
  cloth.computeVertexNormals()
  b.piece(cloth,new Matrix4(),0xffffff,'soft')
  cloth.dispose()
  sewing(b,face)
  return rim
}

export function thermalCover(b:Fixture){
  b.face(questOrigin.toArray(),Y.clone().negate(),Z,()=>{
    const outside=padding(b,1),inside=padding(b,-1)
    b.strip(inside,outside,0xaca693,'soft')
    patches(b)
    innerCover(b)
    binding(b)
    b.box([.036,.315,surface(.036,.315,1)[2]+.001],[.023,.052,.005],0xbd9552,'soft',.002)
    b.box([0,-.486,1.094],[.119,.202,.012],p.padded,'soft',.005)
    b.box([0,-.496,1.105],[.095,.053,.012],0xb6ad98,'soft',.003)
    b.decal([0,-.496,1.1115],.082,.022,label('A/L','#ece1ca','#443428'))
    b.cable([[.059,-.532,1.105],[.085,-.559,1.168],[.067,-.603,1.191],[0,-.616,1.197],
      [-.067,-.603,1.191],[-.085,-.559,1.168],[-.059,-.532,1.105]],.008,p.white,'soft',32,12)
    for(const side of [-1,1]){
      b.box([side*.208,.464,1.083],[.212,.063,.017],0xb1a582,'soft',.005)
      hinge(b,side,true)
    }
  })
}
