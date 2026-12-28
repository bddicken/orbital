import {Box3,Mesh,type BufferGeometry,type Group,type Material,type Object3D,type Vector3} from 'three'
import {cabinFile} from './cabin-assets'
import {cabinModel} from '../render/cabin-model'
import {geometryBuffers,releaseBuffers,retireGeometry} from '../render/cabin-buffers'
import {modules,type RoomId} from './layout'
import {lightSurfaces} from './compartment-light'
import {assembleCabin} from './cabin-stream'
import {cabinSections,type SectionView} from '../render/cabin-sections'
import {markFitting} from '../render/cabin-depth'
import {cabinLevels,type CabinLevels} from '../render/cabin-levels'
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
const margin=.64
// A phone can see the room through an open hatch well before it starts
// drawing the fittings. Use the same margin as the in-flight streamer.
export function fittingsInRange(id:RoomId,eye:Vector3,quality:Quality,limited:boolean){
  return quality!=='fast'&&(!limited||modules[id].distance(eye)<reach(quality,limited)+margin)
}
// Rooms with a file of fittings. Their download starts beside the room's.
export const fitted:ReadonlySet<RoomId>=new Set<RoomId>(['beam','bishop','columbus','crewlock','cupola','destiny','harmony','kibo',
  'leonardo','logistics','nauka','poisk','prichal','quest','rassvet','tranquility','unity','zarya','zvezda'])
const file=(id:RoomId)=>cabinFile(id,'detail')
interface Transfer {encodedBodySize:number;responseStart:number;responseEnd:number}
const transfers=():Transfer[]=>typeof performance!=='undefined'&&performance.getEntriesByType?
  performance.getEntriesByType('resource') as unknown as Transfer[]:[]
/** Only speculate on neighbouring fittings when the larger files of this
 * visit have arrived at eight megabytes a second or more, or from cache.
 * A requested arrival needs both files regardless of connection speed. */
