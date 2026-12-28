import {MathUtils,Vector3} from 'three'

// Coordinates are millimetres inside a 150 × 70 × 70 mm JAXA tank.
// The circulation is sealed, so there is no gravity-defined free surface.
const half=[75,35,35]
export const cellRadius=Math.hypot(...half)
// The tray extends to y=29.29 and the return connections reach
// z=-29.65. Keep the whole fish clear even in a tight bank, including
// the tail deflection applied by the vertex shader.
const centre=[0,-2,2.6],reach=[73,31,32]
const extent=.63
const tau=Math.PI*2
const clamp=MathUtils.clamp
const dt=1/100
const direction=new Vector3(),away=new Vector3(),delta=new Vector3()
const angle=(diff:number)=>Math.atan2(Math.sin(diff),Math.cos(diff))

class Fish{
  readonly position=new Vector3()
  readonly forward=new Vector3()
  readonly target=new Vector3()
  readonly velocity=new Vector3()
  readonly steer=new Vector3()
  private yaw=0
  private pitch=0
  private yawSpeed=0
  private verticalSpeed=0
  private expires=0
  private glide=0
  private impulse=0
  private clock=0
  readonly length:number
  phase=0
  effort=.1
  bend=0
  roll=0
  constructor(private random:()=>number,i:number){
    this.length=22+random()*6.2
    const offset=random()*7
    this.yaw=(i%2?0:Math.PI)+(random()-.5)*.62
    this.pitch=.33*Math.sin(this.length*3.06)
    const c=Math.cos(this.pitch)
    this.forward.set(c*Math.cos(this.yaw),Math.sin(this.pitch),c*Math.sin(this.yaw))
    this.velocity.copy(this.forward).multiplyScalar(12)
    this.phase=random()*tau
    this.glide=.53*random()
    this.clock=random()*20
    this.position.set((i%3-1)*33+offset-3.5,centre[1]+(i%2?1:-1)*8+4.7*Math.sin(this.phase),
      centre[2]+(i<3?7:-7)+5.1*Math.sin(this.clock))
  }
  private choose(){
    const r=this.random
    this.target.set((r()-.5)*101,centre[1]+(r()-.5)*27,centre[2]+(r()-.5)*29)
    if(Math.abs(this.target.x-this.position.x)<23)this.target.x=this.position.x>0?-32:32
    this.expires=.86+r()*3.07
  }
  sense(group:Fish[]){
    this.expires-=dt
    if(this.expires<=0||this.target.distanceToSquared(this.position)<13**2)this.choose()
    const v=this.steer.subVectors(this.target,this.position).normalize()
    v.addScaledVector(this.forward,.56)
    v.y+=.087*Math.sin(this.clock*1.8+this.length)
    v.z+=.101*Math.sin(this.clock*1.39)
    // Avoid an impending collision without matching velocities exactly.
    for(const other of group){
      if(other===this)continue
      delta.subVectors(this.position,other.position)
      const d=delta.length()
      if(d>59||d<1e-6)continue
      const separation=clamp((25-d)/11,0,1.7)
      v.addScaledVector(delta,separation*separation/d)
      away.subVectors(this.velocity,other.velocity)
      const time=clamp(-away.dot(delta)/(away.lengthSq()+1),0,.415)
      delta.addScaledVector(away,time)
      const closest=delta.length()
      if(closest<13&&closest>.001)v.addScaledVector(delta,(13-closest)*.168/closest)
      if(d>18&&d<50)v.addScaledVector(other.forward,.14)
    }
    for(let k=0;k<3;k++){
      const x=this.position.getComponent(k)-centre[k]
      const predicted=x+this.velocity.getComponent(k)*.346
      const limit=reach[k]-this.length*extent
      const avoidance=Math.max(0,(Math.abs(predicted)-limit+7)/10)
      const urge=Math.min(4,avoidance*avoidance*1.7)
      v.setComponent(k,v.getComponent(k)-Math.sign(predicted)*urge)
    }
  }
  swim(){
    this.clock+=dt
    const v=this.steer
    const turn=angle(Math.atan2(v.z,v.x)-this.yaw)
    const rise=clamp(Math.atan2(v.y,Math.hypot(v.x,v.z)),-.941,.941)-this.pitch
    const yawGoal=clamp(turn*5.1,-5.4,5.4)
    this.yawSpeed+=(yawGoal-this.yawSpeed)*.147
    this.verticalSpeed+=(clamp(rise*4.5,-3.04,3.04)-this.verticalSpeed)*.146
    this.yaw+=dt*this.yawSpeed
    this.pitch+=dt*this.verticalSpeed
    const c=Math.cos(this.pitch)
    this.forward.set(c*Math.cos(this.yaw),Math.sin(this.pitch),c*Math.sin(this.yaw))
    this.glide-=dt
    if(this.glide<=0){
      const r=this.random
      this.glide=.312+r()*.69+(r()<.16?r()*1.7:0)
      this.impulse=(.64+.54*r())*(r()<.136?1.85:1)
    }
    this.impulse*=.939
    const effort=clamp(this.impulse+Math.abs(this.yawSpeed)*.076,.01,1)
    this.effort+=(effort-this.effort)*.179
    this.roll+=(-.118*this.yawSpeed+.08*Math.sin(.72*this.clock)-this.roll)*.057
    this.bend+=(-.118*this.yawSpeed-this.bend)*.207
    this.phase=(this.phase+tau*dt*(1.51+6.43*this.effort))%tau
    // Short tail-driven impulses, then a glide. Turning sheds forward
    // speed and the cross-body component of velocity damps first.
    const speed=this.velocity.dot(this.forward)
    direction.copy(this.forward).multiplyScalar(speed)
    const thrust=(4+257*this.impulse)/(1+.95*Math.abs(turn))
    this.velocity.lerp(direction,.148).addScaledVector(this.forward,dt*thrust)
    this.velocity.multiplyScalar(1-dt*(1.372+.011*this.velocity.length()))
    this.position.addScaledVector(this.velocity,dt)
    this.confine()
  }
  confine(){
    for(let k=0;k<3;k++){
      const limit=reach[k]-this.length*extent
      const x=this.position.getComponent(k)-centre[k]
      if(Math.abs(x)<=limit)continue
      this.position.setComponent(k,centre[k]+Math.sign(x)*limit)
      const u=this.velocity.getComponent(k)
      if(u*x>0)this.velocity.setComponent(k,-u*.063)
    }
  }
}

