import {quarterDistance} from './berths'
import { Matrix4, Quaternion, Vector3 } from 'three'

export type XYZ = [number,number,number]
export type RoomId = 'unity'|'destiny'|'harmony'|'kibo'|'logistics'|'columbus'|'tranquility'|
  'leonardo'|'beam'|'bishop'|'cupola'|'quest'|'crewlock'|'zarya'|'rassvet'|'zvezda'|'poisk'|'nauka'|'prichal'
export type RoomKind = 'node'|'lab'|'store'|'dome'|'lock'|'russian'|'research'
type Side = 'start'|'end'|'left'|'right'|'floor'|'ceiling'
export interface Opening {
  connection: Passage
  destination: Room
  face: Side
  offset: number
  center: Vector3
  normal: Vector3
  axisPoint: Vector3
}
export interface Passage {
  from: Room
  to: Room
  a: Vector3
  b: Vector3
  direction: Vector3
  length: number
  radius: number
  round: boolean
}
interface DeckWindow {
  section:number
  offset:number
  radius:number
  depth:number
  height?:number
  /** Length of the metal retaining sleeve behind the glass. */
  sleeve?:number
}
// Center of the rack along the module's local +Z axis. The Russian
// service-module deck begins after the transfer compartment to Nauka.
export const labPitch=1.101 // 41.3 inch ISPR plus two seat tracks
// The alternate sleep station occupies COL1O4. Its liner fits behind
// the other rack fronts, inside the curved pressure wall.
export const casa={center:1.5*labPitch,back:1.875,halfWidth:.442,halfLength:.873}
export const deckWindows:Partial<Record<RoomId,DeckWindow>>={
  // The exterior fitting sits at station X 2.588, between the two
  // short rails on the nadir side. The scratch pane is inside the rack.
  // Behind the scratch pane, allow for both pressure panes and the
  // three seal lands modelled in the WORF barrel.
  destiny:{section:3,offset:.258,radius:.254,depth:.871,sleeve:.14225},
  // MLM's 426 mm window is in the pressurised adapter. The reveal
  // depth is fitted to the rings in ISS065-E-299370.
  nauka:{section:-1,offset:5.23,radius:.213,depth:.18,height:.78,sleeve:.01},
  // No. 9 sits in the recessed well just aft of the step, centred
  // under the external collar at station X -29.82. Clear bore 426 mm.
  zvezda:{section:4,offset:.47,radius:.213,depth:.43},
}
const unitY=new Vector3(0,1,0),unitX=new Vector3(1,0,0)
const v=new Vector3()

/** Cabin coordinates are right-handed. Local z runs between the two end
 * bulkheads. In vertical modules the local ceiling points toward the bow. */
export class Room {
  start:Vector3
  end:Vector3
  axis:Vector3
  up:Vector3
  center:Vector3
  across:Vector3
  length:number
  transform:Matrix4
  rotation:Quaternion
  inverse:Matrix4
  openings:Opening[]=[]
  constructor(readonly id:RoomId,readonly name:string,readonly role:string,readonly kind:RoomKind,
    start:XYZ,end:XYZ,readonly radius:number,readonly code:string,readonly mark:string) {
    this.start=new Vector3(...start)
    this.end=new Vector3(...end)
    this.length=this.start.distanceTo(this.end)
    this.center=this.start.clone().lerp(this.end,.5)
    this.axis=this.end.clone().sub(this.start).normalize()
    this.up=(Math.abs(this.axis.y)>.9?unitX:unitY).clone()
    // The MRM-2 EVA windows point 45° off the station's +X/-X axes.
    if(id==='poisk')this.up.set(Math.SQRT1_2,0,-Math.SQRT1_2)
    this.across=this.up.clone().cross(this.axis)
    this.transform=new Matrix4().makeBasis(this.across,this.up,this.axis).setPosition(this.center)
    this.rotation=new Quaternion().setFromRotationMatrix(this.transform)
    this.inverse=this.transform.clone().invert()
  }
  local(point:Vector3) {return point.clone().applyMatrix4(this.inverse)}
  world(x:number,y:number,z:number) {return new Vector3(x,y,z).applyMatrix4(this.transform)}
  get isRussian() { return this.kind==='russian'||this.kind==='research' }
  get sides(){return this.openings.filter(h=>h.face!=='start'&&h.face!=='end')}
  distance(point:Vector3,margin=0) {
    const l=v.copy(point).applyMatrix4(this.inverse)
    const x=Math.abs(l.x),y=Math.abs(l.y),z=Math.abs(l.z)
    const long=z-this.length*.5+margin
    if(this.kind==='dome'){
      const fraction=Math.max(0,Math.min(1,l.z/this.length+.5))
      return Math.max(long,Math.hypot(x,y)-(1.18-.63*fraction)+margin)
    }
    if(this.id==='poisk'||this.id==='rassvet'||this.id==='crewlock')return Math.max(long,Math.hypot(x,y)-this.radius+margin)
    if(this.id==='bishop'){
      const taper=Math.max(0,l.z-.311)
      return Math.max(long,Math.hypot(x,y)-.936+margin+2.17*taper*taper)
    }
    if(this.id==='prichal')return Math.hypot(x,y,z)-1.284+margin
    if(this.id==='beam')return Math.max(long,Math.hypot(x,y)-(1.358-.081*(z/1.5)**2-.396*(z/1.5)**6)+margin)
    const r=this.radius-margin
    const shell=Math.max(long,x-r,y-r,(x+y-(1.74*this.radius-1.42*margin))*.707107)
    if(this.id==='columbus'&&l.y>.6){
      const bunk=Math.max(x-casa.halfLength,Math.abs(l.z-casa.center)-casa.halfWidth,l.y-casa.back)
      return Math.min(shell,bunk+margin)
    }
    return this.id==='harmony'?Math.min(shell,quarterDistance(l,margin)):shell
  }
}

