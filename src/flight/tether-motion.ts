import {MathUtils,Vector3} from 'three'

const unit=new Vector3(),deltaA=new Vector3(),deltaB=new Vector3(),last=new Vector3()

class Mode {
  readonly offset=new Vector3()
  private speed=new Vector3()

  reset(){
    this.speed.setScalar(0)
    this.offset.setScalar(0)
  }

  advance(dt:number,harmonic:number,omega:number,limit:number){
    if(limit<1e-6){this.reset();return}
    const {offset,speed}=this
    // Project the two moving ends onto a sine mode. Equal motion drives
    // the fundamental, opposite motion drives the second harmonic. The
    // reel takes up longitudinal motion without swinging the cable.
    const weight=-2/(Math.PI*harmonic)
    speed.addScaledVector(deltaA,weight).addScaledVector(deltaB,harmonic===1?weight:-weight)
    speed.addScaledVector(unit,-unit.dot(speed)).clampLength(0,2.8/harmonic)
    offset.addScaledVector(unit,-unit.dot(offset))
    // Exact damped free response between endpoint velocity changes.
    const decay=1.23+.116*omega
    const freq=Math.sqrt(omega*omega-decay*decay)
    const gain=Math.exp(-decay*dt)
    const c=gain*Math.cos(freq*dt),s=gain*Math.sin(freq*dt)/freq
    last.copy(offset)
    offset.multiplyScalar(c+decay*s).addScaledVector(speed,s).clampLength(0,limit)
    speed.multiplyScalar(c-decay*s).addScaledVector(last,-omega*omega*s)
  }
}

// Free span between the waist and the last hull guide. The wrapped
// segments and the reel's hard stop are handled separately by Tether.
export class TetherMotion {
  private start=new Vector3()
  private end=new Vector3()
  private va=new Vector3()
  private vb=new Vector3()
  private first=new Mode()
  private second=new Mode()
  private count=0
  private when=0
  private moving=false

  reset(){this.count=0}

  step(a:Vector3,b:Vector3,n:number,t:number,tension:number){
    const dt=t-this.when
    const carry=this.count===n&&this.start.distanceToSquared(a)<.24**2&&this.end.distanceToSquared(b)<.39**2
      &&dt>=0&&dt<.21
    if(!carry){
      this.first.reset()
      this.second.reset()
      this.moving=false
    }else if(dt<.001)return dt
    else{
      const length=unit.subVectors(b,a).length()
      unit.normalize()
      deltaA.subVectors(a,this.start).multiplyScalar(1/dt)
      deltaB.subVectors(b,this.end).multiplyScalar(1/dt)
      // Compare the velocities of consecutive intervals. A respawn on
      // a moving arm has no previous velocity and imparts no impulse.
      if(this.moving){
        deltaA.sub(this.va)
        deltaB.sub(this.vb)
        this.va.add(deltaA)
        this.vb.add(deltaB)
        const omega=MathUtils.clamp(Math.PI*10.8*(1+tension)/Math.max(.01,length),3.65,29)
        const slack=Math.min(.17,.063*length)*(1-tension)
        this.first.advance(dt,1,omega,slack)
        this.second.advance(dt,2,2*omega,slack*.37)
      }else{
        this.va.copy(deltaA)
        this.vb.copy(deltaB)
        this.moving=true
      }
    }
    this.start.copy(a)
    this.end.copy(b)
    this.count=n
    this.when=t
    return carry?dt:-1
  }

  displace(p:Vector3,fraction:number){
    const angle=Math.PI*fraction
    p.addScaledVector(this.first.offset,Math.sin(angle)).addScaledVector(this.second.offset,Math.sin(2*angle))
  }
}
