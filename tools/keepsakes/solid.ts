import {BufferAttribute,BufferGeometry,Vector3} from 'three'
import type {XYZ} from '../interior/mesh'

/** Signed distance in metres. Negative inside. */
export type Field=(x:number,y:number,z:number)=>number

export const ellipsoid=([a,b,c]:XYZ,[r,s,t]:XYZ):Field=>(x,y,z)=>{
  const u=(x-a)/r,v=(y-b)/s,w=(z-c)/t
  const k=Math.hypot(u,v,w)
  const g=Math.hypot(u/r,v/s,w/t)
  return g<1e-9?-Math.min(r,s,t):k*(k-1)/g
}
export const capsule=([ax,ay,az]:XYZ,[bx,by,bz]:XYZ,ra:number,rb=ra):Field=>{
  const dx=bx-ax,dy=by-ay,dz=bz-az,l2=dx*dx+dy*dy+dz*dz
  return (x,y,z)=>{
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy+(z-az)*dz)/l2))
    return Math.hypot(x-ax-dx*t,y-ay-dy*t,z-az-dz*t)-ra-(rb-ra)*t
  }
}
export const chain=(points:XYZ[],radii:number[],k=.02):Field=>
  blend(k,...points.slice(1).map((p,i)=>capsule(points[i],p,radii[i],radii[i+1])))
export const slab=([a,b,c]:XYZ,[w,h,d]:XYZ,r=0):Field=>(x,y,z)=>{
  const u=Math.abs(x-a)-w/2+r,v=Math.abs(y-b)-h/2+r,t=Math.abs(z-c)-d/2+r
  return Math.hypot(Math.max(u,0),Math.max(v,0),Math.max(t,0))+Math.min(Math.max(u,v,t),0)-r
}
/** Union with a fillet of about k metres. */
export function blend(k:number,...fields:Field[]):Field{
  return (x,y,z)=>{
    let d=Infinity
    for(const field of fields){
      const e=field(x,y,z)
      if(d===Infinity){d=e;continue}
      const h=Math.max(k-Math.abs(d-e),0)/k
      d=Math.min(d,e)-h*h*k*.25
    }
    return d
  }
}
export const carve=(k:number,solid:Field,...tools:Field[]):Field=>(x,y,z)=>{
  let d=solid(x,y,z)
  for(const tool of tools){
    const e=-tool(x,y,z)
    const h=Math.max(k-Math.abs(d-e),0)/k
    d=Math.max(d,e)+h*h*k*.25
  }
  return d
}
export const mirrored=(field:Field):Field=>(x,y,z)=>field(Math.abs(x),y,z)

const hash=(x:number,y:number,z:number)=>{
  const h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,2147483647)
  const k=Math.imul(h^(h>>>13),1274126177)
  return ((k^(k>>>16))>>>0)/4294967295
}
/** Smooth value noise from -1 to 1. */
export function noise(x:number,y:number,z:number){
  const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z)
  const s=(t:number)=>t*t*(3-2*t)
  const u=s(x-a),v=s(y-b),w=s(z-c)
  let sum=0
  for(let i=0;i<8;i++){
    const f=(i&1?u:1-u)*(i&2?v:1-v)*(i&4?w:1-w)
    sum+=f*hash(a+(i&1),b+((i>>1)&1),c+(i>>2))
  }
  return sum*2-1
}

export type Tint=(p:Vector3,n:Vector3)=>XYZ

/** Naive surface nets. One vertex per crossed cell at the mean crossing. */
export function mesh(field:Field,min:XYZ,max:XYZ,step:number,tint:Tint){
  const n=min.map((v,i)=>Math.ceil((max[i]-v)/step)+1)
  const [nx,ny,nz]=n
  const values=new Float32Array(nx*ny*nz)
  const at=(i:number,j:number,k:number)=>i+nx*(j+ny*k)
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)
    values[at(i,j,k)]=field(min[0]+i*step,min[1]+j*step,min[2]+k*step)
  const cell=new Int32Array(values.length).fill(-1)
  const positions:number[]=[],normals:number[]=[],colors:number[]=[],indices:number[]=[]
  const p=new Vector3(),normal=new Vector3()
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    let inside=0
    for(let c=0;c<8;c++)if(values[at(i+(c&1),j+((c>>1)&1),k+(c>>2))]<0)inside++
    if(inside===0||inside===8)continue
    let count=0
    p.set(0,0,0)
    for(let c=0;c<8;c++)for(let axis=0;axis<3;axis++){
      if(c&(1<<axis))continue
      const d=c|(1<<axis)
      const a=values[at(i+(c&1),j+((c>>1)&1),k+(c>>2))]
      const b=values[at(i+(d&1),j+((d>>1)&1),k+(d>>2))]
      if(a<0===b<0)continue
      const t=a/(a-b)
      p.x+=(c&1)+(axis===0?t:0)
      p.y+=((c>>1)&1)+(axis===1?t:0)
      p.z+=(c>>2)+(axis===2?t:0)
      count++
    }
    p.divideScalar(count)
    p.set(min[0]+(i+p.x)*step,min[1]+(j+p.y)*step,min[2]+(k+p.z)*step)
    const e=step*.35
    normal.set(field(p.x+e,p.y,p.z)-field(p.x-e,p.y,p.z),field(p.x,p.y+e,p.z)-field(p.x,p.y-e,p.z),
      field(p.x,p.y,p.z+e)-field(p.x,p.y,p.z-e)).normalize()
    // Pull the vertex onto the exact surface to remove the stair steps.
    p.addScaledVector(normal,-Math.max(-step*.6,Math.min(step*.6,field(p.x,p.y,p.z))))
    cell[at(i,j,k)]=positions.length/3
    positions.push(p.x,p.y,p.z)
    normals.push(normal.x,normal.y,normal.z)
    colors.push(...tint(p,normal))
  }
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
    const a=values[at(i,j,k)]<0
    const quads:[boolean,number[]][]=[
      [values[at(i+1,j,k)]<0,[at(i,j-1,k-1),at(i,j,k-1),at(i,j,k),at(i,j-1,k)]],
      [values[at(i,j+1,k)]<0,[at(i-1,j,k-1),at(i-1,j,k),at(i,j,k),at(i,j,k-1)]],
      [values[at(i,j,k+1)]<0,[at(i-1,j-1,k),at(i,j-1,k),at(i,j,k),at(i-1,j,k)]],
    ]
    for(const [b,corners] of quads){
      if(a===b)continue
      const [q,r,s,t]=corners.map(c=>cell[c])
      if(Math.min(q,r,s,t)<0)continue
      if(a)indices.push(q,r,s,q,s,t)
      else indices.push(q,s,r,q,t,s)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(new Float32Array(positions),3))
  g.setAttribute('normal',new BufferAttribute(new Float32Array(normals),3))
  g.setAttribute('color',new BufferAttribute(new Float32Array(colors),3))
  g.setIndex(indices)
  return g
}