export function swiftLink(entries:Iterable<Transfer>=transfers()){
  const rates:number[]=[]
  for(const {encodedBodySize:size,responseStart:from,responseEnd:to} of entries)
    if(size>=1048576&&to>from)rates.push(size/(to-from))
  const recent=rates.slice(-7).sort((a,b)=>a-b)
  return !recent.length||recent[recent.length>>1]>=8388.608
}
// A room is requested before its fittings can be registered, on the first
// visit before this class exists. Keep the early download here.
const early=new Map<RoomId,{scene:Promise<Group|undefined>;levels:Promise<CabinLevels|undefined>;at:number}>()
/** Begin downloading a room's fittings at the same time as the room. */
export function expectFittings(id:RoomId,arrival=false){
  if(!fitted.has(id)||early.has(id)||!arrival&&!swiftLink())return
  early.set(id,{scene:cabinModel(file(id)).catch(()=>undefined),levels:cabinLevels(file(id)),at:performance.now()})
}
function discard(id:RoomId){
  const pending=early.get(id)
  early.delete(id)
  void pending?.scene.then(scene=>{if(scene)releaseBuffers(geometryBuffers(scene))})
}
async function model(id:RoomId){
  const pending=early.get(id)
  early.delete(id)
  const levels=pending?.levels??cabinLevels(file(id))
  const scene=await pending?.scene??await cabinModel(file(id))
  return {scene,levels:await levels}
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
    private installed?:(id:RoomId)=>void,private ready?:(id:RoomId)=>boolean,private canLoad=()=>true){}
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
  setQuality(quality:Quality){
    this.limit=sizes(quality,this.limited)
    this.radius=reach(quality,this.limited)
  }
  /** A neighbouring room is being fetched. Fetch its fittings beside it. */
  expect(id:RoomId){
    if(this.canLoad()&&this.memory<this.limit&&!this.limited&&!this.furnished(id))expectFittings(id)
  }
  /** True while fittings that will be drawn are still to come, where the
   * first appearance of the room beyond a hatch can wait for them. On a
   * slow connection they are seconds away, and the room is not held. */
  awaited(id:RoomId){
    const entry=this.rooms.get(id)
    return !!entry&&!entry.root&&this.canLoad()&&this.memory<this.limit&&!this.limited&&entry.retry<=this.now&&this.swift(this.now)
  }
  private held=new Set<RoomId>()
  /** A room in view that is kept back until its fittings arrive. It is
   * not drawn, and is still asked for as one that is seen. */
  hold(id:RoomId,on:boolean){
    if(on)this.held.add(id)
    else this.held.delete(id)
  }
  release(id:RoomId){
    const entry=this.rooms.get(id)
    if(!entry)return
    entry.last=-Infinity
    this.dispose(entry)
  }
  private link={swift:true,until:-Infinity}
  private swift(now:number){
    if(now>this.link.until)this.link={swift:swiftLink(),until:now+2000}
    return this.link.swift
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
    this.setQuality(quality)
    if(!entry||!this.limit||!this.canLoad()){
      discard(id)
      return
    }
    this.now=now
    if(!entry.root&&entry.retry<=now){
      // A chosen destination can outlive the speculative download
      // timeout, especially while a second visible room is assembling.
      // An explicit release still wins by setting last to -Infinity.
      entry.last=Infinity
      await (entry.requested??=this.fetch(id,entry))
      if(entry.last===-Infinity)return
    }
    entry.last=this.now+1
  }
  private async fetch(id:RoomId,entry:Package){
    this.requests++
    try{
      const {scene,levels}=await model(id)
      await assembleCabin(lightSurfaces(scene,entry.covers))
      scene.traverse(o=>{
        if(!(o instanceof Mesh))return
        const key=o.material.name
        markFitting(o.geometry)
        o.material=this.material(key,id,o.geometry)
        o.castShadow=!this.limited&&key!=='print'&&key!=='lamp'
        o.receiveShadow=!this.limited
      })
      cabinSections(scene,entry.view,levels)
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
    this.setQuality(quality)
    // A download begun for a room that was never entered.
    for(const [other,{at}] of early)if(other!==id&&now-at>30000)discard(other)
    let next:RoomId|undefined
    let priority=Infinity
    // A slow connection asks for the fittings of another room in view
    // from as close as it always did. Asked from across a lab, they
    // would share the connection with the rooms still being fetched.
    const near=this.swift(now)?this.radius:Math.min(this.radius,4.3)
    for(const [key,entry] of this.rooms){
      if(!this.limit){
        this.dispose(entry)
        continue
      }
      // Give the full room its first draw before competing for the same
      // GPU queue with close-up hardware.
      if(this.ready&&!this.ready(key))continue
      const hidden=!entry.parent.visible&&id!==key&&!this.held.has(key)
      // A room on the other side of an open hatch is furnished before the
      // eye turns to it or crosses, one request at a time and after
      // anything in view, within the same memory budget. That work is for
      // a view at rest: a flight through a node would otherwise prepare
      // four rooms nobody is looking at, and drop frames for each. A
      // phone keeps to what it can see, and a slow connection is left
      // to the rooms themselves.
      const adjacent=entry.parent.parent&&modules[id].openings.some(h=>h.destination.id===key)
      if(hidden&&(this.limited||!adjacent||!entry.root&&!(calm&&this.swift(now))))continue
      const distance=Math.max(0,modules[key].distance(position))
      const cost=key===id?-1:distance
      const rank=hidden?cost+this.radius+1:cost
      if(entry.root){
        if(!hidden)this.cull(entry)
        if(cost<this.radius||adjacent&&!this.limited)entry.last=now+(key===id?1:0)
      }else if(!this.requests&&entry.retry<=now&&(cost<near+margin||adjacent&&!this.limited)&&rank<priority){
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
    if(next&&this.canLoad()&&(next===id||this.memory<this.limit)){
      const entry=this.rooms.get(next)!
      entry.last=now
      entry.requested=this.fetch(next,entry)
    }
  }
}
