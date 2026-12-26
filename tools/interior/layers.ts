import {Vector3} from 'three'
import type {Batch,Build,Finish} from './mesh'

// Fittings are placed by eye, and many end flush with the part behind
// them: a label on its plate, a clip on a rail, a bezel on a lid. Two
// faces in one plane have the same depth, so their colours swap from pixel
// to pixel and shimmer as the visitor moves. Find every such pair and lift
// the smaller face by the thickness of a coat of paint.
export const coat=.0003
const flush=.00024,cell=.08
// Prints, lamps and glass lie on whatever they are attached to.
const upper=new Set<Finish>(['print','laminate','screen','lamp','growLight','instrumentGlass','film','optical','oil','window'])

interface Piece {batch:Batch;first:number;end:number;area:number;top:boolean;faces:[number,number]}
interface Face {piece:number;normal:Vector3;offset:number;corners:Set<number>;under:Set<Face>;level:number}
interface Triangle {piece:number;at:number[];n:Vector3;d:number;axis:number;color:number;finish:Finish;corners:[number,number,number]}

// Clip a triangle against another in the plane of their dominant axis.
// Only needs to tell a shared edge from a real overlap.
function overlap(a:number[],b:number[],x:number,y:number){
  let poly=[0,3,6].map(i=>[a[i+x],a[i+y]]),edge=[0,3,6].map(i=>[b[i+x],b[i+y]])
  const signed=(p:number[][])=>p.reduce((sum,q,i)=>{const r=p[(i+1)%p.length];return sum+q[0]*r[1]-q[1]*r[0]},0)/2
  if(signed(edge)<0)edge=edge.reverse()
  for(let e=0;e<3&&poly.length>2;e++){
    const [px,py]=edge[e],[qx,qy]=edge[(e+1)%3],next:number[][]=[]
    const side=(p:number[])=>(qx-px)*(p[1]-py)-(qy-py)*(p[0]-px)
    for(let i=0;i<poly.length;i++){
      const p=poly[i],q=poly[(i+1)%poly.length],s=side(p),t=side(q)
      if(s>=0)next.push(p)
      if(s>0&&t<0||s<0&&t>0)next.push([p[0]+(q[0]-p[0])*s/(s-t),p[1]+(q[1]-p[1])*s/(s-t)])
    }
    poly=next
  }
  return poly.length>2?Math.abs(signed(poly)):0
}

