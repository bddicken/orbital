import {CatmullRomCurve3, Matrix4, Vector3} from 'three'
import {ParametricGeometry} from 'three/addons/geometries/ParametricGeometry.js'
import {Build, Random, TAU, V, Z, palette as p,type Paint, type XYZ} from './mesh'
import {stitching} from './weave'
import {storage} from './atlas'

const identity=new Matrix4()
// Fabric ventilation sleeves follow a non-rotating frame. The ribbing
// compresses naturally on the inner radius of each bend.
export function duct(b:Build,points:XYZ[],width=.076,color:Paint=0xd7d6ce,pitch=.034){
  const curve=new CatmullRomCurve3(points.map(V))
  const bands=Math.ceil(curve.getLength()/pitch)
  const steps=bands*3
  const frame=curve.computeFrenetFrames(steps,false)
  const center=frame.tangents.map((_,i)=>curve.getPointAt(i/steps))
  let prior:XYZ[]=[]
  for(let i=0;i<=steps;i++){
    const at=center[i]
    const a=frame.normals[i],d=frame.binormals[i]
    const rad=width+(i%3===1?-.005:.001)
    a.multiplyScalar(rad)
    d.multiplyScalar(rad)
    const ring:XYZ[]=[]
    for(let n=0;n<16;n++)ring.push(at.clone().addScaledVector(a,Math.cos(TAU*n/16)).addScaledVector(d,Math.sin(TAU*n/16)).toArray())
    if(i>0)b.strip(prior,ring,i%3===1?0xc1bfb7:color,'soft')
    prior=ring
  }
  for(const t of [0,1]){
    const i=t*steps
    const dir=frame.tangents[i]
    const pt=center[i]
    b.rod(pt.clone().addScaledVector(dir,-.022).toArray(),pt.clone().addScaledVector(dir,.022).toArray(),width+.006,p.alum,'metal',18)
    b.rod(pt.clone().addScaledVector(dir,-.006).toArray(),pt.clone().addScaledVector(dir,.006).toArray(),width+.009,p.dark,'rubber',18)
  }
}


