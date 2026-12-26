// The zenith side of Zarya: the cover over the unused docking port, the
// video alignment cards around it, two radio antennas on their masts and
// the covered fluid valves. The source has them as printed polygons.
import {Worksite,V,X,Y,tau,aluminum,silver,steel,black,charcoal,champagne,brass,type Fixture,type XYZ} from './machine'
import {Blanket,strap,type Cut} from './blanket'
import {slab,chamfer} from './zenith'

const both=[-1,1],amber=0xb67f3f

// Card with one round mark. The corner is on the plate's own axes so the
// mark stays round, unlike the texel edge of the source texture.
function card(b:Fixture,w:number,h:number){
  slab(b,chamfer(-w/2,w/2,-h/2,h/2,.014),-.004,.008,0xe9e8e2,{bevel:.0012,finish:'paint'})
  b.turn([0,0,.004],[[0,.0011],[.122,.0011],[.1235,.0004]],black,56,'paint')
  // Folded stiffeners and four standoffs on the back.
  b.face([0,0,-.004],V([0,0,-1]),Y,()=>{
    for(const s of both){
      b.panel([s*w*.27,0,.012],[.03,h*.86,.024],0xc4c5bf,.004,.0014,'metal')
      b.panel([0,s*h*.3,.008],[w*.5,.024,.016],0xb7b9b4,.004,.0014,'metal')
      for(const t of both)b.rod([s*w*.27,t*h*.3,.02],[s*w*.27,t*h*.3,.078],.0085,aluminum,'metal',10)
    }
  })
  b.detail(()=>{
    for(const s of both)for(const t of both){
      b.disc([s*w*.27,t*h*.3,.005],.0072,.003,silver,'metal',8)
      b.disc([s*(w/2-.02),t*(h/2-.02),.0045],.0042,.002,steel,'metal',6)
    }
    b.turn([0,0,.0042],[[.158,0],[.158,.0007],[.1565,.0007],[.1565,0]],0x8d8f8c,56,'paint')
  })
}

// Padded cover over the zenith docking port, laced to the collar.
function lid(b:Fixture){
  const n=96,gores=8
  const rows:[number,number][]=[[.62,-.062],[.618,-.03],[.61,-.008],[.592,.002],[.56,.012],[.5,.026],[.41,.041],[.3,.054],[.18,.063],[.08,.067],[.0003,.068]]
  const lift=(r:number,a:number)=>{
    const g=(a/tau*gores)%1,d=Math.min(g,1-g)*2,k=Math.min(1,r/.2)*Math.min(1,Math.max(0,(.6-r)/.06))
    const ringSeam=1-Math.exp(-(((r-.33)/.022)**2))
    return k*(.011*(1-Math.exp(-d*r*11))*(.35+.65*ringSeam)+.0035*Math.sin(9*a+r*31)*Math.sin(23*a-r*17))
  }
  b.loft(rows.map(([r,z])=>Array.from({length:n},(_,i):XYZ=>{const a=tau*i/n;return [r*Math.cos(a),r*Math.sin(a),z+lift(r,a)]})),amber,'soft')
  // Hem rope and the clamp that holds it against the collar.
  b.hoop([0,0,-.052],.622,.0075,0xd9d1bb,'braid',60)
  b.detail(()=>{
    for(let i=0;i<gores;i++)b.at([0,0,0],()=>{
      // Webbing runs over every seam to a buckle at the hem.
      const p=(r:number,s:number):XYZ=>{
        const i=Math.max(1,rows.findIndex(q=>q[0]<=r)),[a,c]=[rows[i-1],rows[i]]
        return [r,s*.013,a[1]+(c[1]-a[1])*(a[0]-r)/(a[0]-c[0])+.0032]
      }
      const steps=[.6,.56,.5,.41,.33,.24,.15,.09]
      for(let k=1;k<steps.length;k++)b.quad(p(steps[k-1],-1),p(steps[k-1],1),p(steps[k],1),p(steps[k],-1),0x8d6333,'soft')
      b.panel([.585,0,.0095],[.034,.04,.005],0xa9a493,.005,.001,'metal')
      b.box([.585,0,.0135],[.006,.03,.004],steel,'metal')
    },[0,0,tau*i/gores])
    for(let i=0;i<40;i++){const a=tau*(i+.5)/40;b.disc([.602*Math.cos(a),.602*Math.sin(a),.001],.0062,.005,brass,'metal',6)}
    b.turn([0,0,.066],[[.088,-.003],[.086,.0035],[.03,.0055],[0,.0055]],0x9c6d35,36,'soft')
  })
  // Two loops for lifting the cover off by hand.
  for(const s of both)b.tube([[s*.2,-.07,.05],[s*.2,-.07,.105],[s*.2,.07,.105],[s*.2,.07,.05]],.0085,0xb9ab7a,.03,'anodized',9)
}

// Small conical antenna on a ground plate.
function antenna(b:Fixture){
  b.turn([0,0,0],[[0,-.012],[.05,-.012],[.052,-.008],[.119,-.004],[.1225,0],[.1225,.018],[.119,.023],[.058,.029],[.054,.033]],0xdfddd4,40,'paint')
  b.turn([0,0,0],[[.054,.031],[.052,.05],[.036,.108],[.021,.165],[.0125,.2],[.009,.213],[0,.216]],0xe5e2d8,28,'paint')
  b.detail(()=>{
    for(let i=0;i<8;i++)b.disc([.09*Math.cos(tau*i/8),.09*Math.sin(tau*i/8),.0275],.0048,.004,silver,'metal',6)
    b.turn([0,0,.07],[[.049,-.006],[.0505,-.004],[.0475,.006],[.045,.007]],champagne,24)
    b.turn([0,0,-.012],[[.028,-.03],[.031,-.027],[.031,-.004],[.036,0]],0x6d7375,20,'machined')
  })
}

