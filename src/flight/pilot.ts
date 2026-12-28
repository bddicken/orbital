import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import {LookMotion} from './look-motion'
import { accessible, locate, modules, poiskPorts, transitAt, tunnelOwner, findPath, bodyRadius, type Opening, type RoomId, type XYZ } from '../station/layout'
import type {QuarterDoor,Quarters} from '../station/quarters'
import {hatchX,hatchY} from '../station/berths'
import type { Viewpoint } from '../station/viewpoints'
import type {CrewAisle} from './crew-aisle'
import type { Controls } from './controls'
import { requiresSupport,Hull,type Impact } from './collision'
import {Tether,tetherMax} from './tether'
import type {ArmRide} from './robotics'
import type {Observation} from './observation'
import type {OrbitFrame} from '../orbit'
import {approachClear} from './airlock'
import {poiskApproach,poiskDeparture} from './poisk-passage'
import {HatchGuide,sightHatch} from './hatches'
import {Handrails,type RailGrip} from './handrails'
import {EvaMotion,evaTravel} from './eva-motion'
import {questMouth,questOffset,withinOpening} from '../station/quest'
export {tetherMax} from './tether'

const {clamp,damp}=MathUtils
const up=new Vector3(0,1,0),forward=new Vector3(0,0,-1)
const yAxis=new Vector3(0,1,0),xAxis=new Vector3(1,0,0),zAxis=new Vector3(0,0,1)
const trial=new Vector3(),desired=new Vector3()
const travel=new Vector3(),incoming=new Vector3()
const guide=new Vector3(),stepPoint=new Vector3()
const rot=new Quaternion(),matrix=new Matrix4()
export const airlock=questMouth
export const sorties={
  quest:{name:'Quest airlock',start:[-2.1,-8.34,10.6],look:[-4.22,-4.84,6.2],clip:[-5.205,-5.9425,6.286]},
  poisk:{name:'Poisk airlock',start:[-20.38,1.12,3.46],look:[-23.69,-1.131,0],clip:[-21.988,-2.244,.172]},
  truss:{name:'Main truss',start:[14.65,6.74,13.7],look:[1,-3,1],clip:[1.662,.044,8.961]},
  rail:{name:'Destiny handrail',start:[1.426,-6.525,2.414],look:[1.484,-6.192,1.848],clip:[-.56,-6.192,1.848]},
  cupola:{name:'Cupola exterior',start:[-8.31,-11.87,-10.8],look:[-4.4,-7.14,-6.62],clip:[-5.077,-7.348,-7.736]},
  kibo:{name:'Kibo porch',start:[19.8,-.2,-16.55],look:[10.3,-5.6,-12.15],clip:[13.191,-5.448,-11.979]},
  arrays:{name:'Port solar arrays',start:[14.3,8.4,-23.67],look:[0,0,-35],clip:[1.651,.66,-23.965]},
  aft:{name:'Zvezda',start:[-38.3,2.7,9.3],look:[-27,-4.16,0],clip:[-35.427,-3.892,1.404]},
} satisfies Record<string,{name:string;start:XYZ;look:XYZ;clip:XYZ}>
export type Sortie=keyof typeof sorties
const orientation=(position:Vector3,look:Vector3,ceiling:Vector3)=>
  new Quaternion().setFromRotationMatrix(matrix.lookAt(position,look,ceiling))
const braking=(value:number,dt:number)=>value*Math.exp(-13*dt)

