// The top and forward faces of Z1. The JSC assembly has the layout of the
// machined frame but draws each channel as two bare sheets. KSC-00pp1392 is
// a square view of the flanges, pockets, bores and visual targets, and
// KSC-00pp1060 shows the forward berthing ring. All stations are measured on
// the source mesh, so the handrails and connectors keep their mounting faces.
import {ExtrudeGeometry,Float32BufferAttribute,Matrix4,Path,Shape,Vector3} from 'three'
import {TessellateModifier} from 'three/addons/modifiers/TessellateModifier.js'
import {
  Worksite,V,X,Y,Z,tau,aluminum,silver,steel,seal,charcoal,black,champagne,
  type Fixture,type XYZ,
} from './machine'

type Point=[number,number]
const olive=0xa39a74,edge=0xb3aa84,pocket=0x8b8464
const ringMetal=0x5f6266,blanket=0xd8d5cb,paint=0xe2e0d9
const both=[-1,1]
const level=.697,deep=.139

// Occlusion is baked at the vertices. A broad plate whose only vertices
// are down in its corners would be dark from edge to edge in the shade.
const divide=(geometry:ExtrudeGeometry,edge:number)=>new TessellateModifier(edge,5).modify(geometry)
// Openings in a row share collinear corners. The cap can join three of them
// into a triangle without area, which has no normal.
function prune(geometry:ExtrudeGeometry){
  const {position,normal,uv}=geometry.attributes,keep:number[]=[]
  for(let i=0;i<position.count;i+=3)
    if(normal.getX(i)**2+normal.getY(i)**2+normal.getZ(i)**2>.5)keep.push(i,i+1,i+2)
  if(keep.length===position.count)return
  for(const [name,a] of [['position',position],['normal',normal],['uv',uv]] as const)
    geometry.setAttribute(name,new Float32BufferAttribute(keep.flatMap(i=>Array.from({length:a.itemSize},(_,k)=>a.getComponent(i,k))),a.itemSize))
}
// A plate cut from flat stock, with bores and a broken edge.
export function slab(b:Fixture,outline:Point[],z:number,thick:number,color:number,
  {holes=[],bevel=.0016,round=1,finish='anodized',broad=false,curve=22}:{holes?:(Point[]|[number,number,number])[];bevel?:number;round?:number;finish?:'anodized'|'metal'|'paint';broad?:boolean|number;curve?:number}={}){
  const shape=new Shape()
  outline.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y))
  shape.closePath()
  for(const hole of holes){
    const path=new Path()
    if(typeof hole[0]==='number'){
      const [x,y,r]=hole as [number,number,number]
      path.absarc(x,y,r+bevel,0,tau,true)
    }else (hole as Point[]).forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y))
    shape.holes.push(path)
  }
  const geometry=new ExtrudeGeometry(shape,{depth:thick-2*bevel,bevelEnabled:true,
    bevelThickness:bevel,bevelSize:bevel,bevelOffset:-bevel,bevelSegments:round,curveSegments:curve})
  prune(geometry)
  b.piece(broad?divide(geometry,broad===true?.075:broad):geometry,new Matrix4().makeTranslation(0,0,z+bevel),color,finish)
  geometry.dispose()
}
// Move every side of a convex plate inward by the width of its rim.
export function inset(points:Point[],by:number):Point[]{
  const n=points.length
  const area=points.reduce((sum,[x,y],i)=>sum+x*points[(i+1)%n][1]-y*points[(i+1)%n][0],0)
  const s=Math.sign(area)
  const side=(i:number)=>{
    const [x,y]=points[i],[u,v]=points[(i+1)%n],l=Math.hypot(u-x,v-y)
    const nx=-(v-y)/l*s,ny=(u-x)/l*s
    return [nx,ny,nx*x+ny*y+by]
  }
  return points.map((_,i)=>{
    const [a,c,e]=side((i+n-1)%n),[f,g,h]=side(i)
    const det=a*g-c*f
    return [(e*g-c*h)/det,(a*h-e*f)/det]
  })
}
export function chamfer(x0:number,x1:number,y0:number,y1:number,c:number):Point[]{
  return [[x0+c,y0],[x1-c,y0],[x1,y0+c],[x1,y1-c],[x1-c,y1],[x0+c,y1],[x0,y1-c],[x0,y0+c]]
}

