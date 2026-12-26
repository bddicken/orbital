import {Vector3} from 'three'
import {Build,TAU,type Paint,type XYZ} from '../mesh'
import type {Restraints} from './cargo-strap'

type Knot=[number,number]

// Stretch a net over the actual cartons and over the fittings that
// project from their lids. The supporting planes describe a convex
// cover, with a small allowance for the radius and bends of the cord.
export class CargoNet {
  private planes:Vector3[]=[]
  private high=0
  constructor(private b:Build,load:Restraints,private w:number,private h:number,private z:number,private tint:Paint){
    const points:Vector3[]=[]
    load.sample(p=>{if(p.z>z)points.push(p.clone().setZ(p.z-z))})
    const support=(normal:Vector3)=>{
      let far=0
      for(const p of points)far=Math.max(far,p.dot(normal))
      const edge=(Math.abs(normal.x)*w+Math.abs(normal.y)*h)/2
      const distance=Math.max(edge,far+.013)
      this.planes.push(normal.divideScalar(distance))
      return distance
    }
    this.high=support(new Vector3(0,0,1))
    for(let i=0;i<12;i++){
      const angle=i*TAU/12
      for(const slope of [0,.25,.6,1,2,4,8])
        support(new Vector3(Math.cos(angle),Math.sin(angle),slope).normalize())
    }
  }

  // Intersect a ray from the centre of the mounting frame with the
  // cover. At the perimeter the ray lies in the frame, returning the
  // cord to its rail even on the nearly vertical sides of a full rack.
  private project(x:number,y:number){
    const t=Math.min(1,2*Math.max(Math.abs(x)/this.w,Math.abs(y)/this.h))
    const ray=new Vector3(x,y,this.high*(1-t**3))
    let scale=0
    for(const n of this.planes)scale=Math.max(scale,ray.dot(n))
    ray.divideScalar(scale)
    ray.z+=this.z
    return ray
  }
  at(x:number,y:number):XYZ{return this.project(x,y).toArray()}

  // Preserve every knot. Subdivide only where the chord cuts a fold.
  // The narrow diamond section has thickness when seen edge-on.
  run(knots:Knot[],radius:number,lift=0){
    const first=knots[0],last=knots.at(-1)!
    const across=new Vector3(first[1]-last[1],last[0]-first[0],0).normalize()
    const path=[this.project(...first)]
    const join=(a:Knot,c:Knot,end:Vector3,depth:number)=>{
      const start=path.at(-1)!
      if(depth<6){
        const half:Knot=[(a[0]+c[0])/2,(a[1]+c[1])/2],mid=this.project(...half)
        if(start.clone().lerp(end,.5).distanceToSquared(mid)>.003**2){
          join(a,half,mid,depth+1);join(half,c,end,depth+1)
          return
        }
      }
      if(start.distanceToSquared(end)>.00001**2)path.push(end)
    }
    for(let i=1;i<knots.length;i++)join(knots[i-1],knots[i],this.project(...knots[i]),0)
    const tangent=(i:number)=>path[i].clone().sub(path[i-1]).normalize()
    this.b.loft(path.map((p,i)=>{
      const dir=i===0?tangent(1):i===path.length-1?tangent(i):tangent(i).add(tangent(i+1)).normalize()
      const normal=dir.clone().cross(across).normalize()
      const lateral=normal.clone().cross(dir)
      const pt=(s:number,t:number)=>p.clone().addScaledVector(lateral,s*radius).addScaledVector(normal,t*radius+lift).toArray()
      return [pt(1,0),pt(0,1),pt(-1,0),pt(0,-1)]
    }),this.tint)
  }
}
