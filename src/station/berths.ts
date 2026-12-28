import {Matrix4,Vector3} from 'three'
import type {Room} from './layout'

// All four crew quarters occupy one ring of equipment bay 5. The origin
// of each is its aisle face, +Y points to the head and -Z into the rack.
export const quarterZ=-2.105
export const quarterWidth=1.146
export const bagX=.36,bagZ=-.698
export const aisleHalf=.762
export const hatchX=.025,hatchY=.044
export const leaves=[
  {x:hatchX-.295,width:.305,angle:2*Math.PI/3},
  {x:hatchX+.295,width:.285,angle:-Math.PI/2},
] as const
export type BerthName='Port'|'Starboard'|'Deck'|'Overhead'
export class Berth {
  transform:Matrix4
  inverse:Matrix4
  constructor(readonly name:BerthName,readonly out:Vector3,readonly up:Vector3){
    const normal=out.clone().negate()
    const origin=out.clone().multiplyScalar(aisleHalf)
    origin.z=quarterZ
    this.transform=new Matrix4().makeBasis(up.clone().cross(normal),up,normal).setPosition(origin)
    this.inverse=this.transform.clone().invert()
  }
  world(room:Room,x=hatchX,y=hatchY,z=0){
    return new Vector3(x,y,z).applyMatrix4(this.transform).applyMatrix4(room.transform)
  }
  local(room:Room,pos:Vector3){
    return room.local(pos).applyMatrix4(this.inverse)
  }
}
export const berths=[
  new Berth('Port',new Vector3(1,0,0),new Vector3(0,1,0)),
  new Berth('Starboard',new Vector3(-1,0,0),new Vector3(0,1,0)),
  new Berth('Deck',new Vector3(0,-1,0),new Vector3(1,0,0)),
  new Berth('Overhead',new Vector3(0,1,0),new Vector3(1,0,0)),
]

// The rear radiation blanket follows the pressure hull. The fixture
// colliders refine this envelope around the actual access doors and gear.
export function quarterDistance(local:Vector3,margin:number) {
  const x=Math.abs(local.x),y=Math.abs(local.y)
  return Math.max(Math.abs(local.z-quarterZ)-quarterWidth*.5+margin,
    Math.min(x,y)-.954+margin,Math.hypot(x,y)-2.006+margin)
}
export function occupied(room:Room,pos:Vector3){
  if(room.id!=='harmony')return
  const local=room.local(pos)
  if(Math.abs(local.z-quarterZ)>.58||Math.max(Math.abs(local.x),Math.abs(local.y))<aisleHalf-.002)return
  return berths.find(berth=>berth.out.dot(local)>.757&&Math.abs(berth.up.dot(local))<1.03)
}
