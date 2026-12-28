// Port end of the Japanese laboratory, viewed from the exposed facility.
// X points aft and Y to zenith. The pressure shell stays under the shields.
// The clipped arcs leave room for the arm above and the berth below.
import {BufferGeometry,Float32BufferAttribute,Matrix4,Vector3} from 'three'
import {ConvexHull} from 'three/addons/math/ConvexHull.js'
import {jemPorts} from '../../src/station/kibo-shutters'
import {Fixture,Worksite,Y,Z,aluminum,charcoal,seal,silver,steel,tau,type XYZ} from './machine'

const both=[-1,1],deg=tau/360,skin=.005
const origin:XYZ=[10.956,-4.85,-12.167]
const ivory=0xd5d5d1,ash=0xcccfcf,nickel=0xb5b5ae
const polar=(r:number,a:number,z:number):XYZ=>[r*Math.cos(a),r*Math.sin(a),z]

// The camera and arm occupy part of the upper circumference. At the
// other end, the edge of the berthing recess runs between two facets.
// Intersect rays with the forty flats of the source cylinder.
function rim(a:number){
  const d=tau/40
  return 2.23*Math.cos(d/2)/Math.cos(a-d*(Math.floor(a/d)+.5))
}
// The bake samples occlusion at vertices. Triangulating just the four
// outlines spreads a dark contact at a collar over a metre of flat metal.
// Lift the samples to a paraboloid to get a Delaunay triangulation from
// the upper hull. Omit faces enclosed by any one of the three openings.
function plate(){
  const points=new Map<Vector3,number>(),edge:number[]=[],xyz:number[]=[],indices:number[]=[]
  const add=(x:number,y:number,hole=0)=>{
    points.set(new Vector3(x,y,-x*x-y*y),points.size)
    edge.push(hole)
    xyz.push(x,y,skin)
  }
  const holes=[{x:.005,y:-.387,r:.851,count:144,flat:.066},
    ...jemPorts.map(({center})=>({x:origin[0]-center.x,y:center.y-origin[1],r:.344,count:72,flat:0}))]
  for(let i=0;i<112;i++)add(1.466*Math.cos(i*tau/112),1.466*Math.sin(i*tau/112))
  for(const [j,{x,y,r,count,flat}] of holes.entries())for(let i=0;i<count;i++){
    const a=tau*i/count,s=Math.sin(a)
    const d=s<0?Math.min(r,(r-flat)/-s):r
    add(x+d*Math.cos(a),y+d*s,j+1)
  }
  for(let i=-26;i<=26;i++)for(let j=-26;j<=26;j++){
    const x=i*.056,y=j*.056
    if(Math.hypot(x,y)>1.423)continue
    if(!holes.some(h=>y>h.y-h.r+h.flat-.024&&Math.hypot(x-h.x,y-h.y)<h.r+.024))add(x,y)
  }
  for(const face of new ConvexHull().setFromPoints([...points.keys()]).faces){
    if(face.normal.z<=0)continue
    const [a,b,c]=[0,1,2].map(i=>points.get(face.getEdge(i).head().point)!)
    if(edge[a]&&edge[a]===edge[b]&&edge[a]===edge[c])continue
    indices.push(a,b,c)
  }
  const g=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(xyz,3)).setIndex(indices)
  g.computeVertexNormals()
  return g
}
function well(b:Fixture){
  b.piece(plate(),new Matrix4(),0xd0cec5)
  // Shadow line under the two rows of screws on the stepped rim.
  b.turn([0,0,0],[[1.49,.001],[1.49,.002],[1.467,.002]],charcoal,112,'rubber')
  b.turn([0,0,0],[[1.476,.001],[1.476,.004],[1.473,skin],[1.466,skin]],nickel,112,'anodized')
}

