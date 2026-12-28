import {Matrix3,Matrix4,Vector3} from 'three'
import {Build,Random,V,Z,type XYZ} from './mesh'
import {bag} from './cargo-bag'
import {Restraints} from './fittings/cargo-strap'
import {cargoCard,cargoNotice,cargoStencil,cargoTag} from './atlas'

export interface Adapter {
  length:number
  path:(t:number,x?:number,y?:number)=>XYZ
  extent:(angle:number,t:number,grow?:number)=>number
}
const rad=Math.PI/180,sin=Math.sin,cos=Math.cos
const warm=[0xebe8df,0xf2f1eb,0xe1dfd9,0xefece5,0xe1e2dc,0xe9e8e5]
const trims=[0xd2cfc7,0xd3d4ce,0xe3ded2,0xd4d1c5]
const metal=0x93959a,ivory=0xd4d0c2
type Slot={a:number;span:number;start:number;end:number;reveal:number}

function radial(room:Adapter,d:number,a:number,r:number):XYZ{
  return room.path(d/room.length,r*sin(a),-r*cos(a))
}

// Fit a soft transfer bag to a sector of the sloped adapter. The
// back follows the liner while the lid spans a shorter chord on
// the inside of the load. Remap handles, prints and seams together.
function cargoPack(b:Build,room:Adapter,cell:Slot,r:Random){
  const {a,span,start,end,reveal}=cell
  const mid=(start+end)*.5,step=end-start
  const depth=room.extent(a-Math.PI*.5,mid/room.length)-.044-reveal
  const w=(reveal+.068)*span,h=step*.917
  const bend=r.range(-.011,.012),pitch=r.range(-.012,.014)
  const plane=b.matrix.clone()
  const dp=(x:number,y:number,z:number):XYZ=>{
    // Gather the projecting folds into their slot without pinching
    // the middle of the lid or bending the lettering across its face.
    const u=x/w+bend*y/h,edge=Math.max(0,Math.abs(u)-.402)
    const arc=u-Math.sign(u)*edge*(1-1/Math.hypot(1,edge/.088))
    const angle=a-span*arc,d=mid-y-pitch*x
    const outer=room.extent(angle-Math.PI/2,d/room.length)-.044
    // Tuck the first row back behind the hatch sill.
    const mouth=start<.5?.083*Math.max(0,.51+y/h)**2:0
    const lid=(reveal+mouth)/cos(angle-a)+.013*y/h
    return radial(room,d,angle,outer+(lid-outer)*z/depth)
  }
  b.face(dp(0,0,0),new Vector3(-sin(a),cos(a),0),Z,()=>{
    const before=new Map(b.allBatches().map(t=>[t,t.positions.length]))
    const pattern=r.f()
    const kind=pattern<.13?'flap':pattern<.44?'labelled':'transfer'
    bag(b,r,[0,0,0],w,h,depth,0,{
      kind,cloth:r.pick(warm),tape:r.pick(trims),web:r.pick(trims),edge:0xdad8d0,ink:0x474945,
      card:kind==='transfer'?cargoCard(r.pick([1,3,5,7])):kind==='labelled'?cargoStencil(r.pick([0,1,2])):undefined,
    })
    const inverse=b.matrix.clone().invert(),local=new Vector3(),out=new Vector3()
    const e=.0001,u=new Vector3(),v=new Vector3(),n=new Vector3()
    const gradient=new Matrix4(),normal=new Matrix3()
    for(const batch of b.allBatches()){
      const {positions,normals}=batch
      for(let i=before.get(batch)??0;i<positions.length;i+=3){
        const {x,y,z}=local.fromArray(positions,i).applyMatrix4(inverse)
        out.fromArray(dp(x,y,z))
        u.fromArray(dp(x+e,y,z)).sub(out)
        v.fromArray(dp(x,y+e,z)).sub(out)
        n.fromArray(dp(x,y,z+e)).sub(out)
        normal.getNormalMatrix(gradient.makeBasis(u,v,n))
        local.fromArray(normals,i).transformDirection(inverse).applyMatrix3(normal)
          .transformDirection(plane).toArray(normals,i)
        out.applyMatrix4(plane).toArray(positions,i)
      }
    }
  })
}