interface Section {top?:number;depth?:number;lip?:number;color?:number;solid?:boolean}
// One open machined channel. Its two webs carry inward flanges with a row
// of fasteners. Ribs divide the floor into bays, each with a relieved centre.
function channel(b:Fixture,from:Point,to:Point,width:number,{top=0,depth=deep,lip=.03,color=olive,solid=false}:Section={}){
  const dx=to[0]-from[0],dy=to[1]-from[1],length=Math.hypot(dx,dy)
  b.at([from[0],from[1],top],()=>{
    const h=width*.5,web=.008,cap=.009,floor=depth+top
    const reach=Math.min(lip,h*.45)
    const profile:Point[]=[[h,-floor],[h,-.0022],[h-.0022,0],[h-reach+.0016,0],[h-reach,-.0016],
      [h-reach,-cap],[h-web,-cap-.003],[h-web,.008-floor]]
    const cuts=Math.max(1,Math.ceil(length/.11))
    for(const s of both)for(let i=1;i<profile.length;i++){
      const [y,z]=profile[i-1],[v,w]=profile[i]
      const tone=i===2||i===4?edge:i>5?pocket:color
      for(let k=0;k<cuts;k++){
        const x0=length*k/cuts,x1=length*(k+1)/cuts
        const strip:XYZ[]=[[x0,s*y,z],[x0,s*v,w],[x1,s*v,w],[x1,s*y,z]]
        if(s<0)strip.reverse()
        b.quad(strip[0],strip[1],strip[2],strip[3],tone,'anodized')
      }
    }
    const bays=Math.max(1,Math.round(length/.23)),pitch=length/bays,inside=h-web
    for(let i=0;i<bays;i++){
      const x0=i*pitch,x1=x0+pitch
      const rim=Math.min(.026,inside*.4)
      const open=!solid&&pitch>.13
      slab(b,[[x0,-inside],[x1,-inside],[x1,inside],[x0,inside]],-floor,.007,pocket,
        {holes:open?[chamfer(x0+rim+.007,x1-rim-.007,-inside+rim,inside-rim,.021)]:[],bevel:.0009})
      if(i){
        // The rib is cut away in the middle for the harness.
        const crown=-floor+(floor-.022)*.58
        b.local(new Matrix4().makeBasis(Y,Z,X).setPosition(x0-.0035,0,0),()=>slab(b,[[-inside,-floor],[inside,-floor],[inside,-.02],[inside-.017,-.02],
          [inside-.036,crown],[-inside+.036,crown],[-inside+.017,-.02],[-inside,-.02]],0,.007,color,{bevel:.0009}))
      }
    }
    const count=Math.max(2,Math.round((length-.06)/.105))
    for(const s of both)for(let i=0;i<=count;i++)
      b.bolt(.03+(length-.06)*i/count,s*(h-reach*.54),0,.0046)
  },[0,0,Math.atan2(dy,dx)])
}

// A white painted disc with the dark centre and index marks used to aim
// the arm and shuttle cameras. The face stands off its supporting frame.
function target(b:Fixture,r:number,stand:number){
  const hub=r*.36
  b.turn([0,0,0],[[r-.004,-.006],[r,-.004],[r,.0028],[r-.002,.0045],[hub+.002,.0045],[hub,.003],[hub,-.0005]],paint,56,'paint')
  b.turn([0,0,0],[[hub,-.0005],[hub*.86,-.0005],[hub*.84,.002],[hub*.42,.002],[hub*.4,-.0002],[0,-.0002]],black,40,'paint')
  b.turn([0,0,0],[[0,-.006],[r-.004,-.006]],aluminum,40)
  b.turn([0,0,0],[[r*.44,-stand],[r*.44,-.006]],steel,28,'anodized')
  b.detail(()=>{
    for(let i=0;i<3;i++)b.at([0,0,.0048],()=>b.box([0,r*.66,0],[r*.035,r*.3,.0009],charcoal,'paint'),[0,0,i*tau/3])
    for(let i=0;i<12;i++)if(i%4!==0)b.at([0,0,.0048],()=>b.box([0,r*.87,0],[r*.022,r*.07,.0009],0x8e2f22,'paint'),[0,0,i*tau/12])
  })
  for(let i=0;i<6;i++){
    const a=(i+.5)*tau/6+.26
    b.bolt(r*.72*Math.cos(a),r*.72*Math.sin(a),.0045,.0052)
  }
}

