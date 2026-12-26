import {MeshBVH} from 'three-mesh-bvh'
import {BufferAttribute,BufferGeometry,DoubleSide,Ray,Vector3} from 'three'
import {components} from './islands.mjs'

// The source assembly lays blankets, plates and tags directly on the
// structure, often in exactly the same plane. Simplification moves both by
// a few millimetres and the export rounds them to about one, so the two
// surfaces cross and their colours swap as the camera moves. Lift the
// upper one far enough to survive both.
const flush=.0019,lift=.0036,cell=.16

function overlaps(a,b,x,y){
  let poly=[[a[x],a[y]],[a[3+x],a[3+y]],[a[6+x],a[6+y]]]
  const edge=[[b[x],b[y]],[b[3+x],b[3+y]],[b[6+x],b[6+y]]]
  const signed=p=>p.reduce((s,q,i)=>{const r=p[(i+1)%p.length];return s+q[0]*r[1]-q[1]*r[0]},0)/2
  if(signed(edge)<0)edge.reverse()
  for(let e=0;e<3&&poly.length>2;e++){
    const [px,py]=edge[e],[qx,qy]=edge[(e+1)%3],next=[]
    const side=p=>(qx-px)*(p[1]-py)-(qy-py)*(p[0]-px)
    for(let i=0;i<poly.length;i++){
      const p=poly[i],q=poly[(i+1)%poly.length],s=side(p),t=side(q)
      if(s>=0)next.push(p)
      if(s>0&&t<0||s<0&&t>0)next.push([p[0]+(q[0]-p[0])*s/(s-t),p[1]+(q[1]-p[1])*s/(s-t)])
    }
    poly=next
  }
  if(poly.length<3)return
  const area=Math.abs(signed(poly))
  return {area,x:poly.reduce((s,p)=>s+p[0],0)/poly.length,y:poly.reduce((s,p)=>s+p[1],0)/poly.length}
}

