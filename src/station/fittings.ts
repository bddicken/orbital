import {Box3,Mesh,type BufferGeometry,type Group,type Material,type Object3D,type Vector3} from 'three'
import {cabinModel} from '../render/cabin-model'
import {geometryBuffers,releaseBuffers,retireGeometry} from '../render/cabin-buffers'
import {modules,type RoomId} from './layout'
import {lightSurfaces} from './compartment-light'
import {assembleCabin} from './cabin-stream'
import {cabinSections,type SectionView} from '../render/cabin-sections'
import type {Mechanism} from './mechanisms'
import type {Quality} from '../simulation'

export type Finish=(key:string,room?:RoomId,geometry?:BufferGeometry)=>Material

interface Bay {model:Object3D; bounds:Box3}
interface Package {
  parent:Group
  covers:Mechanism[]
  view?:SectionView
  root?:Group
  bays:Bay[]
  last:number
  retry:number
  requested?:Promise<void>
  used:number
}
const sizes=(q:Quality,limited:boolean)=>{
  const mb=limited?46:136
  if(q==='fast')return 0
  return (q==='ultra'?mb*1.65:mb)*1024*1024
}
// How far from the eye a bay of fittings is drawn. The distance used to
// shrink with the automatic resolution, and racks in plain view vanished
// and came back as the size of the picture changed. Showing a whole lab
// instead of the nearest 4.3 m costs a twentieth more triangles and no
// measurable GPU time, so a desktop draws every bay of the room it is in.
const reach=(q:Quality,limited:boolean)=>
  q==='fast'?0:q==='ultra'?14:limited?(q==='high'?6.4:2.13):q==='high'?12:10
// Rooms with a file of fittings. Their download starts beside the room's.
export const fitted:ReadonlySet<RoomId>=new Set<RoomId>(['bishop','columbus','cupola','destiny','harmony','kibo',
  'leonardo','logistics','nauka','poisk','quest','rassvet','tranquility','unity','zarya','zvezda'])
const file=(id:RoomId)=>'./interior/detail/'+id+'.glb'
// A room is requested before its fittings can be registered, on the first
// visit before this class exists. Keep the early download here.
const early=new Map<RoomId,{scene:Promise<Group|undefined>;at:number}>()
/** Begin downloading a room's fittings at the same time as the room. */
export function expectFittings(id:RoomId){
  if(!fitted.has(id)||early.has(id))return
  early.set(id,{scene:cabinModel(file(id)).catch(()=>undefined),at:performance.now()})
}
function discard(id:RoomId){
  const pending=early.get(id)
  early.delete(id)
  void pending?.scene.then(scene=>{if(scene)releaseBuffers(geometryBuffers(scene))})
}
async function model(id:RoomId){
  const pending=early.get(id)
  early.delete(id)
  return await pending?.scene??cabinModel(file(id))
}