// One corner of the former P6 interface. The plate has a raised rim, a
// flanged alignment bore and a pinned clevis on the outer edge.
function corner(b:Fixture,side:number,front:boolean){
  const u=(x:number)=>x*side
  const v0=front?-3.387:-5.668,v1=front?-3.495:-5.555,v2=front?-4.068:-5.129
  const heel=front?1.324:1.171
  const plate:Point[]=[[u(1.435),v0],[u(.748),v0],[u(.748),v1],[u(heel),v2],[u(1.435),v2]]
  const bore:Point=[u(1.067),front?-3.574:-5.478]
  slab(b,plate,-.014,.009,pocket,{holes:[[...bore,.1]],broad:true})
  const inner=inset(plate,.026)
  slab(b,plate,-.0055,.0055,olive,{holes:[inner],bevel:.0012})
  slab(b,Array.from({length:44},(_,i):Point=>[bore[0]+.135*Math.cos(tau*i/44),bore[1]+.135*Math.sin(tau*i/44)]),
    -.0055,.0055,olive,{holes:[[...bore,.1]],bevel:.0012})
  // Ribs run from the bore to each corner of the plate.
  for(const [x,y] of inner){
    const dx=x-bore[0],dy=y-bore[1],l=Math.hypot(dx,dy)
    if(l<.16)continue
    b.at([bore[0],bore[1],-.0004],()=>b.box([(l+.125)*.5,0,-.0026],[l-.115,.011,.0052],edge,'anodized'),[0,0,Math.atan2(dy,dx)])
  }
  for(let i=0;i<plate.length;i++){
    const a=plate[i],c=plate[(i+1)%plate.length],l=Math.hypot(c[0]-a[0],c[1]-a[1])
    const d:Point=[(c[0]-a[0])/l,(c[1]-a[1])/l]
    const w=inset(plate,.0045)[i]
    b.at([w[0],w[1],0],()=>b.box([l*.5-.0045,0,-.0765],[l-.009,.008,.125],olive,'anodized'),[0,0,Math.atan2(d[1],d[0])])
    const count=Math.max(1,Math.round((l-.05)/.1)),q=inset(plate,.0135)[i]
    for(let k=1;k<count;k++)b.bolt(q[0]+d[0]*l*k/count,q[1]+d[1]*l*k/count,0,.0046)
  }
  b.turn([bore[0],bore[1],0],[[.121,-.003],[.121,.0035],[.1185,.0055],[.1,.0055],[.0965,.0025],[.0945,-.0005],[.0945,-.062]],silver,48,'machined')
  b.turn([bore[0],bore[1],0],[[.0945,-.062],[.081,-.066],[.081,-.15],[0,-.15]],charcoal,40,'anodized')
  for(let i=0;i<12;i++){
    const a=(i+.5)*tau/12
    b.bolt(bore[0]+.1095*Math.cos(a),bore[1]+.1095*Math.sin(a),.0055,.0046)
  }
  const base=front?-3.387:-5.668
  // Draw the clevis with its nose along +Y, away from the frame.
  b.at([bore[0],base,0],()=>{
    const nose=.183,axis=-.068,r=.049
    b.local(new Matrix4().makeBasis(V([-1,0,0]),Z,Y),()=>
      slab(b,chamfer(-.137,.137,-.134,-.004,.01),0,.012,olive,{bevel:.002}))
    for(const x of [-.045,.045])for(const z of [-.028,-.11])b.bolt(x*2.7,.012,z,.0068,Y)
    const cheek:Point[]=[[.004,-.134],[.106,-.127],
      ...Array.from({length:13},(_,i):Point=>{
        const a=-Math.PI/2+Math.PI*i/12
        return [nose-r+.002+r*Math.cos(a),axis+r*Math.sin(a)]
      }),[.106,-.005],[.004,-.003]]
    for(const s of both){
      // Local X of the profile points out of the clevis, Y is zenith.
      b.local(new Matrix4().makeBasis(Y,Z,X).setPosition(s*.09-.02,0,0),()=>
        slab(b,cheek,0,.04,olive,{holes:[[nose-r,axis,.021]],bevel:.0035,round:2}))
      b.face([s*.11,nose-r,axis],V([s,0,0]),Z,()=>{
        b.turn([0,0,0],[[.031,0],[.031,.004],[.029,.0055],[.021,.0055],[0,.0055]],steel,28,'machined')
        b.bolt(0,0,.0055,.011)
      })
    }
    b.rod([-.112,nose-r,axis],[.112,nose-r,axis],.0205,silver,'metal',24)
    b.box([0,.03,-.068],[.142,.036,.112],pocket,'anodized')
  },[0,0,front?0:Math.PI])
}

function horn(b:Fixture,u:number){
  const outline:Point[]=[[-.098,0],[.098,0],[.061,.186],[.05,.222],[.03,.246],[0,.256],[-.03,.246],[-.05,.222],[-.061,.186]]
  b.at([u,-3.496,0],()=>{
    slab(b,outline,-deep,deep,olive,{bevel:.012,round:4})
    slab(b,inset(outline.slice(0,3).concat(outline.slice(8)),.03),-.001,.003,edge,{bevel:.0012})
    for(const y of [.05,.15])b.bolt(0,y,.002,.0066)
  })
}