// Clear interior extents, in metres. Outer endcones, cable runs and
// structure account for the difference from the published pressure vessel sizes.
const rooms=[
  new Room('unity','Unity','Node 1','node',[-6.75,-4.85,0],[-2.2,-4.85,0],1.32,'N1','US'),
  new Room('destiny','Destiny','U.S. Laboratory','lab',[-1.46,-4.85,0],[6.12,-4.85,0],1.23,'LAB','US'),
  new Room('harmony','Harmony','Node 2','node',[6.96,-4.85,0],[12.84,-4.85,0],1.28,'N2','US'),
  new Room('kibo','Kibo','Japanese Experiment Module','lab',[10.96,-4.85,-2.54],[10.96,-4.85,-12.04],1.36,'JPM','JP'),
  new Room('logistics','Kibo Logistics','Experiment Logistics Module','store',[10.96,-2.47,-9.95],[10.96,.86,-9.95],1.24,'JLP','JP'),
  new Room('columbus','Columbus','European Laboratory','lab',[10.96,-4.85,2.55],[10.96,-4.85,8.73],1.22,'COL','EU'),
  new Room('tranquility','Tranquility','Node 3','node',[-4.45,-4.85,-2.57],[-4.45,-4.85,-8.58],1.32,'N3','US'),
  new Room('leonardo','Leonardo','Permanent Multipurpose Module','store',[-1.96,-4.85,-6.65],[3.62,-4.85,-6.65],1.16,'PMM','IT'),
  new Room('beam','BEAM','Expandable module','store',[-6.98,-4.85,-6.65],[-9.98,-4.85,-6.65],1.17,'BEAM','US'),
  new Room('bishop','Bishop','Payload airlock','lock',[-4.45,-4.85,-8.949],[-4.45,-4.85,-10.307],.936,'NRAL','US'),
  new Room('cupola','Cupola','Observation deck','dome',[-4.45,-6.93,-6.65],[-4.45,-8.19,-6.65],1.25,'CUP','EU'),
  new Room('quest','Quest','Equipment lock','lock',[-4.45,-4.85,2.56],[-4.45,-4.85,5.36],1.19,'A/L','US'),
  new Room('crewlock','Quest crew lock','EVA hatch','lock',[-4.45,-4.85,5.73],[-4.45,-4.85,7.48],.85,'EVA','US'),
  new Room('zarya','Zarya','Functional Cargo Block','russian',[-10.36,-4.14,0],[-22.19,-4.14,0],1.15,'FGB','RU'),
  new Room('rassvet','Rassvet','Mini Research Module 1','research',[-11.13,-5.78,0],[-11.13,-10.76,0],1.032,'MRM1','RU'),
  new Room('zvezda','Zvezda','Service Module','russian',[-22.87,-4.14,0],[-35.83,-4.14,0],1.27,'SM','RU'),
  new Room('poisk','Poisk','Mini Research Module 2','research',[-23.69,-2.44,0],[-23.69,.89,0],1.122,'MRM2','RU'),
  new Room('nauka','Nauka','Multipurpose Laboratory','russian',[-23.69,-5.86,0],[-23.69,-17.88,0],1.21,'MLM','RU'),
  new Room('prichal','Prichal','Docking node','research',[-23.69,-18.55,0],[-23.69,-21.1,0],1.13,'UM','RU'),
] as const
export const modules=Object.fromEntries(rooms.map(r=>[r.id,r])) as Record<RoomId,Room>
export const cabins:readonly Room[]=rooms
export const passages:Passage[]=[]
export const poiskHatchZ=-1.131-modules.poisk.center.y
// ISS021-E-030653 shows EV HATCH 2 on the forward/starboard side.
export const poiskHatchNumber=(side:number)=>side>0?2:1
export const poiskPorts=[-1,1].map(side=>({
  side,
  center:modules.poisk.world(side*1.123,0,poiskHatchZ),
  outside:modules.poisk.world(side*1.244,0,poiskHatchZ),
  normal:modules.poisk.across.clone().multiplyScalar(side),
}))

