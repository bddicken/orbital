import {BufferAttribute,BufferGeometry,DynamicDrawUsage,MathUtils,Quaternion,Vector3} from 'three'
import type {TetherFittings} from './tether-fittings'

const radial=10,ring=radial+1,wrap=33
const angles=Array.from({length:ring},(_,j)=>[Math.cos(j*2*Math.PI/radial),Math.sin(j*2*Math.PI/radial)])
const up=new Vector3(0,1,0),axis=new Vector3(),axle=new Vector3(),side=new Vector3(),normal=new Vector3()
const tangent=new Vector3(),previous=new Vector3(),turn=new Quaternion()

/** Keep the original corner at every hull contact. Add rings in material
 * space for the sleeve, independent of the changing solver spacing. */
export class TetherTube extends BufferGeometry {
  private spine:Vector3[]
  private distance:Float32Array
  private firstAxis=new Vector3()
  private firstNormal=new Vector3()

  constructor(points:number){
    super()
    const count=points+wrap
    this.spine=Array.from({length:count},()=>new Vector3())
    this.distance=new Float32Array(count)
    const idx:number[]=[]
    for(let i=0;i<count-1;i++)for(let j=0;j<radial;j++){
      const k=i*ring+j
      idx.push(k,k+1,k+ring,k+1,k+ring+1,k+ring)
    }
    this.setIndex(idx)
    for(const name of ['position','normal','uv']){
      const size=name==='uv'?2:3
      this.setAttribute(name,new BufferAttribute(new Float32Array(count*ring*size),size).setUsage(DynamicDrawUsage))
    }
  }

  reset(){this.firstAxis.setScalar(0)}
  update(points:Vector3[],{first,last,from,to}:Pick<TetherFittings,'first'|'last'|'from'|'to'>){
    const {spine,distance}=this
    spine[0].copy(from)
    let end=0,length=0,band=1
    for(let i=first+1;i<=last;i++){
      const a=spine[end],b=i===last?to:points[i]
      const d=a.distanceTo(b)
      if(d<.00001)continue
      for(;band<=wrap&&band*.006<=length+d;band++){
        const step=band*.006-length
        if(step<.0002||step>d-.0002)continue
        spine[++end].lerpVectors(a,b,step/d)
        distance[end]=length+step
      }
      spine[++end].copy(b)
      distance[end]=length+=d
    }
    this.setDrawRange(0,end*6*radial)
    if(!end)return
    const {position,normal:n,uv}=this.attributes
    // Parallel transport both along the cable and from the previous
    // frame, so a roll through station zenith cannot flip the weave.
    previous.copy(this.firstAxis)
    axle.copy(this.firstNormal)
    for(let i=0;i<=end;i++){
      const p=spine[i],s=distance[i]
      if(i)axis.subVectors(p,spine[i-1]).normalize()
      else axis.setScalar(0)
      if(i<end)axis.add(tangent.subVectors(spine[i+1],p).normalize())
      if(axis.lengthSq()<1e-9)axis.subVectors(p,spine[i-1])
      axis.normalize()
      if(previous.lengthSq())axle.applyQuaternion(turn.setFromUnitVectors(previous,axis))
      else if(Math.abs(axis.y)<.96)axle.copy(up)
      else axle.set(1,0,0)
      side.crossVectors(axis,axle).normalize()
      axle.crossVectors(side,axis).normalize()
      previous.copy(axis)
      if(!i){this.firstAxis.copy(axis);this.firstNormal.copy(axle)}
      const fabric=1-MathUtils.smoothstep(s,.176,.194)
      const radius=.00352+fabric*(.0091+.00052*Math.cos(s*302)+.00025*Math.sin(s*173))
      for(let j=0;j<=radial;j++){
        const k=i*ring+j,[x,y]=angles[j]
        normal.copy(axle).multiplyScalar(x).addScaledVector(side,y)
        n.setXYZ(k,normal.x,normal.y,normal.z)
        position.setXYZ(k,p.x+normal.x*radius,p.y+normal.y*radius,p.z+normal.z*radius)
        uv.setXY(k,s,j/radial)
      }
    }
    position.needsUpdate=n.needsUpdate=uv.needsUpdate=true
  }
}