export class Shoal{
  readonly fish:Fish[]
  private carry=0
  constructor(seed:number){
    const random=()=>{
      seed=(Math.imul(1664525,seed)+1013904223)>>>0
      return seed/4294967296
    }
    this.fish=Array.from({length:5},(_,i)=>new Fish(random,i))
  }
  tick(seconds:number){
    // Distant instruments can refresh only every 600 ms. Preserve the
    // fixed simulation step at that cadence, but bound work after a pause.
    this.carry+=clamp(seconds,0,.66)
    while(this.carry>=dt-1e-12){
      this.carry-=dt
      for(const f of this.fish)f.sense(this.fish)
      for(const f of this.fish)f.swim()
      // Keep neighboring bodies apart even when two turns coincide.
      for(let i=0;i<this.fish.length;i++)for(let j=i+1;j<this.fish.length;j++){
        const a=this.fish[i],b=this.fish[j]
        delta.subVectors(a.position,b.position)
        const d=delta.length()
        if(d>29||d<1e-6)continue
        const alongA=Math.abs(a.forward.dot(delta))/d
        const alongB=Math.abs(b.forward.dot(delta))/d
        // Support of the two oriented capsules on their separating
        // axis. A nose-to-nose approach needs considerably more room
        // than a pair travelling alongside each other.
        const spacing=a.length*(.116+.37*alongA)+b.length*(.116+.37*alongB)
        if(d<spacing){
          delta.multiplyScalar((spacing/d-1)*.5)
          a.position.add(delta)
          b.position.sub(delta)
          a.confine()
          b.confine()
        }
      }
    }
  }
}
