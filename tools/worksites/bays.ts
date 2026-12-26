// Two equipment shelves inside S0, seen through the open truss bays, and the
// spare radiator folded on its carrier. KSC-2010-4983 shows the end of the
// folded stack with its plates and KSC-2010-4175 the slotted panel edges.
import {Matrix4} from 'three'
import {Worksite,V,X,Y,Z,tau,aluminum,silver,steel,champagne,type Fixture,type XYZ} from './machine'
import type {Finish} from '../interior/mesh'
import {harness} from './blanket'
import {slab,inset,chamfer} from './zenith'

type Point=[number,number]
const both=[-1,1],primer=0x8f948f,web=0x9da19c

// Machined shelf with a stiffened rim. Z leaves the face towards the middle
// of the truss and the walls go back to the outer frame.
function shelf(b:Fixture,outline:Point[],[u,v]:Point,tie:number){
  // Lug on the forward longeron.
  b.panel([tie,1.462,-.191],[.27,.13,.15],primer,.012,.003,'anodized')
  b.detail(()=>{for(const x of both)for(const z of both)b.face([tie+x*.1,1.527,-.191+z*.045],Y,X,()=>b.bolt(0,0,0,.008))})
  const area=outline.reduce((s,[x,y],i)=>{const [p,q]=outline[(i+1)%outline.length];return s+x*q-y*p},0)
  const points=area>0?outline:outline.slice().reverse()
  slab(b,points,-.012,.012,web,{broad:true})
  slab(b,points,-.0005,.0145,primer,{holes:[inset(points,.05).reverse()],bevel:.0015})
  const inner=inset(points,.05)
  for(const [x,y] of inner){
    // Webs spread the load of the unit into the corners of the frame.
    const dx=x-u,dy=y-v,l=Math.hypot(dx,dy)
    if(l<.36)continue
    b.at([u,v,0],()=>b.panel([(l+.3)*.5,0,.006],[l-.29,.016,.016],primer,.003,.0012,'anodized'),[0,0,Math.atan2(dy,dx)])
  }
  for(let i=0;i<points.length;i++){
    const a=points[i],c=points[(i+1)%points.length],l=Math.hypot(c[0]-a[0],c[1]-a[1])
    const d:Point=[(c[0]-a[0])/l,(c[1]-a[1])/l]
    b.local(new Matrix4().makeBasis(V([d[0],d[1],0]),Z,V([d[1],-d[0],0])).setPosition(a[0],a[1],0),()=>{
      const holes:[number,number,number][]=[],n=Math.floor((l-.08)/.19)
      for(let k=0;k<n;k++)holes.push([l*(k+.5)/n,-.15,.055])
      slab(b,[[.004,-.284],[l-.004,-.284],[l-.004,-.001],[.004,-.001]],-.01,.01,primer,{holes,bevel:.0012,curve:12})
      b.detail(()=>{
        const m=Math.max(1,Math.round(l/.13))
        for(let k=0;k<=m;k++)for(const y of [-.022,-.262])b.bolt(.02+(l-.04)*k/m,y,0,.0055)
      })
    })
    const rim=inset(points,.025),e=rim[i],f=rim[(i+1)%points.length],m=Math.max(1,Math.round(l/.12))
    for(let k=0;k<m;k++)b.bolt(e[0]+(f[0]-e[0])*k/m,e[1]+(f[1]-e[1])*k/m,.014,.0058)
  }
  // Drum on a cold plate, held by a split band.
  b.at([u,v,0],()=>{
    b.turn([0,0,0],[[.302,-.002],[.302,.016],[.298,.02],[.262,.02],[.258,.026],[.254,.03],[.254,.205],[.25,.215],[.236,.226],[.18,.231],[.176,.236],[.176,.246],[.172,.249],[0,.249]],0xbfc1bb,56,'anodized')
    b.turn([0,0,0],[[.254,.062],[.264,.063],[.265,.065],[.265,.089],[.264,.091],[.254,.092]],steel,56)
    b.panel([.272,0,.077],[.036,.05,.03],0x7b8082,.004,.0014,'metal')
    b.detail(()=>{
      b.rod([.274,-.045,.077],[.274,.045,.077],.0055,silver,'metal',8)
      for(let i=0;i<20;i++){const a=tau*(i+.5)/20;b.bolt(.282*Math.cos(a),.282*Math.sin(a),.02,.0068)}
      for(let i=0;i<14;i++){const a=tau*(i+.5)/14;b.bolt(.207*Math.cos(a),.207*Math.sin(a),.2285,.0052)}
      for(const z of [.115,.135,.155,.175])b.turn([0,0,z],[[.2535,-.004],[.2575,-.003],[.2575,.003],[.2535,.004]],0xaeb1ab,48,'anodized')
    })
    for(const s of both){
      b.turn([s*.085,.03,.249],[[.04,-.002],[.04,.005],[.031,.008],[.031,.032],[.034,.034],[.034,.05],[.028,.054],[.02,.054]],0x7d8385,20,'machined')
      b.tube([[s*.085,.03,.295],[s*.085,.03,.345],[s*.16,-.06,.36],[s*.3,-.16,.2],[s*.335,-.2,.05],[s*.36,-.24,.018]],.0135,s>0?0xd2cebf:0x54575a,.06,'soft',9)
      b.detail(()=>b.turn([s*.36,-.24,.004],[[.03,0],[.03,.007],[.024,.01],[.02,.024],[.0135,.026]],champagne,16))
    }
    b.tag([0,-.1,.2498],.13,.036,s0(u),'serial')
  })
}
const s0=(u:number)=>u<0?'S0 / BAY 4 Z':'S0 / BAY 4 N'

