// IGOAL cable sections have a fan at one or both ends, then a strip
// connecting each ring to the next. Texture seams duplicate positions.
// Walking the rings in order recovers the path even around a hairpin.
import {Vector3} from 'three'
import {components} from '../islands.mjs'

export function cablePath(vertices,xyz,triangular=false){
  if(vertices.length<90||vertices.length>5400)return
  const ids=new Map(),links=new Map()
  for(let i=0;i<vertices.length;i+=3){
    const row=[]
    for(let j=i;j<i+3;j++){
      const x=vertices[j]*3,key=xyz[x]+','+xyz[x+1]+','+xyz[x+2]
      if(!ids.has(key)){ids.set(key,x);links.set(x,new Set())}
      row.push(ids.get(key))
    }
    for(const a of row)for(const b of row)if(a!==b)links.get(a).add(b)
  }
  let first=[...links.values()].find(row=>row.size>=4&&row.size<=16&&[...row].every(v=>links.get(v).size===5))
  // The four wires on the lab's rigid umbilical have triangular
  // sections. Each endpoint has three four-valent corners and no fan.
  if(triangular){
    const rim=[...links.keys()].filter(i=>links.get(i).size===4)
    if(rim.length!==6)return
    first=new Set(rim.filter(i=>i===rim[0]||links.get(rim[0]).has(i)))
    if(first.size!==3)return
  }
  // The long line over Destiny has alternating diagonals. Vertex
  // degree alone fails at its cap. The fan centre still sits on the
  // centroid of an almost regular pentagon after source quantization.
  if(!first){
    const center=new Vector3(),p=new Vector3()
    for(const [i,row] of links){
      if(row.size<4||row.size>16)continue
      center.set(0,0,0)
      for(const j of row)center.add(p.fromArray(xyz,j))
      center.multiplyScalar(1/row.size)
      if(center.distanceTo(p.fromArray(xyz,i))>.00045)continue
      const r=[...row].map(j=>center.distanceTo(p.fromArray(xyz,j)))
      if(Math.min(...r)<.87*Math.max(...r))continue
      first=row
      break
    }
  }
  if(!first)return
  const points=[],radii=[],seen=new Set(),p=new Vector3()
  let ring=first
  while(ring.size===first.size){
    const next=new Set(),mid=new Vector3()
    for(const x of ring){
      mid.add(p.fromArray(xyz,x))
      seen.add(x)
      for(const j of links.get(x))if(!seen.has(j)&&!ring.has(j))next.add(j)
    }
    // Skip the fan centre on the first iteration.
    if(!points.length)for(const j of next){
      if([...links.get(j)].every(v=>ring.has(v))){seen.add(j);next.delete(j)}
    }
    mid.multiplyScalar(1/ring.size)
    for(const x of ring)radii.push(p.fromArray(xyz,x).distanceTo(mid))
    points.push(mid)
    ring=next
  }
  if(points.length<6||links.size!==seen.size+ring.size||ring.size>first.size)return
  const radius=radii.reduce((sum,d)=>sum+d,0)/radii.length
  if(radius>.058||radius<.0017||radii.some(r=>r>1.5*radius||r<.5*radius))return
  let length=0
  for(let i=1;i<points.length;i++)length+=points[i].distanceTo(points[i-1])
  if(length<Math.max(.025,8*radius))return
  return {radius,points:points.map(q=>q.toArray())}
}

// The 5 mm reduction tolerance used on large structural parts can
// squash these runs into ribbons. Keep the cable sections intact in
// the close mesh. The distance LOD builder still reduces them at range.
export function keepCables(p){
  if(!['ELC_Base','Truss','MLI.Generic'].includes(p.getMaterial()?.getName()))return null
  const pos=p.getAttribute('POSITION').getArray()
  let locks=null
  for(const {vertices} of components(p)){
    if(!cablePath(vertices,pos))continue
    locks??=new Uint8Array(pos.length/3)
    for(const i of vertices)locks[i]=1
  }
  return locks
}
