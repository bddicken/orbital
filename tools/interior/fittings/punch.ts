import {ExtrudeGeometry,Matrix4,Path,Shape,ShapeGeometry} from 'three'
import {Build,TAU,type Finish,type Paint} from '../mesh'

export function polygon(points:number[][]){
  const outline=new Shape()
  for(const [i,[x,y]] of points.entries()){
    if(!i)outline.moveTo(x,y)
    else outline.lineTo(x,y)
  }
  outline.closePath()
  return outline
}
export function sheet(w:number,h:number,k=.003){
  const x=w*.5,y=h*.5
  return polygon([[x-k,y],[-x+k,y],[-x,y-k],[-x,-y+k],[-x+k,-y],[x-k,-y],[x,-y+k],[x,y-k]])
}
export function hole(shape:Shape,x:number,y:number,r:number){
  const path=new Path()
  path.absarc(x,y,r,0,TAU,true)
  shape.holes.push(path)
}

// The front plane sits at z and the sheet thickness goes into the
// mounting surface. A zero thickness makes a punched foil or screen.
export function stamp(b:Build,shape:Shape,z:number,thickness:number,c:Paint,f:Finish='metal',steps=12){
  const mesh=thickness>0?new ExtrudeGeometry(shape,{bevelEnabled:false,depth:thickness,curveSegments:steps}):
    new ShapeGeometry(shape,steps)
  // Aligned holes can leave zero-area bridges on either cap. Extruded
  // plates have no index and their side walls are edge-on in XY, so
  // only apply the planar test to faces at a single depth.
  const pos=mesh.getAttribute('position'),idx=mesh.index,faces:number[]=[]
  const count=idx?.count??pos.count
  for(let k=0;k<count;k+=3){
    const a=idx?idx.getX(k):k,u=idx?idx.getX(k+1):k+1,v=idx?idx.getX(k+2):k+2
    if(pos.getZ(a)===pos.getZ(u)&&pos.getZ(a)===pos.getZ(v)){
      const dx=pos.getX(u)-pos.getX(a),dy=pos.getY(u)-pos.getY(a)
      const x=pos.getX(v)-pos.getX(a),y=pos.getY(v)-pos.getY(a)
      if(Math.abs(dx*y-dy*x)<=.000016*Math.max(Math.hypot(dx,dy),Math.hypot(x,y)))continue
    }
    faces.push(a,u,v)
  }
  if(faces.length<count)mesh.setIndex(faces)
  b.piece(mesh,new Matrix4().makeTranslation(0,0,z-thickness),c,f)
  mesh.dispose()
}
