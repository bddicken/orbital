import type {RoomId} from './layout'

// The cover swings out into the room, sweeping a shadow across the well.
// Reserve more than the usual two positions in the surface lighting map.
export const lightPoses:Partial<Record<RoomId,number>>={zvezda:16}

// A room's meshes, draw ranges, light maps and angular response tables
// reference one another. Keep them on the same revision across visits.
const revision:Partial<Record<RoomId,number>>={unity:1,poisk:6,crewlock:1,quest:1,destiny:1,bishop:2,leonardo:1,beam:1,logistics:1,rassvet:1,zarya:1,zvezda:3,nauka:1,kibo:2,harmony:2,prichal:1,tranquility:2,cupola:2,columbus:1}
function file(id:RoomId,folder:string,suffix:string){
  const version=revision[id]
  return './interior/'+folder+'/'+id+suffix+(version?'?rev='+version:'')
}
export const cabinFile=(id:RoomId,folder:'rooms'|'detail')=>file(id,folder,'.glb')
export const lightFile=(id:RoomId,suffix:string)=>file(id,'light',suffix)