function port(room:Room,side:Side,at=0){
  const axial=side==='start'||side==='end'
  const axisPoint=room.center.clone().addScaledVector(room.axis,axial?(side==='start'?-1:1)*room.length/2:at)
  const normal=(axial?room.axis:(side==='left'||side==='right'?room.across:room.up)).clone()
  if(side==='start'||side==='left'||side==='floor')normal.negate()
  const center=axisPoint.clone().addScaledVector(normal,axial?0:room.radius)
  return {face:side,center,normal,offset:at,axisPoint}
}
function connect(i:RoomId,j:RoomId,a:Side='end',b:Side='start',at=0,bt=0,radius?:number) {
  const from=modules[i],to=modules[j]
  const one=port(from,a,at),two=port(to,b,bt)
  if(one.normal.dot(two.normal)>-.99)throw Error('Misaligned hatch '+i+' '+j)
  const length=two.center.clone().sub(one.center).dot(one.normal)
  if(length<.1)throw Error('Bulkhead overlap '+i+' '+j)
  const round=from.isRussian||to.isRussian
  const connection:Passage={from,to,a:one.center,b:two.center,direction:one.normal,length,round,radius:radius??(round?.48:.655)}
  from.openings.push({...one,connection,destination:to})
  to.openings.push({...two,connection,destination:from})
  passages.push(connection)
}
connect('unity','destiny')
connect('destiny','harmony')
connect('harmony','kibo','right','start',10.96-modules.harmony.center.x)
connect('harmony','columbus','left','start',10.96-modules.harmony.center.x)
connect('kibo','logistics','ceiling','start',9.95+modules.kibo.center.z)
connect('unity','tranquility','right','start',-4.45-modules.unity.center.x)
connect('unity','quest','left','start',-4.45-modules.unity.center.x)
connect('quest','crewlock','end','start',0,0,.526)
connect('tranquility','bishop')
connect('tranquility','cupola','floor','start',6.65+modules.tranquility.center.z,0,.715)
connect('tranquility','leonardo','left','start',6.65+modules.tranquility.center.z)
connect('tranquility','beam','right','start',6.65+modules.tranquility.center.z)
connect('unity','zarya','start','start',0,0,.53)
connect('zarya','zvezda')
connect('zarya','rassvet','floor','start',11.13+modules.zarya.center.x)
connect('zvezda','poisk','ceiling','start',23.69+modules.zvezda.center.x)
connect('zvezda','nauka','floor','start',23.69+modules.zvezda.center.x)
connect('nauka','prichal')

// Additional open pressure rings split the FGB and service module into
// transfer, working and aft compartments within a single walkable room.
export function transferRing(room:Room){
  return room.length*.5+2*room.sides[0].offset
}
export const aftRing=transferRing(modules.zvezda)*.2+modules.zvezda.length*.4
const local=new Vector3()
const delta=new Vector3()
// Keep the dome's vestibule with its seven windows so that the folds
// of the closeout receive their light and stay sealed while Node 3 loads.
export function tunnelOwner(passage:Passage){
  return passage.to.id==='cupola'?passage.to:passage.from
}
export function tunnelDistance(point:Vector3,passage:Passage,margin:number){
  const z=delta.subVectors(point,passage.a).dot(passage.direction)
  const t=Math.max(0,Math.min(1,z/passage.length))
  local.lerpVectors(passage.a,passage.b,t)
  delta.subVectors(point,local)
  delta.addScaledVector(passage.direction,-delta.dot(passage.direction))
  const radial=passage.round?delta.length():Math.max(Math.abs(delta.x),Math.abs(delta.y),Math.abs(delta.z),
      (Math.abs(delta.x)+Math.abs(delta.y)+Math.abs(delta.z))*.7071-.225*passage.radius)
  // Prichal is spherical. At the lip the pressure shell curves about
  // 9 cm away from its axial docking plane. Extend the usable bore into
  // the node across the entire seal, including when checking a tiny lens.
  const overlap=passage.to.id==='prichal'?.112:.03
  return Math.max(-z-margin-.03,z-passage.length-margin-overlap,radial-passage.radius+margin)
}
export const bodyRadius=.205
export function accessible(point:Vector3,margin=bodyRadius) {
  for(const room of rooms)if(room.distance(point,margin)<=0)return true
  for(const passage of passages)if(tunnelDistance(point,passage,margin)<=0)return true
  return false
}
// The long, sloped PMA-1 vestibule passes close to Rassvet. A point in a
// vestibule belongs to one of its two ends, even if another hull is nearer.
export function transitAt(point:Vector3) {
  for(const passage of passages)if(tunnelDistance(point,passage,0)<=.001)return passage
}
export function locate(point:Vector3){
  const gate=transitAt(point)
  if(gate)return delta.subVectors(point,gate.a).dot(gate.direction)<gate.length*.5?gate.from:gate.to
  let closest:Room=rooms[0],best=Infinity
  for(const room of rooms){
    const dist=room.distance(point)
    if(dist<best){closest=room;best=dist}
  }
  return closest
}
export function findPath(start:RoomId,end:RoomId):Opening[]{
  const queue:[Room,Opening[]][]=[[modules[start],[]]]
  const visited=new Set<RoomId>()
  while(queue.length) {
    const [room,trail]=queue.shift()!
    if(room.id===end)return trail
    visited.add(room.id)
    for(const entry of room.openings) if(!visited.has(entry.destination.id))
      queue.push([entry.destination,[...trail,entry]])
  }
  return []
}
