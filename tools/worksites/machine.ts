// Units are metres in the IGOAL frame. Fixtures are drawn with the face
// in XY and outward along +Z, then mounted on the appropriate structure.
import {BufferGeometry,Float32BufferAttribute,Matrix4,Quaternion,type Vector3} from 'three'
import {Build,V,X,Y,Z,type XYZ,type Paint,type Finish} from '../interior/mesh'
import {marking,type Mark} from './markings'

export {V,X,Y,Z,type XYZ}
export const white=0xd6d5cc,aluminum=0xc4c6c4,silver=0xb2b8ba,steel=0x767d80
export const charcoal=0x44464a,seal=0x272729,black=0x15171b
export const brass=0xb89a60,gold=0xd19a3c,champagne=0xb8aa88
export const tau=Math.PI*2

// The socket frames are shared by the two carts, the truss and the
// module shields. Bake placements, then draw one instanced mesh at runtime.
export class Fixture extends Build {
  readonly seats:number[][]=[]
  readonly spans:number[][]=[]
  readonly gripAxes:(number[]|null)[]=[]
  readonly pathAxes:(number[]|null)[]=[]
  readonly gripPaths:number[][]=[]
  readonly trim=new Build()
  private extraPass=false
  constructor(readonly element:number){
    super()
  }
  override batch(finish:Finish){
    return this.extraPass&&finish!=='print'?this.trim.batch(finish):super.batch(finish)
  }
  override detail(fn:()=>void){
    const saved=this.extraPass
    this.extraPass=true
    fn()
    this.extraPass=saved
  }
  bolt(x:number,y:number,z:number,r=.006,direction=Z){
    const p=this.point([x,y,z])
    const normal=direction.clone().transformDirection(this.matrix)
    // 0.1 mm placement, signed unit vectors and head radius.
    this.seats.push([...p,...normal,r].map(q=>Math.round(q*10000)))
  }
  corners(center:XYZ,w:number,h:number,r=.006){
    for(const i of [-1,1])for(const j of [-1,1])this.bolt(center[0]+i*w/2,center[1]+j*h/2,center[2],r)
  }
  // Expose only the straight, unobstructed part of a handle to the
  // glove and tether. Use the same millimetre coordinates as handrails.py.
  grip(a:XYZ,b:XYZ,wide?:Vector3){
    this.spans.push([...this.point(a),...this.point(b)].map(x=>Math.round(x*1000)))
    this.gripAxes.push(wide?[...wide.clone().transformDirection(this.matrix).toArray(),.01]:null)
  }
  // One uninterrupted hold, sampled along the bend between two clamps.
  gripPath(path:XYZ[],wide?:Vector3,depth=.01){
    this.pathAxes.push(wide?[...wide.clone().transformDirection(this.matrix).toArray(),depth]:null)
    this.gripPaths.push(path.flatMap(p=>this.point(p).toArray().map(x=>Math.round(x*1000))))
  }
  tag(p:XYZ,w:number,h:number,text:string,style:Mark='stencil',angle=0){
    // One atlas draw spans several metres. Allow for rounding each
    // coordinate independently on the compressed ink and the support.
    this.at(p,()=>this.decal([0,0,.00024],w,h,marking(text,style)),[0,0,angle])
  }
  axis(a:XYZ,b:XYZ,draw:(length:number)=>void){
    const v=V(b).sub(V(a)),len=v.length()
    if(len<1e-6)throw Error('Zero length axis')
    const q=new Quaternion().setFromUnitVectors(Z,v.normalize())
    this.local(new Matrix4().makeRotationFromQuaternion(q).setPosition(...a),()=>draw(len))
  }
  // Head of a small rivet or screw. A shallow cone reads as a dome at this
  // size and takes a quarter of the triangles of a closed disc.
  stud([x,y,z]:XYZ,r:number,h:number,paint:Paint){
    this.turn([x,y,z],[[r,-h*.5],[0,h*.5]],paint,7)
  }
  // Sharp shoulders get separate normals. The rounded parts of the
  // profile share normals along the circumference of the turned piece.
  turn(p:XYZ,profile:[number,number][],paint:Paint,steps=24,finish:Finish='metal'){
    const xyz:number[]=[],n:number[]=[],index:number[]=[]
    for(let j=1;j<profile.length;j++){
      const [r,z]=profile[j-1],[s,h]=profile[j]
      const dr=s-r,dz=h-z,l=Math.hypot(dr,dz)
      if(l<1.e-8)continue
      const start=xyz.length/3
      for(let i=0;i<steps;i++){
        const theta=tau*i/steps,x=Math.cos(theta),y=Math.sin(theta)
        xyz.push(r*x,r*y,z,s*x,s*y,h)
        for(let b=0;b<2;b++)n.push(dz*x/l,dz*y/l,-dr/l)
        const a=start+2*i,c=start+2*((i+1)%steps)
        if(r>0)index.push(a,c,a+1)
        if(s>0)index.push(a+1,c,c+1)
      }
    }
    const geometry=new BufferGeometry()
    geometry.setAttribute('position',new Float32BufferAttribute(xyz,3))
    geometry.setAttribute('normal',new Float32BufferAttribute(n,3))
    geometry.setIndex(index)
    this.piece(geometry,new Matrix4().makeTranslation(...p),paint,finish)
  }
  // A machined panel with clipped corners and a narrow polished edge.
  panel(center:XYZ,size:XYZ,paint:Paint,corner=.008,lip=.0015,finish:Finish='paint'){
    const [w,h,t]=size
    const u=w*.5,v=h*.5,z=t*.5
    const c=Math.min(corner,.93*Math.min(u,v)),b=Math.min(c*.48,lip,z*.78)
    const ring=(d:number,a:number):XYZ[]=>{
      const x=u-d,y=v-d,k=c-d*.58
      return [[x-k,y,a],[-x+k,y,a],[-x,y-k,a],[-x,-y+k,a],
        [-x+k,-y,a],[x-k,-y,a],[x,-y+k,a],[x,y-k,a]]
    }
    this.at(center,()=>{
      const outline=[ring(b,-z),ring(0,-z+b),ring(0,z-b),ring(b,z)]
      for(let k=1;k<4;k++)for(let i=0;i<8;i++){
        const next=(i+1)%8,a=outline[k-1],c=outline[k]
        this.quad(a[i],a[next],c[next],c[i],paint,finish)
      }
      for(const j of [0,3]){
        const pts=j===0?outline[j].slice().reverse():outline[j]
        if(j===3&&Math.max(w,h)>.216&&Math.min(w,h)>.058){
          // A single diagonal across a two-metre panel would interpolate
          // the shadow of a corner clamp over half the deck. Sample the
          // broad upper face independently of the eight chamfer vertices.
          this.flatFace(u-b,v-b,z,c-b*.58,paint,finish)
        }else{
          // Cut off the short ends before bridging the central strip.
          this.quad(pts[0],pts[1],pts[2],pts[7],paint,finish)
          this.quad(pts[7],pts[2],pts[3],pts[6],paint,finish)
          this.quad(pts[6],pts[3],pts[4],pts[5],paint,finish)
        }
      }
    })
  }
  private flatFace(x:number,y:number,z:number,corner:number,paint:Paint,finish:Finish){
    const samples=(half:number)=>{
      const n=Math.max(1,Math.ceil(2*(half-corner)/.052))
      return [-half,...Array.from({length:n+1},(_,i)=>(half-corner)*(i*2/n-1)),half]
    }
    const xx=samples(x),yy=samples(y)
    const vertices:number[]=[],normals:number[]=[],idx:number[]=[]
    for(const v of yy)for(const u of xx){
      vertices.push(u,v,z)
      normals.push(0,0,1)
    }
    const nx=xx.length-1,ny=yy.length-1
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const a=j*xx.length+i,d=a+xx.length
      const lower=j===0,upper=j===ny-1,left=i===0,right=i===nx-1
      if(left&&lower)idx.push(a+1,d+1,d)
      else if(right&&lower)idx.push(a,d+1,d)
      else if(left&&upper)idx.push(a,a+1,d+1)
      else if(right&&upper)idx.push(a,a+1,d)
      else idx.push(a,a+1,d+1,a,d+1,d)
    }
    const geometry=new BufferGeometry()
    geometry.setAttribute('position',new Float32BufferAttribute(vertices,3))
    geometry.setAttribute('normal',new Float32BufferAttribute(normals,3))
    geometry.setIndex(idx)
    this.piece(geometry,new Matrix4(),paint,finish)
  }
  // Bent tubing with circular elbows and continuous cross sections.
  tube(path:XYZ[],radius:number,paint:Paint,bend=.032,finish:Finish='metal',sides=14){
    const points=[V(path[0])]
    for(let i=1;i<path.length-1;i++){
      const b=V(path[i]),a=V(path[i-1]).sub(b),c=V(path[i+1]).sub(b)
      const r=Math.min(bend,a.length()*.46,c.length()*.46)
      a.setLength(r).add(b)
      c.setLength(r).add(b)
      for(let k=0;k<=6;k++){
        const u=k/6
        points.push(a.clone().multiplyScalar((1-u)**2).addScaledVector(b,2*u*(1-u)).addScaledVector(c,u*u))
      }
    }
    points.push(V(path[path.length-1]))
    const tangent=points[1].clone().sub(points[0]).normalize()
    const x=(Math.abs(tangent.x)>.9?Y:X).clone().cross(tangent).normalize()
    const rows=points.map((p,i)=>{
      const v=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(i-1,0)]).normalize()
      x.addScaledVector(v,-x.dot(v)).normalize()
      const y=v.clone().cross(x)
      return Array.from({length:sides},(_,j)=>p.clone().addScaledVector(x,radius*Math.cos(tau*j/sides))
        .addScaledVector(y,radius*Math.sin(tau*j/sides)).toArray())
    })
    this.loft(rows,paint,finish)
  }
}

export class Worksite {
  readonly fixtures:Fixture[]=[]
  constructor(readonly name:string,readonly poiskSide?:number){}
  add(id:number,fn:(f:Fixture)=>void){
    const b=new Fixture(id)
    fn(b)
    this.fixtures.push(b)
  }
}
