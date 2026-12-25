import {CatmullRomCurve3,Curve,Line3,Matrix4,TubeGeometry,Vector3} from 'three'
import {Build,type Finish,type Paint} from '../mesh'

const identity=new Matrix4()
// Spend rings on tight bends instead of straight leads. Preserve the
// distance at each ring for the pitch of the braid and the loom twist.
class Sampled extends Curve<Vector3>{
  constructor(private path:CatmullRomCurve3,private stops:number[]){super()}
  parameter(t:number){
    const a=t*(this.stops.length-1),i=Math.min(Math.floor(a),this.stops.length-2)
    return this.stops[i]+(a-i)*(this.stops[i+1]-this.stops[i])
  }
  getPoint(t:number,p?:Vector3){return this.path.getPoint(this.parameter(t),p)}
  getPointAt(t:number,p?:Vector3){return this.getPoint(t,p)}
  getTangentAt(t:number,p?:Vector3){return this.path.getTangent(this.parameter(t),p)}
}
export class Sweep{
  private path:Sampled
  private stations:number[]=[0]
  readonly count:number
  readonly along:number[]=[0]
  constructor(curve:CatmullRomCurve3,r:number,loom:boolean){
    const n=curve.points.length-1
    const tol=Math.min(.00128,.00054+.032*r)
    const divide=(a:number,x:Vector3,d:number,y:Vector3,depth:number)=>{
      const mid=(a+d)*.5,center=curve.getPoint(mid)
      const chord=new Line3(x,y)
      const span=chord.distance()
      const error=(p:Vector3)=>p.distanceTo(chord.closestPointToPoint(p,true,new Vector3()))
      // Some S-shaped pieces have a midpoint exactly on the chord.
      const mismatch=Math.max(error(center),error(curve.getPoint((a+mid)*.5)),error(curve.getPoint((d+mid)*.5)))
      if(depth<6&&span>.002&&((loom&&span>.067)||mismatch>tol)){
        divide(a,x,mid,center,depth+1)
        divide(mid,center,d,y,depth+1)
      }else{
        this.stations.push(d)
        this.along.push(this.along[this.along.length-1]+x.distanceTo(center)+center.distanceTo(y))
      }
    }
    for(let i=0;i<n;i++)divide(i/n,curve.points[i],(i+1)/n,curve.points[i+1],0)
    this.count=this.stations.length-1
    this.path=new Sampled(curve,this.stations)
  }
  core(b:Build,r:number,color:Paint,finish:Finish,sides:number){
    const mesh=new TubeGeometry(this.path,this.count,r,sides,false)
    if(finish==='braid'||finish==='tracer'){
      const u=mesh.getAttribute('uv')
      const pitch=.00418
      // Keep each wrap continuous around the tube, including the
      // six-strand colour repeat on the flight harness.
      const turns=finish==='tracer'?Math.max(6,Math.round(Math.PI*r/(3*pitch))*6)
        :Math.max(4,Math.round(Math.PI*r/pitch)*2)
      if(this.along[this.count]/pitch>1023)throw Error('Split long flexible hose at a coupling')
      for(let j=0;j<u.count;j++){
        const row=Math.floor(j/(sides+1))
        u.setXY(j,this.along[row]/pitch/1024,u.getY(j)*turns/1024)
      }
    }
    b.piece(mesh,identity,color,finish)
  }
  wires(b:Build,r:number,colors:Paint[]){
    const n=this.count
    const {normals,binormals}=this.path.computeFrenetFrames(n,false)
    const stops=this.stations.map((_,i)=>i/n)
    for(let i=0;i<colors.length;i++){
      const points:Vector3[]=[]
      for(let j=0;j<=n;j++){
        const t=this.along[j]/this.along[n]
        const a=2*Math.PI*i/colors.length+.29*Math.sin(t*7.21)+t*1.716
        const d=r*(.714+.058*Math.sin(t*14+3.3*i))
        points.push(this.path.getPointAt(j/n).addScaledVector(normals[j],Math.cos(a)*d)
          .addScaledVector(binormals[j],Math.sin(a)*d))
      }
      const mapped=new Sampled(new CatmullRomCurve3(points),stops)
      const mesh=new TubeGeometry(mapped,n,r*Math.min(.391,1.842/colors.length),5,false)
      b.piece(mesh,identity,colors[i],'rubber')
    }
  }
}