// The low-detail physical silhouettes, collision and flight displays are
// always in the module mesh. Small parts stream independently of movement,
// with one request at a time and a bounded cache of decoded geometry.
export class CabinFittings {
  private rooms=new Map<RoomId,Package>()
  private memory=0
  private requests=0
  private limit=0
  private radius=0
  private now=0
  private point?:Vector3
  constructor(private material:Finish,private limited:boolean,private prepare?:(group:Group,id:RoomId)=>Promise<void>,
    private installed?:(id:RoomId)=>void,private ready?:(id:RoomId)=>boolean){}
  register(id:RoomId,parent:Group,covers:Mechanism[]=[],view?:SectionView){
    this.rooms.set(id,{parent,covers,view,bays:[],last:0,retry:0,used:0})
  }
  get bytes(){return this.memory}
  get loaded(){return [...this.rooms.values()].filter(r=>r.root).length}
  get active(){return this.requests}
  /** True where a room's fittings are in memory or on their way. */
  furnished(id:RoomId){
    const entry=this.rooms.get(id)
    return !!(entry?.root||entry?.requested)
  }
  /** A neighbouring room is being fetched. Fetch its fittings beside it. */
  expect(id:RoomId){
    if(this.memory<this.limit&&!this.limited&&!this.furnished(id))expectFittings(id)
  }
  /** True while fittings that will be drawn are still to come, where the
   * first appearance of the room beyond a hatch can wait for them. */
  awaited(id:RoomId){
    const entry=this.rooms.get(id)
    return !!entry&&!entry.root&&this.memory<this.limit&&!this.limited&&entry.retry<=this.now
  }
  release(id:RoomId){
    const entry=this.rooms.get(id)
    if(!entry)return
    entry.last=-Infinity
    this.dispose(entry)
  }
  private dispose(entry:Package){
    if(!entry.root)return
    entry.root.removeFromParent()
    entry.root.traverse(o=>{if(o instanceof Mesh&&!Array.isArray(o.material))retireGeometry(o.geometry)})
    releaseBuffers(geometryBuffers(entry.root))
    this.memory-=entry.used
    entry.used=0
    entry.root=undefined
    entry.bays=[]
  }
  /** Resolve when the fittings of a room that is about to be shown are
   * ready to draw, so that an arrival opens on the furnished room. */
  async require(id:RoomId,quality:Quality,now:number){
    const entry=this.rooms.get(id)
    this.limit=sizes(quality,this.limited)
    this.radius=reach(quality,this.limited)
    if(!entry||!this.limit){
      discard(id)
      return
    }
    this.now=now
    entry.last=now+1
    if(!entry.root&&entry.retry<=now)await (entry.requested??=this.fetch(id,entry))
  }
  private async fetch(id:RoomId,entry:Package){
    this.requests++
    try{
      const scene=await model(id)
      await assembleCabin(lightSurfaces(scene,entry.covers))
      scene.traverse(o=>{
        if(!(o instanceof Mesh))return
        const key=o.material.name
        o.material=this.material(key,id,o.geometry)
        o.castShadow=!this.limited&&key!=='print'&&key!=='lamp'
        o.receiveShadow=!this.limited
      })
      cabinSections(scene,entry.view)
      await this.prepare?.(scene,id)
      entry.root=scene
      for(const buffer of geometryBuffers(scene))entry.used+=buffer.byteLength
      this.memory+=entry.used
      if(!this.limit||this.now-entry.last>11000){
        this.dispose(entry)
        return
      }
      entry.parent.add(scene)
      scene.updateWorldMatrix(true,true)
      for(const node of scene.children){
        entry.bays.push({model:node,bounds:new Box3().setFromObject(node)})
      }
      // Before the first frame in a room there is no eye to measure from.
      if(this.point)this.cull(entry)
      this.installed?.(id)
    }catch(error){
      if(entry.root)this.dispose(entry)
      entry.retry=performance.now()+30000
      console.warn('Cabin detail unavailable for '+id,error)
    }finally{
      entry.requested=undefined
      this.requests--
    }
  }
  private cull(entry:Package){
    if(!entry.root)return
    entry.root.visible=this.radius>0
    for(const {model,bounds} of entry.bays){
      model.visible=bounds.distanceToPoint(this.point!)<this.radius+(model.visible?.27:0)
    }
  }
  /** `calm` is false while the view moves. Preparing a room's fittings
   * links programs and sends buffers, and each of those can hold a frame. */
  update(id:RoomId,position:Vector3,now:number,quality:Quality,calm=true){
    this.point=position
    this.now=now
    this.limit=sizes(quality,this.limited)
    this.radius=reach(quality,this.limited)
    // A download begun for a room that was never entered.
    for(const [other,{at}] of early)if(other!==id&&now-at>30000)discard(other)
    let next:RoomId|undefined
    let priority=Infinity
    for(const [key,entry] of this.rooms){
      if(!this.limit){
        this.dispose(entry)
        continue
      }
      // Give the full room its first draw before competing for the same
      // GPU queue with close-up hardware.
      if(this.ready&&!this.ready(key))continue
      const hidden=!entry.parent.visible&&id!==key
      // A room on the other side of an open hatch is furnished before the
      // eye turns to it or crosses, one request at a time and after
      // anything in view, within the same memory budget. That work is for
      // a view at rest: a flight through a node would otherwise prepare
      // four rooms nobody is looking at, and drop frames for each. A
      // phone keeps to what it can see.
      const adjacent=entry.parent.parent&&modules[id].openings.some(h=>h.destination.id===key)
      if(hidden&&(this.limited||!adjacent||!calm&&!entry.root))continue
      const distance=Math.max(0,modules[key].distance(position))
      const cost=key===id?-1:distance
      const rank=hidden?cost+this.radius+1:cost
      if(entry.root){
        if(!hidden)this.cull(entry)
        if(cost<this.radius||adjacent&&!this.limited)entry.last=now+(key===id?1:0)
      }else if(!this.requests&&entry.retry<=now&&(cost<this.radius+.64||adjacent&&!this.limited)&&rank<priority){
        next=key
        priority=rank
      }
    }
    if(this.memory>this.limit){
      // Never evict the current room or alternate the same two
      // neighbouring rooms while looking through an open hatch.
      const cold=[...this.rooms.values()].filter(r=>r.root&&now-r.last>1500)
      cold.sort((a,b)=>a.last-b.last)
      for(const entry of cold){
        this.dispose(entry)
        if(this.memory<=this.limit)break
      }
    }
    if(next&&(next===id||this.memory<this.limit)){
      const entry=this.rooms.get(next)!
      entry.last=now
      entry.requested=this.fetch(next,entry)
    }
  }
}
