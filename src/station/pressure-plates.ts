import {Matrix4,Quaternion,Ray,Vector2,Vector3,type Mesh} from 'three'
import type {NodeSeat} from './node-fittings'

// Boundaries measured on the two halves of the PMM atlas, in 768ths
// of the source image. The lower half is transposed in the UV unwrap.
export const pmmColumns=[[13.1,66.4],[85.2,142.9],[161.4,199.8],[208.8,284.6],[302.4,360.4],[378.4,430.6]]
export const pmmRows=[[7.4,85.9],[101.4,156.4],[171.8,229.7],[244.8,318.6]]

// The ELM-PS barrel is split into 12 equal sectors between the handrails.
// Use the actual axis rather than the slightly distorted texture seams.
export const logisticsAxis=new Vector2(10.9586,-9.9501)
export const logisticsRings=[-2.2777,-2.001,-.784,.299,.9198]

function seat(point:Vector3,normal:Vector3,r:number):NodeSeat{
  const turn=new Quaternion().setFromUnitVectors(new Vector3(0,0,1),normal)
  const matrix=new Matrix4().makeRotationFromQuaternion(turn).setPosition(point)
  matrix.scale(new Vector3(r,r,r))
  return {center:point,matrix,range:Math.min(2.65,171*r),detail:91*r}
}

function panels(mesh:Mesh){
  const {index,attributes:{position,normal,uv}}=mesh.geometry
  const faces=[]
  for(let i=0;i<index!.count;i+=3){
    const k=index!.getX(i),j=index!.getX(i+1),l=index!.getX(i+2)
    const vertex=(i:number)=>new Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld)
    const a=vertex(k),b=vertex(j),c=vertex(l)
    const n=b.clone().sub(a).cross(c.clone().sub(a)).normalize()
    if(n.dot(new Vector3().fromBufferAttribute(normal,k).transformDirection(mesh.matrixWorld))<0)n.negate()
    const coord=(i:number)=>new Vector2(uv.getX(i)*768,uv.getY(i)*768)
    const origin=coord(k),u=coord(j).sub(origin),v=coord(l).sub(origin)
    const det=u.cross(v)
    if(Math.abs(det)>.001)faces.push({a,b,c,n,origin,u,v,det})
  }
  return faces
}

function leonardo(mesh:Mesh){
  const faces=panels(mesh).filter(({origin:p})=>p.y<=321?p.x<443:p.x<321)
  const seats:NodeSeat[]=[]
  for(const half of [0,1]){
    function fit(x:number,y:number,r:number){
      const point=half?new Vector2(y,x+321.5):new Vector2(x,y)
      const d=new Vector2()
      for(const {a,b,c,n,origin,u,v,det} of faces){
        d.subVectors(point,origin)
        const t=d.cross(v)/det,s=u.cross(d)/det
        if(t<-.0001||s<-.0001||t+s>1.0001)continue
        const center=a.clone().multiplyScalar(1-t-s).addScaledVector(b,t).addScaledVector(c,s)
        seats.push(seat(center,n,r))
        return
      }
    }
    for(const [i,[x0,end]] of pmmColumns.entries()){
      for(const [j,[y0,y1]] of pmmRows.entries()){
        const x1=i===2&&j>0?194.6:end
        for(const right of [false,true])for(const lower of [false,true]){
          // The opposing service cutouts share a long open channel.
          if(i===1&&right&&(j===0&&lower||j===1&&!lower))continue
          const x=right?x1-2.4375:x0+2.4375
          let y=lower?y1-2.4375:y0+2.4375
          if(i===3&&!right){
            if(j===0&&!lower)y+=(255-x)*.331
            if(j===3&&lower)y-=(264-x)*.349+4
          }
          fit(x,y,.016)
          if(i===2||i===3)continue
          fit((x0+x1)/2+(right?7.25:-7.25),lower?y1-7.375:y0+7.375,.0123)
        }
      }
    }
  }
  return seats
}

function logistics(mesh:Mesh){
  const faces=panels(mesh).filter(({origin:p,n})=>(p.y<255||p.x>513)&&Math.abs(n.y)<.15)
  const seats:NodeSeat[]=[]
  const ray=new Ray(),contact=new Vector3()
  const attach=(angle:number,y:number,r:number)=>{
    ray.direction.set(-Math.sin(angle),0,-Math.cos(angle))
    ray.origin.set(logisticsAxis.x,y,logisticsAxis.y).addScaledVector(ray.direction,-2.36)
    for(const {a,b,c,n} of faces){
      if(n.dot(ray.direction)>-.92||!ray.intersectTriangle(a,b,c,false,contact))continue
      if(ray.origin.distanceToSquared(contact)>.0441)continue
      seats.push(seat(contact.clone(),n,r))
      return
    }
  }
  for(let sector=0;sector<12;sector++){
    const a=sector*Math.PI/6
    for(let row=0;row<4;row++){
      // The end deck steps down four sectors to carry the tilted grapple.
      if(row===3&&sector>=6&&sector<=9)continue
      const bottom=logisticsRings[row],top=logisticsRings[row+1]
      const gap=row===0?.076:row===3?.094:.137
      for(const side of [-1,1]){
        const angle=a+side*(Math.PI/12-.124/2.233)
        attach(angle,top-gap,.015)
        attach(angle,bottom+gap,.015)
        // Four small screws around the larger centre of each rosette.
        const band=row===0||row===3
        const y=(bottom+top)*.5+(band?row===3?.021:0:(top-bottom)*.205*side)
        const x=a+(band?side*.186/2.233:0)
        attach(x,y,.011)
        for(const sign of [-1,1]){
          attach(x+sign*.027/2.233,y,.0065)
          attach(x,y+sign*.027,.0065)
        }
      }
    }
  }
  return seats
}

export function pressureFittings(mesh:Mesh){
  return !Array.isArray(mesh.material)&&mesh.material.name==='PMM'?leonardo(mesh):logistics(mesh)
}
