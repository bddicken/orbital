import {BufferAttribute,BufferGeometry,Color} from 'three'

// A hollow anodized flare with four arched cutouts. Work in millimetres,
// +Z out of the hull, then scale the stem to each measured mounting depth.
export const pedestalDepth=.066
export function pedestal(){
  const xyz:number[]=[],rgb:number[]=[],index:number[]=[]
  const color=new Color()
  const vertex=(angle:number,r:number,z:number,tint:number)=>{
    color.setHex(tint)
    rgb.push(color.r,color.g,color.b)
    xyz.push(.001*r*Math.cos(angle),.001*r*Math.sin(angle),-.001*z)
    return xyz.length/3-1
  }
  const quad=(a:number,b:number,c:number,d:number,inside=false)=>{
    if(inside)index.push(a,d,b,b,d,c)
    else index.push(a,b,d,b,c,d)
  }
  const ring=(z:number,r:number,t:number,end:number,tint:number,n=20)=>{
    const start=xyz.length/3
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n
      const p=vertex(a,r,z,tint),q=vertex(a,end,t,tint)
      const next=start+((i+1)%n)*2
      if(r)index.push(p,next,q)
      if(end)index.push(q,next,next+1)
    }
  }
  // Shoulder and stem, then the insulating washer and mounting flange.
  ring(42,7.6,38,7.1,0xb77b2f)
  ring(38,7.1,18,7.1,0xad722a)
  ring(18,7.1,16,10.2,0xb78a42)
  ring(16,10.2,10,10.2,0xc59746)
  ring(10,10.2,9,7,0xceac61)
  ring(9,7,4,7,0xaa7834)
  ring(68,26.1,65.6,26.1,0x514a39,28)
  ring(65.6,25.9,64.8,26.5,0x92703d,28)
  ring(64.8,26.5,62.4,26.5,0xd5a044,28)
  ring(62.4,26.5,61.7,25.4,0xe1b15a,28)
  ring(61.7,25.4,61.7,0,0xb78338,28)
  // An outside and inside wall share the outline of each opening.
  // Independent vertices at the lip retain the sharp machined edge.
  const n=48,rows:number[][]=[]
  for(let i=0;i<n;i++){
    const a=(i+6)*2*Math.PI/n
    const k=Math.abs(i%12-6)/3
    const h=Math.sqrt(Math.max(0,1-k*k))
    const row:number[]=[]
    for(const inside of [false,true]){
      for(const z of [62.6,54.5+6.5*h,54.5-6.5*h,41.7]){
        const r=7.6+(z-41.7)*.8-(inside?1.85:0)
        row.push(vertex(a,r,z,inside?0x705124:0xcd8e32))
      }
    }
    rows.push(row)
  }
  const edge=(i:number)=>{
    rgb.push(color.r,color.g,color.b)
    xyz.push(xyz[3*i],xyz[3*i+1],xyz[3*i+2])
    return xyz.length/3-1
  }
  color.setHex(0xd1a552)
  for(let i=0;i<n;i++){
    const a=rows[i],b=rows[(i+1)%n]
    for(const k of [0,4]){
      quad(a[k],b[k],b[k+1],a[k+1],k===4)
      quad(a[k+2],b[k+2],b[k+3],a[k+3],k===4)
    }
    if(i%12>=3&&i%12<9){
      quad(edge(a[1]),edge(b[1]),edge(b[5]),edge(a[5]))
      quad(edge(a[6]),edge(b[6]),edge(b[2]),edge(a[2]))
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(new Float32Array(xyz),3))
  g.setAttribute('color',new BufferAttribute(new Float32Array(rgb),3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
