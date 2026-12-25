import {DataTexture,LinearFilter,LinearMipmapLinearFilter,RedFormat,TextureLoader,Vector3,type Texture} from 'three'
import type {RoomId} from '../station/layout'

const blank=new DataTexture(new Uint8Array([0]),1,1,RedFormat)
blank.needsUpdate=true
export type LightTexture=Texture<{width:number;height:number}>
const loading=new TextureLoader()
const request=(id:RoomId,compact:boolean)=>loading.loadAsync('./interior/light/'+id+(compact?'-compact.webp':'-surfaces.webp'))
const signals=(id:RoomId,compact:boolean)=>loading.loadAsync('./interior/light/'+id+(compact?'.signals-small.webp':'.signals.webp'))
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
    if(this.bytes)this.sampler.value.dispose()
    if(this.indicators&&this.indicators.value!==blank){
      this.indicators.value.dispose()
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
  private pending=new Set<SurfaceLight>()
  private current?:SurfaceLight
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
  private async load(slot:SurfaceLight){
    this.pending.add(slot)
    const stamp=slot.generation
    try{
      // A missing instrument map must leave the main lighting usable.
      const [texture,local]=await Promise.all([
        this.fetchTexture(slot.id,slot.compact).catch(()=>undefined),
        slot.indicators?this.fetchIndicators(slot.id,slot.compact).catch(()=>undefined):undefined,
      ])
      if(stamp!==slot.generation||!texture){
        texture?.dispose()
        local?.dispose()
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
      slot.bytes=Math.ceil(width*height*4/3)
      if(local&&slot.indicators){
        local.flipY=false
        local.magFilter=local.minFilter=LinearFilter
        local.generateMipmaps=false
        local.needsUpdate=true
        slot.indicators.value=local
        slot.bytes+=4*local.image.width*local.image.height
      }
      slot.sampler.value=texture
      slot.size.value.set(width,height,0)
      slot.started=performance.now()
      this.used+=slot.bytes
      this.resident.add(slot)
      for(const other of this.resident){
        if(this.used<=this.budget)break
        if(this.current!==other)this.remove(other)
      }
    }catch{
      if(stamp===slot.generation)slot.retry=performance.now()+15000
    }finally{
      this.pending.delete(slot)
    }
  }
  update(room:RoomId,now:number,enabled=true){
    if(!enabled){
      if(this.enabled){
        for(const slot of this.pending)slot.clear()
        for(const slot of this.resident)this.remove(slot)
        this.current=undefined
        this.enabled=false
      }
      return
    }
    this.enabled=true
    this.current=this.maps.get(room)
    const slot=this.current
    if(slot){
      if(slot.bytes){
        this.resident.delete(slot)
        this.resident.add(slot)
      }else if(!this.pending.has(slot)&&now>slot.retry)void this.load(slot)
    }
    for(const item of this.resident){
      const t=Math.max(0,Math.min(1,(now-item.started)/272))
      item.size.value.z=t*t*(3-2*t)
    }
  }
}