interface Transit {
  points:Vector3[]
  length:number
  elapsed:number
  duration:number
  start:Quaternion
  finish:Quaternion
  course?:Quaternion
  aisle?:Quaternion
  aisleLength:number
  turnIn:number
  turnOut:number
  destination:RoomId
  opening?:Opening
  gate?:QuarterDoor
}
export class Pilot {
  position=new Vector3()
  velocity=new Vector3()
  private motion=new LookMotion()
  attitude=new Quaternion()
  target=new Quaternion()
  readonly hull=new Hull()
  impact?:Impact
  readonly handrails=new Handrails()
  readonly evaMotion=new EvaMotion()
  readonly tether=new Tether(this.hull,this.handrails)
  grip?:RailGrip
  ride?:ArmRide
  tracking?:Observation
  private hatchGuide=new HatchGuide()
  private coast=0
  get anchor(){return this.tether.anchor}
  quarters?:Quarters
  readonly fixtures=new Map<RoomId,Hull>()
  readonly crew=new Map<RoomId,CrewAisle>()
  waitForCabin?:(id:RoomId)=>void
  // Never put the pilot in an unindexed room or a tunnel whose
  // equipment is still downloading. The user can always turn back.
  private waitingAtGate(point:Vector3){
    if(!this.waitForCabin)return false
    const gate=transitAt(point)
    const id=gate?(this.fixtures.has(gate.from.id)?gate.to.id:gate.from.id):locate(point).id
    if(this.fixtures.has(id))return false
    this.waitForCabin(id)
    return true
  }
  private cabinContact(p:Vector3,impact?:Impact){
    const id=locate(p).id
    this.crew.get(id)?.profile.repel(p,bodyRadius,this.velocity)
    this.fixtures.get(id)?.resolve(p,this.velocity,bodyRadius,0,impact)
    // Keep contact with the connector beyond the halfway mark.
    const passage=transitAt(p)
    const owner=passage&&tunnelOwner(passage)
    if(owner&&owner.id!==id)this.fixtures.get(owner.id)?.resolve(p,this.velocity,bodyRadius,0,impact)
  }
  // Physical departures leave a clear opening in Poisk during EVA.
  openPoisk=0
  get poiskSide(){return trial.subVectors(this.position,modules.poisk.center).dot(modules.poisk.across)>0?1:-1}
  assist=true
  inside=true
  lamp=false
  visor=true
  zoom=1
  zoomTarget=1
  private rollSpeed=0
  private transit?: Transit
  private remaining:Opening[]=[]
  get destination(){return this.remaining.at(-1)?.destination??(this.transit?modules[this.transit.destination]:undefined)}
  get traveling(){return this.transit?.destination}
  get crossing(){return this.transit?.opening?.connection}
  get sideApproach(){return this.transit?.aisle?this.transit.opening:undefined}
  /** A node or adjacent side hatch leaves no straight approach.
   * Keep the knees tucked while pivoting in the central bay. */
  get cabinPivot(){
    const route=this.transit
    if(!route?.turnIn||route.aisle||!route.opening)return 0
    const {turnIn,elapsed,opening}=route
    if((opening.face==='start'||opening.face==='end')&&this.room.kind!=='node')return 0
    return .81*MathUtils.smoothstep(turnIn,0,.28)*MathUtils.smoothstep(elapsed,0,.25)*
      (1-MathUtils.smoothstep(elapsed-turnIn,.406,.843))
  }
  get turning(){
    const route=this.transit
    if(!route||!route.turnIn)return 0
    const {turnIn,elapsed}=route
    return MathUtils.smoothstep(turnIn,.27,.989)*MathUtils.smoothstep(elapsed,0,.416)*
      (1-MathUtils.smoothstep(elapsed-turnIn,.027,.647))
  }
  get room(){return locate(this.position)}
  get distance(){return this.tether.length(this.position)}
  get forward(){return forward.clone().applyQuaternion(this.attitude)}
  get returnRoom(){
    if(this.inside)return
    if(this.position.distanceTo(airlock)<5.85&&approachClear(this.position,this.hull))return 'crewlock'
    const side=this.poiskSide
    if(poiskPorts[side>0?1:0].outside.distanceTo(this.position)<5.85&&poiskApproach(this.position,side,this.hull))return 'poisk'
  }
  get canEnter(){return !!this.returnRoom}
  questExit(ray:Vector3){
    if(!this.inside||this.room.id!=='crewlock')return false
    const room=modules.crewlock
    const slope=ray.dot(room.up)
    if(slope>=-.001)return false
    const p=trial.subVectors(this.position,room.center)
    const depth=(-.631-p.dot(room.up))/slope
    if(depth<=0)return false
    p.addScaledVector(ray,depth)
    return withinOpening(p.dot(room.across),p.dot(room.axis)-questOffset,-.032)
  }
  poiskExit(ray:Vector3){
    if(!this.inside||this.room.id!=='poisk')return
    for(const {normal,center,side} of poiskPorts){
      const cosine=ray.dot(normal)
      if(cosine<.198)continue
      const d=trial.subVectors(center,this.position)
      const depth=d.dot(normal)/cosine
      if(depth<=0||d.addScaledVector(ray,-depth).length()>=.555)continue
      const cabin=this.fixtures.get('poisk')
      if(cabin){
        // The key, pull and blind stand proud of the plug. Reject a
        // line of sight through a suit or rack in front of those parts.
        const range=depth-.29/cosine
        if((range>0&&cabin.raycast(this.position,ray,range))||!poiskDeparture(this.position,side,cabin))continue
      }
      return side
    }
  }
  poiskEntry(ray:Vector3,hit?:Vector3){
    const side=this.poiskSide
    const {normal,center}=poiskPorts[side>0?1:0]
    if(hit&&hit.distanceTo(center)<.597)return side
    // With the plug withdrawn a pick ray can reach the opposite wall.
    // Only select that empty space where it crosses the clear opening.
    const slope=ray.dot(normal)
    if(side!==this.openPoisk||slope>=-.001)return
    const d=trial.subVectors(center,this.position)
    const depth=d.dot(normal)/slope
    if(depth>0&&(!hit||hit.distanceTo(this.position)>depth)&&d.addScaledVector(ray,-depth).length()<.49)return side
  }
  enter(id:RoomId){
    this.inside=true
    const room=modules[id]
    this.position.copy(room.center).addScaledVector(room.axis,-Math.max(0,room.length*.5-1.12))
    let look=room.end
    if(id==='cupola'){
      this.position.copy(room.world(0,0,-.578))
      look=room.world(.023,.033,.51)
    }else if(id==='destiny'){
      // Leave space on the laptop side for the flight engineer. The
      // offset also separates the open hatch from the distant adapter.
      this.position.copy(room.world(.182,.127,-2.71))
      look=room.world(-.373,.026,3.28)
    }else if(id==='bishop'){
      this.position.copy(room.world(.018,.042,-.443))
      look=room.world(-.014,.003,.514)
    }else if(id==='unity'){
      this.position.copy(room.world(.131,.155,-.426))
      look=room.world(-.421,.026,-1.963)
    }else if(id==='harmony'){
      this.position.copy(room.world(-.099,.044,-2.548))
      look=room.world(.439,.019,-1.327)
    }else if(id==='columbus'){
      this.position.copy(room.world(.061,.08,-room.length*.5+.298))
      look=room.world(-.632,.135,-1.027)
    }else if(id==='zvezda'){
      // Start in the wider bay aft of the console, with space to
      // pivot in either direction before approaching the transfer ring.
      this.position.copy(room.world(-.017,.147,.248))
      look=room.world(.074,-.068,3.641)
    }else if(id==='zarya'){
      this.position.copy(room.world(-.061,.04,-room.length*.5+2.106))
      look=room.world(.123,-.013,1.76)
    }else if(id==='beam'){
      this.position.copy(room.world(-.073,.085,-1.127))
      look=room.world(.066,-.146,1.142)
    }else if(id==='poisk'){
      this.position.copy(room.world(.04,-.348,-.265))
      look=room.world(0,1.218,.364)
    }else if(id==='prichal'){
      this.position.copy(room.world(.027,.081,-.76))
      look=room.world(-.402,-.18,.94)
    }else if(id==='crewlock'){
      this.position.copy(room.world(0,.156,questOffset-.049))
      look=room.world(0,-1,questOffset+.061)
    }else if(id==='tranquility'){
      look=room.world(0,-.51,1.08)
    }else if(id==='quest'){
      this.position.copy(room.world(0,0,-1.035))
      look=room.world(.36,0,.46)
    }
    this.target.copy(orientation(this.position,look,id==='poisk'?room.axis:id==='crewlock'?room.axis.clone().negate():room.up))
    this.settle()
    if(id==='cupola')this.zoom=this.zoomTarget=.848
    else if(id==='prichal')this.zoom=this.zoomTarget=.88
  }
  observe(view:Viewpoint) {
    this.inside=true
    const room=modules[view.room]
    this.position.copy(room.world(...view.eye))
    const up=view.up==='ceiling'?room.up:view.up==='forward'?room.axis:room.axis.clone().negate()
    this.target.copy(orientation(this.position,room.world(...view.aim),up))
    this.settle()
    this.zoom=this.zoomTarget=view.zoom
  }
  exit(id:Sortie='truss',side=1){
    this.inside=false
    const route=sorties[id]
    this.position.set(...route.start)
    const clip=new Vector3(...route.clip)
    if(id==='poisk'&&side<0){
      const center=modules.poisk.center
      for(const pt of [this.position,clip]){
        pt.x=2*center.x-pt.x
        pt.z=2*center.z-pt.z
      }
    }
    this.target.copy(orientation(this.position,new Vector3(...route.look),up))
    this.settle()
    this.hull.resolve(this.position,this.velocity)
    this.tether.attachNear(this.position,clip)
  }
  aimSky(direction:Vector3,zoom:number){
    this.target.copy(orientation(this.position,this.position.clone().add(direction),up))
    this.settle()
    this.zoom=this.zoomTarget=zoom
  }
  // A view switch parks the pilot where the user left them. The tether
  // keeps its station-local attachment points throughout a visit inside.
  park(){
    return {
      position:this.position.clone(),attitude:this.attitude.clone(),inside:this.inside,
      zoom:this.zoom,grip:this.grip,ride:this.ride,
    }
  }
  resume(state:ReturnType<Pilot['park']>){
    this.stop()
    this.inside=state.inside
    this.position.copy(state.position)
    this.attitude.copy(state.attitude)
    this.target.copy(state.attitude)
    this.zoom=this.zoomTarget=state.zoom
    this.ride=state.ride
    this.grip=state.grip
    if(!this.inside){
      // A solar wing, shutter, or radiator may have moved in the meantime.
      if(this.grip)this.hold()
      else if(!this.ride)this.move(0)
    }
  }
  private settle(){
    this.attitude.copy(this.target)
    this.stop()
    this.evaMotion.reset()
    this.zoom=this.zoomTarget=1
  }
  stop(){
    this.motion.reset()
    this.hatchGuide.reset()
    this.coast=0
    this.grip=undefined
    this.ride=undefined
    this.tracking=undefined
    this.transit=undefined
    this.remaining=[]
    this.velocity.set(0,0,0)
    this.rollSpeed=0
  }
  level(){
    this.motion.reset()
    this.tracking=undefined
    if(this.ride){ this.ride.resetLook();return }
    const next=this.forward
    let axis=this.inside?this.room.up:up
    if(Math.abs(next.dot(axis))>.96)axis=this.inside?this.room.axis:xAxis
    this.target.copy(orientation(this.position,this.position.clone().add(next),axis))
    this.rollSpeed=0
  }
  get berth(){
    if(this.inside&&this.room.id==='harmony')return this.quarters?.current(this.position)
  }
  get opening(){return this.openingAt(this.forward)}
  openingAt(f:Vector3,eye=this.position){
    if(!this.inside||this.transit||this.berth)return
    const room=this.room
    return sightHatch(room,this.position,f,this.fixtures.get(room.id),eye)
  }
  glide(id:RoomId){
    if(!this.inside)return
    const route=findPath(this.room.id,id)
    const bridge=transitAt(this.position)
    if(bridge&&route[0]?.connection!==bridge){
      // If the route changes mid-passage, finish crossing toward the
      // room used as the path origin before turning into the next hatch.
      const other=this.room===bridge.from?bridge.to:bridge.from
      route.unshift(other.openings.find(d=>d.connection===bridge)!)
    }
    if(route.length)this.cross(route[0],route.slice(1))
    else this.stop()
  }
  useBerth(gate:QuarterDoor,enter:boolean){
    const room=modules.harmony
    const berth=gate.berth
    const along=(z:number)=>berth.world(room,hatchX,hatchY,z)
    const points=[this.position.clone()]
    if(enter){
      if(berth.local(room,this.position).z>.46)points.push(along(.426))
      points.push(along(.014),along(-.371),along(-.643))
    }else points.push(along(-.325),along(0),along(.69))
    const eye=points[points.length-1]
    const aim=enter?berth.world(room,-.456,.146,-1.07):eye.clone().add(room.axis)
    const up=enter?berth.up.clone().applyQuaternion(room.rotation):room.up
    this.route(points,orientation(eye,aim,up),'harmony',[],gate)
  }
  cross(door:Opening,remaining:Opening[]=[]){
    const dest=door.destination
    const inverse=dest.openings.find(h=>h.connection===door.connection)!
    const outward=door.normal
    const points=[this.position.clone()]
    const gate=this.berth
    if(gate){
      for(const z of [-.33,0,.69])points.push(gate.berth.world(modules.harmony,hatchX,hatchY,z))
    }
    const start=points[points.length-1]
    const approach=door.center.clone().addScaledVector(outward,-.54)
    const depth=door.center.clone().sub(start).dot(outward)
    if(depth>.55){
      const room=this.room
      const from=room.local(start)
      if(Math.hypot(from.x,from.y)>.435&&start.distanceTo(approach)>1.18){
        // Get clear of laptop trays and stowed gear before moving down
        // the length of the aisle toward a different port.
        points.push(room.world(0,0,from.z))
      }
      if(Math.abs(room.axis.dot(outward))<.2&&Math.abs(from.z-door.offset)>.82)
        points.push(door.axisPoint.clone())
      points.push(approach)
    }
    const far=inverse.center
    if(door.center.clone().sub(start).dot(outward)>.02)points.push(door.center)
    points.push(far)
    let target=far.clone().addScaledVector(outward,Math.min(.91,dest.length*.44))
    if(dest.kind==='dome')target=dest.world(0,0,-.482)
    points.push(target)
    let heading=outward
    if(Math.abs(outward.dot(dest.axis))<.5){
      const sign=dest.center.clone().sub(target).dot(dest.axis)>=0?1:-1
      heading=dest.axis.clone().multiplyScalar(sign)
    }
    if(dest.id==='cupola')heading=dest.axis.clone().addScaledVector(dest.up,.33)
    if(dest.id==='crewlock'){
      target.copy(dest.world(0,.14,questOffset-.052))
      heading=dest.axis.clone().multiplyScalar(.115).addScaledVector(dest.up,-1)
    }
    const finish=orientation(target,target.clone().add(heading),dest.id==='crewlock'?dest.axis.clone().negate():dest.up)
    // Carry the destination's bank back through the hatch. A turn into
    // a perpendicular corridor happens after the pressure seal, keeping
    // the open aperture in sight along the entire narrow section.
    const course=new Quaternion().setFromUnitVectors(heading.clone().normalize(),outward).multiply(finish)
    this.crew.get(this.room.id)?.guide(points)
    this.route(points,finish,dest.id,remaining,gate,course,door)
  }
  private route(points:Vector3[],finish:Quaternion,destination:RoomId,remaining:Opening[],gate?:QuarterDoor,course?:Quaternion,door?:Opening){
    let length=0
    for(let j=1;j<points.length;j++)length+=points[j].distanceTo(points[j-1])
    this.stop()
    this.remaining=remaining
    this.zoomTarget=1
    if(gate)gate.open=true
    let aisle:Quaternion|undefined
    let aisleLength=0
    if(door&&course){
      const here=points[0]
      const entry=door.center
      const exit=points[points.length-2]
      aisleLength=Math.max(0,length-entry.distanceTo(exit)-exit.distanceTo(points[points.length-1]))
      const run=entry.clone().sub(here).addScaledVector(door.normal,-entry.clone().sub(here).dot(door.normal))
      if(run.length()>1.26&&aisleLength>2.17){
        // For side ports approach along the aisle, then turn towards
        // the opening as the destination comes abeam.
        const room=this.room
        const ceiling=Math.abs(run.clone().normalize().dot(room.up))>.934?room.axis:room.up
        aisle=orientation(here,here.clone().add(run),ceiling)
      }
    }
    const angleIn=course?this.attitude.angleTo(aisle??course):0
    const angleOut=course?finish.angleTo(course):0
    const turnIn=Math.max(0,angleIn-.51)*.432
    const turnOut=Math.max(0,angleOut-.42)*.471
    this.transit={points,length,start:this.attitude.clone(),course,aisle,aisleLength,turnIn,turnOut,
      finish,elapsed:0,duration:1.02+length*.43,destination,gate,opening:door}
  }
  private glideStep(dt:number){
    const route=this.transit!
    if(route.gate&&!route.gate.clear)return
    route.elapsed+=dt
    const k=clamp((route.elapsed-route.turnIn)/route.duration,0,1)
    const smooth=k*k*(3-2*k)
    let left=route.length*smooth
    const pts=route.points
    for(let i=1;i<pts.length;i++){
      const length=pts[i-1].distanceTo(pts[i])
      if(left<length||i===pts.length-1){
        guide.lerpVectors(pts[i-1],pts[i],length===0?1:clamp(left/length,0,1))
        break
      }
      left-=length
    }
    const travel=this.position.distanceTo(guide)
    const steps=Math.max(1,Math.ceil(travel/.063))
    if(steps>7){this.stop();return}
    for(let i=steps;i>0;i--){
      stepPoint.copy(this.position).lerp(guide,1/i)
      if(this.waitingAtGate(stepPoint)){
        route.elapsed-=dt
        return
      }
      if(this.fixtures.size)this.cabinContact(stepPoint)
      if(!accessible(stepPoint)){this.stop();return}
      this.position.copy(stepPoint)
    }
    const end=route.duration+route.turnIn+route.turnOut
    if(route.course){
      const settle=Math.min(route.duration*.392,.741)
      const exit=Math.min(route.duration*.345,.627)
      const approach=MathUtils.smoothstep(route.elapsed,0,route.turnIn+settle)
      const depart=MathUtils.smoothstep(route.elapsed,end-route.turnOut-exit,end)
      this.target.slerpQuaternions(route.start,route.aisle??route.course,approach)
      if(route.aisle){
        const remaining=route.aisleLength-route.length*smooth
        const bank=1-MathUtils.smoothstep(remaining,.36,Math.min(3.16,route.aisleLength))
        this.target.slerp(route.course,bank)
      }
      this.target.slerp(route.finish,depart)
    }else this.target.slerpQuaternions(route.start,route.finish,smooth)
    this.attitude.copy(this.target)
    if(route.elapsed>=end){
      if(this.remaining.length)this.cross(this.remaining[0],this.remaining.slice(1))
      else this.stop()
    }
  }
  handrailAt(look:Vector3){
    if(this.inside)return
    return this.handrails.pick(this.position,look,this.attitude,this.hull,this.tether.onRail?this.anchor:undefined)
  }
  grab(look:Vector3=this.forward){
    const grip=this.handrailAt(look)
    if(!grip)return false
    this.holdRail(grip)
    return true
  }
  holdRail(grip:RailGrip){
    grip.brace(this.velocity,this.hull,tetherMax-this.distance)
    this.stop()
    this.grip=grip
  }
  pushOff(){
    if(!this.grip)return false
    this.velocity.subVectors(this.position,this.grip.point).setLength(.857).add(this.grip.carry)
    this.grip=undefined
    this.coast=1.13
    return true
  }
  private hold(dt=0){
    const grip=this.grip!
    if(!grip.follow(dt)){
      this.grip=undefined
      return
    }
    trial.addVectors(grip.point,grip.offset)
    // The pilot can have moved between picking a rail and grabbing it.
    if(trial.distanceToSquared(this.position)>.14**2){
      this.grip=undefined
      return
    }
    this.position.copy(trial)
    this.velocity.set(0,0,0)
    this.move(0)
    if(this.position.distanceToSquared(trial)>.028**2)this.grip=undefined
  }
  clip(look:Vector3=this.forward,selected?:Vector3){
    const contact=this.hull.contact(this.position,look,25)
    if(!contact||selected&&selected.distanceToSquared(contact.point)>.11**2)return false
    const guarded=contact.mesh.userData.fixedDome||contact.mesh.userData.shutterCover||contact.mesh.parent?.userData.part==='Thermal cover'
    let target=!requiresSupport(contact.mesh)?contact:guarded?
      this.handrails.anchor(this.position,this.hull,24)??this.hull.support(this.position,contact):
      this.hull.support(this.position,contact)
    if(target&&this.grip){
      const at=this.handrails.shaft(target.point)?.point??target.point
      if(!this.grip.clearForHook(at))target=this.grip.besideHands(this.position,this.hull,this.handrails)
    }
    if(!target)return false
    this.tether.attach(this.position,target.point,target)
    return true
  }
  move(dt:number,displacement?:Vector3) {
    const count=Math.max(1,Math.ceil((displacement?.length()??this.velocity.length()*dt)/.068))
    const step=dt/count
    for(let i=0;i<count;i++){
      if(this.inside){
        // A hand, elbow or hip can drift into a resting pilot.
        if(this.velocity.lengthSq()===0){
          const worker=this.crew.get(this.room.id)
          if(!worker||worker.profile.gap(this.position)>bodyRadius)break
        }
        trial.copy(this.position).addScaledVector(this.velocity,step)
        if(this.fixtures.size)this.cabinContact(trial,this.impact)
        if(accessible(trial)&&!this.waitingAtGate(trial))this.position.copy(trial)
        else for(const axis of ['x','y','z'] as const){
          trial.copy(this.position)
          trial[axis]+=this.velocity[axis]*step
          if(this.fixtures.size)this.cabinContact(trial,this.impact)
          if(accessible(trial)&&!this.waitingAtGate(trial))this.position.copy(trial)
          else this.velocity[axis]=0
        }
      }else {
        if(displacement){
          incoming.copy(this.velocity)
          this.position.addScaledVector(displacement,1/count)
        }else this.position.addScaledVector(this.velocity,step)
        this.hull.resolve(this.position,this.velocity,undefined,0,this.impact)
        this.tether.constrain(this.position,this.velocity)
        if(this.distance>25.98){
          this.hull.resolve(this.position,this.velocity,undefined,0,this.impact)
          this.tether.constrain(this.position,this.velocity)
        }
        if(this.openPoisk){
          // Stop a free drift at the open sill. Enter Poisk takes over
          // here to bring the pack through and secure the hatch.
          const {outside,normal}=poiskPorts[this.openPoisk>0?1:0]
          if(this.position.distanceToSquared(outside)<.52**2){
            const d=trial.subVectors(this.position,outside).dot(normal)
            if(d<.146){
              this.position.addScaledVector(normal,.146-d)
              this.velocity.addScaledVector(normal,-Math.min(0,this.velocity.dot(normal)))
            }
          }
        }
        // After contact the rest of this step follows the slide along
        // the surface, never the unconstrained approach.
        if(displacement&&!this.velocity.equals(incoming))displacement=undefined
      }
    }
  }
  tick(c:Controls,dt:number,frame?:OrbitFrame,now=0){
    if(this.inside)this.quarters?.update(dt,this.position,this.fixtures.get('harmony'))
    const yaw=c.key('ArrowLeft')-c.key('ArrowRight')
    const pitch=c.key('ArrowUp')-c.key('ArrowDown')
    const dx=c.look.x*-.0031*c.sensitivity/this.zoom+dt*1.23*yaw
    const dy=c.look.y*-.0031*c.sensitivity/this.zoom+dt*1.23*pitch
    const roll=c.key('KeyQ')-c.key('KeyE')
    const horizontal=c.key('KeyD')-c.key('KeyA')+c.stick.x
    const vertical=c.key('Space')-c.key('ControlLeft','ControlRight','KeyC')
    const axial=c.key('KeyS')-c.key('KeyW')+c.stick.y
    const brake=c.key('KeyX')
    const dome=this.inside&&this.room.id==='cupola'
    this.zoomTarget=clamp(this.zoomTarget*Math.exp(-c.zoom),dome?.73:.88,dome?8:3.4)
    this.zoom=damp(this.zoom,this.zoomTarget,11,dt)
    if(this.tracking){
      if(dx||dy||roll||horizontal||vertical||axial||brake||!frame||!this.tracking.aim(this,frame))this.stop()
      else return
    }
    if(this.ride) {
      if(horizontal||vertical||axial)this.stop()
      else {this.ride.tick(this,dt,dx,dy,roll,!!brake);return}
    }
    if(this.transit){
      if(dx||dy||roll||horizontal||vertical||axial||brake)this.stop()
      else {this.glideStep(dt);return}
    }
    this.rollSpeed=damp(this.rollSpeed,roll*1.22,8.7,dt)
    this.target.multiply(rot.setFromAxisAngle(yAxis,dx))
      .multiply(rot.setFromAxisAngle(xAxis,dy))
      .multiply(rot.setFromAxisAngle(zAxis,this.rollSpeed*dt+(c.twist||0))).normalize()
    if(this.grip&&!horizontal&&!vertical&&!axial)this.grip.limitLook(this.target,this.attitude)
    const drag=this.inside&&now>0&&!this.grip&&!yaw&&!pitch&&!roll&&!c.twist
    this.motion.follow(this.attitude,this.target,dt,now,drag?c:undefined)
    if(horizontal||vertical||axial){
      if(this.grip)this.velocity.copy(this.grip.velocity)
      this.grip=undefined
      this.coast=0
    }else if(this.grip){
      this.hold(dt)
      return
    }
    if(brake||!this.assist)this.hatchGuide.reset()
    if(brake)this.coast=0
    const fast=c.boost||c.key('ShiftLeft','ShiftRight')
    desired.set(horizontal,vertical,axial).clampLength(0,1).applyQuaternion(this.attitude)
    if(!this.inside){
      evaTravel(travel,this.velocity,desired,!!fast,this.assist,!!brake,dt,this.coast)
      this.coast=Math.max(0,this.coast-dt)
      if(this.velocity.lengthSq()<.003**2)this.velocity.setScalar(0)
      this.move(dt,travel)
      return
    }
    this.coast=Math.max(0,this.coast-dt)
    const max=fast?2.34:1.16
    if(brake){
      this.velocity.multiplyScalar(braking(1,dt))
    }else if(this.assist&&this.coast===0){
      desired.multiplyScalar(max)
      if(this.inside&&!vertical&&Math.abs(axial)>.23&&Math.abs(horizontal)<Math.abs(axial)*.39){
        const room=this.room
        this.crew.get(room.id)?.steer(this.position,desired)
        this.hatchGuide.steer(room,this.position,desired,this.fixtures.get(room.id))
      }else this.hatchGuide.reset()
      this.velocity.lerp(desired,1-Math.exp(-dt*(desired.lengthSq()>0?4.8:2.4)))
    }else{
      this.velocity.addScaledVector(desired,dt*(this.inside?1.6:2.33)*(fast?2:1))
      if(this.inside)this.velocity.multiplyScalar(Math.exp(-dt*.067))
      this.velocity.clampLength(0,fast?max:Math.max(max,this.velocity.length()-dt*.72))
    }
    if(this.velocity.length()<.003)this.velocity.set(0,0,0)
    this.move(dt)
  }
}
