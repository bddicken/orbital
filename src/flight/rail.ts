import {MathUtils,Vector3,type Box3,type Ray} from 'three'

const delta=new Vector3(),onLine=new Vector3()
interface Chord {
  a:Vector3
  b:Vector3
  direction:Vector3
  length:number
  start:number
  from:Vector3
  to:Vector3
}

// A hold runs from bracket to bracket. For a bent hold the stations
// between them describe the centreline, in the same millimetre grid as
// the straight spans. All distances and end clearances are along it.
export class Rail {
  readonly a=new Vector3()
  readonly b=new Vector3()
  readonly length:number
  readonly curved:boolean
  private direction=new Vector3()
  private path?:Chord[]
  constructor(readonly mm:number[]){
    this.a.fromArray(mm).multiplyScalar(.001)
    this.b.fromArray(mm,mm.length-3).multiplyScalar(.001)
    this.curved=mm.length>6
    if(!this.curved){
      this.length=this.a.distanceTo(this.b)
      this.direction.subVectors(this.b,this.a).normalize()
      return
    }
    const points=Array.from({length:mm.length/3},(_,i)=>new Vector3().fromArray(mm,3*i).multiplyScalar(.001))
    // Average adjacent chord directions at each station. A glove
    // crossing a sample should not snap to a new wrist angle.
    const axes=points.slice(1).map((p,i)=>p.clone().sub(points[i]).normalize())
    const tangent=points.map((_,i)=>i===0?axes[0]:i===axes.length?axes[i-1]:
      axes[i-1].clone().add(axes[i]).normalize())
    let offset=0
    this.path=axes.map((direction,i)=>{
      const a=points[i],b=points[i+1],start=offset,length=a.distanceTo(b)
      offset+=length
      return {a,b,direction,start,length,from:tangent[i],to:tangent[i+1]}
    })
    this.length=offset
  }

  expand(box:Box3){
    box.expandByPoint(this.a).expandByPoint(this.b)
    if(this.path)for(const chord of this.path)box.expandByPoint(chord.b)
    return box
  }

  // Allow projection beyond the two outer ends for the hand clearance
  // probe. An interior corner belongs to the span on either side of it.
  project(point:Vector3){
    if(!this.path)return delta.subVectors(point,this.a).dot(this.direction)
    let best=Infinity,distance=0
    for(let i=0;i<this.path.length;i++){
      const {a,direction,start,length}=this.path[i]
      let along=delta.subVectors(point,a).dot(direction)
      if(i>0)along=Math.max(0,along)
      if(i<this.path.length-1)along=Math.min(length,along)
      const d=onLine.copy(a).addScaledVector(direction,along).distanceToSquared(point)
      if(d<best){best=d;distance=start+along}
    }
    return distance
  }

  aim(ray:Ray,radius:number){
    if(!this.path){
      if(ray.distanceSqToSegment(this.a,this.b,undefined,onLine)>radius*radius)return
      return delta.subVectors(onLine,this.a).dot(this.direction)
    }
    let best=radius*radius,distance:number|undefined
    for(const {a,b,direction,start} of this.path){
      const d=ray.distanceSqToSegment(a,b,undefined,onLine)
      if(d<=best){
        best=d
        distance=start+delta.subVectors(onLine,a).dot(direction)
      }
    }
    return distance
  }

  at(distance:number,point:Vector3,axis?:Vector3){
    if(!this.path){
      point.copy(this.a).addScaledVector(this.direction,distance)
      axis?.copy(this.direction)
      return
    }
    for(let i=0;i<this.path.length;i++){
      const chord=this.path[i],d=distance-chord.start
      if(d>chord.length&&i+1<this.path.length)continue
      point.copy(chord.a).addScaledVector(chord.direction,d)
      if(axis)axis.lerpVectors(chord.from,chord.to,MathUtils.clamp(d/chord.length,0,1)).normalize()
      return
    }
  }
}
