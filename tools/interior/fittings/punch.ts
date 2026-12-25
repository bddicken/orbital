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
  // Aligned holes can make the triangulator emit zero-area bridges.
  // Filter them before quantization and before building collision trees.
  const idx=mesh.index
  if(idx){
    const pos=mesh.getAttribute('position'),faces:number[]=[]
    for(let k=0;k<idx.count;k+=3){
      const a=idx.getX(k),u=idx.getX(k+1),v=idx.getX(k+2)
      const dx=pos.getX(u)-pos.getX(a),dy=pos.getY(u)-pos.getY(a)
      const x=pos.getX(v)-pos.getX(a),y=pos.getY(v)-pos.getY(a)
      if(Math.abs(dx*y-dy*x)>.000016*Math.max(Math.hypot(dx,dy),Math.hypot(x,y)))faces.push(a,u,v)
    }
    mesh.setIndex(faces)
  }
  b.piece(mesh,new Matrix4().makeTranslation(0,0,z-thickness),c,f)
  mesh.dispose()
}