// A curved rectangular patch with the same UV convention as Build.decal.
// Used for a woven label or piece of webbing laid over an uneven bag.
function textile(b:Build,point:(u:number,v:number)=>XYZ,n:number,m:number,paint:Paint,print?:[number,number,number,number]){
  const panel=new ParametricGeometry((u,v,out)=>out.set(...point(u,v)),n,m)
  if(!print)stitching(panel,n,m)
  b.piece(panel,identity,paint,print?'print':'soft',print)
}
export function bag(b:Build,r:Random,center:XYZ,w:number,h:number,d:number,rotation=0){
  const cloth=r.pick([0xe1e1dc,0xe9e5da,0xefede5,0xd4cfc2,0xece6d7])
  const index=Math.floor(r.f()*12)
  const tab=r.chance(.35)?r.pick([0x4586ba,0xbed293,0xe0be62]):0
  const s=new Random(r.seed)
  const a=s.range(0,TAU),c=s.range(0,TAU)
  const fullness=s.range(.84,1.29)
  const webbing=s.pick([0xd7d4cc,0xb8b5a9,0xd9d7c6,0xe4e4dd,0xb7b5ad])
  const across=s.chance(.265)
  const labelOffset=s.range(-.08,.14)
  b.at(center,()=>{
    // Coordinates cover [-1, 1] in each dimension. The tight bands sit
    // in two shallow troughs while the loose cloth bellies out between.
    const skin=(x:number,y:number,lift=0):XYZ=>{
      const xx=x*x,yy=y*y
      const edge=Math.max(xx,yy)
      const press=Math.exp(-((Math.abs(across?y:x)-.637)**2)*219)
      const slack=(1-xx*xx)*(1-yy*yy)
      const wrinkle=(.0033*Math.sin(11*x+4*y+a)+.003*Math.sin(15*y-4*x+c)+
        .0029*Math.sin(21*y+5*x+a+2*Math.cos(8*x)))*(.24+.76*edge)
      const depth=d*(.813+.103*slack)+.016*fullness*Math.sin(Math.PI*(1-edge)*.68)+wrinkle-
        Math.min(.014,d*.087)*press*slack
      return [x*w*.467*(1-.062*yy*yy)+.006*Math.sin(3*y+a)*xx,
        y*h*.46*(1-.065*xx*xx)+.0045*Math.sin(4*x+c)*yy,depth+lift]
    }
    // Build the closure into the lid. The two sides of the zipper
    // meet a dark channel rather than hovering over the entire sheet.
    const columns=w<.43?12:16,rows=h<.46?10:14,inside=.918
    const surface=new ParametricGeometry((u,v,p)=>p.set(...skin((2*u-1)*inside,(2*v-1)*inside)),columns,rows)
    stitching(surface,columns,rows)
    b.piece(surface,identity,cloth,'soft')
    const border=(n:number,m:number,at:(u:number,v:number)=>XYZ)=>{
      const loop:XYZ[]=[]
      for(let i=0;i<n;i++)loop.push(at(i/n,0))
      for(let i=0;i<m;i++)loop.push(at(1,i/m))
      for(let i=0;i<n;i++)loop.push(at(1-i/n,1))
      for(let i=0;i<m;i++)loop.push(at(0,1-i/m))
      return loop
    }
    const rim=(size:number,z=0)=>border(columns,rows,(u,v)=>skin((2*u-1)*size,(2*v-1)*size,z))
    const outer=rim(1),tape=0xbfbcb0,teeth=0x716e65
    b.loft([outer,rim(.946,.004),rim(inside)],i=>i===1?teeth:tape,
      shade=>shade===teeth?'rubber':'soft')

    // The outer seam follows the gusset all the way around each corner.
    const gusset=[outer]
    for(const [j,depth] of [.595,.245,-.04].entries()){
      const next=outer.map(([x,y,z],i):XYZ=>{
        const fold=(.007*Math.cos(a+1.576*i+2*j)+.003*Math.cos(i*.61+c-j))*(1-j*.13)
        const scale=[1.056,1.033,.956][j]
        return [x*scale+fold,y*scale+fold*.63,d*depth+fold*.42+(z-d*.813)*.23]
      })
      gusset.push(next)
    }
    b.loft(gusset.reverse(),cloth)
    b.box([0,0,-.025*d],[w*.846,h*.83,.038*d],cloth,'soft')
    const zip=s.chance(.5)?1:-1
    const slider=skin(.838*zip,.93,.008)
    b.box(slider,[.026,.016,.016],p.bolt,'metal')
    const [x,y,z]=slider
    b.cable([slider,[x+.003,y-.015,z+.015],[x-.018,y-.039,z+.021],[x-.026,y-.037,z+.017],[x-.012,y-.011,z+.009],slider],.0027,p.dark,'rubber',8,5)

    // Sample the actual triangles. At the bottom of the strap grooves
    // the analytic cloth can be several millimetres below the mesh.
    const xyz=surface.attributes.position
    const onLid=(x:number,y:number,lift:number):XYZ=>{
      const u=(x/inside+1)*columns*.5,v=(y/inside+1)*rows*.5
      const i=Math.min(columns-1,Math.floor(u)),j=Math.min(rows-1,Math.floor(v))
      const a=j*(columns+1)+i,d=a+columns+2
      const fx=u-i,fy=v-j,t=1-fx-fy
      const corner=t>=0?a:d
      const interpolate=(k:number)=>Math.abs(t)*xyz.getComponent(corner,k)+
        (t>=0?fx:1-fy)*xyz.getComponent(a+1,k)+(t>=0?fy:1-fx)*xyz.getComponent(d-1,k)
      return [interpolate(0),interpolate(1),interpolate(2)+lift]
    }
    // The tapes dip back into the lid on both edges. Form the hardware
    // in the local plane of the strap, including the two return bars.
    for(const side of [-1,1]){
      const strap=(u:number,v:number,lift:number):XYZ=>{
        const along=((across?u:v)*2-1)*inside
        const cross=side*.637+((across?v:u)-.5)*.155
        return across?onLid(along,cross,lift):onLid(cross,along,lift)
      }
      const web=(u:number,v:number)=>{
        const t=across?v:u,length=across?u:v
        const lift=length===0||length===1||t===0||t===1?-.0012:.0042
        return strap(u,v,lift)
      }
      textile(b,web,across?columns:4,across?4:rows,webbing)
      const count=across?columns:rows
      const end=Math.round((s.chance(.5)?.78:.194)*count)/count
      const u=across?end:.5,v=across?.5:end
      const right=V(web(u+.05,v)).sub(V(web(u-.05,v)))
      const up=V(web(u,v+.05)).sub(V(web(u,v-.05)))
      const normal=new Vector3().crossVectors(right,up).normalize()
      const width=Math.min(.076,(across?h:w)*.073)
      b.face(web(u,v),normal,across?right:up,()=>{
        const gap=width*.5
        for(const sign of [-1,1]){
          b.box([sign*gap,0,.001],[.006,.039,.012],p.silver,'metal')
          b.box([0,sign*.016,.002],[width,.006,.01],p.alum,'metal')
        }
        b.box([0,0,.003],[width,.009,.009],0x53534a,'rubber')
        b.box([0,0,.008],[width*.79,.013,.005],webbing,'soft')
      })
    }

    // The print is the exposed face of the pocket. The binding shares
    // its perimeter and turns down into the cloth on all four sides.
    const wid=Math.min(w*.449,h*.52,.236)
    const sideLen=wid/(w*.467),top=wid*.627/(h*.46)
    const patch=(u:number,v:number,scale=1,z=.011)=>onLid((u-.5)*sideLen*scale,labelOffset+(v-.5)*top*scale,z)
    const edge=(size:number,z:number)=>border(6,4,(u,v)=>patch(u,v,size,z))
    b.loft([edge(1.107,-.004),edge(1.104,.012),edge(1,.011)],0xaea99f)
    textile(b,(u,v)=>patch(u,v),6,4,0xfffefa,storage(index))

    // The grab loop has an underside and both ends are sewn into the
    // webbing. Keep it below the pocket even on a narrow crosswise bag.
    const strap=s.pick([0xdad6c7,p.padded,0xcccac1,webbing])
    const grip=Array.from({length:11},(_,i)=>{
      const t=i/10,arch=Math.sin(t*Math.PI)
      const x=(t-.5)*.815,y=-.637+.042*arch*Math.cos(4.7*t)
      const height=-.001+.045*arch**.68
      return [[1,0],[.83,1],[-.83,1],[-1,0],[-.83,-1],[.83,-1]].map(([j,k])=>
        onLid(x,y+.069*j,height+.0028*k))
    })
    b.loft(grip,strap)
    if(tab)textile(b,(u,v)=>onLid((u-.5)*.454,.756+(v-.5)*.082,u===0||u===1?-.001:.004),6,1,tab)
  },[0,0,rotation])
}

