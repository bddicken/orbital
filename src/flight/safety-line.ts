import {Group,MathUtils,Mesh,Vector3,type PerspectiveCamera,type Quaternion,type Texture} from 'three'
import {tetherFinish} from '../render/tether-finish'
import {TetherTube} from './tether-tube'
import {TetherFittings} from './tether-fittings'
import {Harness} from './harness'
import {TetherMotion} from './tether-motion'
import {tetherMax} from './tether'
import type {Pilot} from './pilot'
import type {Spacewalker} from '../crew/emu'

const steps=60
const next=new Vector3(),delta=new Vector3(),bias=new Vector3()

export class SafetyLine {
  object=new Group()
  readonly fabric={value:null as Texture|null}
  readonly orlan={value:0}
  private shape=new TetherTube(steps+1)
  private points=Array.from({length:steps+1},()=>new Vector3())
  private lead=new Harness(steps+1)
  private loose=new TetherMotion()
  readonly fittings=new TetherFittings()
  constructor(){
    const line=new Mesh(this.shape,tetherFinish(this.fabric,this.orlan))
    line.frustumCulled=false
    line.receiveShadow=true
    this.object.add(line,this.fittings.object)
  }
  reset(){
    this.shape.reset()
    this.lead.reset()
    this.loose.reset()
  }
  update(camera:PerspectiveCamera,pilot:Pilot,t:number,body?:Spacewalker,posture:Quaternion=camera.quaternion){
    const {tether}=pilot
    const seat=pilot.ride?.arm.platform
    const a=body?this.points[0].copy(body.harness):seat?this.points[0].set(-.211,.822,-.202).applyMatrix4(seat):
      this.points[0].set(-.211,-.76,-.088).applyQuaternion(posture).add(pilot.position)
    const distance=pilot.distance
    const tension=MathUtils.smoothstep(distance,18,tetherMax)
    const free=steps+1-tether.count
    const run=pilot.position.distanceTo(tether.last)
    delta.subVectors(tether.last,pilot.position)
    const lead=next.subVectors(a,pilot.position)
    if(body)this.lead.route(this.points,free,body,pilot,t,tension)
    else{
      this.loose.step(a,tether.last,free,t,tension)
      // Curve only the free end. Each contact has a dedicated vertex ring
      // so even a sharp turn on a long span cannot shortcut through a rail.
      bias.set(-.28,-.08,-.19).addScaledVector(pilot.evaMotion.lag,1.42).applyQuaternion(posture)
      if(seat)bias.set(-.18,.014,-.054).applyQuaternion(pilot.ride!.arm.orientation)
      for(let i=1;i<=free;i++){
        const u=i/free
        const s=u*(.09+.91*u)
        const p=this.points[i].copy(pilot.position).addScaledVector(delta,s)
        const blend=(1-s)*(1-s)
        p.addScaledVector(lead,blend)
        p.addScaledVector(bias,(1-Math.exp(-s*run*2.8))*blend*(1-tension))
        this.loose.displace(p,s)
      }
    }
    // The independent glove fallback has no body profile.
    if(!body)for(let i=0;i<free;i+=8){
      if(!pilot.hull.obstruction(this.points[i],this.points[Math.min(i+8,free)],.006))continue
      for(let j=1;j<=free;j++){
        const s=j/free
        const f=s*(.09+.91*s)
        const p=this.points[j].copy(pilot.position).addScaledVector(delta,f)
        p.addScaledVector(lead,(1-MathUtils.smoothstep(f*run,0,.24))*(1-f))
      }
      break
    }
    for(let i=free;i<=steps;i++)this.points[i].copy(tether.guide(steps-i))
    this.fittings.fit(this.points,tether)
    this.shape.update(this.points,this.fittings)
  }
}