// The central claw that pulled P6 onto the frame during berthing.
function capture(b:Fixture){
  const outer:Point[]=[[-.264,-4.79],[.204,-4.79],[.204,-4.262],[-.264,-4.262]]
  slab(b,outer,-deep,deep,olive,{holes:[chamfer(-.189,.129,-4.709,-4.343,.026)],bevel:.003,round:2})
  for(const v of [-4.752,-4.3])for(let i=0;i<5;i++)b.bolt(-.226+i*.098,v,0,.0055)
  for(const u of [-.228,.167])for(let i=1;i<4;i++)b.bolt(u,-4.752+i*.113,0,.0055)
  const u0=-.05
  b.panel([u0,-4.523,.006],[.178,.5,.014],0x74777a,.018,.0025,'anodized')
  b.panel([u0,-4.523,.017],[.104,.27,.012],silver,.012,.002,'metal')
  b.corners([u0,-4.523,.013],.142,.456,.0072)
  for(const s of both){
    const at=-4.523+s*.115
    // Two forged jaws, wide at the pivot and curling over at the tip.
    const spine=Array.from({length:19},(_,i)=>{
      const t=i/18,a=-.24+2.05*t
      return {p:[s*(.034+.094*Math.sin(a)),.035+.27*t-.012*t*t] as Point,w:.027*(1-.62*t**1.5)}
    })
    const normal=(i:number):Point=>{
      const a=spine[Math.max(0,i-1)].p,c=spine[Math.min(18,i+1)].p,l=Math.hypot(c[0]-a[0],c[1]-a[1])
      return [-(c[1]-a[1])/l,(c[0]-a[0])/l]
    }
    const row=(k:number)=>spine.map(({p,w},i):Point=>{
      const [x,y]=normal(i)
      return [p[0]+x*w*k,p[1]+y*w*k]
    })
    const outline=[...row(1),...row(-1).reverse()]
    b.local(new Matrix4().makeBasis(Y,Z,X).setPosition(u0-.0165,at,0),()=>
      slab(b,outline,0,.033,0x54575b,{bevel:.0045,round:3}))
    for(const j of both)b.panel([u0+j*.031,at,.037],[.013,.084,.052],aluminum,.01,.0022,'metal')
    b.rod([u0-.044,at,.041],[u0+.044,at,.041],.0125,steel,'metal',22)
    b.face([u0+.0375,at,.041],X,Z,()=>b.bolt(.018,.01,0,.0052))
  }
  b.detail(()=>{
    b.rod([u0,-4.602,.03],[u0,-4.444,.03],.011,champagne,'machined',18)
    b.panel([u0,-4.352,.0145],[.07,.046,.004],aluminum,.004,.001,'metal')
    b.tag([u0,-4.352,.0168],.06,.034,'P6  •  CLA','serial')
  })
}

export function frame(b:Fixture){
  b.face([0,level,0],Y,X,()=>{
    for(const s of both)for(const front of [true,false])corner(b,s,front)
    channel(b,[-.747,-3.442],[.747,-3.442],.11)
    channel(b,[-.747,-5.612],[.747,-5.612],.111)
    for(const s of both)channel(b,[s*1.38,-5.128],[s*1.38,-4.069],.11)
    // The two uprights over the bay for the antenna mast.
    channel(b,[-1.324,-4.823],[1.324,-4.823],.155)
    channel(b,[-1.324,-5.161],[1.324,-5.161],.155)
    const low={top:-.004}
    channel(b,[0,-5.556],[0,-5.24],.146,low)
    channel(b,[0,-5.082],[0,-4.901],.146,low)
    channel(b,[-1.245,-5.082],[-1.245,-4.901],.16,low)
    channel(b,[1.253,-5.082],[1.253,-4.901],.146,low)
    channel(b,[.544,-4.744],[.544,-4.121],.146,low)
    channel(b,[.558,-4.041],[1.324,-4.041],.11,low)
    channel(b,[-.244,-3.957],[.194,-3.957],.102,{...low,lip:.022})
    // Eight-way load paths meet under the central claw.
    const brace={top:-.008}
    channel(b,[-.225,-4.344],[-1.014,-3.723],.146,brace)
    channel(b,[.165,-4.391],[1.008,-3.72],.146,brace)
    channel(b,[-.204,-4.29],[-.446,-3.498],.15,brace)
    channel(b,[.114,-4.28],[.445,-3.498],.15,brace)
    channel(b,[-1.012,-5.326],[-.19,-4.672],.146,brace)
    channel(b,[1.003,-5.32],[.167,-4.654],.146,brace)
    b.panel([.508,-5.396,-.133],[.876,.326,.006],pocket,.008,.0012,'anodized')
    b.corners([.508,-5.396,-.13],.83,.28,.0055)
    horn(b,-.4445)
    horn(b,.4445)
    capture(b)
    for(const s of both){
      b.at([s*.849,-5.719,-.0695],()=>{
        b.panel([0,0,0],[.194,.1,.135],olive,.01,.003,'anodized')
        b.corners([0,0,.0675],.15,.062,.0066)
      })
    }
    for(const [u,v] of [[-1.091,-3.866],[-.908,-5.19]])b.at([u,v,.016],()=>target(b,.147,.026))
    keel(b)
  })
}

