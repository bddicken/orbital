import {Build,Y,Z,type XYZ} from '../mesh'
import type {Room} from '../../../src/station/layout'
import {rivet} from './fasteners'
import {firePortTile} from './closeout'
import {facets,sheet} from './flexible'
import {cover,metal as m} from './mechanical'
import {logisticsLabels,rackTag} from './jlp-labels'

const pair=[-1,1]
const {cos,sin,abs}=Math

// S123-E-007352. The Hinomaru is a cloth flag held at its corners.
// Use a common set of rings for both colours. A separate flat decal
// would either clip the folds or hover in front of them.
function flag(b:Build){
  const w=.585,h=.39,r=.6*h,n=20
  const at=(x:number,y:number):XYZ=>{
    const u=x/w,v=y/h,edge=abs(u*v)**3
    const slack=(1-u*u)*(1-v*v)
    const pinch=.013*sin(42*(abs(x)-abs(y))+.8*sin(21*y))*edge
    const drape=.015*sin(9*x+3*y)+.006*cos(21*x-6*y)+.004*cos(28*y+2*x)
    const depth=.107+.027*slack+pinch+(1-edge)*drape
    return [x+.003*cos(14*y+7*x),y+.005*sin(8*x-2*y),depth]
  }
  const outline:XYZ[]=[]
  for(const s of [1,-1]){
    for(let i=0;i<n;i++)outline.push([(2*i/n-1)*w*s,-h*s,0])
    for(let i=0;i<n;i++)outline.push([w*s,(2*i/n-1)*h*s,0])
  }
  const ring=(k:number,f=1)=>outline.map(([x,y])=>{
    const scale=k+(1-k)*f*r/Math.hypot(x,y)
    return at(x*scale,y*scale)
  })
  const field=0xf9f9f3,ink=0xdd302a
  const rows=[ring(1).map(([x,y,z]):XYZ=>[x,y,z-.004]),ring(1),ring(.978)]
  for(let i=1;i<=11;i++)rows.push(ring(.978*(1-i/11)))
  for(let j=1;j<=8;j++)rows.push(ring(0,1-j/9))
  b.loft(rows,i=>i<2?0xdcdad0:i<13?field:ink,'soft',undefined,ink)
  for(const s of pair)for(const t of pair){
    const [x,y,z]=at(s*(w-.014),t*(h-.014))
    b.disc([x,y,z/2],.009,z+.004,m.nickel,'metal',12)
    b.disc([x,y,z+.002],.006,.004,m.silver,'metal',10)
    b.detail(()=>b.disc([x,y,z+.004],.003,.001,m.iron,'metal',8))
  }
}

