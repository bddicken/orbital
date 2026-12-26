import {Vector2,Vector3} from 'three'
import {MeshoptSimplifier as simplify} from 'meshoptimizer'

// Separate intersecting plates at the centroid of each overlap.
// A corner shared by the two faces contributes only the difference
// of its interpolation weights. Never tear a seam to separate them.
export class PlateSpacing {
  readonly weld:Uint32Array
  readonly step:number
  private fixed=new Set<number>()
  pin(i:number){
    for(let j=3*i;j<3*i+3;j++)this.fixed.add(this.weld[this.index[j]])
  }
  private moves=new Map<number,Vector3>()
  private constraints:{n:Vector3;gap:number;weights:[number,number][];mass:number}[]=[]
  constructor(readonly pos:Float32Array,readonly index:Uint32Array,step:number){
    this.weld=simplify.generatePositionRemap(pos,3)
    this.step=step
  }
  add(i:number,j:number,axis:number,normal:Vector3,front:boolean,region:Vector2[]){
    const weights=new Map<number,number>(),pt=new Vector2()
    for(const p of region)pt.add(p)
    pt.divideScalar(region.length)
    const u=(axis+1)%3,v=(axis+2)%3
    const vertex=(i:number)=>new Vector2(this.pos[3*i+u],this.pos[3*i+v])
    const face=(t:number,sign:number)=>{
      const a=this.weld[this.index[3*t]],b=this.weld[this.index[3*t+1]],c=this.weld[this.index[3*t+2]]
      const p=vertex(a),x=vertex(b).sub(p),y=vertex(c).sub(p),d=pt.clone().sub(p)
      const det=x.cross(y)
      const B=d.cross(y)/det,C=x.cross(d)/det
      weights.set(a,(weights.get(a)??0)+sign*(1-B-C))
      weights.set(b,(weights.get(b)??0)+sign*B)
      weights.set(c,(weights.get(c)??0)+sign*C)
    }
    face(i,1)
    face(j,-1)
    let mass=0,depth=0
    const at=new Vector3()
    for(const [k,w] of weights){
      depth+=w*normal.dot(at.fromArray(this.pos,3*k))
      if(this.fixed.has(k))weights.delete(k)
      else mass+=w*w
    }
    if(mass<.005||Math.abs(depth)>.0011)return
    const n=normal.clone()
    if(Math.abs(depth)>1e-7?depth<0:!front)n.negate()
    for(const k of weights.keys())if(!this.moves.has(k))this.moves.set(k,new Vector3())
    this.constraints.push({n,gap:.0021-Math.abs(depth),weights:[...weights],mass})
  }
  solve(drop:Uint8Array){
    if(!this.constraints.length)return
    const {moves,pos,index,weld,step}=this
    for(let pass=0;pass<8;pass++)for(const {n,gap,weights,mass}of this.constraints){
      let remaining=gap
      for(const [i,w] of weights)remaining-=w*n.dot(moves.get(i)!)
      if(remaining<.00001)continue
      for(const [i,w] of weights)moves.get(i)!.addScaledVector(n,w*remaining/mass).clampLength(0,.0017)
    }
    for(const [id,delta] of moves){
      delta.divideScalar(step).round().multiplyScalar(step)
      if(!delta.lengthSq())moves.delete(id)
    }
    // The adjacent lips can be very short. Verify their normals again
    // at the actual precision of the final GLB, reverting unsafe moves.
    const A=new Vector3(),B=new Vector3(),C=new Vector3(),before=new Vector3(),after=new Vector3(),zero=new Vector3()
    function valid(a:number,b:number,c:number){
      A.fromArray(pos,a*3)
      B.fromArray(pos,b*3)
      C.fromArray(pos,c*3)
      before.copy(B).sub(A).cross(after.copy(C).sub(A))
      A.add(moves.get(a)??zero)
      B.add(moves.get(b)??zero)
      C.add(moves.get(c)??zero)
      after.copy(B).sub(A).cross(C.sub(A))
      const ratio=after.lengthSq()/before.lengthSq()
      return ratio>.36&&ratio<2.56&&before.normalize().dot(after.normalize())>.96
    }
    let changed
    do{
      changed=false
      for(let i=0;i<index.length;i+=3){
        if(drop[i/3])continue
        const a=weld[index[i]],b=weld[index[i+1]],c=weld[index[i+2]]
        if(!moves.has(a)&&!moves.has(b)&&!moves.has(c)||valid(a,b,c))continue
        moves.delete(a)
        moves.delete(b)
        moves.delete(c)
        changed=true
      }
    }while(changed)
    console.log('spacing',index.length/3,this.constraints.length,moves.size)
    for(let i=0;i<weld.length;i++){
      const delta=moves.get(weld[i])
      if(delta)A.fromArray(pos,3*i).add(delta).toArray(pos,3*i)
    }
  }
}