/** Separate coplanar parts of the fixed assembly in place. */
export function separateLayers(prims){
  const pieces=[],tris=[],all=[],faces=[]
  for(const prim of prims){
    const p=prim.getAttribute('POSITION').getArray(),name=prim.getMaterial()?.getName()??''
    const base=all.length/3
    for(const v of p)all.push(v)
    for(const v of prim.getIndices().getArray())faces.push(base+v)
    for(const {vertices} of components(prim)){
      const piece={prim,p,name,area:0,id:pieces.length,tris:[],sheets:[]}
      pieces.push(piece)
      for(let i=0;i<vertices.length;i+=3){
        const at=[0,1,2].flatMap(k=>[p[3*vertices[i+k]],p[3*vertices[i+k]+1],p[3*vertices[i+k]+2]])
        const ux=at[3]-at[0],uy=at[4]-at[1],uz=at[5]-at[2],vx=at[6]-at[0],vy=at[7]-at[1],vz=at[8]-at[2]
        let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx
        const l=Math.hypot(nx,ny,nz)
        if(l<2e-6)continue
        nx/=l;ny/=l;nz/=l
        piece.area+=l/2
        const [x,y,z]=[Math.abs(nx),Math.abs(ny),Math.abs(nz)]
        const t={piece,at,n:[nx,ny,nz],d:nx*at[0]+ny*at[1]+nz*at[2],axis:x>=y&&x>=z?0:y>=z?1:2,corners:[vertices[i],vertices[i+1],vertices[i+2]]}
        tris.push(t)
        piece.tris.push(t)
      }
    }
  }
  const grid=new Map()
  tris.forEach((t,i)=>{
    const lo=[0,1,2].map(j=>Math.floor((Math.min(t.at[j],t.at[j+3],t.at[j+6])-flush)/cell))
    const hi=[0,1,2].map(j=>Math.floor((Math.max(t.at[j],t.at[j+3],t.at[j+6])+flush)/cell))
    for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++){
      if(Math.abs(t.n[0]*(x+.5)*cell+t.n[1]*(y+.5)*cell+t.n[2]*(z+.5)*cell-t.d)>cell*.88)continue
      const key=t.axis+','+x+','+y+','+z,list=grid.get(key)
      if(list)list.push(i)
      else grid.set(key,[i])
    }
  })
  const shape=new BufferGeometry()
  shape.setAttribute('position',new BufferAttribute(Float32Array.from(all),3))
  shape.setIndex(new BufferAttribute(Uint32Array.from(faces),1))
  const tree=new MeshBVH(shape),ray=new Ray(),dir=new Vector3(),side=new Vector3(),across=new Vector3()
  // How far one can see from a point over either side of the surface.
  const open=(at,n,sign)=>{
    let best=0
    const up=dir.set(...n).multiplyScalar(sign).clone()
    side.set(0,Math.abs(up.y)<.9?1:0,Math.abs(up.y)<.9?0:1).cross(up).normalize()
    across.crossVectors(up,side)
    for(let k=0;k<10&&best<2;k++){
      const h=.14+.86*(k+.5)/10,r=Math.sqrt(1-h*h),a=k*2.39996
      ray.direction.copy(up).multiplyScalar(h).addScaledVector(side,r*Math.cos(a)).addScaledVector(across,r*Math.sin(a))
      ray.origin.set(...at).addScaledVector(up,.007)
      best=Math.max(best,tree.raycastFirst(ray,DoubleSide)?.distance??99)
    }
    return best
  }
  const soft=name=>/^MLI/.test(name)
  const above=(a,b)=>soft(a.name)!==soft(b.name)?soft(a.name):a.area!==b.area?a.area<b.area:a.id>b.id
  // A flat face moves as a whole. Lifting some of its triangles alone
  // bends it, and in grazing sunlight the bend shades itself.
  const sheets=new Set()
  const sheet=t=>{
    if(t.sheet)return t.sheet
    const flat=u=>!u.sheet&&u.n[0]*t.n[0]+u.n[1]*t.n[1]+u.n[2]*t.n[2]>.9998&&
      [0,3,6].every(k=>Math.abs(t.n[0]*u.at[k]+t.n[1]*u.at[k+1]+t.n[2]*u.at[k+2]-t.d)<.0012)
    const found={piece:t.piece,n:t.n,tris:t.piece.tris.filter(flat),side:0}
    for(const u of found.tris)u.sheet=found
    return found
  }
  // A glove closes round the rails with little to spare. Leave their feet
  // where they are and press the plate in instead.
  const held=face=>face.piece.name==='EVA handrail'
  const tested=new Set()
  let pairs=0,area=0,copies=0
  for(const list of grid.values())for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
    const s=tris[list[i]],t=tris[list[j]]
    if(s.piece===t.piece)continue
    const cos=s.n[0]*t.n[0]+s.n[1]*t.n[1]+s.n[2]*t.n[2]
    if(Math.abs(cos)<.9995)continue
    let same=true
    for(let k=0;k<9&&same;k+=3)same=Math.abs(s.n[0]*t.at[k]+s.n[1]*t.at[k+1]+s.n[2]*t.at[k+2]-s.d)<flush
    if(!same)continue
    const pair=list[i]*tris.length+list[j]
    if(tested.has(pair))continue
    tested.add(pair)
    const [x,y]=[[1,2],[2,0],[0,1]][s.axis]
    const hit=overlaps(s.at,t.at,x,y)
    if(!hit||hit.area<2e-5)continue
    if(s.at.every((v,k)=>Math.abs(v-t.at[k])<1e-5)){copies++;continue}
    const [upper,lower]=above(s.piece,t.piece)?[s,t]:[t,s]
    const at=[0,0,0]
    at[x]=hit.x;at[y]=hit.y;at[s.axis]=(s.d-s.n[x]*hit.x-s.n[y]*hit.y)/s.n[s.axis]
    const a=open(at,upper.n,1),b=open(at,upper.n,-1)
    if(Math.max(a,b)<.25)continue
    // Toward the side it is seen from. A sheet seen from both sides
    // follows its own normal.
    const sign=a>=.25?1:-1
    pairs++;area+=hit.area
    let face=sheet(upper),push=sign
    if(held(face)){
      face=sheet(lower)
      push=-sign*Math.sign(cos)
      if(held(face))continue
    }
    face.side+=push*hit.area
    sheets.add(face)
  }
  const moves=new Map()
  for(const {piece,n,tris,side} of sheets){
    const map=moves.get(piece.prim)??moves.set(piece.prim,new Map()).get(piece.prim)
    for(const k of new Set(tris.flatMap(t=>t.corners))){
      const sum=map.get(k)??[0,0,0]
      for(let c=0;c<3;c++)sum[c]+=n[c]*Math.sign(side)
      map.set(k,sum)
    }
  }
  let moved=0
  for(const [prim,map] of moves){
    const p=prim.getAttribute('POSITION').getArray()
    // Corners are split along creases and texture seams. Move every copy.
    const places=new Map(),name=k=>Math.round(p[3*k]*1e5)+','+Math.round(p[3*k+1]*1e5)+','+Math.round(p[3*k+2]*1e5)
    for(const [k,sum] of map){
      const key=name(k),total=places.get(key)??[0,0,0]
      for(let c=0;c<3;c++)total[c]+=sum[c]
      places.set(key,total)
    }
    for(let k=0;k<p.length/3;k++){
      const sum=places.get(name(k))
      if(!sum)continue
      const l=Math.hypot(...sum)
      if(l<1e-12)continue
      moved++
      for(let c=0;c<3;c++)p[3*k+c]+=sum[c]/l*lift
    }
  }
  console.log('Separated',pairs,'flush overlaps,',area.toFixed(1),'m2, by moving',moved,'corners;',copies,'exact copies left')
  return pairs
}
