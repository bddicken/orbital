import {Vector3,type Object3D} from 'three'
import type {Contact} from '../flight/collision'
import {modules,type RoomId} from './layout'
import {visiting,shipCenter,type Ship} from './visitors'

export interface Component {
  name:string
  room?:RoomId
  ship?:Ship
}

// Inclusive first IGOAL node for each group. Unlike a bounding-box
// lookup, this also identifies hardware crossing a neighbouring bay.
const groups:[number,string,RoomId?][]=[
  [0,'Quest airlock','quest'],[2,'Alpha Magnetic Spectrometer'],[4,'BEAM','beam'],
  [6,'Bishop airlock','bishop'],[7,'GITAI robot'],[8,'Bishop airlock','bishop'],
  [10,'ColKa antenna'],[11,'Columbus','columbus'],[12,'m-NLP instrument'],
  [14,'Bartolomeo platform'],[16,'ASIM instrument'],[17,'STP-H7'],
  [18,'Columbus platform'],[19,'Columbus','columbus'],[20,'Cupola','cupola'],
  [29,'Logistics carrier 1'],[37,'Ammonia tank'],[41,'AWE instrument'],
  [43,'Logistics carrier 1'],[45,'Control moment gyroscope'],[47,'EMIT instrument'],
  [48,'Nitrogen tank'],[50,'Logistics carrier 1'],[57,'Logistics carrier 2'],
  [72,'MISSE facility'],[74,'NICER telescope'],[76,'Nitrogen tank'],
  [78,'Logistics carrier 2'],[83,'Logistics carrier 3'],[90,'Ammonia tank'],
  [92,'Logistics carrier 3'],[96,'Spare end effector'],[98,'S-band antenna'],
  [100,'Spare Dextre arm'],[102,'TSIS instrument'],[104,'Logistics carrier 3'],
  [105,'Logistics carrier 4'],[114,'Spare radiator'],[116,'MUSES platform'],
  [118,'Logistics carrier 4'],[120,'SAGE III'],[124,'Logistics carrier 4'],
  [125,'Stowage platform 1'],[131,'Stowage platform 2'],[157,'Stowage platform 3'],
  [175,'CALET detector'],[176,'Kibo exposed facility'],[184,'ECOSTRESS'],
  [185,'i-SEEP platform'],[189,'GEDI instrument'],[190,'HISUI instrument'],
  [192,'MAXI telescope'],[193,'External payload platform'],[194,'OCO-3 instrument'],
  [195,'Kibo exposed facility'],[197,'Kibo small fine arm'],[204,'COWVR instrument'],
  [205,'STP-H8'],[208,'STP-H9'],[209,'Kibo exposed facility'],
  [210,'Kibo laboratory','kibo'],[221,'Kibo robotic arm'],[240,'Kibo laboratory','kibo'],
  [241,'Kibo Logistics','logistics'],[246,'Nauka','nauka'],[252,'Rassvet','rassvet'],
  [263,'Poisk','poisk'],[269,'Strela crane'],[270,'Poisk','poisk'],
  [273,'CETA cart A'],[275,'CETA cart B'],[277,'Mobile base system'],
  [290,'Mobile transporter'],[295,'Unity','unity'],[305,'Harmony','harmony'],
  [317,'Tranquility','tranquility'],[320,'Mating adapter 1'],[326,'Docking adapter 2'],
  [332,'Mating adapter 2'],[336,'Docking adapter 3'],[342,'Mating adapter 3'],
  [346,'Leonardo','leonardo'],[349,'P4 truss'],[363,'P5 truss'],
  [370,'P6 truss'],[384,'P6 batteries'],[386,'P6 truss'],[390,'P6 radiator'],[391,'P6 truss'],
  [396,'Prichal','prichal'],[406,'Dextre'],[438,'Canadarm2'],
  [462,'S4 truss'],[479,'S5 truss'],[483,'S6 truss'],
  [497,'Port radiators'],[501,'P1 truss'],[507,'P3 truss'],[511,'S0 truss'],
  [516,'Starboard radiators'],[520,'S1 truss'],[529,'S3 truss'],
  [534,'Destiny','destiny'],[552,'Z1 truss'],[559,'Zarya','zarya'],
  [567,'Strela crane'],[568,'Zarya','zarya'],[572,'Zvezda','zvezda'],
]

const ships=visiting.map(ship=>({
  ship,at:new Vector3(...ship.origin).addScaledVector(new Vector3(...ship.axis),shipCenter(ship)),
}))
// Grips on the deployment beams and modification kits still carry
// their source node numbers after extraction into the shared rail mesh.
const rolloutGrips=new Set([353,354,370,371,377,378,462,463,469,470,483,484])
export function vehicle(ship:Ship):Component{return {name:ship.name,ship}}

export function identify({mesh,point,element}:Contact):Component {
  const material=(Array.isArray(mesh.material)?mesh.material[0]:mesh.material).name
  if(material==='Hinge stabilizers')return {name:'4B · STS-120 repair'}
  if(material.startsWith('craft-')){
    const id=mesh.userData.craft??mesh.parent?.userData.craft
    const craft=visiting.find(ship=>ship.id===id)
    if(craft)return vehicle(craft)
    // Earlier model revisions shared a single mesh across all vehicles.
    const match=ships.reduce((a,b)=>point.distanceToSquared(a.at)<point.distanceToSquared(b.at)?a:b)
    return vehicle(match.ship)
  }
  let part=''
  for(let node:Object3D|null=mesh;node;node=node.parent){
    const id=node.userData.joint||node.name
    if(node.userData.shutter!==undefined)return {name:'Cupola · Shutter '+(node.userData.shutter+1),room:'cupola'}
    if(node.userData.dome)return {name:'Cupola',room:'cupola'}
    if(node.userData.service){
      const side=node.userData.side<0?'port':'starboard'
      const kind=node.userData.service==='Zarya'?'folded wing':'solar wing'
      return {name:node.userData.service+' · '+side+' '+kind}
    }
    if(node.userData.pvr){
      return {name:part==='Impact opening'?'P4 · Panel 3':node.userData.pvr+' solar radiator'}
    }
    if(id==='S1 heat rejection'||id==='P1 heat rejection'){
      if(part==='S1-3 panel 7')return {name:'S1-3 · Panel 7'}
      return {name:id.startsWith('S')?'Starboard radiators':'Port radiators'}
    }
    if(/BETA_ROT_[1-4][AB]$/.test(id)){
      const wing=id.slice(-2)
      const rollout=part.startsWith('Roll-out ')||material==='Roll-out blanket'||material==='IROSA'||
        material==='EVA handrail'&&element!==undefined&&rolloutGrips.has(element)
      const kind=part==='FAST mast'?'array mast':rollout?'roll-out array':'solar wing'
      return {name:wing+' '+kind}
    }
    if(node.userData.part)part=node.userData.part
  }
  if(part==='Thermal cover'||part==='Crew lock')return {name:modules.crewlock.name,room:'crewlock'}
  if(part)return {name:part==='Boot plate'?'Arm foot restraint':'Canadarm2'}
  if(element!==undefined){
    const entry=groups.findLast(([first])=>first<=element)
    if(entry)return {name:entry[1],room:entry[2]}
  }
  return {name:'Station exterior'}
}