// The keel fitting outboard of the starboard mast.
function keel(b:Fixture){
  const top=.003,hub:Point=[2.311,-3.79]
  channel(b,[1.6,-3.615],[2.36,-3.61],.168,{top,color:0xb6ae90})
  channel(b,[2.065,-4.428],[2.478,-3.905],.146,{top:-.001,color:0xb6ae90})
  const plate:Point[]=[[2.21,-3.53],[2.515,-3.526],[2.645,-3.797],[2.5,-3.985],[2.36,-3.99],[2.14,-3.83],[2.13,-3.66]]
  slab(b,plate,-deep,deep+.0045,0xb6ae90,{holes:[[...hub,.1]],bevel:.004,round:2,broad:true})
  const row=inset(plate,.024)
  for(const [i,a] of row.entries()){
    const c=row[(i+1)%row.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]),count=Math.max(1,Math.round(l/.1))
    for(let k=0;k<count;k++){
      const x=a[0]+(c[0]-a[0])*k/count,y=a[1]+(c[1]-a[1])*k/count
      if(Math.hypot(x-hub[0],y-hub[1])>.165)b.bolt(x,y,.0045,.0052)
    }
  }
  b.at([hub[0],hub[1],.018],()=>target(b,.155,.05))
}

// Quilted insulation closing the bore. Concentric and radial seams pull
// the cloth down between them, with a fold where each pair crosses.
function closeout(b:Fixture,radius:number){
  const rings=21,count=120
  const rows=Array.from({length:rings+1},(_,j)=>{
    const r=radius*(1-j/rings)
    return Array.from({length:count},(_,i):XYZ=>{
      const a=tau*i/count
      const circle=Math.min(...[.34,.68].map(k=>Math.abs(r-radius*k)))
      const spoke=r*Math.abs(Math.sin(4*(a+.2)))/4
      const seam=Math.min(circle,r<radius*.34?1:spoke)
      const pull=.017*(1-Math.exp(-seam/.045))
      const fold=.0035*Math.sin(9*a+13*r)*Math.exp(-seam/.09)+.0018*Math.sin(23*a-19*r)
      return [r*Math.cos(a),r*Math.sin(a),pull+fold*Math.min(1,r*4)]
    })
  })
  b.loft(rows.slice(0,-1),blanket,'soft')
  const last=rows[rings-1]
  for(let i=0;i<count;i+=2)b.quad([0,0,last[0][2]],last[i],last[i+1],last[(i+2)%count],blanket,'soft')
}

function ring(b:Fixture){
  b.turn([0,0,0],[
    [1.012,0],[1.012,.018],[1.009,.021],[.986,.024],[.984,.027],[.984,.1],[.986,.103],[1.009,.106],
    [1.012,.109],[1.012,.13],[1.0085,.134],[.931,.134],[.928,.131],[.928,.122],
  ],ringMetal,112,'anodized')
  b.turn([0,0,0],[[.928,.122],[.9265,.1265],[.9215,.129],[.9165,.1265],[.915,.122]],seal,112,'rubber')
  b.turn([0,0,0],[[.915,.122],[.915,.131],[.912,.134],[.889,.134],[.8855,.1305],[.8855,.078],[.879,.074],[.879,.05],[.8855,.046],[.8855,0]],ringMetal,112,'anodized')
  for(let i=0;i<48;i++){
    const a=(i+.5)*tau/48
    b.bolt(.97*Math.cos(a),.97*Math.sin(a),.134,i%6===0?.0092:.0066)
    b.detail(()=>b.at([0,0,.0635],()=>b.box([.9975,0,0],[.029,.007,.074],0x6d7074,'anodized'),[0,0,a]))
  }
  // Four manual latches ride on the inner land.
  for(let i=0;i<4;i++)b.at([0,0,0],()=>{
    b.panel([.845,0,.066],[.074,.19,.082],silver,.01,.003,'metal')
    b.panel([.821,0,.112],[.05,.112,.016],0x44474b,.008,.002,'anodized')
    b.corners([.845,0,.107],.055,.163,.0062)
    b.rod([.812,-.073,.084],[.812,.073,.084],.0125,steel,'metal',18)
    b.rod([.812,.045,.084],[.766,.045,.108],.0075,champagne,'metal',14)
    b.tag([.862,-.053,.1078],.03,.012,'L'+(i+1),'port',Math.PI/2)
  },[0,0,(i+.5)*tau/4+.11])
}

