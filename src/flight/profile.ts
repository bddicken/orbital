import {Vector3,type Matrix4} from 'three'
import type {CrewRig} from '../crew/rig'

const a=new Vector3(),b=new Vector3()
const span=new Vector3(),relative=new Vector3()
const chord=new Vector3()

/** A small set of capsules shared between the third-person camera and
 * distance checks on the avatar. Updated before the render traversals. */
export class Profile {
  readonly center=new Vector3()
  readonly head=new Vector3()
  private shape=Array.from({length:24},()=>({a:new Vector3(),v:new Vector3(),dot:1,r:.1,shell:false}))
  private count=0

  begin(head:Vector3,center:Vector3){
    this.count=0
    this.head.copy(head)
    this.center.copy(center)
  }

  add(base:Vector3,end:Vector3,radius:number,shell=false){
    const part=this.shape[this.count++]
    part.a.copy(base)
    part.v.subVectors(end,base)
    part.dot=1/Math.max(1e-8,part.v.lengthSq())
    part.r=radius
    part.shell=shell
  }

  // The fast renderer has no foreground alpha texture. Intersect the
  // sightline with the same moving capsules, omitting the hidden helmet
  // and pack when the observer is looking from inside the bubble.
  blocksLight(eye:Vector3,ray:Vector3){
    const wearing=eye.distanceToSquared(this.head)<.21**2
    for(let i=0;i<this.count;i++){
      const {a,v,r,shell,dot}=this.shape[i]
      if(wearing&&shell)continue
      relative.subVectors(a,eye)
      const t=v.dot(ray),d=relative.dot(ray)
      const u=(t*d-relative.dot(v))/Math.max(1e-10,v.lengthSq()-t*t)
      relative.addScaledVector(v,Math.min(1,Math.max(0,u)))
      const along=relative.dot(ray)
      if(along<.02){
        // The closest point on the infinite line was behind the lens.
        relative.subVectors(a,eye).addScaledVector(ray,-.02)
        relative.addScaledVector(v,Math.min(1,Math.max(0,-relative.dot(v)*dot)))
      }else relative.addScaledVector(ray,-along)
      if(relative.lengthSq()<r*r)return true
    }
    return false
  }

  crew(rig:CrewRig){
    rig.world(rig.bones.head,a)
    rig.world(rig.bones.chest,b)
    this.begin(a,b)
    this.add(a,a,.153)
    this.add(a,b,.134)
    rig.world(rig.bones.pelvis,a)
    this.add(b,a,.197)
    for(const l of rig.limbs){
      rig.world(l.thigh,a)
      rig.world(l.knee,b)
      this.add(a,b,.103)
      rig.world(l.foot,a)
      this.add(b,a,.095)
      rig.landmark(l.foot,0,-.052,.193,b)
      this.add(a,b,.074)
      rig.world(l.arm,a)
      rig.world(l.elbow,b)
      this.add(a,b,.092)
      rig.world(l.hand,a)
      this.add(b,a,.063)
      rig.landmark(l.hand,l===rig.limbs[0]?.053:-.053,-.082,.127,b)
      this.add(a,b,.062)
    }
  }

  /** Midpoint of the moving bounds, including outstretched hands. */
  midpoint(out:Vector3){
    a.setScalar(Infinity)
    b.setScalar(-Infinity)
    for(let i=0;i<this.count;i++){
      const s=this.shape[i]
      span.addVectors(s.a,s.v)
      a.min(s.a).min(span)
      b.max(s.a).max(span)
    }
    return out.addVectors(a,b).multiplyScalar(.5)
  }

  // Capsule origins transform as points, axes as differences. The
  // fourth components carry radius and reciprocal squared length.
  pack(view:Matrix4,out:Float32Array,offset=0){
    for(let i=0;i<this.count;i++){
      const s=this.shape[i]
      const k=offset+8*i
      a.copy(s.a).applyMatrix4(view).toArray(out,k)
      b.addVectors(s.a,s.v).applyMatrix4(view).sub(a).toArray(out,k+4)
      out[k+3]=s.r
      out[k+7]=s.dot
    }
    return this.count
  }

  repel(p:Vector3,margin:number,velocity?:Vector3){
    for(let i=0;i<this.count;i++){
      const {a,v,dot,r}=this.shape[i]
      relative.subVectors(p,a)
      const u=Math.min(1,Math.max(0,relative.dot(v)*dot))
      span.copy(relative).addScaledVector(v,-u)
      const gap=span.length()
      if(gap>1e-6&&gap<r+margin){
        span.divideScalar(gap)
        p.addScaledVector(span,r+margin-gap)
        if(velocity)velocity.addScaledVector(span,-Math.min(0,velocity.dot(span)))
      }
    }
  }

  gap(p:Vector3){
    let distance=10
    for(let i=0;i<this.count;i++){
      const {a,v,dot,r}=this.shape[i]
      relative.subVectors(p,a)
      const u=Math.min(1,Math.max(0,relative.dot(v)*dot))
      const gap=span.copy(relative).addScaledVector(v,-u).length()-r
      distance=Math.min(distance,gap)
    }
    return distance
  }

  // A taut span can cut across a sleeve even if both ends are clear.
  // Find the closest points on the two finite segments, clamping the
  // parameters again when a minimum falls on a capsule end.
  intersects(from:Vector3,to:Vector3,pad:number){
    chord.subVectors(to,from)
    const length=chord.lengthSq()
    for(let i=0;i<this.count;i++){
      const {a,v,dot,r}=this.shape[i]
      relative.subVectors(a,from)
      const av=chord.dot(v),aq=chord.dot(relative),bq=v.dot(relative)
      const t=Math.min(1,Math.max(0,(aq-av*bq*dot)/Math.max(1e-12,length-av*av*dot)))
      const u=Math.min(1,Math.max(0,(av*t-bq)*dot))
      relative.addScaledVector(v,u)
      relative.addScaledVector(chord,-Math.min(1,Math.max(0,(aq+av*u)/Math.max(1e-12,length))))
      if(relative.lengthSq()<(r+pad)**2)return true
    }
    return false
  }
}

