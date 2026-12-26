import {PlateSpacing} from './plate-spacing'
import {BufferAttribute,BufferGeometry,Box3,Matrix4,Vector2,Vector3} from 'three'
import {MeshBVH} from 'three-mesh-bvh'

// Subtract one convex triangle. Each outside polygon is disjoint from
// the one tested against the next edge. Summing pairwise intersections
// instead would double-count those covered by more than one neighbour.
function subtract(polygon:Vector2[],cover:Vector2[],fragments:Vector2[][]){
  let inner=polygon
  for(let j=0;j<3&&inner.length;j++){
    const a=cover[j],b=cover[(j+1)%3],dx=b.x-a.x,dy=b.y-a.y
    const side=(p:Vector2)=>dx*(p.y-a.y)-dy*(p.x-a.x)
    const next:Vector2[]=[],outer:Vector2[]=[]
    for(let i=0;i<inner.length;i++){
      const p=inner[i],q=inner[(i+1)%inner.length],s=side(p),t=side(q)
      if(s>=0)next.push(p)
      if(s<=0)outer.push(p)
      if(s*t<0){
        const at=p.clone().lerp(q,s/(s-t))
        next.push(at)
        outer.push(at)
      }
    }
    if(area(outer)>1e-14)fragments.push(outer)
    inner=next
  }
  return inner
}
function area(p:Vector2[]){
  let sum=0
  for(let i=2;i<p.length;i++){
    const a=p[i-1],b=p[i],c=p[0]
    sum+=(a.x-c.x)*(b.y-c.y)-(a.y-c.y)*(b.x-c.x)
  }
  return Math.abs(sum)
}
function axis(n:Vector3){
  return Math.abs(n.x)>Math.abs(n.y)?Math.abs(n.x)>Math.abs(n.z)?0:2:Math.abs(n.y)>Math.abs(n.z)?1:2
}

// Plates can also be part of a larger assembly. Only remove a triangle
// fully covered by the remaining faces on its own plane, in its own draw.
export function coveredFaces(pos:Float32Array,index:Uint32Array,drop:Uint8Array,light:(i:number)=>number,eps:number,solid:(i:number)=>boolean,step?:number){
  const spacing=step?new PlateSpacing(pos,index,step):undefined
  const close:number[]=[]
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(pos,3))
  g.setIndex(new BufferAttribute(index,1))
  const tree=new MeshBVH(g,{indirect:true,targetLeafSize:4})
  const a=new Vector3(),b=new Vector3(),c=new Vector3()
  const planes:Vector3[]=[],boxes:Box3[]=[],offset:number[]=[],size:number[]=[]
  const inside=(i:number,j:number,eps:number)=>{
    const n=planes[i],d=offset[i]
    for(let k=3*j;k<3*j+3;k++)if(Math.abs(n.dot(a.fromArray(pos,3*index[k]))-d)>eps)return false
    return true
  }
  for(let i=0;i<drop.length;i++){
    a.fromArray(pos,3*index[3*i])
    b.fromArray(pos,3*index[3*i+1])
    c.fromArray(pos,3*index[3*i+2])
    boxes.push(new Box3().expandByPoint(a).expandByPoint(b).expandByPoint(c))
    const n=b.clone().sub(a).cross(c.sub(a))
    size.push(n.lengthSq())
    if(spacing&&drop[i]&&size[i]<1e-22)spacing.pin(i)
    planes.push(n.normalize())
    offset.push(n.dot(a))
  }
  const neighbours=new Map<number,number[]>()
  const add=(i:number,j:number)=>{
    const others=neighbours.get(i)
    if(others)others.push(j)
    else neighbours.set(i,[j])
  }
  tree.bvhcast(tree,new Matrix4(),{intersectsRanges(s1,l1,s2,l2){
    for(let x=s1;x<s1+l1;x++){
      const i=tree.resolveTriangleIndex(x)
      if(drop[i])continue
      for(let y=Math.max(s2,x+1);y<s2+l2;y++){
        const j=tree.resolveTriangleIndex(y)
        if(drop[j]||Math.abs(planes[i].dot(planes[j]))<(spacing?.99945:.99999))continue
        const l=boxes[i],r=boxes[j],n=axis(planes[i])
        if(n!==0&&(l.min.x>=r.max.x||l.max.x<=r.min.x)||
           n!==1&&(l.min.y>=r.max.y||l.max.y<=r.min.y)||
           n!==2&&(l.min.z>=r.max.z||l.max.z<=r.min.z))continue
        if(spacing&&size[i]>1.6e-9&&size[j]>1.6e-9&&inside(i,j,.003)&&inside(j,i,.003))close.push(i,j)
        if(!inside(i,j,eps)||!inside(j,i,eps))continue
        add(i,j);add(j,i)
      }
    }
    return false
  }})
  const triangle=(i:number,axis:number)=>{
    const x=(axis+1)%3,y=(axis+2)%3
    const v=(k:number)=>new Vector2(pos[3*k+x],pos[3*k+y])
    const points=[v(index[3*i]),v(index[3*i+1]),v(index[3*i+2])]
    if(planes[i].getComponent(axis)<0)points.reverse()
    return points
  }
  const order=Array.from(neighbours.keys()).sort((u,v)=>light(3*u)-light(3*v)||size[u]-size[v])
  for(const i of order){
    const n=axis(planes[i])
    let fragments=[triangle(i,n)]
    for(const j of neighbours.get(i)!){
      if(drop[j]||!solid(j*3))continue
      const cover=triangle(j,n),next:Vector2[][]=[]
      for(const polygon of fragments)subtract(polygon,cover,next)
      fragments=next
      if(!fragments.length){
        drop[i]=1
        if(spacing){
          spacing.pin(i)
          for(const face of neighbours.get(i)!)spacing.pin(face)
        }
        break
      }
      if(fragments.length>24)break
    }
  }
  if(!spacing)return
  for(let k=0;k<close.length;k+=2){
    const i=close[k],j=close[k+1]
    if(drop[i]||drop[j])continue
    const n=axis(planes[i]),region=subtract(triangle(i,n),triangle(j,n),[])
    if(area(region)<.00004)continue
    const front=planes[i].dot(planes[j])<0||light(i*3)>light(j*3)||light(i*3)===light(j*3)&&i>j
    spacing.add(i,j,n,planes[i],front,region)
  }
  spacing.solve(drop)
}
