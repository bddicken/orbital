import {MathUtils,Vector3} from 'three'
import type {CrewPose} from './pose'
import {Palm} from './palm'
import type {CrewRig} from './rig'
import type {CrewStation} from './station'

const {smoothstep,euclideanModulo:mod}=MathUtils
const {sin,cos}=Math
// Thumb through little finger. The fits use the sampled skinned pads,
// the rail radius, the two different controller envelopes and their boots.
const handrail=[.76,.822,.864,.753,.572]
const translation=[.304,.674,.434,.462,.488]
const rotation=[.502,.354,.21,.306,.675]
const beat=(t:number,a:number,b:number,span:number)=>
  smoothstep(t,a,a+span)*(1-smoothstep(t,b,b+span))

// Each entry starts a new reach after lifting off the previous key.
// Alternate hands, with pauses while checking the other display.
const strokes=[
  ['F',.8],['I',1.17],['E',1.54],['L',1.96],['D',2.35],
  ['L',3.4],['O',3.77],['G',4.11],
  ['T',7.96],['I',8.25],['M',8.62],['E',9.01],
  ['U',10.29],['T',10.64],['C',11.08],
] as const
const keys=[strokes.filter(([k])=>'FEDGTC'.includes(k)),strokes.filter(([k])=>'ILOMU'.includes(k))]

/** Animate the contact targets in the equipment's own coordinates.
 * The pose solver keeps the shoulders and torso free to move around them. */
export class Tasks {
  readonly hands:Palm[]
  readonly center=new Vector3()
  readonly look=new Vector3()
  readonly eyes=new Vector3()
  readonly press=[0,0]
  // Identity of the physical key under each finger. Keep a contact
  // through the release stroke so a coarse pose update still sees it.
  readonly contact:(Vector3|undefined)[]=[undefined,undefined]
  readonly keyboard=new Vector3()
  private forward=new Vector3()
  private across=new Vector3()
  twist=0
  lean=.09
  constructor(readonly site:CrewStation,rig:CrewRig){
    this.hands=[new Palm(rig,0),new Palm(rig,1)]
    const [l,r]=this.hands
    const c=site.contacts
    if(site.person==='rae'){
      this.across.subVectors(c.J,c.F).normalize()
      this.forward.subVectors(c.T,c.G)
      this.keyboard.crossVectors(this.across,this.forward).normalize()
      this.forward.crossVectors(this.keyboard,this.across).normalize()
      l.fingertip(-.004,-.00019,-.00173)
      r.fingertip(-.004,-.00019,.00173)
    }else if(site.person==='mina'){
      l.grip(.07134,.03304,-.00028,-.0742,.2026,.0104)
    }else{
      l.grip(.07942,.06642,.00519,.1047,.0078,-.3246)
      r.grip(.06738,.05068,-.00229,.0804,.1388,-.3424)
    }
  }

  update(p:CrewPose,t:number){
    switch(this.site.person){
      case 'mina':this.video(p,t);break
      case 'rae':this.records(p,t);break
      case 'lev':this.trainer(p,t);break
    }
    for(const h of this.hands)h.aim()
  }

