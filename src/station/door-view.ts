import {Box3,Frustum,type Sphere,Vector3} from 'three'
import {aftRing,findPath,modules,transferRing,type Passage,type Room,type RoomId} from './layout'

type Axis='x'|'y'|'z'

export const padding=.045
// PMA-1 has a wide US opening and a smaller circular docking port.
// The walking radius of the entire passage is that of the narrow end.
export function hatchRadius(p:Passage,at:Vector3){
  return p.to.id==='zarya'&&at===p.a?.64:p.radius
}

// Project the entire interval onto a plane between the eye and the
// box. Return its minimum distance from the centre of the opening.
// For an off-axis box the two extrema can lie at different depths.
function gap(a:number,b:number,origin:number,center:number,near:number,far:number){
  const left=a-origin,right=b-origin,offset=center-origin
  return Math.max(0,left*(left>0?far:near)-offset,offset-right*(right>0?near:far))
}

class Rim {
  private depth:Axis
  private x:Axis
  private y:Axis
  private flat:number
  private corner2:number
  constructor(private center:Vector3,normal:Vector3,radius:number,round=true){
    // All passage axes are parallel to station axes. Leave clearance
    // outside both the round bores and the rounded-square US hatches.
    const [depth,x,y]:Axis[]=Math.abs(normal.x)>.99?['x','y','z']:
      Math.abs(normal.y)>.99?['y','x','z']:['z','x','y']
    this.depth=depth
    this.x=x
    this.y=y
    this.flat=round?0:radius-.17
    this.corner2=(radius+padding-this.flat)**2
  }

  hides(eye:Vector3,{min,max}:Box3){
    const {center,depth,x,y}=this
    const s=center[depth]-eye[depth]
    // A near seal or standoff can project into the room. Only cull
    // hardware wholly beyond this rim, outside both collars' lips.
    const d=Math.abs(s)
    if(d<.085)return false
    const a=s>0?min[depth]-eye[depth]:eye[depth]-max[depth]
    if(a<d+.15)return false
    const b=s>0?max[depth]-eye[depth]:eye[depth]-min[depth]
    const near=d/a,far=d/b
    const dx=Math.max(0,gap(min[x],max[x],eye[x],center[x],near,far)-this.flat)
    const dy=Math.max(0,gap(min[y],max[y],eye[y],center[y],near,far)-this.flat)
    return dx*dx+dy*dy>this.corner2
  }
}

// The rectangular scissor bounds the first opening on screen. A rack
// farther along the corridor must also be visible through each of the
// intervening rims. Test section boxes in the station frame, independent
// of camera roll and aspect. Only the main camera gets this extra test.
const bounds=new Box3()
class RoomView extends Frustum {
  readonly rims:Rim[]=[]
  private eye!:Vector3
  constructor(from:Room,id:RoomId){
    super()
    for(const {connection} of findPath(from.id,id)){
      const {a,b,direction,radius,round}=connection
      const wide=hatchRadius(connection,a)
      this.rims.push(new Rim(a,direction,wide,wide===radius&&round),new Rim(b,direction,radius,round))
    }
    // These internal rings divide only their own module. A lateral
    // branch (e.g. Nauka) can extend across the plane of a ring without
    // passing through it.
    if(id==='zarya'||id==='zvezda'){
      const room=modules[id]
      this.rims.push(new Rim(room.world(0,0,transferRing(room)),room.axis,.48))
      if(id==='zvezda')this.rims.push(new Rim(room.world(0,0,aftRing),room.axis,.48))
    }
  }
  view(eye:Vector3,source:Frustum){
    if(!this.rims.length)return source
    this.planes=source.planes
    this.eye=eye
    return this
  }
  private passes(box:Box3){
    for(const rim of this.rims)if(rim.hides(this.eye,box))return false
    return true
  }
  override intersectsBox(box:Box3){
    return super.intersectsBox(box)&&this.passes(box)
  }
  override intersectsSphere(sphere:Sphere){
    return super.intersectsSphere(sphere)&&this.passes(sphere.getBoundingBox(bounds))
  }
}

export class DoorViews {
  private room?:Room
  private atLip=false
  private delta=new Vector3()
  private views=new Map<RoomId,RoomView>()
  needed(id:RoomId){
    return id!==this.room?.id||id==='zarya'||id==='zvezda'
  }
  set(room:Room,eye:Vector3){
    // Within the thickness of a collar the eye can be beside, or
    // even behind, its curved front. Keep the original sightline.
    this.atLip=room.kind==='dome'&&room.distance(eye,.12)>0
    for(const {center,normal,connection} of room.openings){
      const offset=this.delta.subVectors(eye,center)
      const depth=offset.dot(normal)
      if(Math.abs(depth)<.187&&offset.lengthSq()-depth*depth>(connection.radius-.034)**2){
        this.atLip=true
        break
      }
    }
    if(this.room!==room){
      this.room=room
      this.views.clear()
    }
  }
  view(id:RoomId,eye:Vector3,source:Frustum){
    if(this.atLip||!this.room)return source
    let view=this.views.get(id)
    if(!view){
      view=new RoomView(this.room,id)
      this.views.set(id,view)
    }
    return view.view(eye,source)
  }
}
