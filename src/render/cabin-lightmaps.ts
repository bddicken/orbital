import {lightFile} from '../station/cabin-assets'
import {DataTexture,LinearFilter,LinearMipmapLinearFilter,RedFormat,RGFormat,Vector3,type Texture} from 'three'
import {cabinTexture,discard} from './cabin-texture'
import {stageTexture} from './staged-upload'
import type {RoomId} from '../station/layout'

const blank=new DataTexture(new Uint8Array([0]),1,1,RedFormat)
blank.needsUpdate=true
export type LightTexture=Texture<{width:number;height:number}>

interface Field {width:number;height:number;pixels:Uint8Array}

function request(id:RoomId,compact:boolean){
  const file=lightFile(id,compact?'-compact.webp':'-surfaces.webp')
  return compact?cabinTexture(file):lightChannels(file,1)
}

// Retain only the channels sampled by the shader for context recovery.
// Wall lighting needs one byte. Lamp visibility uses two.
export async function lightChannels(path:string,channels:1|2):Promise<LightTexture>{
  if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined'||typeof createImageBitmap==='undefined')
    return cabinTexture(path)
  const response=await fetch(path)
  if(!response.ok)throw Error('Missing cabin lightmap')
  const blob=await response.blob()
  try{
    const worker=new Worker(new URL('./cabin-map-worker.ts',import.meta.url),{type:'module'})
    try{
      const field=await new Promise<Field|null>(resolve=>{
        worker.onerror=e=>{e.preventDefault();resolve(null)}
        worker.onmessageerror=()=>resolve(null)
        worker.onmessage=({data})=>resolve(data)
        worker.postMessage({blob,channels})
      })
      if(field){
        const map=new DataTexture(field.pixels,field.width,field.height,channels===1?RedFormat:RGFormat)
        map.generateMipmaps=channels===1
        return map
      }
    }finally{worker.terminate()}
  }catch{/* Some browsers restrict module workers or canvas readback. */}
  return cabinTexture(path)
}

const signals=(id:RoomId,compact:boolean)=>cabinTexture(lightFile(id,compact?'.signals-small.webp':'.signals.webp'))

export class SurfaceLight {
  indicators?:{value:Texture}
  readonly sampler:{value:Texture}={value:blank}
  readonly size={value:new Vector3(1,1,0)}
  started=0
  bytes=0
  generation=0
  retry=0
  constructor(readonly id:RoomId,readonly compact=false){}
  clear(){
    this.generation++
    this.retry=0
    if(this.bytes)discard(this.sampler.value)
    if(this.indicators&&this.indicators.value!==blank){
      discard(this.indicators.value)
      this.indicators.value=blank
    }
    this.bytes=0
    this.sampler.value=blank
    this.size.value.set(1,1,0)
  }
}

