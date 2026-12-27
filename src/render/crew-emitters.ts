import {MathUtils,Vector3} from 'three'
import type {ProbeSource,ProbeVolume} from './probe-volume'
import type {Profile} from '../flight/profile'
import type {Occupant} from './occupant-light'

export const projectors=4
class Source {
  readonly at:Vector3
  readonly u:Vector3
  readonly v:Vector3
  readonly normal:Vector3
  readonly halfX:number
  readonly halfY:number
  power=0
  strength=0
  constructor(source:ProbeSource){
    this.at=new Vector3(...source.at)
    this.u=new Vector3(...source.u)
    this.v=new Vector3(...source.v)
    this.normal=this.u.clone().cross(this.v).normalize()
    this.halfX=this.u.length()||.071
    this.halfY=this.v.length()||.071
  }
}

const direction=new Vector3(),joint=new Vector3()
const quantize=(x:number)=>Math.round(x*1000)

// Rank by power that actually reaches a floating body. A bright lamp on
// the far side of a rack or a shutter cannot cast a shadow into the aisle.
export class CrewEmitters {
  readonly sources:Source[]=[]
  private lookup=new Map<number,Source>()
  private sampled=new Float32Array(72)
  readonly center=new Vector3()
  fill=0
  update(fields:ProbeVolume[],profile:Profile,rig:Occupant){
    for(const s of this.sources)s.power=0
    let weight=0,mean=0
    profile.midpoint(this.center)
    for(const field of fields){
      const values=this.sampled
      if(values.length<field.header.sources.length+2)throw Error('Too many cabin light sources')
      values.fill(0)
      field.incident(profile.center,values,.32)
      field.incident(profile.head,values,.23)
      field.incident(this.center,values,.15)
      if('limbs' in rig)for(const limb of rig.limbs){
        field.incident(rig.world(limb.hand,joint),values,.079)
        field.incident(rig.world(limb.knee,joint),values,.071)
      }
      if(!values[0])continue
      weight+=values[0];mean+=values[1]
      for(let j=0;j<field.header.sources.length;j++){
        const s=field.header.sources[j],c=field.colors[j]
        const power=values[2+j]*(.213*c.x+.715*c.y+.072*c.z)
        if(power<.000023)continue
        // The same opening can be present in both adjacent volumes.
        const key=quantize(s.at[0])+1e5*quantize(s.at[1])+1e10*quantize(s.at[2])
        let item=this.lookup.get(key)
        if(!item){
          item=new Source(s)
          this.sources.push(item)
          this.lookup.set(key,item)
        }
        direction.subVectors(this.center,item.at)
        if(direction.lengthSq()<.125)continue
        const front=item.normal.lengthSq()?MathUtils.smoothstep(direction.normalize().dot(item.normal),-.06,.23):1
        item.power+=front*power
      }
    }
    this.sources.sort((a,b)=>b.power-a.power)
    const limit=this.sources[projectors]?.power??0
    const average=mean/Math.max(.001,weight)
    let direct=0,count=0
    for(let i=0;i<Math.min(projectors,this.sources.length);i++){
      const source=this.sources[i]
      // Fade to the neighbouring solution before swapping atlas cells.
      const lower=Math.max(limit,.0015,mean*.036)
      source.strength=MathUtils.smoothstep(source.power,lower,lower*1.44)
      if(source.strength<=0)break
      source.power/=Math.max(.001,weight)
      direct+=source.power*source.strength
      count++
    }
    this.fill=Math.max(.008,average-.25*direct)
    return count
  }
}
