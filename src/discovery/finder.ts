import {Matrix4,Quaternion,Vector3} from 'three'
import {accessible,locate,modules,transitAt,type Room,type RoomId} from '../station/layout'
import type {Hull} from '../flight/collision'
import type {Profile} from '../flight/profile'
import {exhibits,type Exhibit,type Zone} from './catalog'

const p=new Vector3(),aim=new Vector3()
const slack=.03
const size=({min,max}:Zone)=>(max[0]-min[0])*(max[1]-min[1])*(max[2]-min[2])
const inRoom=new Map<RoomId,{exhibit:Exhibit;zone:Zone}[]>()
for(const exhibit of exhibits)for(const zone of exhibit.zones??[]){
  if(!inRoom.has(zone.room))inRoom.set(zone.room,[])
  inRoom.get(zone.room)!.push({exhibit,zone})
}
// Boxes can nest, like a camera on a rack. The smallest one wins.
for(const list of inRoom.values())list.sort((a,b)=>size(a.zone)-size(b.zone))

export const contains=({min,max}:Zone,local:Vector3,margin=slack)=>
  local.x>min[0]-margin&&local.x<max[0]+margin&&local.y>min[1]-margin&&local.y<max[1]+margin&&
  local.z>min[2]-margin&&local.z<max[2]+margin

/** The exhibit at a point on the equipment, in station coordinates. */
export function exhibitAt(room:Room,point:Vector3){
  p.copy(point).applyMatrix4(room.inverse)
  return inRoom.get(room.id)?.find(({zone})=>contains(zone,p))
}
export const exteriorExhibit=(component:string)=>exhibits.find(e=>e.parts?.test(component))
export const zonesIn=(room:RoomId)=>inRoom.get(room)??[]

const toward=({min,max,face=0}:Zone)=>face===2?((min[2]+max[2])/2>0?min[2]:max[2]):
  Math.abs(min[face])<Math.abs(max[face])?min[face]:max[face]

// A zone reaches out to the longest handle or cable. Draw the frame on the
// front of the equipment instead, measured once with a grid of rays.
const planes=new Map<Zone,number>()
export function front(zone:Zone,hull?:Hull){
  const known=planes.get(zone)
  if(known!==undefined)return known
  const {min,max,face=0}=zone,near=toward(zone)
  if(!hull)return near
  const room=modules[zone.room],a=(face+1)%3,b=(face+2)%3
  const far=near===min[face]?max[face]:min[face],sign=Math.sign(far-near)
  const depths:number[]=[],from=new Vector3()
  for(let i=0;i<7;i++)for(let j=0;j<7;j++){
    from.setComponent(face,near)
    from.setComponent(a,min[a]+(max[a]-min[a])*(i+.5)/7)
    from.setComponent(b,min[b]+(max[b]-min[b])*(j+.5)/7)
    from.applyMatrix4(room.transform)
    aim.setScalar(0).setComponent(face,sign).applyQuaternion(room.rotation)
    const hit=hull.raycast(from,aim,Math.abs(far-near),0)
    depths.push(hit?hit.distanceTo(from):Math.abs(far-near))
  }
  depths.sort((p,q)=>p-q)
  const plane=near+sign*depths[Math.floor(depths.length*.4)]
  planes.set(zone,plane)
  return plane
}

/** The visible face of a zone: its corners, in station coordinates. */
export function outline(room:Room,zone:Zone,out:Vector3[],hull?:Hull){
  const {min,max,face=0}=zone,plane=front(zone,hull)
  const a=(face+1)%3,b=(face+2)%3
  for(let i=0;i<4;i++){
    const corner=out[i]??=new Vector3()
    corner.setComponent(face,plane)
    corner.setComponent(a,i===0||i===3?min[a]:max[a])
    corner.setComponent(b,i<2?min[b]:max[b])
    corner.applyMatrix4(room.transform)
  }
  return out
}

export interface Vantage {eye:Vector3;attitude:Quaternion}
/** A clear place to float with the exhibit in the middle of the view.
 * Stay out of the way of a crewmate who is working there, and look past
 * them when there is an angle for it. */
export function vantage(exhibit:Exhibit,hull:Hull,zone=exhibit.zones![0],worker?:Profile):Vantage|undefined{
  const room=modules[zone.room],{min,max,face=0}=zone
  const center=new Vector3(...min).add(p.fromArray(max)).multiplyScalar(.5)
  const eye=new Vector3(),target=new Vector3()
  const near=front(zone,hull)
  const outward=face===2?-Math.sign(center.z||1):-Math.sign(center.getComponent(face)||1)
  const a=(face+1)%3,b=(face+2)%3
  let fallback:Vantage|undefined,obscured:Vantage|undefined
  // Someone at the desk takes up the middle. Look in from further aside.
  for(const spread of worker?[0,.28,-.28,.55,-.55,.8,-.8,1.05,-1.05]:[0,.28,-.28,.55,-.55])for(const distance of [1.15,.95,.78,1.4,1.75,.62,.48]){
    eye.copy(center)
    eye.setComponent(face,near+outward*distance)
    // Stay toward the middle of the aisle. The view is still square on.
    for(const k of [0,1])if(k!==face)eye.setComponent(k,center.getComponent(k)*.55)
    eye.setComponent(face===2?a:2,eye.getComponent(face===2?a:2)+spread)
    for(const shift of [0,.2,-.2,.34,-.34]){
      target.copy(center)
      target.setComponent(face,near)
      target.setComponent(b===2?a:b,target.getComponent(b===2?a:b)+shift*(max[b===2?a:b]-min[b===2?a:b]))
      const from=room.world(eye.x,eye.y,eye.z),to=room.world(target.x,target.y,target.z)
      if(!accessible(from)||transitAt(from)||locate(from).id!==room.id)break
      if(hull.near(from,.23)||worker&&worker.gap(from)<.36)break
      aim.subVectors(to,from).normalize()
      const contact=hull.contact(from,aim,5)
      if(!contact)continue
      if(exhibitAt(room,contact.point)?.exhibit!==exhibit)continue
      const reach=contact.point.distanceTo(from)
      const view={eye:from,attitude:new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(from,to,
        Math.abs(aim.dot(room.up))>.93?room.axis:room.up))}
      if(worker?.intersects(from,contact.point,.02))obscured??=view
      else if(reach>.42)return view
      else fallback??=view
    }
  }
  return fallback??obscured
}

/** A clear view of a small object, from the front if there is one. */
export function facing(room:Room,at:Vector3,front:Vector3,radius:number,hull:Hull):Vantage|undefined{
  let best:Vantage|undefined,score=-Infinity
  const from=new Vector3(),side=new Vector3(),lens=new Matrix4()
  for(let i=0;i<360;i++){
    const z=1-2*(i+.5)/360,r=Math.sqrt(1-z*z),a=i*2.39996
    const distance=Math.max(.5,radius*2.1)+.22*(i%3)
    side.set(r*Math.cos(a),r*Math.sin(a),z)
    // Compare first. The rays are the expensive part.
    const value=side.dot(front)-.12*(i%3)
    if(value<=score)continue
    from.copy(at).addScaledVector(side,distance)
    if(!accessible(from)||transitAt(from)||hull.near(from,.21))continue
    if(hull.raycast(from,aim.copy(side).negate(),Math.max(.05,distance-radius)))continue
    score=value
    const up=Math.abs(side.dot(room.up))>.93?room.axis:room.up
    best={eye:from.clone(),attitude:new Quaternion().setFromRotationMatrix(lens.lookAt(from,at,up))}
  }
  return best
}
