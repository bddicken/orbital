import {Vector3} from 'three'
import {accessible,passages,transitAt} from '../station/layout'
import type {Profile} from './profile'
import type {Pilot} from './pilot'
import type {Hull,Contact} from './collision'

const sample=new Vector3(),q=new Vector3(),zero=new Vector3(),axis=new Vector3()
const through=new Vector3(),radial=new Vector3()

/** Collision queries shared by the trailing camera and the flight pose.
 * Include the module behind the player. The feet and the lens can both
 * still be there after the eyes have passed the next pressure seal.
 */
export class FlightSpace {
  private cabin=true
  private surfaces:Hull[]=[]
  private crew:Profile[]=[]
  private include(hull?:Hull){
    if(hull&&!this.surfaces.includes(hull))this.surfaces.push(hull)
  }

  update(pilot:Pilot){
    this.cabin=pilot.inside
    this.surfaces.length=0
    this.crew.length=0
    if(!this.cabin){this.include(pilot.hull);return}
    for(const {profile} of pilot.crew.values()){
      if(pilot.position.distanceToSquared(profile.center)<5.7**2)this.crew.push(profile)
    }
    const room=pilot.room
    this.include(pilot.fixtures.get(room.id))
    const crossing=transitAt(pilot.position)
    for(const door of room.openings){
      if(crossing===door.connection||door.center.distanceToSquared(pilot.position)<3.6**2){
        this.include(pilot.fixtures.get(door.destination.id))
      }
    }
  }

  cast(origin:Vector3,direction:Vector3,max:number){
    let hit:Contact|undefined
    for(const hull of this.surfaces){
      const piece=hull.contact(origin,direction,max,.002)
      if(piece){
        hit=piece
        max=origin.distanceTo(piece.point)
      }
    }
    return hit
  }

  free(start:Vector3,end:Vector3,radius:number){
    for(const person of this.crew)if(person.intersects(start,end,radius))return false
    if(this.cabin){
      const count=Math.ceil(start.distanceTo(end)/.112)
      for(let i=1;i<=count;i++){
        if(!accessible(sample.lerpVectors(start,end,i/count),radius))return false
      }
    }
    for(const hull of this.surfaces){
      if(hull.obstruction(start,end,radius))return false
    }
    return true
  }

  /** Fraction of a boom that can be deployed, including lens clearance.
   * A ray down the centre alone can miss a cable in a corner of the image. */
  limit(start:Vector3,end:Vector3,radius:number,iterations=6){
    if(this.free(start,end,radius))return 1
    let lo=0,hi=1
    for(let i=0;i<iterations;i++){
      const mid=(lo+hi)*.5
      if(this.free(start,q.lerpVectors(start,end,mid),radius))lo=mid
      else hi=mid
    }
    return lo
  }

  /** Slide into the aperture when the camera has come to rest on the
   * flat rim of a pressure door. At this point a straight pull towards
   * the eyes can be almost normal to the wall and give no progress. */
  center(start:Vector3,eye:Vector3,end:Vector3,step:number){
    for(const {a,b,length,direction,radius} of passages){
      const from=sample.subVectors(start,a).dot(direction)
      if(from<-.62||from>length+.62)continue
      const to=q.subVectors(eye,a).dot(direction)
      if(Math.abs(to-from)<.73)continue
      through.lerpVectors(a,b,Math.max(0,Math.min(1,from/length)))
      radial.subVectors(through,start)
      radial.addScaledVector(direction,-radial.dot(direction))
      if(radial.lengthSq()>(radius+.209)**2||radial.lengthSq()<.082**2)continue
      end.copy(start).add(radial.clampLength(0,step))
      return true
    }
    return false
  }

  /** Reject an end point on the far side of a rack, then move it out of
   * contact with nearby surfaces in the plane of the rack. */
  push(start:Vector3,end:Vector3,radius:number,eye?:Vector3){
    const d=axis.subVectors(end,start).length()
    if(d<1e-5)return
    axis.divideScalar(d)
    const hit=this.cast(start,axis,d)
    if(hit)end.copy(hit.point).addScaledVector(hit.normal,radius)
    for(const person of this.crew)person.repel(end,radius)
    zero.setScalar(0)
    for(const hull of this.surfaces)hull.resolve(end,zero,radius)
    if(this.cabin&&!accessible(end,radius)){
      // A change in aspect ratio can enlarge the required clearance
      // while the old lens rests at a seal. Never bisect from a position
      // that is already out of bounds or the lens cannot move again.
      const base=eye&&!accessible(start,radius)?eye:start
      let lo=0,hi=1
      for(let i=0;i<8;i++){
        const mid=(lo+hi)*.5
        if(accessible(sample.lerpVectors(base,end,mid),radius))lo=mid
        else hi=mid
      }
      end.lerp(base,1-lo)
    }
  }
}