// A flat tie-down web lies across the soft parcels before the ratchet
// pulls both ends back to the attachment points on the stowage rack.
export function ratchet(b:Build,path:XYZ[],width:number,color:Paint,horizontal=false,clasp=.3){
  const curve=new CatmullRomCurve3(path.map(V))
  const count=Math.max(13,Math.ceil(curve.getLength()*14))
  const points=Array.from({length:count+1},(_,i)=>curve.getPointAt(i/count))
  const transverse=horizontal?new Vector3(0,1,0):new Vector3(1,0,0)
  // Weave the pale selvedge into the strap. A second, narrower sheet
  // on the same plane flickers along its whole length at grazing angles.
  const section=[[-.5,-.0008],[-.47,0],[.41,0],[.48,0],[.5,-.0008],[.47,-.0016],[-.47,-.0016]]
  const strap=points.map((center,i)=>{
    const n=transverse.clone().cross(curve.getTangentAt(i/count)).multiplyScalar(horizontal?-1:1).normalize()
    return section.map(([s,z])=>center.clone().addScaledVector(transverse,s*width).addScaledVector(n,z).toArray())
  })
  if(horizontal)strap.reverse()
  b.loft(strap,(_,j)=>j===2?0xd4d0bb:color,'soft')
  for(const t of [0,1]){
    const pt=curve.getPointAt(t)
    b.box(pt.toArray(),[width*1.55,width*1.55,.036],p.alum,'metal',.008)
    b.disc(pt.addScaledVector(Z,.02).toArray(),width*.29,.012,p.bolt,'metal',6)
  }
  if(!clasp)return
  const pt=curve.getPointAt(clasp)
  const tangent=curve.getTangentAt(clasp)
  const normal=transverse.clone().cross(tangent).multiplyScalar(horizontal?-1:1).normalize()
  b.face(pt.toArray(),normal,tangent,()=>{
    b.box([0,0,.006],[width*1.64,.071,.018],p.silver,'metal',.005)
    b.box([0,0,.016],[width*1.159,.05,.006],p.dark,'rubber')
    b.box([0,0,.022],[width,.051,.006],color,'soft')
    b.rod([-width*.63,.005,.028],[width*.63,.005,.028],.007,p.gray,'metal',8)
  })
}

// In a cargo bay the stacks on two adjacent walls meet at 90 degrees.
// The outer bags are squeezed towards their own rack as they approach
// the corner. Leave a continuous aisle for the lights, grips and cables.
// Apply the same deformation to the restraints, seams and tags. Transform
// the normals by the inverse transpose so the light follows the cloth.
export function stowage(b:Build,draw:()=>void){
  const from=new Map([...b.batches].map(([key,a])=>[key,a.positions.length]))
  const up=new Vector3(0,1,0).transformDirection(b.matrix)
  const inward=new Vector3(0,0,1).transformDirection(b.matrix)
  if(Math.abs(up.z)>.0001||Math.abs(inward.z)>.0001)throw Error('Stowage frame is not transverse')
  draw()
  const p=new Vector3(),n=new Vector3()
  const margin=.221,clear=.104
  for(const [key,{positions,normals}] of b.batches){
    for(let i=from.get(key)??0;i<positions.length;i+=3){
      p.fromArray(positions,i)
      const limit=-p.dot(inward)-clear
      const edge=limit-margin
      const t=p.dot(up),s=Math.sign(t)
      if(Math.abs(t)<=edge)continue
      const u=(Math.abs(t)-edge)/margin
      const f=1/Math.sqrt(1+u*u)
      const compressed=s*(edge+margin*u*f)
      p.addScaledVector(up,compressed-t).toArray(positions,i)
      const slope=f*f*f
      const normal=n.fromArray(normals,i).dot(up)
      const correction=normal*(1-slope)
      n.multiplyScalar(slope).addScaledVector(up,correction).addScaledVector(inward,s*correction)
        .normalize().toArray(normals,i)
    }
  }
}