function sweep(batches:Batch[]){
  const pieces:Piece[]=[],triangles:Triangle[]=[]
  const u=new Vector3(),v=new Vector3()
  for(const batch of batches){
    const {positions:p,indices,colors}=batch
    const starts=batch.pieces
    let id=-1,next=0
    for(let i=0;i<indices.length;i+=3){
      while(next<starts.length&&i>=starts[next].index){
        id=pieces.length
        pieces.push({batch,first:starts[next].vertex,end:starts[next+1]?.vertex??p.length/3,area:0,top:upper.has(batch.finish),faces:[triangles.length,triangles.length]})
        next++
      }
      const corners:[number,number,number]=[indices[i],indices[i+1],indices[i+2]]
      const at=corners.flatMap(k=>[p[3*k],p[3*k+1],p[3*k+2]])
      const n=u.set(at[3]-at[0],at[4]-at[1],at[5]-at[2]).cross(v.set(at[6]-at[0],at[7]-at[1],at[8]-at[2])).clone()
      const size=n.length()
      if(size<1e-8)continue
      n.divideScalar(size)
      pieces[id].area+=size/2
      const [x,y,z]=[Math.abs(n.x),Math.abs(n.y),Math.abs(n.z)],k=3*corners[0]
      triangles.push({piece:id,at,n,d:n.x*at[0]+n.y*at[1]+n.z*at[2],axis:x>=y&&x>=z?0:y>=z?1:2,finish:batch.finish,corners,
        color:Math.round(255*colors[k])*65536+Math.round(255*colors[k+1])*256+Math.round(255*colors[k+2])})
      pieces[id].faces[1]=triangles.length
    }
  }
  const grid=new Map<string,number[]>()
  const low=(t:Triangle,j:number)=>Math.min(t.at[j],t.at[j+3],t.at[j+6]),high=(t:Triangle,j:number)=>Math.max(t.at[j],t.at[j+3],t.at[j+6])
  triangles.forEach((t,i)=>{
    const lo=[0,1,2].map(j=>Math.floor((low(t,j)-flush)/cell)),hi=[0,1,2].map(j=>Math.floor((high(t,j)+flush)/cell))
    const side=t.axis+(t.n.getComponent(t.axis)>0?'+':'-')
    for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++){
      if(Math.abs(t.n.x*(x+.5)*cell+t.n.y*(y+.5)*cell+t.n.z*(z+.5)*cell-t.d)>cell*.88)continue
      const key=side+x+','+y+','+z,list=grid.get(key)
      if(list)list.push(i)
      else grid.set(key,[i])
    }
  })
  const faces=new Map<number,Face[]>()
  const face=(t:Triangle)=>{
    let all=faces.get(t.piece)
    if(!all)faces.set(t.piece,all=[])
    let found=all.find(f=>f.normal.dot(t.n)>.99995&&Math.abs(f.offset-t.d)<flush)
    if(!found){
      all.push(found={piece:t.piece,normal:t.n,offset:t.d,corners:new Set(),under:new Set(),level:0})
      // The whole flat face moves, also where nothing lies beneath it.
      const [from,to]=pieces[t.piece].faces
      for(let i=from;i<to;i++){
        const o=triangles[i]
        if(o.n.dot(t.n)>.99995&&Math.abs(o.d-t.d)<flush)for(const k of o.corners)found.corners.add(k)
      }
    }
    return found
  }
  const above=(a:Piece,b:Piece)=>a.top!==b.top?a.top:a.area!==b.area?a.area<b.area:a.first>b.first
  const tested=new Set<number>()
  let pairs=0
  for(const list of grid.values())for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
    const s=triangles[list[i]],t=triangles[list[j]]
    if(s.piece===t.piece||s.finish===t.finish&&s.color===t.color&&s.finish!=='print'&&s.finish!=='laminate'&&s.finish!=='screen')continue
    if(s.n.dot(t.n)<.9999)continue
    let apart=false
    for(let k=0;k<9&&!apart;k+=3)apart=Math.abs(s.n.x*t.at[k]+s.n.y*t.at[k+1]+s.n.z*t.at[k+2]-s.d)>flush
    if(apart)continue
    const pair=list[i]*triangles.length+list[j]
    if(tested.has(pair))continue
    tested.add(pair)
    if(overlap(s.at,t.at,(s.axis+1)%3,(s.axis+2)%3)<1e-8)continue
    const a=face(s),b=face(t)
    if(above(pieces[s.piece],pieces[t.piece]))a.under.add(b)
    else b.under.add(a)
    pairs++
  }
  const order=[...faces.values()].flat().sort((a,b)=>above(pieces[a.piece],pieces[b.piece])?1:-1)
  let raised=0
  for(const f of order){
    for(const below of f.under)f.level=Math.max(f.level,below.level+1)
    if(!f.level)continue
    raised++
    const {batch,first,end}=pieces[f.piece],p=batch.positions
    const lift=Math.min(5,f.level)*coat
    // The sides of a box have their own copies of each corner. Take them
    // along so that the part stays closed.
    const places=new Set([...f.corners].map(k=>[p[3*k],p[3*k+1],p[3*k+2]].map(x=>Math.round(x*2e4)).join()))
    for(let k=first;k<end;k++){
      if(!places.has([p[3*k],p[3*k+1],p[3*k+2]].map(x=>Math.round(x*2e4)).join()))continue
      p[3*k]+=f.normal.x*lift;p[3*k+1]+=f.normal.y*lift;p[3*k+2]+=f.normal.z*lift
    }
  }
  return {pairs,raised}
}

/** Separate flush faces throughout a cabin, including its close-up parts. */
export function separate(b:Build){
  const total={pairs:0,raised:0}
  // A lifted face can meet a third part. Two more rounds settle those.
  const settle=(batches:Batch[])=>{
    for(let round=0;round<3;round++){
      const {pairs,raised}=sweep(batches)
      if(!round)total.pairs+=pairs
      total.raised+=raised
      if(!raised)break
    }
  }
  settle([...b.batches.values(),...Array.from(b.bays.values(),bay=>[...bay.batches.values()]).flat()])
  for(const {mesh} of b.moving)settle([...mesh.batches.values()])
  return total
}