// Every sector has a recessed expansion joint and a returned outer edge.
// The fine stud lines disappear with the other small exterior fittings.
function shield(b:Fixture,start:number,end:number,paint:number){
  const lo=start*deg+.00145,hi=end*deg-.00145
  const angles=[lo]
  for(let i=Math.floor(lo/(9*deg))+1;i*9*deg<hi-.003;i++)angles.push(i*9*deg)
  angles.push(hi)
  const cross=(a:number)=>[[1.481,.001],[1.481,.004],[1.485,skin],[rim(a)-.006,skin],
    [rim(a),.003],[rim(a),.0004]].map(([r,z])=>polar(r,a,z))
  let previous=cross(lo)
  for(const a of angles.slice(1)){
    const row=cross(a)
    for(let j=0;j<row.length-1;j++)
      b.quad(previous[j],previous[j+1],row[j+1],row[j],j===2?paint:aluminum,j===2?'paint':'anodized')
    previous=row
  }
  for(const a of [lo,hi]){
    const bottom=a===lo?skin:.001,top=a===lo?.001:skin
    b.quad(polar(1.481,a,bottom),polar(1.481,a,top),polar(rim(a),a,top),polar(rim(a),a,bottom),steel,'metal')
    const dir=a===lo?1:-1
    b.detail(()=>{
      for(let k=0;k<20;k++){
        const r=1.504+.036*k
        b.stud(polar(r,a+dir*.014/r,skin+.00045),.0032,.0018,nickel)
      }
    })
  }
  b.detail(()=>{
    const count=Math.round((hi-lo)*2.19/.031)
    for(let j=0;j<=count;j++){
      const a=lo+.009+(hi-lo-.018)*j/count
      b.stud(polar(rim(a)-.017,a,skin+.00045),.0034,.0018,nickel)
    }
  })
}
function joint(b:Fixture,a:number,inner:number,outer:number){
  b.at(polar((inner+outer)*.5,a,.0019),()=>{
    b.box([0,0,0],[outer-inner,.014,.001],0x636462,'anodized')
  },[0,0,a])
}
function division(b:Fixture,a:number){
  // Terminate the inner joints at the cylindrical barrel, including
  // its offset below the module centre.
  const q=.005*Math.cos(a)-.387*Math.sin(a)
  const inner=q+Math.sqrt(q*q+.862**2-.387**2-.005**2)
  const w=1.469-inner
  b.at(polar(inner+w/2,a,skin),()=>{
    b.box([0,0,.00023],[w,.0035,.0009],0x767570,'paint')
    b.detail(()=>{
      const n=Math.floor(w/.037)
      for(const s of both)for(let i=1;i<n;i++)
        b.stud([w*(i/n-.5),s*.011,.00052],.003,.0018,nickel)
    })
  },[0,0,a])
}

// The instanced washer has a flat underside. Give it a shallow landing
// with a bevel, keeping the thin lip below the occlusion ray origin.
function mounting(b:Fixture,x:number,y:number,z:number,r:number,color:number){
  b.turn([x,y,z],[[r*1.44,-.0001],[r*1.25,.0006],[0,.0006]],color,10,'metal')
  b.bolt(x,y,z+.0006,r)
}