  private video(p:CrewPose,t:number){
    const {contacts:c}=this.site
    const [l,r]=this.hands
    const clock=mod(t,16.33)
    const change=beat(clock,4.53,11.11,1.42)
    const reach=beat(clock,.53,1.77,.64)+beat(clock,6.61,7.86,.79)
      +beat(clock,12.43,13.71,.66)
    const read=(s:number)=>beat(s,.23,1.83,.31)+beat(s,6.24,7.97,.39)+beat(s,12.03,13.93,.39)
    this.press[1]=reach
    this.contact[1]=reach>.94?(change<.5?c.CAM:c.DATA):undefined
    this.center.set(-.004+.02*sin(t*.63)+.013*change,.051+.015*sin(.74*t),.542+.017*sin(.45*t)-.026*reach)
    this.twist=-.069-.088*change+.043*sin(t*.74)
    this.lean=.094+.067*reach
    l.at.copy(c.rail)
    l.direction.set(-.053,-.48,-.877)
    l.inward.set(0,-1,.58)
    l.pole.set(-.71,-.41,.36)
    p.arms[0].grip=handrail
    // Lift away from the guards before travelling between controls.
    r.fingertip(.00291-.00152*change,.00027,0)
    r.at.lerpVectors(c.CAM,c.DATA,change)
    r.at.z+=(1.-reach)*(.097+.023*cos(.86*t))
    r.at.y+=(1.-reach)*(.047+.023*sin(1.13*t))
    r.direction.set(-.454+.591*change,-.083,-.966)
    r.inward.set(-.29,-1,.32)
    r.pole.set(.72,-.86,.12)
    p.arms[1].curl=.646
    p.arms[1].point=.955
    this.look.copy(c.video).lerp(r.at,read(clock)*.86)
    this.eyes.copy(c.video).lerp(r.at,read(clock+.147))
  }

  private records(p:CrewPose,t:number){
    const {contacts:c}=this.site
    const clock=mod(t,15.92)
    const inspect=beat(clock,4.73,7.19,.43)+beat(clock,11.82,14.88,.61)
    this.center.set(-.053+.019*sin(t*.63)-.028*inspect,.27+.015*sin(.74*t)+.025*inspect,
      .643+.018*sin(.45*t)+.019*inspect)
    this.lean=.089-.101*inspect
    this.twist=.075*inspect+.029*sin(t*.773)
    for(const [i,h] of this.hands.entries()){
      const row=keys[i]
      const side=h.side
      let key=i?c.J:c.F
      let pressing=0
      this.contact[i]=undefined
      h.at.copy(key)
      for(const [label,at] of row){
        if(clock<at-.294)break
        const point=c[label]
        h.at.lerpVectors(key,point,smoothstep(clock,at-.294,at-.074))
        pressing=beat(clock,at-.137,at+.042,.115)
        if(clock>=at-.057&&clock<at+.157)this.contact[i]=point
        key=point
      }
      const reset=smoothstep(clock,11.42,12.28)
      h.at.lerp(i?c.J:c.F,reset)
      this.press[i]=pressing
      h.at.addScaledVector(this.keyboard,(1.-pressing)*(.016+.0031*sin(2*t+side)+.012*inspect))
      h.direction.copy(this.forward).addScaledVector(this.across,-side*.191).addScaledVector(this.keyboard,.042)
      h.inward.copy(this.keyboard).negate().addScaledVector(this.across,side*.274)
      h.pole.set(side*.72,-.941,.231)
      p.arms[i].curl=.202+.022*pressing
    }
    const glance=beat(clock,.12,1.02,.26)+beat(clock,3.67,4.08,.27)+beat(clock,7.43,8.35,.32)
    this.look.copy(c.primary).lerp(c.secondary,inspect)
    this.eyes.copy(this.look).lerp(this.hands[0].at,glance)
    this.look.lerp(this.hands[0].at,glance*.38)
  }

  private trainer(p:CrewPose,t:number){
    const {contacts:c}=this.site
    const clock=mod(t,13.61)
    const far=(s:number)=>beat(s,1.34,3.94,.59)+beat(s,6.17,11.75,.46)
    const sight=far(clock)
    this.center.set(.032*sin(.59*t),.18+.017*cos(.64*t),.829-.02*sight+.013*sin(t*.52))
    this.twist=-.106*sight+.038*sin(t*.52)
    this.lean=.064+.026*sight
    for(const [i,h] of this.hands.entries()){
      const s=h.side
      h.at.copy(i?c.rotate:c.translate)
      h.direction.set(s*.189,.126,-1)
      h.inward.set(-s,-.162,.044)
      h.pole.set(s*.48,-.93,.067)
      p.arms[i].grip=i?rotation:translation
    }
    this.look.copy(c.klest).lerp(c.simvol,sight)
    this.eyes.copy(c.klest).lerp(c.simvol,far(clock+.18))
  }
}
