import {MathUtils,Quaternion,Vector3} from 'three'
import type {Spacewalker} from '../crew/emu'
import type {Pilot} from './pilot'
import {TetherMotion} from './tether-motion'

const span=new Vector3(),bow=new Vector3(),direction=new Vector3(),ideal=new Vector3()
const flight=new Vector3(),inverse=new Quaternion()
const along=new Vector3(),x=new Vector3(),y=new Vector3(),push=new Vector3()
const middle=new Vector3(),probeA=new Vector3(),probeB=new Vector3()
const directions=[0,1,-1,2,-2,3,-3,4].map(i=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)])
const {smoothstep,clamp}=MathUtils

/** Shape the part between the waist and the last contact on the hull.
 * There is no gravitational sag. The reel draws this span straight and
 * the wearer carries a short, flexible lead on the left side. */
export class Harness {
  private motion=new TetherMotion()
  private fraction:Float64Array
  private rest:Vector3[]

  constructor(count:number){
    this.fraction=new Float64Array(count)
    this.rest=Array.from({length:count},()=>new Vector3())
  }

  reset(){this.motion.reset()}

  // Search the cross section of the cable for the shortest way around
  // a bracket. Prefer the clear eye-to-guide side, but leave room for
  // the suit when the cable is pinched between a thigh and a handrail.
  private slide(a:Vector3,b:Vector3,body:Spacewalker,pilot:Pilot,j:number,n:number,radius:number){
    const {outline}=body
    const fraction=.5*(this.fraction[j]+this.fraction[j+1])
    middle.lerpVectors(a,b,.5)
    x.lerpVectors(pilot.position,pilot.tether.last,fraction).sub(middle)
    along.subVectors(b,a).normalize()
    if(!along.lengthSq())along.set(0,1,0)
    y.crossVectors(along,x)
    if(y.lengthSq()<1e-9)y.crossVectors(along,x.set(1,Math.abs(along.x)>.9?1:0,0))
    y.normalize()
    x.crossVectors(y,along)
    for(const reach of [.012,.026,.055,.108,.19,.32]){
      for(const [u,v] of directions){
        push.copy(x).multiplyScalar(u*reach).addScaledVector(y,v*reach)
        probeA.copy(a)
        probeB.copy(b)
        if(j)probeA.add(push)
        if(j+1<n)probeB.add(push)
        if(outline.intersects(probeA,probeB,radius))continue
        if(!pilot.hull.obstruction(probeA,probeB,radius+.003))return true
      }
    }
    return false
  }

  private guide(points:Vector3[],n:number,body:Spacewalker,pilot:Pilot){
    const {hull}=pilot
    for(let pass=0;pass<3;pass++){
      let blocked=false
      for(let i=0;i<n;i+=8){
        const end=Math.min(i+8,n)
        // A straight chord can miss a thin rail under a curved span.
        // Bound the whole piece before descending to individual rings.
        let bend=0
        const start=this.fraction[i],extent=this.fraction[end]-start
        for(let k=i+1;k<end;k++){
          ideal.lerpVectors(points[i],points[end],(this.fraction[k]-start)/extent)
          bend=Math.max(bend,ideal.distanceToSquared(points[k]))
        }
        const extra=Math.sqrt(bend)
        const wall=hull.obstruction(points[i],points[end],.016+extra)
        if(!wall&&!body.outline.intersects(points[i],points[end],.014+extra))continue
        for(let j=i;j<end;j++){
          const a=points[j],b=points[j+1]
          // A small connector leaves the waist hook before the fabric
          // sleeve starts. Keep that end fixed while easing the span
          // around a closed elbow or the edge of the chest controls.
          const radius=!j?.008:a.distanceToSquared(body.harness)<.31**2?.016:.007
          if(!(wall&&hull.obstruction(a,b,radius))&&!body.outline.intersects(a,b,radius-.002))continue
          if(!this.slide(a,b,body,pilot,j,n,radius))continue
          blocked=true
          for(let k=Math.max(1,j-6);k<=Math.min(n-1,j+7);k++){
            const weight=1-smoothstep(Math.abs(k-j-.5),.5,7.5)
            points[k].addScaledVector(push,weight)
            if(k!==j&&k!==j+1)body.outline.repel(points[k],.021)
          }
        }
      }
      if(!blocked)break
    }
  }
  route(points:Vector3[],n:number,body:Spacewalker,pilot:Pilot,t:number,tension:number){
    const a=body.harness,b=pilot.tether.last
    const d=span.subVectors(b,a).length()
    const orientation=body.model.quaternion
    const local=direction.copy(span).applyQuaternion(inverse.copy(orientation).invert()).normalize()
    const behind=smoothstep(local.z,-.21,.74)
    const away=smoothstep(local.x,.08,.81)
    bow.set(-.28-.244*behind+.127*away,-.105-.261*behind,-.123-.293*away)
    if(pilot.ride)bow.set(-.196,-.019,-.119)
    bow.multiplyScalar(1-.54*tension).applyQuaternion(orientation)
    const elapsed=this.motion.step(a,b,n,t,tension)
    const carry=elapsed>=0
    const memory=carry?Math.exp(-clamp(elapsed,.001,.07)*.386):0
    const linear=Math.min(1,2.32/Math.max(.01,d))
    this.fraction[0]=0
    this.fraction[n]=1
    points[0].copy(a)
    points[n].copy(b)
    let count=n-1
    // Spend most of the segments near the body. Keep the material
    // coordinates monotonic on both a short handrail and a 26 m span.
    for(let i=1;i<n;i++){
      const u=i/n
      const s=this.fraction[i]=linear*u+(1-linear)*u**6
      if(d*s>2.68&&count===n-1)count=i-1
      const dist=d*s
      const loop=(1-Math.exp(-dist*4.18))*Math.exp(-dist*.703)*(1-s)
      ideal.copy(a).addScaledVector(span,s).addScaledVector(bow,loop)
      this.motion.displace(ideal,s)
      flight.subVectors(points[i],this.rest[i])
      this.rest[i].copy(ideal)
      points[i].copy(ideal).addScaledVector(flight,memory)
    }

    // Settle the curve around the pack, forearms and legs, retaining the
    // previous side of contact through a roll. Use the local spacing as
    // interpolation weight so smoothing cannot draw distant nodes in.
    for(let pass=0;pass<(carry?8:19);pass++){
      for(let j=1;j<=count;j++){
        const i=pass%2?count+1-j:j
        const mix=(this.fraction[i]-this.fraction[i-1])/(this.fraction[i+1]-this.fraction[i-1])
        const p=points[i]
        ideal.lerpVectors(points[i-1],points[i+1],mix)
        p.lerp(ideal,.892)
        body.outline.repel(p,.027)
      }
    }
    // At a crease between two suit parts, resolving one capsule can
    // leave the cable inside its neighbour. Check long chords too.
    for(let i=1;i<=count;i++){
      const p=points[i],q=points[i+1]
      if(body.outline.gap(p)<.016)for(let j=0;j<5;j++)body.outline.repel(p,.021)
      if(i===n-1||p.distanceToSquared(q)<.068**2)continue
      flight.lerpVectors(p,q,.5)
      ideal.copy(flight)
      for(let j=0;j<4;j++)body.outline.repel(ideal,.016)
      ideal.sub(flight)
      p.add(ideal)
      q.add(ideal)
    }
    this.guide(points,n,body,pilot)
  }
}