// Four small washers surround an inset centre.
function cluster(b:Fixture,x:number,y:number,z:number){
  b.detail(()=>{
    b.turn([x,y,z],[[.011,-.0001],[.009,.0006],[.006,.0006],[.005,.0002]],steel,12,'metal')
    b.disc([x,y,z+.0001],.0052,.00055,seal,'rubber',10)
    for(const s of both)for(const t of both)mounting(b,x+.016*s,y+.016*t,z,.0065,0x767472)
  })
}
function fasteners(b:Fixture){
  const positions=[
    [.194,1.302],[-.19,1.298],[.187,.869],[-.182,.852],
    [.292,.53],[-.292,.53],[.589,1.055],[-.589,1.055],
    [1.236,.678],[-1.213,.688],[1.147,-.336],[-1.156,-.362],
    [.994,-.772],[-.966,-.762],[.778,-1.062],[-.809,-1.036],
    [1.059,1.413],[1.653,.629],[1.745,.245],[1.659,-.636],
    [1.312,-1.118],[.815,-1.559],[1.212,-1.588],
    [-1.677,.56],[-1.71,.223],[-1.353,-1.153],[-.862,-1.553],[-1.252,-1.584],
  ]
  for(const [x,y] of positions)cluster(b,x,y,skin)
  // Keep paired rows parallel to the joints, including on the clipped
  // panels either side of the manipulator and the exposed facility.
  b.detail(()=>{
    for(let i=0;i<216;i++){
      const a=(i+.5)*tau/216
      for(const r of [1.453,1.508]){
        if(r>1.48&&(a>66.8*deg&&a<144.6*deg||a>256*deg&&a<284*deg))continue
        b.stud(polar(r,a,skin+.0004),.003,.0018,0xa5a5a2)
      }
    }
    for(let i=0;i<60;i++){
      const a=i*tau/60
      if(a>139*deg&&a<204*deg)continue
      const [x,y]=polar(1.416,a,0)
      if(Math.hypot(Math.abs(x)-.899,y-.456)<.478)continue
      mounting(b,x,y,skin,.0085,0xb5b0a6)
    }
  })
}

// The plate numbers visible from the porch follow the flight photographs.
// These stencils are in the plane of their individual shields.
function identification(b:Fixture){
  const labels=[
    [1,1.758,.875,118],[2,1.302,1.565,140],[7,-1.478,-1.311,-49],
    [10,1.157,-1.662,35],[11,1.789,-.716,68],
    [16,-1.248,-.586,-64],[17,1.329,.02,91],[18,1.051,-.877,50],
  ]
  for(const [id,x,y,a] of labels){
    b.tag([x,y,skin+.00043],.164,.037,'JPMC2-'+String(id).padStart(2,'0'),'stencil',a*deg)
  }
  for(const [x,y,a] of [[1.268,-1.611,.661],[1.69,-.794,-2.05],[-1.404,-1.431,-2.224]]){
    b.at([x,y,skin],()=>{
      b.detail(()=>{
        b.panel([0,0,.0007],[.061,.065,.0014],0xc5c4bb,.003,.0003)
        b.box([-.006,0,.0017],[.031,.017,.0009],0x1f2425,'paint')
        b.quad([.004,-.016,.0022],[.024,-.0005,.0022],[.024,.0005,.0022],[.004,.016,.0022],0x1f2425)
      })
    },[0,0,a])
  }
}

function fairing(b:Fixture){
  // Plane breaks and tip heights from island 6 of JEM_PM. The fasteners
  // on its face follow the same grid as the flush panels below it.
  b.at([-1.742,-.53,0],()=>{
    const row=(w:number,y:number,z:number):XYZ[]=>[[-w,y,z],[w,y,z]]
    const sections=[row(.181,-.606,.149),row(.229,-.336,.21),row(.229,.376,.21),row(.114,.646,.012)]
    const base=[row(.216,-.606,.004),row(.264,-.336,.004),row(.264,.376,.004),row(.114,.646,.004)]
    for(const [i,s] of sections.entries()){
      if(i===0)continue
      const p=sections[i-1],q=base[i-1],r=base[i]
      b.quad(p[0],p[1],s[1],s[0],i===2?ash:ivory)
      b.quad(q[0],p[0],s[0],r[0],aluminum)
      b.quad(p[1],q[1],r[1],s[1],0xc6c7c1)
    }
    b.quad(base[0][0],base[0][1],sections[0][1],sections[0][0],silver)
    b.quad(sections[3][0],sections[3][1],base[3][1],base[3][0],aluminum)
    for(const s of both)cluster(b,0,.02+s*.197,.21)
    b.detail(()=>{
      for(const s of both){
        for(let i=0;i<21;i++)b.stud([s*.213,-.314+i*.033,.2105],.0036,.002,nickel)
        const y=s<0?-.321:.36
        b.box([0,y+s*.014,.2102],[.458,.002,.001],0x878780,'anodized')
        for(let i=0;i<13;i++)b.stud([-.198+i*.033,y,.2105],.0035,.002,nickel)
      }
    })
  },[0,0,.283])
}

