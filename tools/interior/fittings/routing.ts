import {CatmullRomCurve3,Vector3} from 'three'
import {V,type XYZ} from '../mesh'

// Resolve overlaps while building a rack. Only the resulting tube and
// tied sleeves are exported. These constraints run on the developer's
// machine and add no per-frame physics work to the browser.
type Run={
  knots:Vector3[]
  guide:Vector3[]
  radius:number
  draw:(path:XYZ[])=>void
}

const delta=new Vector3(),across=new Vector3(),along=new Vector3()
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const shift=new Vector3(),temporary=new Vector3(),average=new Vector3()
function relax({knots,guide}:Run){
  for(let i=1;i<knots.length-1;i++){
    average.copy(knots[i-1]).sub(guide[i-1]).add(knots[i+1]).sub(guide[i+1]).multiplyScalar(.5)
    shift.copy(knots[i]).sub(guide[i]).lerp(average,.46).multiplyScalar(.973)
    knots[i].copy(guide[i]).add(shift)
  }
}

// Shortest vector between two finite line segments. Use barycentric
// weights for the four endpoints and zero inverse mass at each plug.
function separate(a:Run,b:Run,push:boolean){
  const A=a.knots,B=b.knots
  const width=a.radius+b.radius
  const clearance=width+.0026
  let closest=1
  for(let i=1;i<A.length;i++){
    const p=A[i-1],q=A[i]
    const minX=Math.min(p.x,q.x)-clearance,maxX=Math.max(p.x,q.x)+clearance
    const minY=Math.min(p.y,q.y)-clearance,maxY=Math.max(p.y,q.y)+clearance
    const minZ=Math.min(p.z,q.z)-clearance,maxZ=Math.max(p.z,q.z)+clearance
    for(let j=1;j<B.length;j++){
      const x=B[j-1],y=B[j]
      if(Math.max(x.x,y.x)<minX||Math.min(x.x,y.x)>maxX||
        Math.max(x.y,y.y)<minY||Math.min(x.y,y.y)>maxY||
        Math.max(x.z,y.z)<minZ||Math.min(x.z,y.z)>maxZ)continue
      across.subVectors(q,p);along.subVectors(y,x);delta.subVectors(p,x)
      const u=across.lengthSq(),v=along.lengthSq(),uv=across.dot(along)
      if(u<1e-12||v<1e-12)continue
      const a0=delta.dot(across),b0=delta.dot(along),cross=u*v-uv*uv
      let c=cross>1.e-15?clamp((uv*b0-v*a0)/cross):.5
      let t=(uv*c+b0)/v
      if(t<0||t>1){
        t=clamp(t)
        c=clamp((t*uv-a0)/u)
      }
      delta.addScaledVector(across,c).addScaledVector(along,-t)
      const dist=delta.length()
      if(dist>=clearance)continue
      closest=Math.min(closest,dist-width)
      if(!push)continue
      const u0=i===1?0:1-c,u1=i===A.length-1?0:c
      const v0=j===1?0:1-t,v1=j===B.length-1?0:t
      const factor=u0*u0+u1*u1+v0*v0+v1*v1
      if(factor<.02)continue
      if(dist<1e-7)delta.crossVectors(across,along)
      delta.setLength(Math.min(.006,(clearance-dist)*.82/factor))
      p.addScaledVector(delta,u0);q.addScaledVector(delta,u1)
      x.addScaledVector(delta,-v0);y.addScaledVector(delta,-v1)
    }
  }
  return closest
}

export type Limit=(point:Vector3,radius:number)=>void

export class Routing{
  private runs:Run[]=[]
  constructor(private limit?:Limit){}
  add(path:XYZ[],radius:number,draw:Run['draw']){
    const curve=new CatmullRomCurve3(path.map(V))
    let n=0
    const last=path.length-1
    const guide=[V(path[0])]
    for(let i=0;i<last;i++){
      const span=V(path[i]).distanceTo(V(path[i+1]))
      const count=Math.max(1,Math.round(span/.018))
      for(let j=1;j<=count;j++){
        guide.push(curve.getPoint((i+j/count)/last))
        n++
      }
    }
    if(n<2)guide.splice(1,0,curve.getPoint(.5))
    this.runs.push({knots:guide.map(p=>p.clone()),guide,radius,draw})
  }
  private keepClear({knots,radius,guide}:Run){
    const last=knots.length-1
    for(let i=1;i<last;i++){
      const p=knots[i]
      // Avoid sharp kinks and practically coincident points in the
      // centreline where several insulated hoses change direction.
      temporary.copy(knots[i-1]).lerp(knots[i+1],.5)
      const gap=Math.min(guide[i].distanceTo(guide[i-1]),guide[i].distanceTo(guide[i+1]))
      if(p.distanceTo(knots[i-1])<gap*.57||p.distanceTo(knots[i+1])<gap*.57)p.lerp(temporary,.26)
      this.limit?.(p,radius)
    }
  }
  private overlaps(runs:Run[],apply:boolean){
    let gap=1,which=''
    for(let i=0;i<runs.length;i++){
      for(let j=0;j<i;j++){
        const d=separate(runs[i],runs[j],apply)
        if(d<gap){gap=d;which=i+' / '+j}
      }
    }
    return {gap,which}
  }
  render(){
    const inspect=(step:string)=>{
      const fine=this.runs.map(run=>{
        const curve=new CatmullRomCurve3(run.knots)
        return {...run,knots:curve.getPoints(4*(run.knots.length-1))}
      })
      const {gap,which}=this.overlaps(fine,false)
      if(process.env.CHECK_LINES)console.log('Hose spacing',step,which,(gap*1000).toFixed(2),'mm')
      return {gap,which}
    }
    if(process.env.CHECK_LINES)inspect('before')
    for(let i=0;i<62;i++){
      for(const run of this.runs){
        if(i<49)relax(run)
        this.keepClear(run)
      }
      this.overlaps(this.runs,true)
    }
    for(const run of this.runs){
      this.keepClear(run)
      run.draw(run.knots.map(p=>p.toArray()))
    }
    return inspect('after')
  }
}
