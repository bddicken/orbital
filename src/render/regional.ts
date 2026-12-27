import {Vector3,type Texture} from 'three'
import {cabinTexture} from './cabin-texture'
import {stageTexture} from './staged-upload'

function discard(texture:Texture){
  texture.dispose()
  if(typeof ImageBitmap!=='undefined'&&texture.image instanceof ImageBitmap)texture.image.close()
}
import type {Location} from '../earth'
import landmarks from '../flight/landmarks.json'

// A region covers 3 x 3 geographic degrees. Its centre is the centre of
// the source degree square, not necessarily the summit or city centre.
const areas=landmarks.map(({id,lat,lon})=>({id,lat:Math.floor(lat)+.5,lon:Math.floor(lon)+.5}))
type Area=typeof areas[number]
export class Regional {
  readonly placement=new Vector3()
  texture?:Texture
  private active?:Area
  private next?:Area
  private pending?:Area
  private failures=new Map<Area,number>()
  private changed=0
  private lastTime=0

  release(){
    this.next=this.active=undefined
    this.placement.z=0
    if(this.texture)discard(this.texture)
    this.texture=undefined
  }
  update(look:Location|undefined,now:number,angle:number) {
    if(!look||angle>.713){
      this.placement.z=0
      return
    }
    let region:Area|undefined,score=Infinity
    for(const candidate of areas){
      const dist=Math.max(Math.abs(look.lat-candidate.lat),Math.abs(look.lon-candidate.lon))
      const value=dist-(candidate===this.active?.18:0)
      if(value<score&&dist<2.05){score=value;region=candidate}
    }
    if(region!==this.next){
      this.next=region
      this.changed=now
    }
    const step=Math.min(66,Math.max(0,now-this.lastTime))
    this.lastTime=now
    if(region&&this.active===region){
      this.placement.z=Math.min(1,this.placement.z+step*.0011)
    }else{
      this.placement.z=Math.max(0,this.placement.z-step*.0034)
      if(region&&!this.pending&&now-this.changed>95&&now>=(this.failures.get(region)??0)){
        this.pending=region
        void this.load(region)
      }
    }
  }
  private async load(region:Area) {
    try{
      // Decode off this thread and send the rows over several frames.
      // The scene fades in, so nothing waits on it.
      const image=await cabinTexture('./earth/scenes/'+region.id+'.webp')
      if(this.next!==region){discard(image);return}
      await stageTexture(image)
      if(this.next!==region){discard(image);return}
      if(this.texture)discard(this.texture)
      this.texture=image
      this.active=region
      this.placement.set(.5+region.lon/360,.5-region.lat/180,0)
    }catch{
      this.failures.set(region,performance.now()+60000)
    }finally{this.pending=undefined}
  }
}