// Hollow seats at the perimeter of the shield. A short flare and a
// separate lip keep the dark socket visible at a glancing angle.
function seats(b:Fixture){
  for(const a of [18.5,32.5,61.8,160,184.5,216,230.8,250,290,319.2,350.5]){
    const angle=a*deg
    b.at(polar(rim(angle)-.093,angle,skin),()=>{
      b.panel([0,0,.003],[.123,.083,.008],0xb1b3b0,.015,.002,'anodized')
      b.turn([0,0,0],[[.047,.005],[.045,.012],[.033,.022],[.032,.048],[.036,.05],[.036,.056],
        [.034,.058],[.025,.058],[.023,.055],[.023,.012]],silver,20,'machined')
      b.disc([0,0,.011],.024,.003,seal,'rubber',20)
      b.detail(()=>{
        b.corners([0,0,.007],.099,.051,.0043)
        b.panel([-.116,.008,.0009],[.062,.072,.0018],nickel,.0015,.0003)
        b.box([-.121,.008,.0021],[.002,.071,.0008],0x737571,'paint')
        b.box([-.116,.008,.0022],[.06,.0015,.0009],0x737571,'paint')
      })
    },[0,0,angle])
  }
}

// T-shaped fixture on the aft shield. The foot, plate and two raised
// guides are distinct from the gold rail that crosses above it.
function latch(b:Fixture){
  b.at([1.77,-.39,skin],()=>{
    b.panel([0,0,.004],[.247,.351,.008],silver,.008,.0016,'anodized')
    b.panel([0,0,.009],[.148,.292,.005],charcoal,.016,.0015,'rubber')
    b.panel([0,0,.013],[.14,.284,.007],aluminum,.016,.001,'machined')
    b.panel([0,0,.021],[.124,.13,.012],0x818180,.008,.0015,'anodized')
    b.turn([0,0,0],[[.061,.023],[.06,.041],[.044,.049],[.039,.094],
      [.045,.101],[.045,.11],[.04,.114],[0,.114]],steel,24,'machined')
    b.rod([0,-.085,.114],[0,.085,.114],.016,0xdad5c4,'paint',18)
    b.detail(()=>{
      for(const s of both){
        b.rod([0,s*.083,.114],[0,s*.087,.114],.0165,0xb98c46,'anodized',16)
        b.panel([0,s*.083,.018],[.086,.004,.004],silver,.0014,.0008)
      }
      b.corners([0,0,.008],.208,.315)
      b.corners([0,0,.027],.101,.102,.005)
    })
  },[0,0,1.248])
}

export function jemPanels(){
  const site=new Worksite('Kibo port shields')
  site.add(240,b=>b.face(origin,Z.clone().negate(),Y,()=>{
    well(b)
    // The long edges line up with the handrails, even where their
    // centres miss a whole degree on the circumference.
    for(const [a,h,c] of [[-76.6,-46.2,ivory],[-46.2,-2.46,ash],[-2.46,32.4,0xd2d3d2],
      [32.4,66.9,ash],[144.3,173.4,ivory],[173.4,225,0xd3d4d2],[225,256.5,ash]]){
      shield(b,a,h,c)
      joint(b,a*deg,1.476,rim(a*deg)-.006)
    }
    for(const a of [64.8,115.2,212,326.5])division(b,a*deg)
    fasteners(b)
    identification(b)
    fairing(b)
    seats(b)
    latch(b)
  }))
  return site
}
