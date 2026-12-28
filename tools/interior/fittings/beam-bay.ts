import {Path} from 'three'
import {Build,TAU,V,type XYZ} from '../mesh'
import {metal as m} from './mechanical'
import {rivet as screw} from './fasteners'
import {legend,stock} from './markings'
import {polygon,stamp} from './punch'
import {turned} from './rings'
import {sheet} from './flexible'
import {spot} from './lettering'

// Details follow photographs taken inside the module between 2016 and
// 2023: amber tape along the liner seams, wired sensors on the cloth,
// and the blue slotted beams between the stowage struts.
const pair=[-1,1],blue=0x1d86b4,amber=0xc98a24

// Interpolate on the same diagonals as Build.lining. A nominal radius
// leaves the cable ties hovering centimetres above valleys in the cloth.
function onGore(rows:XYZ[][],x:number,y:number,lift:number):XYZ{
  const i=Math.min(13,Math.floor(x)),j=Math.floor(y),u=x-i,v=y-j
  const p=V(rows[j][i]).multiplyScalar(1-Math.max(u,v))
    .addScaledVector(V(rows[j+1][i+1]),Math.min(u,v))
    .addScaledVector(V(v>u?rows[j+1][i]:rows[j][i+1]),Math.abs(u-v))
  const k=1-lift/Math.hypot(p.x,p.y)
  return [p.x*k,p.y*k,p.z]
}

/** A liner sensor and its spare lead tied to the neighbouring load tape. */
export function wallSensor(b:Build,rows:XYZ[][],row:number,side:number,serial:number){
  const seat=(i:number,j:number)=>{
    const at=rows[j][i],normal=V([-at[0],-at[1],0]).normalize()
    const up=V(rows[j-1][i]).sub(V(rows[j+1][i])).normalize()
    normal.addScaledVector(up,-up.dot(normal)).normalize()
    return {at,normal,up,point:(y:number,d:number)=>V(at).addScaledVector(up,y).addScaledVector(normal,d).toArray()}
  }
  const sensor=seat(7,row),end=7+side*7,coil=seat(end,Math.max(34,row-11))
  const wire=0xe6e4dc
  b.face(sensor.at,sensor.normal,sensor.up,()=>b.fitting('Liner sensor',[0,0,0],.086,.096,()=>{
    b.disc([0,0,.0015],.019,.004,0x38393b,'rubber',18)
    turned(b,[0,0,0],[[.016,.003],[.016,.005],[.014,.007],[.014,.014],[.012,.016],
      [.006,.016],[.006,.014],[0,.014],[0,.003]],m.ceramic,'polymer',18)
    b.disc([0,0,.015],.0055,.004,m.nickel,'metal',14)
    b.rod([0,.012,.009],[0,.026,.009],.0035,m.nickel,'metal',10)
    b.detail(()=>{
      for(const s of pair)screw(b,s*.009,0,.016,.0019,true)
      b.box([0,-.032,.0007],[.037,.018,.002],0xeceae2,'polymer')
      legend(b,[0,-.032,.0023],.034,.014,'T'+(40+serial))
    })
  }))
  // Two turns and a half, with the ends captured at opposite clips.
  // Keep the loop with the lead, including before small fittings stream.
  b.face(coil.at,coil.normal,coil.up,()=>b.fitting('Lead coil',[0,0,0],.085,.102,()=>{
    b.cable(Array.from({length:31},(_,i)=>{
      const a=TAU*i/12
      const r=.028+i/3000
      return [r*(.94+.07*Math.cos(2.3*serial))*Math.sin(a),-r*Math.cos(a)+.0018*Math.sin(2*a+serial),.005+i*.00038]
    }),.0019,wire,'rubber',60,5)
    for(const s of pair){
      b.box([0,s*.033,.009],[.014,.018,.021],m.gun,'polymer',.002)
      b.box([0,s*.033,.020],[.011,.023,.002],amber,'polymer')
      b.detail(()=>screw(b,0,s*.033,.021,.0022))
    }
    b.detail(()=>{
      b.box([0,0,.002],[.044,.018,.005],0xf1efe8,'polymer',.001)
      stock(b,[0,0,.0051],.04,serial+3)
    })
  }))
  const at=(i:number,j:number,lift:number)=>onGore(rows,7+i*side,row-j,lift)
  const path=[sensor.point(.023,.009),sensor.point(.038,.01),at(1,1.9,.014)]
  for(const [i,j] of [[2,1],[4,2]]){
    path.push(at(i-.43,j,.008),at(i,j,.0045),at(i+.43,j,.008))
    // Like the stencils, keep both the adhesive and its backing at
    // every reduction. A shortcut through a fold peels the tape off.
    sheet(b,3,8,(u,v)=>{
      const y=v*2-1
      return at(i-(u-.5)*.43*side+.06*y*Math.sin(i+serial),j+y*.69,.0008+.0078*Math.exp(-6*y*y))
    },amber,'print',spot())
  }
  path.push(at(5,3,.019),at(6,4,.016),coil.point(-.075,.01),coil.point(-.034,.007))
  b.cable(path,.0019,wire,'rubber',48,5)
}

/** Slotted beam of anodised aluminium, along x. */
export function slotted(b:Build,length:number,clamps:number[]){
  const w=.068,h=.026,n=Math.round(length/.19),pitch=(length-.05)/n
  const face=polygon([[-length/2+.01,-w/2],[length/2-.01,-w/2],[length/2,-w/2+.01],[length/2,w/2-.01],[length/2-.01,w/2],[-length/2+.01,w/2],[-length/2,w/2-.01],[-length/2,-w/2+.01]])
  for(let i=0;i<n;i++){
    // Each slot is a long hole with round ends.
    const x=(i-(n-1)/2)*pitch,l=pitch*.5-.034
    const slot=new Path()
    slot.absarc(x+l,0,.02,-Math.PI/2,Math.PI/2,false);slot.absarc(x-l,0,.02,Math.PI/2,Math.PI*1.5,false)
    face.holes.push(slot)
  }
  stamp(b,face,h/2,h,blue,'anodized',8)
  b.fitting('Slotted beam',[0,0,h/2],length,w,()=>b.detail(()=>{
    for(let i=0;i<=n;i++){
      const x=(i-n/2)*pitch
      for(const s of pair)screw(b,x,s*.021,0,.0042)
    }
    legend(b,[-length*.233,-w*.41,.0006],.07,.0085,'BEAM  STRUT','foil')
    stock(b,[length*.233,w*.4,.0006],.025,8)
  }))
  for(const x of clamps){
    b.box([x,0,h/2+.016],[.042,.05,.032],m.aluminum,'metal',.005)
    b.rod([x,.02,h/2+.03],[x,.062,h/2+.034],.0075,m.nickel,'metal',9)
    b.disc([x,0,h/2+.036],.013,.01,m.tungsten,'metal',12)
  }
}
