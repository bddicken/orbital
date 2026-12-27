import {Vector3} from 'three'
import {Hull} from '../flight/collision'
import type {Interior} from './interior'
import {modules,transitAt,type Room,type RoomId} from './layout'

type CabinSource=Pick<Interior,'indexCabin'> & Partial<Pick<Interior,'cost'|'release'|'crossing'>>

export const yieldToView=()=>new Promise<void>(resolve=>setTimeout(resolve,0))

// A streamed room can include hundreds of mechanisms, light fields and
// instrument scenes. Let input and animation run between small batches.
export async function assembleCabin(steps:Iterable<void>){
  let start=performance.now()
  for(const _ of steps){
    if(performance.now()-start<4)continue
    await yieldToView()
    start=performance.now()
  }
}

// On the compact preset the distant shells already show the rooms beyond
// a far hatch. Keep real collision geometry near the pilot and ahead of
// their motion. A guided transfer bypasses this limit even across a long lab.
export function nearHatch(hatch:Vector3,eye:Vector3){
  return eye.distanceToSquared(hatch)<=2.4**2
}
// At a junction several side labs can all be within 2.4 m. Pick one
// door *before* consulting the cache, or finishing the first download
// will immediately start the next one. Ignore small corrections and
// movement parallel to the door, but always prepare the hatch itself.
const course=new Vector3(),toDoor=new Vector3()
function approaching(room:Room,eye:Vector3,ahead:Vector3){
  course.subVectors(ahead,eye)
  const minimum=Math.max(.15,course.length()*.65)
  let best=Infinity,next:RoomId|undefined
  for(const {center,normal,destination,connection} of room.openings){
    const distance=toDoor.subVectors(center,eye).lengthSq()
    if(distance>.7**2){
      const outward=course.dot(normal)
      if(outward<minimum||!nearHatch(center,ahead)&&!nearHatch(center,eye))continue
      // Sliding along a bulkhead can point the remaining velocity at a
      // wall beside the hatch. Check where the course meets its plane.
      const t=toDoor.dot(normal)/outward
      if(t<0||toDoor.addScaledVector(course,-t).lengthSq()>(connection.radius+.4)**2)continue
    }
    if(distance<best){best=distance;next=destination.id}
  }
  return next
}

// Publish a hull only when the last triangle of the cabin is indexed.
// A direct trip, a glide and a background prefetch share the same job.
export class CabinStream {
  private tasks=new Map<RoomId,Promise<void>>()
  private retry=new Map<RoomId,number>()
  private lastWarning=-Infinity
  private busy=0
  private used=new Map<RoomId,number>()
  private touched=-Infinity
  private size=0
  constructor(private source:CabinSource,private fixtures:Map<RoomId,Hull>,
    private notify:(message:string)=>void=()=>{},private capacity=105*1048576){}
  get bytes(){return this.size}
  get active(){return this.tasks.size}
  private publish(id:RoomId,hull:Hull){
    this.used.set(id,performance.now())
    if(this.fixtures.get(id)===hull)return
    this.fixtures.set(id,hull)
    this.size+=this.source.cost?.(id)??0
    this.retry.delete(id)
  }
  async require(id:RoomId){
    // Map selections and airlock sequences wait for the final lighting
    // even if a crossing has already made the collision model available.
    const pending=this.tasks.get(id)
    if(pending)return pending
    if(this.fixtures.has(id)){
      this.used.set(id,performance.now())
      return
    }
    const hull=new Hull()
    const task=this.source.indexCabin(id,hull).then(()=>this.publish(id,hull))
    this.tasks.set(id,task)
    try{await task}
    finally{this.tasks.delete(id)}
  }
  private prefetch(id:RoomId,now:number){
    if(this.fixtures.has(id)||this.tasks.has(id)||now<(this.retry.get(id)??0))return
    this.busy++
    void this.require(id).catch(error=>{
      this.retry.set(id,performance.now()+4500)
      console.warn('Neighbouring cabin unavailable',id,error)
    }).finally(()=>this.busy--)
  }
  private approach(id:RoomId){
    if(this.fixtures.has(id))return true
    const hull=this.source.crossing?.(id)
    if(!hull)return false
    this.publish(id,hull)
    return true
  }
  waiting(id:RoomId){
    if(this.approach(id))return
    const now=performance.now()
    if(now>this.lastWarning+2800){
      this.lastWarning=now
      this.notify(this.retry.has(id)?'Retrying cabin':'Loading '+modules[id].name.split(' ')[0])
    }
    this.prefetch(id,now)
  }
  update(room:Room,eye:Vector3,target:RoomId|undefined,now:number,ahead?:Vector3){
    // A chosen hatch takes priority over speculative work, including
    // when another adjacent lab is already being fetched.
    if(target&&!this.approach(target))this.prefetch(target,now)
    const crossing=ahead&&transitAt(eye)
    const nextRoom=target??(ahead&&!crossing?approaching(room,eye,ahead):undefined)
    if(now-this.touched>190){
      this.touched=now
      this.used.set(room.id,now)
      for(const {destination,center,connection} of room.openings)
        if((!ahead||connection===crossing||nearHatch(center,eye))&&this.fixtures.has(destination.id))
          this.used.set(destination.id,now)
      if(nextRoom)this.used.set(nextRoom,now)
      // A busy junction can temporarily exceed the budget. Protect
      // nearby rooms, the Cupola reflection surface and any room being
      // prepared for a crossing.
      if(this.size>this.capacity&&this.source.release){
        const grace=ahead?800:2310
        const old=[...this.used].filter(([id,last])=>id!=='cupola'&&now-last>grace&&!this.tasks.has(id)&&this.fixtures.has(id))
        old.sort((a,b)=>a[1]-b[1])
        for(const [id] of old){
          const bytes=this.source.cost?.(id)??0
          if(!this.source.release(id))continue
          this.used.delete(id)
          this.fixtures.get(id)?.release()
          this.fixtures.delete(id)
          this.size-=bytes
          if(this.size<=this.capacity)break
        }
      }
    }
    if(this.busy)return
    if(ahead){
      if(nextRoom)this.prefetch(nextRoom,now)
      return
    }
    let best=Infinity,next:RoomId|undefined
    for(const {destination,center} of room.openings){
      const id=destination.id
      if(this.fixtures.has(id)||this.tasks.has(id)||now<(this.retry.get(id)??0))continue
      const distance=center.distanceToSquared(eye)
      if(distance<best){next=id;best=distance}
    }
    if(next)this.prefetch(next,now)
  }
}