function pods(b:Fixture){
  // Drawn in station axes, about the centre of the ring.
  for(const s of both){
    b.local(new Matrix4().makeTranslation(0,0,s*.3965-.1535),()=>{
      const profile:Point[]=[[-3.313,-.712],[-3.11,-.712],[-2.958,-.398],[-3.313,-.398]]
      slab(b,profile,0,.307,olive,{bevel:.007,round:3,broad:true})
      const face=V([.9,-.4356,0]).normalize()
      b.face([-3.034,-.555,.1535],face,Z,()=>{
        b.panel([0,0,.001],[.318,.278,.006],edge,.012,.0018,'anodized')
        b.corners([0,0,.004],.286,.246,.0062)
        b.at([0,0,.02],()=>target(b,.122,.017))
      })
      for(const z of [-.0005,.3075])b.face([-3.16,-.553,z],V([0,0,z<0?-1:1]),Y,()=>{
        b.panel([z<0?.02:-.02,0,.0005],[.17,.21,.004],pocket,.022,.001,'anodized')
        b.corners([z<0?.02:-.02,0,.0025],.145,.185,.005)
      })
    })
  }
}

export function berthing(b:Fixture){
  b.face([-3.385,-.4795,.0015],X,Y,()=>{
    ring(b)
    b.at([0,0,-.108],()=>closeout(b,.93))
    for(const y of [-.2065,.2285])channel(b,[-.954,y],[.954,y],.102,{depth:.1,lip:.022,color:0x8d9091})
    // The bracket stands on four braces between the hub and the ring.
    for(let i=0;i<4;i++){
      const a=(i+.5)*tau/4-.16,c=Math.cos(a),s=Math.sin(a)
      channel(b,[.12*c,.12*s],[.884*c,.884*s],.085,{top:.062,depth:.052,lip:.02,color:0x85898b,solid:true})
    }
    b.turn([0,0,0],[[.17,-.01],[.17,.062],[.166,.066],[.13,.066],[.127,.07],[0,.07]],0x7b7f82,44,'anodized')
    for(let i=0;i<8;i++)b.bolt(.148*Math.cos(i*tau/8),.148*Math.sin(i*tau/8),.066,.0074)
    channel(b,[-.243,-.0755],[.24,-.0755],.3,{top:.206,depth:.135,lip:.036})
  })
  pods(b)
  b.face([-3.34,.146,.084],X,Y,()=>target(b,.224,.046))
  const tilt=V([.783,-.622,0]).normalize()
  b.face([-3.434,-.901,-.011],tilt,Z,()=>{
    b.panel([0,0,-.022],[.325,.322,.012],0x8d9091,.018,.0025,'anodized')
    b.corners([0,0,-.016],.278,.276,.0062)
    target(b,.147,.017)
  })
}

// A Ku-band transmitter in its fitted blanket. The cloth is laced at the
// back plate and slack enough at the corners to form a few long folds.
function wrapped(b:Fixture,w:number,h:number,d:number,phase:number,marked=true){
  const count=72,n=4.6
  const loop=(t:number):XYZ[]=>{
    // Close the crown over the last quarter of the depth.
    const lid=Math.max(0,(t-.78)/.22),z=d*(t<.78?t/.78*.86:.86+.14*Math.sin(lid*Math.PI/2))
    const shrink=1-.13*(1-Math.sqrt(Math.max(0,1-lid*lid)))-(t<.06?.018:0)
    return Array.from({length:count},(_,i):XYZ=>{
      const a=tau*i/count,c=Math.cos(a),s=Math.sin(a)
      const r=(Math.abs(c)**n+Math.abs(s)**n)**(-1/n)
      const crease=.0055*Math.sin(5*a+phase+3.1*t)+.0032*Math.sin(13*a-6*t+phase*2)+.0018*Math.sin(29*a+11*t)
      const k=shrink*(1+crease*(.4+Math.sin(Math.PI*Math.min(1,t)))*2)
      return [w*.5*c*r*k,h*.5*s*r*k,z+.004*Math.sin(3*a+phase)*t]
    })
  }
  const steps=[0,.05,.12,.22,.34,.46,.58,.7,.78,.84,.9,.95,.985,1]
  const rows=steps.map(loop)
  // The crown is a slack sheet from the last hem to the centre.
  const rim=rows.at(-1)!
  for(const k of [.86,.68,.48,.28,.1])rows.push(rim.map(([x,y,z],i):XYZ=>{
    const a=tau*i/count,q=1-k
    return [x*k,y*k,z+.007*Math.sin(Math.PI*q*.5)-.0042*Math.exp(-(((x*k*.8+y*k*.35)/.012)**2))+.0028*Math.sin(7*a+phase+9*k)*k]
  }))
  b.loft(rows,blanket,'soft')
  const end=rows.at(-1)!,middle:XYZ=[0,0,end[0][2]+.0005]
  for(let i=0;i<count;i+=2)b.quad(middle,end[i],end[i+1],end[(i+2)%count],blanket,'soft')
  b.detail(()=>{
    // Lacing tape around the open hem and bound patches over the folds.
    const hem=(t:number)=>loop(t).map(([x,y,z]):XYZ=>[x*1.006,y*1.006,z])
    b.strip(hem(.02),hem(.1),0xb9b4a4,'soft')
    if(marked)for(const s of both)b.at([s*w*.2,-h*.31,d],()=>{
      // Seat the full edge in the slack cover, even in the troughs.
      b.panel([0,0,.002],[.088,.037,.017],0xc9c4b6,.006,.0018,'soft')
      for(const side of both){
        b.rod([-.036,.0145*side,.0104],[.036,.0145*side,.0104],.00092,blanket,'soft',6)
      }
      b.tag([0,0,.0109],.07,.022,s<0?'SGTRC':'KU-BAND',s<0?'stencil':'port')
    })
  })
}
function transmitter(b:Fixture,phase:number){
  // Origin on the outer face of the mounting plate.
  slab(b,chamfer(-.285,.285,-.345,.345,.03),-.038,.038,olive,{bevel:.003,round:2,broad:true,
    holes:both.map(s=>chamfer(Math.min(s*.262,s*.216),Math.max(s*.262,s*.216),-.26,.26,.015))})
  for(const s of both){
    for(let i=0;i<7;i++)b.bolt(s*.274,-.3+i*.1,0,.0055)
    for(let i=0;i<4;i++)b.bolt(-.15+i*.1,s*.329,0,.0055)
  }
  wrapped(b,.412,.625,.212,phase)
  for(const [i,x] of [-.13,-.045,.05,.135].entries()){
    b.cable([[x,-.325,.05],[x*.96,-.352,.045],[x*.9,-.372,.012],[x*.7,-.367,-.034],[x*.5,-.33,-.064]],i%2?.0095:.0125,i%2?0xd4cfbf:0x5a5b5c,'rubber',22,10)
    b.face([x,-.311,.05],V([0,-1,0]),Z,()=>b.turn([0,0,0],[[.018,-.012],[.018,.008],[.015,.011],[.015,.024],[.0,.024]],0x8e8b80,18))
  }
}