// Leaves the thin lines on a panel out of the occlusion bake.
const tape='tape' as Finish
function radiator(b:Fixture){
  // X is the short side of a panel and Z leaves the carrier.
  const w=2.62,h=3.32,pitch=.0775,first=.215,thick=.05,count=8
  const coat=0xdddcd5,edge=0xb7babb
  b.box([0,0,.095],[w+.03,h+.12,.15],0x4d5154,'anodized',.006)
  for(let k=0;k<count;k++){
    const z=first+k*pitch,last=k===count-1
    if(last)b.panel([0,0,z],[w-.07,h-.05,thick-.008],coat,.006,.0015,'paint')
    else b.box([0,0,z],[w-.07,h-.05,thick-.008],0x777b7c,'anodized')
    for(const s of both){
      // Extrusion along the hinge side, with long slots over the core.
      b.face([s*(w/2-.045),0,z],V([s,0,0]),Y,()=>{
        const holes:Point[][]=[],n=11
        for(let i=0;i<n;i++){
          const y=(h-.3)*(i/(n-1)-.5),a=.105,r=.0115
          if([2,5,8].includes(i))continue
          holes.push(Array.from({length:8},(_,j):Point=>{const t=tau*(j+.5)/8;return [r*Math.sin(t),y+(Math.cos(t)>0?a-r:r-a)+r*Math.cos(t)]}).reverse())
        }
        // The outline runs along local Y.
        slab(b,chamfer(-thick/2,thick/2,-h/2+.02,h/2-.02,.006),0,.042,edge,{holes:holes.map(q=>q.reverse()),bevel:.0015,finish:'metal'})
        b.quad([-.016,-h/2+.05,.006],[.016,-h/2+.05,.006],[.016,h/2-.05,.006],[-.016,h/2-.05,.006],0x2b2d2f,'anodized')
      })
      // Manifold tube and its fittings at each end of the panel.
      const y=s*(h/2-.004)
      b.rod([-w/2+.1,y,z],[w/2-.1,y,z],.0155,silver,'metal',10)
      b.detail(()=>{for(let i=0;i<7;i++)b.box([(w-.35)*(i/6-.5),y,z],[.05,.044,.046],champagne,'metal')})
      for(const t of both)b.panel([t*(w/2-.09),y,z],[.1,.05,.056],0x8d9193,.006,.0016,'metal')
    }
    // Hinges alternate between the sides of the stack.
    if(k<count-1)for(const y of [-1.18,0,1.18]){
      const x=(k%2?-1:1)*(w/2+.006)
      b.rod([x,y-.07,z+pitch/2],[x,y+.07,z+pitch/2],.0155,steel,'metal',12)
      b.panel([x,y,z+pitch/2],[.03,.06,pitch+.03],0x6d7274,.005,.0016,'metal')
      b.detail(()=>{for(const t of both)b.rod([x,y+t*.07,z+pitch/2],[x,y+t*.078,z+pitch/2],.0105,brass,'metal',6)})
    }
  }
  // Coated face of the outermost panel: bond lines, frame and tie-downs.
  const face=first+(count-1)*pitch+thick/2-.004
  b.at([0,0,face],()=>{
    for(const s of both){
      b.panel([s*(w/2-.055),0,.0022],[.035,h-.07,.005],0xcfcec7,.004,.001,'metal')
      b.panel([0,s*(h/2-.045),.0022],[w-.14,.035,.005],0xcfcec7,.004,.001,'metal')
    }
    b.detail(()=>{
      for(let i=1;i<22;i++)b.box([w*.95*(i/22-.5),0,.0015],[.012,h-.14,.004],0xd3d2cb,tape)
      for(const s of both){
        for(let i=0;i<=26;i++)b.stud([s*(w/2-.055),(h-.12)*(i/26-.5),.0052],.0055,.0024,silver)
        for(let i=1;i<20;i++)b.stud([(w-.12)*(i/20-.5),s*(h/2-.045),.0052],.0055,.0024,silver)
        b.box([s*w*.177,0,.0015],[.004,h-.12,.0045],0x9a9b98,tape)
      }
    })
    for(const x of both)for(const y of [-1.1,1.1]){
      // Launch bolts pass through the whole stack.
      b.turn([x*.62,y,0],[[.062,-.001],[.062,.005],[.057,.009],[.036,.009],[.034,.016],[.034,.03],[.03,.033],[.016,.033],[.014,.026],[0,.026]],0x9fa3a4,28,'machined')
      b.detail(()=>{for(let i=0;i<6;i++){const a=tau*i/6;b.bolt(x*.62+.047*Math.cos(a),y+.047*Math.sin(a),.009,.0052)}})
    }
  })
  // White end plates that tie the stack to its base.
  for(const s of both)b.face([0,s*(h/2+.03),0],V([0,s,0]),Z,()=>{
    const g:Point[]=[[-1.3,.03],[1.3,.03],[1.3,.19],[.34,.42],[.24,.5],[.24,.83],[-.24,.83],[-.24,.5],[-.34,.42],[-1.3,.19]]
    slab(b,g,0,.045,coat,{bevel:.003,finish:'paint',curve:20,holes:[
      chamfer(-.13,.13,.52,.72,.03).reverse(),[-.62,.17,.07],[.62,.17,.07],[-.3,.24,.055],[.3,.24,.055],[0,.25,.085]]})
    slab(b,[[-1.3,.03],[1.3,.03],[1.3,.1],[-1.3,.1]],.044,.012,aluminum,{bevel:.0015,finish:'metal'})
    b.detail(()=>{
      for(let i=0;i<13;i++)b.bolt(-1.25+2.5*i/12,.065,.056,.0072)
      for(const t of both){for(let i=0;i<4;i++)b.bolt(t*.21,.5+i*.095,.045,.0064);for(let i=0;i<5;i++)b.bolt(t*(1.22-i*.2),.15+i*.036,.045,.0056)}
    })
    b.tube([[-.17,.79,.045],[-.17,.79,.1],[.17,.79,.1],[.17,.79,.045]],.012,gold,.03,'anodized',12)
  })
  // Restraint towers on the long sides, with their latch and drive units.
  for(const [x,y,l] of [[-1,.72,.6],[-1,-.853,.326],[1,-.681,.672],[1,.654,.73]] as const)
    b.face([x*(w/2+.03),y,0],V([x,0,0]),Z,()=>{
      const k=l/2,z1=.83
      slab(b,[[-k,.02],[k,.02],[k,.3],[k*.62,.44],[k*.62,z1],[-k*.62,z1],[-k*.62,.44],[-k,.3]],0,.034,0xb9bbb7,{bevel:.0025,finish:'metal',
        holes:[chamfer(-k*.36,k*.36,.5,.74,.03).reverse(),[0,.24,Math.min(.075,k*.4)]]})
      b.panel([0,z1+.012,-.03],[k*1.24,.026,.13],0x8a8f91,.008,.002,'metal')
      b.panel([0,.12,.055],[k*.9,.13,.05],0x9ea3a4,.01,.002,'anodized')
      b.turn([0,.12,.08],[[.046,-.001],[.046,.03],[.042,.034],[.024,.034],[.022,.052],[0,.052]],0x6f7577,22,'machined')
      b.detail(()=>{for(const t of both){for(let i=0;i<4;i++)b.bolt(t*(k*.5),.47+i*.1,.034,.006);b.bolt(t*(k-.03),.06,.034,.0072);b.bolt(t*(k-.03),.24,.034,.0072)}})
    })
  harness(b,[[-w/2-.05,-1.5,.12],[-w/2-.05,-.7,.12],[-w/2-.05,-.2,.2],[-w/2-.05,.3,.2]],V([-1,0,0]))
}
const brass=0xb89a60,gold=0xd19a3c

export function bays(){
  const truss=new Worksite('S0 shelves'),spare=new Worksite('Folded radiator')
  const zenith:Point[]=[[.036,4.217],[.036,5.011],[.631,5.588],[1.082,5.588],[1.21,5.461],[1.413,5.461],[1.413,4.577],[1.075,4.577],[.715,4.217]]
  const nadir:Point[]=[[.033,4.793],[.033,5.588],[.711,5.588],[1.072,5.228],[1.409,5.228],[1.409,4.343],[1.206,4.343],[1.08,4.217],[.627,4.217]]
  truss.add(514,b=>b.face([0,.787,0],V([0,-1,0]),X,()=>shelf(b,zenith.map(([x,z])=>[-z,x]),[-5.004,.778],-4.3555)))
  truss.add(514,b=>b.face([0,-.787,0],Y,X,()=>shelf(b,nadir.map(([x,z])=>[z,x]),[4.8,.776],5.449)))
  spare.add(115,b=>b.face([-.8585,-5.054,21.262],Z,Y,()=>radiator(b)))
  return [truss,spare]
}
