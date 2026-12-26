import {BufferGeometry,Float32BufferAttribute,Matrix4,Vector3} from 'three'
import {Build,Random,type Finish,type XYZ} from '../interior/mesh'

// Half dimensions of a 131.25 by 107 inch HRS panel. Unfolded panels
// alternate slopes. The two outer units splay by about one degree.
const w=131.25*.0254/2,h=107*.0254/2,thick=.019
const pitch=2.6924, offset=.283, tilt=Math.atan2(2*offset,pitch)
const silver=0xabb0b3, alloy=0xbfbdb6, cream=0xc6b890, dark=0x35383c
const random=new Random(37852)

// The simulated coating covers both sides. Keep the welding strips
// and the skin of each panel in a contiguous, measurable UV space.
function grid(b:Build,n:number,m:number,place:(u:number,v:number)=>XYZ,finish:Finish,color=0xffffff){
  const vertices:number[]=[],uv:number[]=[],index:number[]=[]
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const u=i/n,v=j/m
    vertices.push(...place(u,v))
    uv.push(u,v)
    if(!i||!j)continue
    const d=(n+1)*j+i,c=d-1,y=d-n-1,a=y-1
    index.push(a,y,c,c,y,d)
  }
  const mesh=new BufferGeometry()
  mesh.setAttribute('position',new Float32BufferAttribute(vertices,3))
  mesh.setAttribute('uv',new Float32BufferAttribute(uv,2))
  mesh.setIndex(index)
  mesh.computeVertexNormals()
  b.piece(mesh,new Matrix4(),color,finish)
  mesh.dispose()
}

function face(b:Build,damaged=false){
  const seed=random.range(0,6.28)
  const tone=random.pick([0xefefea,0xdfdeda,0xe8e9e7,0xd6d5cd,0xe3e5e7,0xdedbd1])
  grid(b,12,14,(u,v)=>{
    const k=Math.sin(Math.PI*u)*Math.sin(Math.PI*v)
    const warp=.00185*Math.cos(u*11+v*3+seed)*Math.cos(v*8+seed)
    const bulge=damaged?.0055*Math.sin(v*16-u*4)+.009*Math.cos(17*u+v):0
    return [(2*u-1)*w,(2*v-1)*h,thick+k*(warp+bulge)]
  },damaged?'core':'ceramic',tone)
}

function edges(b:Build){
  const rim=(z:number):XYZ[]=>[[-w,-h,z],[w,-h,z],[w,h,z],[-w,h,z]]
  b.strip(rim(-thick),rim(thick),silver,'metal')
  for(const s of [-1,1]){
    // Feed and return manifolds along both edges, clamped to the core.
    const x=s*(w+.006)
    b.box([s*(w-.036),0,0],[.076,2*h-.046,.044],0xdcdcd8,'paint')
    for(const d of [-1,1]){
      b.rod([x,-h+.018,d*.012],[x,h-.018,d*.012],.0107,alloy,'metal',7)
      b.box([s*(w-.071),0,d*.022],[.004,2*h-.05,.003],0xc5c5bf,'metal')
    }
    for(const y of [-1,-.49,0,.49,1]){
      b.box([x,y*.971,0],[.032,.024,.056],cream,'metal')
    }
    b.box([x,-h+.081,0],[.056,.131,.068],silver,'metal')
    b.box([x,h-.081,0],[.056,.131,.068],silver,'metal')
    b.box([s*(w+.018),0,0],[.061,.163,.058],dark,'metal')
    b.box([s*(w+.019),0,0],[.068,.124,.064],0xb8af97,'metal')
    // Two clevis plates and a tie fitting on each longitudinal panel end.
    for(const k of [-1,1]){
      const x=k*.823,y=s*(h-.033)
      b.box([x,y,0],[.158,.065,.042],0x535459,'metal')
      for(const dx of [-.058,0,.058]){
        b.disc([x+dx,y-s*.011,0],.0068,.048,steel,'metal',6)
      }
      b.box([x+k*.218,y,0],[.049,.065,.042],0x94876e,'metal')
    }
  }
}
const steel=0xbbbbbb


// Local frame for a whole radiator. X runs across it, Y runs toward
// the aft tip and Z faces nadir at the neutral position.
function linkage(b:Build,k:number,s:number){
  const sign=k%2?-1:1
  const span=k===7?.5:1
  const x=s*(w+.045)
  const z=-sign*offset
  const length=Math.hypot(pitch,2*offset)
  b.at([x,k*pitch,z],()=>{
    b.at([0,0,0],()=>{
      b.box([0,length*span*.5,0],[.036,length*span,.054],0xada896,'metal')
      b.box([s*.019,length*span*.5,0],[.004,length*span-.076,.028],0x756d5d,'metal')
      b.box([0,.069,0],[.043,.132,.061],cream,'metal')
    },[sign*tilt,0,0])
    b.rod([-.039,0,0],[.038,0,0],.034,0x827869,'metal',10)
    b.rod([s*.038,0,0],[s*.049,0,0],.016,steel,'metal',6)
    b.rod([-.058,pitch*.5,-z],[.049,pitch*.5,-z],.035,silver,'metal',10)
    b.rod([s*.049,pitch*.5,-z],[s*.057,pitch*.5,-z],.019,0x625749,'metal',8)
  })
}