// Bolted collars and a clamped harness divide the long mast tubes.
function collar(b:Fixture,z:number,r:number,wide=.021){
  b.turn([0,0,z],[[r-.002,-wide],[r+.016,-wide],[r+.018,-wide+.002],[r+.018,-.003],[r+.0155,-.001],
    [r+.0155,.001],[r+.018,.003],[r+.018,wide-.002],[r+.016,wide],[r-.002,wide]],edge,48,'anodized')
  b.detail(()=>{
    for(let i=0;i<16;i++)b.at([0,0,z],()=>{
      for(const s of both)b.disc([0,r+.0095,s*(wide+.0025)],.0062,.006,steel,'metal',6)
    },[0,0,i*tau/16])
  })
}
function harness(b:Fixture,r:number,from:number,to:number,angle:number){
  b.at([0,0,0],()=>{
    for(const [i,x] of [-.016,.004,.021].entries()){
      const size=i===1?.0085:.0065
      b.cable(Array.from({length:9},(_,k):XYZ=>[x+.002*Math.sin(k*2.1+i),r+size+.0015*Math.cos(k*1.7+i*2),from+(to-from)*k/8]),
        size,i===1?0x3a3b3d:0xcfcabb,'rubber',34,9)
    }
    const count=Math.round((to-from)/.36)
    b.detail(()=>{
      for(let k=0;k<=count;k++)b.at([.002,r+.0095,from+.06+(to-from-.12)*k/count],()=>{
        b.box([0,.0045,0],[.062,.0125,.017],aluminum,'metal',.003)
        for(const s of both)b.face([s*.0265,.011,0],Y,Z,()=>b.disc([0,0,.001],.0046,.004,steel,'metal',6))
      })
    })
  },[0,0,angle])
}

// Tapered forging from the mast collar down to one foot.
function strut(b:Fixture,from:Vector3,to:Vector3,side:Vector3,root:number,tip:number){
  const along=to.clone().sub(from),length=along.length(),z=along.normalize()
  const x=side.clone().addScaledVector(z,-side.dot(z)).normalize(),y=z.clone().cross(x)
  b.local(new Matrix4().makeBasis(x,z,y.negate()).setPosition(from),()=>{
    const shape=(k:number):Point[]=>[[-root*k,0],[root*k,0],[tip*k,length],[-tip*k,length]]
    const hole=inset(shape(1),.02)
    slab(b,shape(1),-.034,.012,cast,{bevel:.002,round:2})
    slab(b,shape(1),.022,.012,cast,{bevel:.002,round:2,holes:[hole]})
    slab(b,shape(.94),-.024,.048,0x8f9496,{bevel:.001,holes:[hole]})
    b.panel([0,length*.52,-.02],[tip*1.1,.016,.05],cast,.002,.0008,'metal')
    for(const s of both)for(const t of [.16,.5,.84]){
      const w=root+(tip-root)*t
      b.bolt(s*(w-.0105),length*t,.034,.0058)
    }
  })
}
function foot(b:Fixture,x:number,z:number,turn:number){
  b.face([x,.702,z],Y,X,()=>b.at([0,0,0],()=>{
    b.panel([0,0,.008],[.19,.17,.022],cast,.022,.003,'metal')
    b.corners([0,0,.019],.145,.125,.0082)
    for(const s of both)b.panel([s*.052,0,.05],[.018,.092,.078],cast,.016,.0028,'metal')
    b.rod([-.075,0,.062],[.075,0,.062],.0165,steel,'metal',24)
    for(const s of both)b.face([s*.075,0,.062],V([s,0,0]),Z,()=>b.disc([0,0,.002],.023,.009,silver,'machined',24))
  },[0,0,turn]))
}

