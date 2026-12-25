const {min,max,sign}=Math

// UV seams split vertices on both the old and new blankets. Work on
// connected components in position space so the backing and folded
// perimeter are identified together, independent of triangle order.
export function components(p,pivot){
  const xyz=p.getAttribute('POSITION').getArray()
  const ids=p.getIndices().getArray()
  const roots=new Int32Array(xyz.length/3)
  const positions=new Map()
  for(let i=0;i<roots.length;i++){
    const key=[0,1,2].map(j=>Math.round(xyz[i*3+j]*10000)).join(',')
    if(!positions.has(key))positions.set(key,i)
    roots[i]=positions.get(key)
  }
  const root=i=>{
    while(roots[i]!==i){
      roots[i]=roots[roots[i]]
      i=roots[i]
    }
    return i
  }
  for(let i=0;i<ids.length;i+=3){
    const h=root(ids[i])
    roots[root(ids[i+1])]=h
    roots[root(ids[i+2])]=h
  }
  const groups=new Map()
  for(let i=0;i<ids.length;i++){
    const j=ids[i],k=root(j)
    if(!groups.has(k))groups.set(k,{vertices:[],lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]})
    const {lo,hi,vertices}=groups.get(k)
    vertices.push(j)
    for(let d=0;d<3;d++){
      const c=!pivot?xyz[3*j+d]:(xyz[3*j+d]-pivot[d])*(d===0?sign(pivot[0]):d===2?-sign(pivot[2]):1)
      lo[d]=min(lo[d],c)
      hi[d]=max(hi[d],c)
    }
  }
  return groups.values()
}