// Padded liner, pinched along the diagonal seams into the vent corners.
function blanket(b:Build,x:number,y:number,w:number,h:number,seed:number){
  const cols=Math.round(w/.207),rows=Math.round(h/.216),n=8
  const nx=cols*n,ny=rows*n
  const cloth=(u:number,v:number):XYZ=>{
    const a=(u-.5)*w,c=(v-.5)*h
    const dx=Math.min(u,1-u)*w,dy=Math.min(v,1-v)*h
    const fold=.002*sin(29*c-18*a+seed)+.003*sin(15*a+11*c+seed)+.002*cos(24*a+5*c)
    // Pull the loose cloth towards the corner fasteners and along
    // the two lateral bindings. Let the quilt lines bend with it.
    const pull=Math.exp(-(dx+dy)*4.1)
    const crease=.023*cos(67*(dx-dy)+seed+sin(11*c))*pull
    const bunch=sin(c*35+8*a+seed)*Math.exp(-dx*12)
    const slack=sin(u*Math.PI)*sin(v*Math.PI)
    const tuck=.0014*(sin(cols*Math.PI*u)**2+sin(rows*Math.PI*v)**2)
    return [x+a+.004*slack*sin(17*c+seed),y+c+.006*slack*cos(20*a+3*c),
      .055+slack*.01+fold+crease+tuck+.006*bunch]
  }
  // Adjacent pieces share every boundary sample but each has its
  // own unrolled measurements for the two rows of stitching.
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)
    sheet(b,n,n,(u,v)=>cloth((u+i)/cols,(v+j)/rows),0xedece6,'canvas')
  const hem=(u:number,v:number,du:number,dv:number,n:number)=>{
    const rim=Array.from({length:n+1},(_,k)=>cloth(u+du*k/n,v+dv*k/n))
    for(let i=0;i<n;i++){
      const p=rim[i],q=rim[i+1]
      b.quad([p[0],p[1],.015],[q[0],q[1],.015],q,p,0xcfcbbf,'soft')
    }
    b.cable(rim,.0032,0xcecec5,'soft',n,5)
  }
  hem(0,0,1,0,nx);hem(1,0,0,1,ny);hem(1,1,-1,0,nx);hem(0,1,0,-1,ny)
  if(!seed){
    const surface=facets(cloth,nx,ny)
    // Capped fire port above the flag. Carry the label on the blanket
    // rather than on a rigid plate across the crease.
    const u=.33
    const [cx,cy,cz]=surface(u,.95)
    b.disc([cx,cy,cz/2],.017,cz+.008,m.aluminum,'metal',20)
    b.disc([cx,cy,cz+.005],.014,.003,m.red,'paint',20)
    b.disc([cx,cy,cz+.007],.01,.002,m.nickel,'metal',16)
    b.detail(()=>sheet(b,12,8,(a,c)=>{
      const p=surface(u+.081*(a-.5),.899+.031*(c-.5))
      p[2]+=.0011
      return p
    },0xffffff,'print',firePortTile()))
    for(const s of pair)for(const t of pair){
      const u=.5+s*.436,v=.5+t*.455
      const [a,c,d]=surface(u,v)
      // Reinforcing tabs, trapped between the snaps and liner.
      sheet(b,6,4,(du,dv)=>{
        const p=surface(u+(du-.5)*.105,v+(dv-.5)*.026)
        p[2]+=.002
        return p
      },0xd1cfc4,'canvas')
      b.disc([a,c,d*.5],.008,d+.011,m.silver,'metal',12)
      b.detail(()=>rivet(b,a,c,d+.005,.005))
    }
  }
}

function grille(b:Build,side:number,upper:number){
  b.at([side*.711,upper*.668,0],()=>{
    cover(b,[0,0,.073],.413,.397,.064,m.shell,'paint',.018)
    cover(b,[0,0,.075],.365,.337,.013,0x454748,'rubber')
    for(let i=-8;i<=8;i++){
      b.at([0,i*.0186,.08],()=>b.box([0,0,0],[.366,.012,.018],0xc8ccc8,'paint'),[.47*upper,0,0])
    }
    for(const s of pair){
      b.box([s*.087,0,.085],[.005,.344,.019],m.silver,'metal')
      for(const t of pair)rivet(b,s*.192,t*.173,.073,.0049)
    }
  })
}

export function japaneseEnd(b:Build,room:Room){
  logisticsLabels()
  const w=room.radius
  b.face([0,0,room.length/2],Z.clone().negate(),Y,()=>{
    cover(b,[0,0,.018],w*2,w*2,.055,0xabaeaa,'metal')
    b.fitting('JLP end cone',[0,0,0],1.9,1.9,()=>{
      blanket(b,0,0,1.016,1.793,0)
      for(const s of pair){
        blanket(b,s*.726,0,.424,.95,s*.89)
        for(const t of pair)grille(b,s,t)
        cover(b,[s*.966,0,.081],.109,1.854,.082,m.ceramic,'paint')
        for(let i=-5;i<=5;i++)rivet(b,s*.95,i*.169,.081,.0055)
        for(const t of pair){
          const y=t*.407
          cover(b,[s*.759,y,.087],.212,.05,.05,m.shell,'paint')
          b.detail(()=>b.decal([s*.759,y,.0875],.187,.037,rackTag(s<0?'AIR INLET':'AIR OUTLET'),0xf1f0ec))
        }
      }
      flag(b)
    })
    // Light above the forward pair of air registers.
    cover(b,[0,.971,.076],.814,.119,.072,m.ceramic,'paint')
    cover(b,[0,.971,.081],.77,.096,.009,m.iron,'metal')
    b.box([0,.971,.086],[.747,.079,.023],0xe8f3ff,'lamp',.007)
    b.diffuser([0,.971,.099],.745,.078,.381,[.88,.956,1])
  })
}