// A blanket over eight measured corners.
function fitted(corners:XYZ[],cut:Omit<Cut,'size'>){
  const at=(i:number)=>V(corners[i])
  const size=[1,2,4].map(bit=>[0,1,2,3,4,5,6,7].filter(i=>!(i&bit)).reduce((s,i)=>s+at(i).distanceTo(at(i|bit)),0)/4) as XYZ
  return new Blanket({...cut,size,warp:p=>{
    const t=p.toArray().map((x,k)=>x/size[k]+.5)
    p.set(0,0,0)
    for(let i=0;i<8;i++)p.addScaledVector(at(i),(i&1?t[0]:1-t[0])*(i&2?t[1]:1-t[1])*(i&4?t[2]:1-t[2]))
  }})
}
// Cover over one fluid valve. The base sits in its bolted tray.
function valve(b:Fixture,corners:XYZ[],seed:number){
  const body=fitted(corners,{round:.024,puff:.007,crease:.011,seed,step:.055,color:0xd5d2c8}),{size}=body.cut
  body.draw(b)
  body.finish(b,2,1,{studs:.1})
  b.detail(()=>{
    body.tape(b,2,1,'u',0,-size[0]*.36,size[0]*.36,.03,0x9b8f74,.004)
    body.on(b,2,1,0,0,()=>{
      b.panel([0,0,.003],[.05,.042,.006],charcoal,.005,.001,'anodized')
      b.box([0,0,.0075],[.034,.006,.004],silver,'metal')
    },.004)
  })
}

export function zarya(){
  const top=new Worksite('Zarya zenith'),aft=new Worksite('Zarya valves')
  top.add(569,b=>{
    // Normal and long edge of each plate, measured on the source.
    const plates:[XYZ,XYZ,XYZ][]=[
      [[-10.225,-3.158,-.0065],[.572,.82,0],[0,0,1]],
      [[-12.581,-2.718,-1.196],[.459,.713,-.531],[-.013,.534,.845]],
      [[-12.576,-2.721,1.193],[.459,.713,.531],[-.013,.534,-.845]],
      [[-12.584,-2.451,-.78],[.459,.713,-.531],[-.013,.534,.845]],
      [[-12.571,-2.46,.775],[.459,.713,.531],[-.013,.534,-.845]],
    ]
    for(const [p,n,up] of plates)b.face(p,V(n).normalize(),V(up).normalize(),()=>card(b,.495,.495))
  })
  top.add(571,b=>b.face([-11.14,-3.262,-.012],Y,X,()=>lid(b)))
  top.add(559,b=>{
    b.face([-16.5725,-1.634,-.597],Y,X,()=>antenna(b))
    b.face([-16.334,-1.044,.0055],V([.36,.77,-.54]).normalize(),X,()=>antenna(b))
  })
  // Each cover rises from a rectangle to a ridge along the station's axis.
  const cover=(b:Fixture,x0:number,x1:number,z0:number,z1:number,foot:number,seed:number)=>{
    const mid=(z0+z1)/2,crown=foot+.5,w=(x1-x0)*.14
    const c=(x0+x1)/2
    valve(b,[[x0,foot,z1],[x1,foot,z1],[x0,foot,z0],[x1,foot,z0],
      [c-w,crown,mid+(z1-z0)*.44],[c+w,crown,mid+(z1-z0)*.44],[c-w,crown,mid-(z1-z0)*.44],[c+w,crown,mid-(z1-z0)*.44]],seed)
  }
  aft.add(562,b=>{
    cover(b,-17.835,-17.355,.18,.466,-2.75,3.1)
    cover(b,-17.835,-17.355,-.466,-.18,-2.75,8.4)
    cover(b,-18.772,-18.292,.058,.366,-2.753,12.6)
    cover(b,-18.738,-18.256,-.297,-.014,-2.764,19.9)
    cover(b,-18.155,-17.877,-.122,.122,-2.74,24.2)
  })
  // The cover of the sensor marked CM, with its lacing and bond.
  aft.add(571,b=>{
    const body=fitted([[-19.12,-2.67,.269],[-19.12,-2.67,-.249],[-19.935,-2.6,.269],[-19.935,-2.6,-.249],
      [-19.145,-2.232,.264],[-19.145,-2.232,-.244],[-19.625,-2.064,.262],[-19.625,-2.064,-.242]],
      {round:.03,puff:.008,crease:.014,seed:6.1,step:.055,seams:[[],[0],[]]})
    const [,h,d]=body.cut.size
    body.draw(b)
    for(const [k,s] of [[2,1],[0,1],[0,-1],[1,-1]] as const)body.finish(b,k,s,{studs:.13,skip:(u,v)=>k===2&&Math.abs(u)<.15&&Math.abs(v)<.14})
    body.seat(b,2,1,0,0,()=>b.at([0,0,0],()=>{
      b.panel([0,0,-.007],[.27,.23,.016],0xdcd9cf,.012,.002,'soft')
      b.tag([0,0,.0014],.25,.213,'CM','hull')
    },[0,0,-tau/4]))
    const p=body.at(0,1,-h*.2,-d*.2,.004).p
    strap(b,[p.toArray(),[p.x,p.y-.05,p.z+.05],[p.x+.03,-2.42,p.z+.06]])
  })
  return [top,aft]
}