function hinge(b:Build,k:number){
  const d=k%2?-1:1
  b.at([0,k*pitch,offset*d],()=>{
    for(const s of [-1,1]){
      // Alternating hinges, with their axle set outside the fold.
      const x=s*.823,z=.027*d
      b.rod([x-.085,0,z],[x+.085,0,z],.0141,0x847e74,'metal',10)
      for(const dx of [-.061,.012,.064]){
        b.rod([x+dx-.012,0,z],[x+dx+.012,0,z],.0178,silver,'metal',8)
      }
      b.rod([x+s*.184,0,z],[x+s*.25,0,z],.012,cream,'metal',7)
      for(const side of [-1,1])b.box([x,side*.023,.011*d],[.135,.027,.028],0x5e5b57,'metal')
      const q=s*(w+.005)
      b.rod([q-.045,0,0],[q+.045,0,0],.0275,0x888683,'metal',10)
      b.rod([q+.044*s,0,0],[q+.055*s,0,0],.016,0xbfa26b,'metal',6)
      // Two small flexible jumpers clear the hinge pin.
      for(const bank of [-1,1]){
        const x=q+s*.026*bank
        b.cable([[q,-.144,-d*.033],[x,-.077,-d*.061],[x,0,-d*.076],
          [x,.077,-d*.061],[q,.144,-d*.033]],.0103,0x97908a,'metal',8,6)
        for(const a of [-1,1]){
          b.rod([x,.085*a,-d*.055],[q,.132*a,-d*.037],.0145,0x524e48,'metal',7)
        }
      }
    }
  })
}

// Recover the diagonal crease from the S1 model and shape the exposed
// part after NASA's on-orbit inspection photographs. The coated side
// folds away from the core, leaving a striated aluminium underside.
function liftedSkin(b:Build){
  const a=[-1.484,-.908],end=[1.434,.628]
  const dx=end[0]-a[0],dy=end[1]-a[1],len=Math.hypot(dx,dy)
  const nx=dy/len,ny=-dx/len
  // Parameterize from the crease toward the free edges of the sheet.
  grid(b,56,30,(u,v)=>{
    const x=a[0]+u*dx,y=a[1]+u*dy
    const width=Math.min((y+1.262)/-ny,(1.49-x)/nx)
    const s=v*width
    const roll=.257-.352*v+.24*Math.sin(4*u)+.131*u
    const diagonal=u*12.15+v*2.96
    const ripple=.0104*Math.sin(diagonal*4.6)+.0064*Math.sin(18.5*diagonal+u*21)
    const curl=.045*(v**9)*Math.sin(8*u+1.08)
    const reach=s*Math.sin(roll)+(.92*ripple+curl)*Math.min(1,s*6)
    const height=s*(.974-.077*roll*roll)+.05*Math.sin(5*u)*v+.0034*Math.cos(diagonal*8)*v
    const side=-s*v*.095
    return [x+nx*reach+dx*side/len,y+ny*reach+dy*side/len,.026+height]
  },'peeled',0xf2f1e8)
}


export function cooling(){
  const bank=new Build(),intact=new Build(),tear=new Build()
  for(const col of [-1,0,1]){
    const root:XYZ=[col? -1.618:-1.706,0,col*3.695]
    const withFrame=(b:Build,build:()=>void)=>{
      b.at(root,()=>b.face([0,0,0],new Vector3(0,-1,0),new Vector3(-1,0,0),build),[0,col*Math.PI/180,0])
    }
    withFrame(bank,()=>{
      for(let k=0;k<8;k++){
        bank.at([0,(k+.5)*pitch,0],()=>{
          if(col!==-1||k!==6)face(bank)
          bank.at([0,0,0],()=>face(bank),[0,Math.PI,0])
          edges(bank)
        },[k%2?tilt:-tilt,0,0])
        for(const s of [-1,1])linkage(bank,k,s)
        if(k)hinge(bank,k)
      }
    })
    if(col!==-1)continue
    for(const b of [intact,tear]){
      withFrame(b,()=>b.at([0,6.5*pitch,0],()=>{
        face(b,b===tear)
        if(b===tear)liftedSkin(b)
      },[-tilt,0,0]))
    }
  }
  return new Map<string,Build>([['Heat rejection',bank],['Port panel',intact],['S1-3 panel 7',tear]])
}
