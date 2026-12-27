import {Group,MathUtils,Vector3,type Object3D,type Vector4} from 'three'
import {modules} from './layout'
import {cabinPrograms,screenLevel,type LuminaireControls} from './ssla'

// ESA ISS AO Annex 1, figs. 39 / 45 / 46. The 80 cm circular window
// assembly has a 70.6 cm clear diameter. Depths include both pressure
// panes, the replaceable scratch and debris panes, spacers and seals.
export const domeGlass={
  radius:.353,
  thickness:.208,
  exterior:.635,
  sideHeight:.405,
  lowerWidth:.644,
  upperWidth:.4,
  fillet:.0324,
  sideThickness:.185,
  sideExterior:.755,
  tangent:-.031,
}
export const domeStep=Math.PI/3
export const cos30=Math.sqrt(.75)
export const paneNormal=new Vector3(cos30,0,.5)
export const paneVertical=new Vector3(-.5,0,cos30)
export const sidePin=new Vector3(1.1495,0,-.0098)
export const nadirPin=new Vector3(.685,.043,.691)
export const pinPhase=Math.PI*5/6
export const openingArc=150*Math.PI/180
export const shutterIndices=[0,1,2,3,4,5,6] as const
export const windowNames=['Port','Forward port','Forward starboard','Starboard','Aft starboard','Aft port','Nadir'] as const

// An observer outside is adapted to the orbital lighting, so use the
// actual dimmer ratio here. The screens remain on at lights out.
export function domePower(out:Vector4,lamps:LuminaireControls|undefined,adaptation:number,exposure:number){
  const {white}=cabinPrograms[lamps?.program??'general']
  const ratio=(lamps?.cd??cabinPrograms.general.cd)/cabinPrograms.general.cd
  out.set(white.r*ratio,white.g*ratio,white.b*ratio,1.7*screenLevel(Math.sqrt(ratio)))
    .multiplyScalar((.024+.56*adaptation)*exposure)
}

// Rotations are in the room's frame. The local +Z axis points down to
// Earth, +Y along the flight path and +X to port. Shutter 7 pivots on
// the short corner between 3 and 4, about a tangential hinge.
export class Shutters{
  readonly base=new Group()
  readonly lids=new Group()
  readonly hinges=shutterIndices.map(()=>new Group())
  readonly open=shutterIndices.map(()=>1)
  readonly goals=shutterIndices.map(()=>1)
  private active=shutterIndices.map(()=>1)
  private from=shutterIndices.map(()=>1)
  private elapsed=shutterIndices.map(()=>0)
  private duration=shutterIndices.map(()=>0)
  revision=0
  onTravel?:(index:number,from:number,to:number)=>void
  transmission(index:number){
    return 1-Math.max(0,Math.cos(this.open[index]*openingArc))
  }

  install(station:Group,source:Group,prepare:(o:Object3D)=>void){
    const part=(name:string)=>source.children.find(o=>o.userData.part===name)!
    for(const root of [this.base,this.lids]){
      root.position.copy(modules.cupola.center)
      root.quaternion.copy(modules.cupola.rotation)
      root.userData.dome=true
      station.add(root)
    }
    this.base.add(part('Observatory'))
    for(const i of shutterIndices){
      const top=i===6
      const socket=new Group()
      socket.rotation.z=top?pinPhase:i*domeStep
      this.lids.add(socket)
      const hinge=this.hinges[i]
      socket.add(hinge)
      hinge.userData.shutter=i
      hinge.position.copy(top?nadirPin:sidePin)
      hinge.rotation.y=openingArc*this.open[i]
      const lid=part(top?'Nadir lid':'Trapezoidal lid').clone()
      lid.position.sub(hinge.position)
      hinge.add(lid)
      const number=part('Lid '+(i+1))
      number.position.sub(hinge.position)
      hinge.add(number)
    }
    this.base.traverse(o=>{o.userData.fixedDome=true;prepare(o)})
    this.lids.traverse(o=>{o.userData.shutterCover=true;prepare(o)})
  }
  get moving(){return this.goals.some((goal,i)=>goal!==this.open[i])}
  set(index:number,aperture:number,immediate=false){
    if(!this.hinges[index]||!Number.isFinite(aperture))return
    aperture=MathUtils.clamp(aperture,0,1)
    this.goals[index]=aperture
    if(immediate){
      this.active[index]=aperture
      this.move(index,aperture)
    }else{
      // Keep a requested partial position possible. If the other lid
      // would occupy the same space it settles at 120 degrees instead.
      if((index===2||index===3)&&aperture>.1&&aperture<.4&&this.goals[6]>.88)this.goals[6]=.8
      if(index===6&&aperture>.88){
        for(const i of [2,3])if(this.goals[i]>.1&&this.goals[i]<.4)this.goals[i]=.8
      }
    }
  }
  private move(index:number,aperture:number){
    this.open[index]=aperture
    this.hinges[index].rotation.y=openingArc*aperture
    this.revision++
  }
  view(index:number){
    // A window preset can interrupt a moving sequence. Give the large
    // lid the same clearance it would have in the manual sequence.
    if(index===6)for(const i of [2,3]){
      if(this.crossing(i))this.set(i,this.goals[i]===0?0:Math.max(.8,this.goals[i]),true)
    }
    this.set(index,1,true)
  }
  all(aperture:number,immediate=false){
    for(const index of shutterIndices)this.set(index,aperture,immediate)
  }
  toggle(index:number){
    this.set(index,this.goals[index]>.5?0:1)
  }
  private crossing(i:number){
    return Math.min(this.open[i],this.goals[i])<.4&&Math.max(this.open[i],this.goals[i])>.1
  }
  get clearance(){return this.crossing(2)||this.crossing(3)}
  tick(dt:number){
    if(!this.moving)return
    // In this reconstruction the large cover can intersect either
    // adjacent lid mid-swing. Move it out of the way before the side
    // lids travel and restore the requested setting once clear.
    const clear=this.clearance
    for(const i of shutterIndices){
      const waiting=(i===2||i===3)&&this.crossing(i)&&this.open[6]>.88
      const goal=waiting?this.open[i]:i===6&&clear?Math.min(this.goals[i],.8):this.goals[i]
      if(goal!==this.active[i]){
        this.active[i]=goal
        this.elapsed[i]=0
        this.from[i]=this.open[i]
        this.duration[i]=.45+Math.abs(goal-this.open[i])*(i===6?2.36:1.79)
      }
      if(this.open[i]===goal)continue
      this.elapsed[i]+=dt
      const time=this.elapsed[i]/this.duration[i]
      const t=MathUtils.smoothstep(time,0,1)
      const before=this.open[i]
      this.move(i,t>=1?goal:MathUtils.lerp(this.from[i],goal,t))
      if(before!==this.open[i])this.onTravel?.(i,before,this.open[i])
    }
  }
}

