import {BufferGeometry,Float32BufferAttribute,MathUtils,Matrix4,Vector3,Ray,DoubleSide} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {Build,type XYZ,type Rect,type Paint,type Finish} from '../interior/mesh'

export const O:XYZ=[0,0,0]
export const white=0xe6e5e1,ivory=0xe2e0d3,foam=0xdedcd2,thread=0xd0cfc5
export const dark=0x1f2025,black=0x101013,oring=0x403c34,graphite=0x6c6966
export const alu=0xb5b5ac,steel=0x878882,plug=0xa5977a
export const red=0xaf192a,teflon=0xeeeade,nylon=0xb7af9c
export const {smoothstep,clamp,lerp}=MathUtils
export const gauss=(x:number)=>Math.exp(-x*x)
export const sgnPow=(x:number,t:number)=>Math.sign(x)*Math.abs(x)**t
export const negZ=new Vector3(0,0,-1)
export const negX=new Vector3(-1,0,0)
const {sin,cos}=Math
const identity=new Matrix4()

/** Curved patches are tessellated over the same folds as the insulation
 * under them. u is left to right and v is bottom to top looking at +Z. */
export type Surface=(u:number,v:number)=>XYZ
export function panel(b:Build,n:number,m:number,p:Surface,c:Paint,f:Finish='soft',rect?:Rect){
  const positions:number[]=[],uv:number[]=[],index:number[]=[]
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    positions.push(...p(i/n,j/m))
    uv.push(i/n,j/m)
    const k=j*(n+1)+i
    if(i<n&&j<m)index.push(k,k+1,k+n+2,k,k+n+2,k+n+1)
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  b.piece(g,identity,c,f,rect)
}

/** Build one continuous padded shell with common vertices across the
 * curved edges. Sample more densely near corners to pick up compression. */
export function cover(b:Build,at:XYZ,size:XYZ,r:number,seed:number,strength=1,
  shade:Paint=white,warp?:(p:Vector3,n:Vector3)=>void,res=.023){
  const [w,h,d]=size,half=new Vector3(w,h,d).multiplyScalar(.5)
  const nx=Math.max(6,Math.ceil(w/res)+4)
  const ny=Math.max(6,Math.ceil(h/res)+4)
  const nz=Math.max(6,Math.ceil(d/res)+4)
  const faces:number[]=[],pos:number[]=[]
  const ids=new Map<number,number>()
  const limit=half.clone().subScalar(Math.min(r,.95*Math.min(w,h,d)/2))
  const low=limit.clone().negate()
  const centre=new Vector3(...at)
  const p=new Vector3(),n=new Vector3()
  function coord(i:number,k:number,half:number){
    if(i<2)return -half+Math.min(half*.73,r)*i*.32
    if(k-i<2)return half-Math.min(half*.73,r)*(k-i)*.32
    return (half-Math.min(half*.73,r)*.744)*(2*(i-2)/(k-4)-1)
  }
  function vertex(x:number,y:number,z:number){
    const id=(x*(ny+1)+y)*(nz+1)+z
    let k=ids.get(id)
    if(k!==undefined)return k
    p.set(coord(x,nx,half.x),coord(y,ny,half.y),coord(z,nz,half.z))
    n.copy(p)
    p.clamp(low,limit)
    n.sub(p).normalize()
    p.addScaledVector(n,Math.min(r,.95*Math.min(w,h,d)/2))
    const u=p.x*1.1+p.z*.577,v=p.y-.35*p.x+.13*p.z
    const pressure=.49+.51*Math.sin(28*u+14*v+seed)
    const f=14*v-6*u+.27*sin(seed-41*v)+.8*cos(24*u+seed)
    const fold=(.52+.48*sin(6.31*f))**4
    const wavy=.00374*sin(21*u+11*v+seed)+.0027*cos(26*v+seed+cos(31*u))+
       .00163*sin(102*v+1.6*sin(20*u)-.5*seed)+.0012*sin(87*u+17*v+seed)
    p.addScaledVector(n,strength*(wavy-pressure*.0063*fold))
    warp?.(p,n)
    p.add(centre)
    k=pos.length/3
    pos.push(p.x,p.y,p.z)
    ids.set(id,k)
    return k
  }
  function plane(cols:number,rows:number,make:(i:number,j:number)=>number,flip:boolean){
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const a=make(i,j),b=make(i+1,j),c=make(i+1,j+1),d=make(i,j+1)
      if(flip)faces.push(a,c,b,a,d,c)
      else faces.push(a,b,c,a,c,d)
    }
  }
  for(const side of [0,1]){
    plane(nx,ny,(x,y)=>vertex(x,y,nz*side),!side)
    plane(ny,nz,(y,z)=>vertex(nx*side,y,z),!side)
    plane(nz,nx,(z,x)=>vertex(x,ny*side,z),!side)
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setIndex(faces)
  g.computeVertexNormals()
  b.piece(g,identity,shade,'soft')
  return g
}

// A flush strip is difficult to place by eye on a moving, folded cover.
// Project the marking onto its own panel before the geometry is batched.
export function projector(g:BufferGeometry){
  const bvh=new MeshBVH(g)
  const ray=new Ray()
  return (p:XYZ,dir:Vector3,lift=.001):XYZ=>{
    ray.origin.set(...p)
    ray.direction.copy(dir)
    const hit=bvh.raycastFirst(ray,DoubleSide)
    if(!hit)throw Error('Missed cover at '+p)
    return hit.point.addScaledVector(dir,-lift).toArray()
  }
}

// Stitched-down perimeter of a cloth or webbing patch. The thread is
// continuous in the distance and the topstitches are separate up close.
export function edge(b:Build,point:(t:number)=>XYZ,n:number,radius=.00151,threadColor:Paint=thread){
  const path=Array.from({length:n+1},(_,i)=>point(i/n))
  b.cable(path,radius,threadColor,'soft',n*2,5)
}

export function rivet(b:Build,at:XYZ,r=.0045,socket=true){
  b.at(at,()=>{
    b.disc([0,0,0],r*1.1,r*.34,graphite,'metal',12)
    b.disc([0,0,r*.29],r*.89,r*.41,alu,'metal',12)
    if(socket)b.disc([0,0,r*.51],r*.42,r*.04,0x353536,'metal',6)
  })
}