const cast=0xa9adad
export function masts(b:Fixture){
  // Starboard: upright on a flanged square plate.
  b.face([-4.4,level,.9585],Y,X,()=>{
    b.panel([0,0,-.036],[.641,.634,.064],olive,.026,.0035,'anodized')
    for(const s of both)for(let i=0;i<6;i++){
      b.bolt(s*.295,-.27+.108*i,-.004,.0074)
      if(i&&i<5)b.bolt(-.27+.108*i,s*.292,-.004,.0074)
    }
  })
  b.face([-4.452,level,1.02],Y,X,()=>{
    b.turn([0,0,0],[[.232,-.006],[.232,.006],[.2295,.009],[.182,.009],[.178,.013],[.178,.05],[.174,.054],[.15,.054]],cast,52,'metal')
    b.turn([0,0,0],[[.15,0],[.15,2.727]],olive,52,'anodized')
    for(let i=0;i<16;i++)b.bolt(.208*Math.cos((i+.5)*tau/16),.208*Math.sin((i+.5)*tau/16),.009,.0068)
    collar(b,.92,.15)
    collar(b,2.69,.15)
    harness(b,.15,.1,2.6,2.5)
  })
  // Port: laid over at 43 degrees, with a rounded elbow at the gimbal.
  const root=V([-5.063,1.06,-1.96]),bend=V([-4.79,3.19,-4.143]),axis=bend.clone().sub(root).normalize()
  b.tube([root.toArray(),bend.toArray(),[-4.79,3.572,-4.143]],.18,olive,.11,'anodized',48)
  b.face(root.toArray(),axis,X,()=>{
    b.turn([0,0,0],[[0,-.05],[.2,-.05],[.206,-.044],[.206,.062],[.202,.066],[.18,.066]],cast,52,'metal')
    b.turn([0,0,0],[[.206,.004],[.232,.006],[.234,.008],[.234,.022],[.232,.024],[.206,.026]],cast,52,'metal')
    for(let i=0;i<16;i++)b.bolt(.2215*Math.cos((i+.5)*tau/16),.2215*Math.sin((i+.5)*tau/16),.0245,.0066)
    collar(b,1.02,.18)
    collar(b,2.62,.18)
    harness(b,.18,.12,2.5,-1.9)
  })
  const feet=[[-5.42,-1.785,.35],[-4.655,-1.985,-.25],[-5.262,-2.118,1.35]] as const
  for(const [i,[x,z,turn]] of feet.entries()){
    foot(b,x,z,turn)
    const pin=V([x,.764,z])
    const out=pin.clone().sub(root)
    out.addScaledVector(axis,-out.dot(axis)).setLength(.17)
    const start=root.clone().addScaledVector(axis,i===2?-.03:.02).add(out)
    strut(b,start,pin,axis.clone().cross(out),i===2?.085:.125,.04)
  }
  // Blanketed junction box on the starboard tray.
  b.face([-4.56,.701,1.61],Y,X,()=>{
    b.panel([0,0,.005],[.35,.24,.014],olive,.012,.002,'anodized')
    b.corners([0,0,.012],.318,.208,.0062)
    b.at([0,0,.01],()=>wrapped(b,.3,.2,.3,1.3,false))
  })
}

export function zenith(){
  const top=new Worksite('Z1 zenith')
  top.add(558,frame)
  const antennas=new Worksite('Z1 antenna masts')
  antennas.add(558,masts)
  const forward=new Worksite('Z1 berthing ring')
  forward.add(558,berthing)
  const boxes=new Worksite('Z1 transmitters')
  boxes.add(558,b=>{
    const place=(at:XYZ,normal:Vector3,up:Vector3,phase:number)=>b.face(at,normal,up,()=>transmitter(b,phase))
    const n=V([0,.5,-.866]).normalize()
    place([-4.453,2.108,.66],n,V([0,.866,.5]),.4)
    const m=V([-.03,-.26,-.965]).normalize(),up=V([.111,.96,-.262])
    place([-4.952,1.886,-3.321],m,up.addScaledVector(m,-up.dot(m)).normalize(),2.1)
  })
  return [top,antennas,forward,boxes]
}
