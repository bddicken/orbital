import {Matrix4,Quaternion,Vector3} from 'three'
import type {Room,XYZ} from '../station/layout'

export type Specialist='mina'|'rae'|'lev'
export interface WorkSite {
  person:Specialist
  frame:number[]
  contacts:Record<string,XYZ>
}

/** The panel owns the coordinates. Local +Z leaves the panel toward
 * the aisle, +X is the operator's right and +Y points to the ceiling. */
export class CrewStation {
  readonly transform=new Matrix4()
  readonly rotation=new Quaternion()
  readonly contacts:Record<string,Vector3>={}
  readonly person:Specialist
  constructor(readonly room:Room,site:WorkSite){
    this.person=site.person
    this.transform.fromArray(site.frame).premultiply(room.transform)
    this.rotation.setFromRotationMatrix(this.transform)
    for(const [name,at] of Object.entries(site.contacts))this.contacts[name]=new Vector3(...at)
  }
  world(p:Vector3,out:Vector3){
    return out.copy(p).applyMatrix4(this.transform)
  }
}
