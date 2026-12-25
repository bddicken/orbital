import type {Vector3} from 'three'
import {Hull} from '../flight/collision'
import type {Interior} from './interior'
import {modules,type Room,type RoomId} from './layout'

type CabinSource=Pick<Interior,'indexCabin'> & Partial<Pick<Interior,'cost'|'release'>>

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
  async require(id:RoomId){
    if(this.fixtures.has(id)){
      this.used.set(id,performance.now())
      return
    }
    const pending=this.tasks.get(id)
    if(pending)return pending
    const hull=new Hull()
    const task=this.source.indexCabin(id,hull).then(()=>{
      this.fixtures.set(id,hull)
      this.used.set(id,performance.now())
      this.size+=this.source.cost?.(id)??0
      this.retry.delete(id)
    })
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
  waiting(id:RoomId){
    const now=performance.now()
    if(now>this.lastWarning+2800){
      this.lastWarning=now
      this.notify(this.retry.has(id)?'Retrying cabin':'Loading '+modules[id].name.split(' ')[0])
    }
    this.prefetch(id,now)
  }
  update(room:Room,eye:Vector3,target:RoomId|undefined,now:number){
    // A chosen hatch takes priority over speculative work, including
    // when another adjacent lab is already being fetched.
    if(target)this.prefetch(target,now)
    if(now-this.touched>190){
      this.touched=now
      this.used.set(room.id,now)
      for(const {destination} of room.openings)if(this.fixtures.has(destination.id))this.used.set(destination.id,now)
      if(target)this.used.set(target,now)
      // A busy junction can temporarily exceed the budget. Never
      // recycle an immediate neighbour, the Cupola reflection surface
      // or a room being prepared for a crossing.
      if(this.size>this.capacity&&this.source.release){
        const old=[...this.used].filter(([id,last])=>id!=='cupola'&&now-last>2310&&this.fixtures.has(id))
        old.sort((a,b)=>a[1]-b[1])
        for(const [id] of old){
          const bytes=this.source.cost?.(id)??0
          if(!this.source.release(id))continue
          this.used.delete(id)
          this.fixtures.delete(id)
          this.size-=bytes
          if(this.size<=this.capacity)break
        }
      }
    }
    if(this.busy)return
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
