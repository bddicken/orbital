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
  private async fetch(id:RoomId,entry:Package){
    this.requests++
    try{
      const scene=await cabinModel('./interior/detail/'+id+'.glb')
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
      this.cull(entry)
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
  update(id:RoomId,position:Vector3,now:number,quality:Quality,scale:number){
    this.point=position
    this.now=now
    this.limit=sizes(quality,this.limited)
    this.radius=quality==='fast'?0:quality==='ultra'?14:quality==='high'?6.4:
      scale<.76?1.35:this.limited?2.13:scale<.956?2.83:4.3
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
      // A turn toward a hatch should not start a burst of downloads. At
      // full detail, use the same single request slot for nearby neighbours
      // after visible equipment, within the existing memory budget.
      if(hidden&&(quality!=='ultra'||this.limited||!entry.parent.parent||
        !modules[id].openings.some(h=>h.destination.id===key&&h.center.distanceToSquared(position)<25)))continue
      const distance=Math.max(0,modules[key].distance(position))
      const cost=key===id?-1:distance
      const rank=hidden?cost+this.radius+1:cost
      if(entry.root){
        if(!hidden)this.cull(entry)
        if(cost<this.radius)entry.last=now+(key===id?1:0)
      }else if(!this.requests&&entry.retry<=now&&cost<this.radius+.64&&rank<priority){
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
