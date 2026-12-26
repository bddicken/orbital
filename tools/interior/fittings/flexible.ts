import {BufferGeometry,Color,Float32BufferAttribute,Matrix4} from 'three'
import {stitching} from '../weave'
import {Build,type Finish,type Paint,type Rect,type XYZ} from '../mesh'

const identity=new Matrix4()
export type Point=(u:number,v:number)=>XYZ
type Tint=(u:number,v:number)=>Paint
// Parametric patches with continuous normals across a curved print.
export function sheet(b:Build,n:number,k:number,position:Point,color:Paint|Tint,
  material:Finish|'canvas',ink?:Rect,reverse=false){
  const points:number[]=[],uv:number[]=[],colors:number[]=[],tri:number[]=[]
  const varying=typeof color==='function'
  const c=new Color()
  for(let j=0;j<=k;j++)for(let i=0;i<=n;i++){
    const u=i/n,v=j/k
    points.push(...position(u,v))
    uv.push(u,v)
    if(varying)colors.push(...c.set(color(u,v)).toArray())
    if(!i||!j)continue
    const d=j*(n+1)+i,a=d-n-2
    if((i+j)%2)tri.push(a,a+1,d,d,d-1,a)
    else tri.push(a,a+1,d-1,a+1,d,d-1)
  }
  const mesh=new BufferGeometry()
  mesh.setAttribute('position',new Float32BufferAttribute(points,3))
  mesh.setAttribute('uv',new Float32BufferAttribute(uv,2))
  if(varying)mesh.setAttribute('color',new Float32BufferAttribute(colors,3))
  mesh.setIndex(reverse?tri.reverse():tri)
  mesh.computeVertexNormals()
  if(material==='canvas'){
    stitching(mesh,n,k)
    material='soft'
  }
  b.piece(mesh,identity,varying?0xffffff:color,material,ink)
  mesh.dispose()
}

// Points on the facets of a sheet drawn with the same counts. A label or
// strap laid over coarse cloth has to follow its triangles, not the curve
// they approximate, or it sinks in wherever the cloth bows outwards.
export function facets(point:Point,n:number,k:number,lift=0):Point{
  return (u,v)=>{
    const x=Math.min(n-1e-6,Math.max(0,u*n)),y=Math.min(k-1e-6,Math.max(0,v*k))
    const i=Math.floor(x),j=Math.floor(y),s=x-i,t=y-j
    const at=(a:number,b:number)=>point((i+a)/n,(j+b)/k)
    const mix=(p:XYZ,q:XYZ,r:XYZ,a:number,b:number):XYZ=>[0,1,2].map(c=>p[c]+(q[c]-p[c])*a+(r[c]-p[c])*b) as XYZ
    // The diagonal alternates from cell to cell, exactly as in sheet().
    const p=(i+j)%2?(s>=t?mix(at(1,0),at(0,0),at(1,1),1-s,t):mix(at(0,1),at(1,1),at(0,0),s,1-t)):
      s+t<=1?mix(at(0,0),at(1,0),at(0,1),s,t):mix(at(1,1),at(0,1),at(1,0),1-s,1-t)
    return [p[0],p[1],p[2]+lift]
  }
}
