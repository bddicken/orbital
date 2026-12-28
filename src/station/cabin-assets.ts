import type {RoomId} from './layout'

// A room's meshes, draw ranges, light maps and angular response tables
// reference one another. Keep them on the same revision across visits.
const revision:Partial<Record<RoomId,number>>={poisk:6,crewlock:1,destiny:1,bishop:1,beam:1,logistics:1,rassvet:1,zarya:1,zvezda:1}
function file(id:RoomId,folder:string,suffix:string){
  const version=revision[id]
  return './interior/'+folder+'/'+id+suffix+(version?'?rev='+version:'')
}
export const cabinFile=(id:RoomId,folder:'rooms'|'detail')=>file(id,folder,'.glb')
export const lightFile=(id:RoomId,suffix:string)=>file(id,'light',suffix)
