import {Matrix4,Vector2,Vector3,type Mesh} from 'three'
import {collar,keeper,nodePanels,reserved,stud,unityPanels} from './node-panels'

interface Surface {point:Vector3;normal:Vector3;du:Vector3;dv:Vector3}
export interface NodeSeat {center:Vector3;matrix:Matrix4;range:number;detail?:number;kind?:'wire'|'stud'}

// Undo the atlas packing on Unity. Work in source coordinates, then
// project onto the actual triangle, including the flats at the CBM rims.
function sheet(mesh:Mesh,element:number,repeat:number){
  const {index,attributes:{position,normal,uv,_element}}=mesh.geometry
  const q=new Vector2(),b=new Vector2(),c=new Vector2(),tmp=new Vector3()
  const vertex=(i:number)=>new Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld)
  const coord=(i:number,target:Vector2)=>target.set(uv.getX(i)*repeat*1024,uv.getY(i)*1024)
  const faces:{x:number;y:number;bx:number;by:number;cx:number;cy:number;min:number;max:number;
    origin:Vector3;du:Vector3;dv:Vector3;normal:Vector3}[]=[]
  for(let i=0;i<index!.count;i+=3){
    const k=index!.getX(i),j=index!.getX(i+1),l=index!.getX(i+2)
    if(_element.getX(k)!==element)continue
    coord(k,q);coord(j,b).sub(q);coord(l,c).sub(q)
    if(element===305?q.y<684:q.y>405)continue
    const det=b.cross(c)
    if(Math.abs(det)<.001)continue
    const origin=vertex(k),u=vertex(j).sub(origin),v=vertex(l).sub(origin)
    const du=u.clone().multiplyScalar(c.y).addScaledVector(v,-b.y).divideScalar(det)
    const dv=v.multiplyScalar(b.x).addScaledVector(u,-c.x).divideScalar(det)
    const n=dv.clone().cross(du).normalize()
    if(du.length()<.011||du.length()>.018||dv.length()<.011||dv.length()>.018||
      Math.abs(du.dot(dv))>.000038||n.dot(tmp.fromBufferAttribute(normal,k).transformDirection(mesh.matrixWorld))<.93)continue
    faces.push({x:q.x,y:q.y,bx:b.x/det,by:b.y/det,cx:c.x/det,cy:c.y/det,
      min:q.x+Math.min(0,b.x,c.x),max:q.x+Math.max(0,b.x,c.x),origin,du,dv,normal:n})
  }
  return (x:number,y:number):Surface|undefined=>{
    if(element===305&&x<257.7)x+=1024
    for(const f of faces){
      if(x<f.min||x>f.max)continue
      const a=x-f.x,b=y-f.y
      const t=a*f.cy-b*f.cx,s=b*f.bx-a*f.by
      if(t<-.00001||s<-.00001||t+s>1.00001)continue
      const point=f.origin.clone().addScaledVector(f.du,a).addScaledVector(f.dv,b)
      return {point,normal:f.normal,du:f.du,dv:f.dv}
    }
  }
}

export function nodeFittings(mesh:Mesh,unity:boolean,pattern:number[][],repeat=1){
  const seats:NodeSeat[]=[]
  if(!mesh.geometry.attributes._element)return seats
  for(const element of unity?[305]:[317,320]){
    const hit=sheet(mesh,element,repeat)
    for(const {x,y,w,h,tag} of unity?unityPanels:nodePanels){
      const along=(a:number,b:number)=>hit(x+w*a,y+h*b)
      if(unity){
        for(const [a,b,r] of pattern){
          const q=along(a,b)
          if(!q)continue
          const matrix=new Matrix4().makeBasis(q.du,q.dv,q.normal).setPosition(q.point)
          matrix.scale(new Vector3(r*w/1.135,-r*h/1.364,r))
          seats.push({center:q.point,matrix,range:Math.min(2.15,110*r)})
        }
        continue
      }
      const skip=reserved(element===317?2:3,tag)
      for(const j of [0,1]){
        const q=along(stud[0],Math.abs(j-stud[1]))
        if(q&&!(skip&(1<<(4+j)))){
          const x=q.du.clone().normalize(),y=q.normal.clone().cross(x)
          const matrix=new Matrix4().makeBasis(x,y,q.normal).setPosition(q.point)
          seats.push({center:q.point,matrix,range:3.7,detail:1.38,kind:'stud'})
        }
        for(const i of [0,1]){
          if(skip&(1<<(i+2*j)))continue
          const at=(anchor:number[])=>along(Math.abs(i-anchor[0]),Math.abs(j-anchor[1]))
          const a=at(collar),b=at(keeper)
          if(!a||!b)continue
          // The two ends may lie on different triangles. Fit the wire
          // to the chord and seat both shoulders on the bearing planes.
          const axis=b.point.clone().sub(a.point),length=axis.length()
          if(length<.084||length>.128)continue
          const side=a.normal.clone().add(b.normal).cross(axis).normalize()
          const up=axis.clone().cross(side).normalize()
          axis.divideScalar(.105)
          const matrix=new Matrix4().makeBasis(axis,side,up).setPosition(a.point)
          seats.push({center:a.point,matrix,range:4.6,detail:1.68,kind:'wire'})
        }
      }
    }
  }
  return seats
}