type Anchor=[distance:number,angle:number]
function lash(b:Build,room:Adapter,load:Restraints,start:Anchor,end:Anchor,color:number){
  const base=b.matrix.clone(),a=.5*(start[1]+end[1])
  b.face([0,0,0],new Vector3(-sin(a),cos(a),0),Z,()=>{
    const local=b.matrix.clone().invert().multiply(base)
    // The entrance ties go directly to the surround. Farther in, the
    // metal clips sit on loops between adjacent transfer bags.
    const point=([d,theta]:Anchor,atWall=false)=>{
      const r=room.extent(theta-Math.PI/2,d/room.length)
      const radius=d<.1?r-.047:d>3?.522:.452
      return V(radial(room,d,theta,atWall?r+.003:radius)).applyMatrix4(local).toArray()
    }
    load.cord(point(start),point(end),.0033,color)
    for(const tie of [start,end]){
      const p=point(tie)
      b.rod(p,point(tie,true),tie[0]<.1?.009:.0044,ivory,'soft',6)
      b.disc(p,.009,.013,metal,'metal',8)
    }
  })
}

// The gold rail sits in the seam between the two lower stacks. Its
// feet reach through the gaps in the soft stowage to the deck.
function handrail(b:Build,room:Adapter){
  const point=(d:number,r=.417)=>radial(room,d,0,r)
  const gold=0xb58937
  b.rod(point(.266),point(2.348),.017,gold,'metal',14)
  for(const [d,sign] of [[.295,-1],[2.319,1]]){
    b.rod(point(d),point(d,room.extent(-Math.PI/2,d/room.length)+.004),.008,metal,'metal',9)
    b.rod(point(d-.016),point(d+.016),.0195,0xcfac65,'metal',14)
    b.rod(point(d+.027*sign),point(d+.034*sign),.017,metal,'metal',12)
    b.rod(point(d+.018*sign),point(d+.022*sign),.0176,0x533c20,'rubber',14)
  }
}

export function loadAdapter(b:Build,room:Adapter){
  // Keep the inventory labels in their original atlas order, regardless
  // of the order in which the bags are loaded.
  for(const i of [0,4,8,1,2,7,6,3,5])cargoCard(i)
  for(const i of [0,3,2,4,1])cargoTag(i)
  for(const i of [1,0,2])cargoStencil(i)
  for(const i of [1,2])cargoNotice(i)
  const dark=0x292a2b,light=0xc5bead
  for(const side of [-1,1]){
    const plan=side<0?[[.65,43,.118],[43.3,88,.354],[88.3,129,.158],[145,166,.247]]:
      [[.64,46,.205],[46.4,88,.096],[88.3,110,.386],[135,166,.132]]
    const lanes=plan.map(([low,high,front],j)=>{
      const r=new Random(746309+j*126731+(side+1)*192413)
      const a=side*rad*.5*(low+high),span=(high-low)*rad
      const points=[front,.616+.62*(front-.12),1.186+.31*(front-.12),1.723,2.236,2.736,3.15]
        .map((d,k)=>d+r.range(-.022,.022)*(k===3?.42:1))
      return {a,span,r,points}
    })
    const draw=(j:number,first:number)=>{
      const {a,span,r,points}=lanes[j]
      for(let i=first;i<first+3;i++){
        const reveal=(i===5?.476:j===3?.452:j===2?.423:.418)+r.range(-.021,.02)
        cargoPack(b,room,{a,span,start:points[i],end:points[i+1],reveal},r)
      }
    }
    // The long diagonal lashings cross two columns at a time. Fit
    // them after loading both columns, before adding the opposite wall.
    for(const first of [0,3]){
      const from=first?1.723:.086,to=first?3.17:1.723
      const lo=(j:number,k:number):Anchor=>[from,lanes[j].a+lanes[j].span*side*k]
      const hi=(j:number,k:number):Anchor=>[to,lanes[j].a+lanes[j].span*side*k]
      const load=new Restraints(b)
      draw(0,first)
      draw(1,first)
      lash(b,room,load,lo(0,first?.226:-.047),hi(1,first?.231:-.075),first?light:dark)
      lash(b,room,load,lo(1,first?-.239:.056),hi(0,first?-.117:.119),side>0?dark:light)
      for(const j of [2,3]){
        const upper=new Restraints(b)
        draw(j,first)
        const k=first?-.187:.346
        lash(b,room,upper,lo(j,k),hi(j,-k),j===3?light:dark)
      }
    }
  }
  handrail(b,room)
}