// Fine illumination is optional. The complete per-vertex solution remains
// in use while the map streams and whenever the GPU budget excludes it.
export class CabinLightmaps {
  private maps=new Map<RoomId,SurfaceLight>()
  private resident=new Set<SurfaceLight>()
  private pending=new Map<SurfaceLight,Promise<void>>()
  private current?:SurfaceLight
  private arriving?:SurfaceLight
  private arrivingAt=0
  private used=0
  private enabled=true
  constructor(private budget=28*1048576,private fetchTexture:(id:RoomId,compact:boolean)=>Promise<LightTexture>=request,
    private compact=false,private fetchIndicators:(id:RoomId,compact:boolean)=>Promise<LightTexture>=signals){}
  static portable(){return new CabinLightmaps(7*1048576,request,true)}
  register(id:RoomId,hasIndicators=false){
    if(!this.maps.has(id))this.maps.set(id,new SurfaceLight(id,this.compact))
    const surface=this.maps.get(id)!
    if(hasIndicators)surface.indicators??={value:blank}
    return surface
  }
  private remove(slot:SurfaceLight){
    this.resident.delete(slot)
    this.used-=slot.bytes
    slot.clear()
  }
  release(id:RoomId){
    const slot=this.maps.get(id)
    if(slot)this.remove(slot)
  }
  resetTextures(){
    // Keep the decoded maps for re-upload when their room reappears.
    for(const slot of this.resident){
      slot.sampler.value.dispose()
      if(slot.indicators?.value!==blank)slot.indicators?.value.dispose()
    }
  }
  private start(slot:SurfaceLight){
    let task=this.pending.get(slot)
    if(!task){
      task=this.load(slot)
      this.pending.set(slot,task)
    }
    return task
  }
  /** Resolve once the map of a room that is about to be shown is resident.
   * The room then opens fully lit, without the fine light arriving a
   * second after the walls. */
  require(id:RoomId,now:number,enabled=true){
    const slot=this.maps.get(id)
    if(!slot||!enabled||slot.bytes||now<=slot.retry)return
    this.enabled=true
    // One lab's map nearly fills the budget. Keep the map of the room
    // still on screen as well until the visitor has left it.
    this.arriving=slot
    this.arrivingAt=now
    return this.start(slot)
  }
  private trim(){
    for(const other of this.resident){
      if(this.used<=this.budget)break
      if(other!==this.current&&other!==this.arriving)this.remove(other)
    }
  }
  private async load(slot:SurfaceLight){
    const stamp=slot.generation
    try{
      // A missing instrument map must leave the main lighting usable.
      const [texture,local]=await Promise.all([
        this.fetchTexture(slot.id,slot.compact).catch(()=>undefined),
        slot.indicators?this.fetchIndicators(slot.id,slot.compact).catch(()=>undefined):undefined,
      ])
      if(stamp!==slot.generation||!texture){
        if(texture)discard(texture)
        if(local)discard(local)
        if(stamp===slot.generation)slot.retry=performance.now()+15000
        return
      }
      const {width,height}=texture.image
      texture.format=RedFormat
      texture.flipY=false
      texture.unpackAlignment=1
      texture.magFilter=LinearFilter
      texture.minFilter=LinearMipmapLinearFilter
      texture.needsUpdate=true
      if(local){
        local.flipY=false
        local.magFilter=local.minFilter=LinearFilter
        local.generateMipmaps=false
        local.needsUpdate=true
      }
      // The room is already on screen. Send the map over several frames
      // and switch to it only once it is resident.
      await stageTexture(texture)
      if(local)await stageTexture(local)
      if(stamp!==slot.generation){
        discard(texture)
        if(local)discard(local)
        return
      }
      slot.bytes=Math.ceil(width*height*4/3)
      if(local&&slot.indicators){
        slot.indicators.value=local
        slot.bytes+=4*local.image.width*local.image.height
      }
      slot.sampler.value=texture
      slot.size.value.set(width,height,0)
      // A map that was waited for is there when the room first appears.
      // Any other fades in over the surfaces already on screen.
      slot.started=slot===this.arriving?-Infinity:performance.now()
      if(slot===this.arriving)slot.size.value.z=1
      this.used+=slot.bytes
      this.resident.add(slot)
      this.trim()
    }catch{
      if(stamp===slot.generation)slot.retry=performance.now()+15000
    }finally{
      this.pending.delete(slot)
    }
  }
  update(room:RoomId,now:number,enabled=true){
    if(!enabled){
      if(this.enabled){
        for(const slot of this.pending.keys())slot.clear()
        for(const slot of this.resident)this.remove(slot)
        this.current=undefined
        this.enabled=false
      }
      return
    }
    this.enabled=true
    this.current=this.maps.get(room)
    const slot=this.current
    if(this.arriving&&(slot===this.arriving||now-this.arrivingAt>10000)){
      this.arriving=undefined
      this.trim()
    }
    if(slot){
      if(slot.bytes){
        this.resident.delete(slot)
        this.resident.add(slot)
      }else if(!this.pending.has(slot)&&now>slot.retry)void this.start(slot)
    }
    for(const item of this.resident){
      const t=Math.max(0,Math.min(1,(now-item.started)/272))
      item.size.value.z=t*t*(3-2*t)
    }
  }
}
