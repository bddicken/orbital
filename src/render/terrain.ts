import {
  DataTexture, FramebufferTexture, LinearFilter, MathUtils, NearestFilter,
  RedFormat, Texture, Vector2, WebGLRenderer,
} from 'three'
import type {Location} from '../earth'
import {raster} from '../raster'
import {elevationField,reliefPage as E} from './relief'

const NX=64, NY=32
const W=2025, H=1350
const id=(x:number,y:number)=>((x+NX)%NX)+y*NX
const name=(i:number)=>(i%NX)+'-'+Math.floor(i/NX)
interface Page {id:number; age:number; uploaded:number; lights?:number}

// The right-hand column of a daytime page already includes a 675²
// greyscale night image. Replace only that quadrant with 2x2 blocks of
// VIIRS radiance in RGBA order. Leave it intact if the supplement fails.
const nightSize=675
class NightTiles {
  readonly available=new Set<number>()
  readonly ready=new Map<number,Uint8Array>()
  private fetching=new Set<number>()
  constructor(){
    void fetch('./earth/lights.json').then(response=>response.json()).then((keys:string[])=>{
      for(const key of keys){
        const [x,y]=key.split('-').map(Number)
        this.available.add(id(x,y))
      }
    }).catch(()=>{})
  }
  request(i:number){
    if(this.fetching.size+this.ready.size>=2||this.fetching.has(i)||this.ready.has(i))return
    this.fetching.add(i)
    void raster('lights/'+name(i)).then(data=>{
      if(data.length!==4*nightSize*nightSize)throw Error('Incomplete radiance tile')
      this.ready.set(i,data)
    }).catch(()=>this.available.delete(i)).finally(()=>this.fetching.delete(i))
  }
}

// Map-table texels point into fixed slots in the texture atlas. Upload at
// most one per frame. Long distance views fall back to global 8k imagery.
export class Terrain {
  readonly atlas:FramebufferTexture
  readonly heights:FramebufferTexture
  readonly table:DataTexture
  readonly size: number
  private readonly slots:Page[]=[]
  private readonly texels=new Uint8Array(NX*NY*4)
  private readonly available=new Set<number>()
  private readonly requests=new Set<number>()
  private night=new NightTiles()
  private pending:{id:number; image:ImageBitmap; heights?:Uint8Array}[]=[]
  private candidates:number[]=[]
  private previous=0
  private lastId=-1
  constructor(private renderer:WebGLRenderer, limited:boolean){
    this.size=Math.min(limited?2:4,Math.floor(renderer.capabilities.maxTextureSize/W))
    this.atlas=new FramebufferTexture(this.size*W,this.size*H)
    this.atlas.magFilter=this.atlas.minFilter=LinearFilter
    this.atlas.flipY=false
    this.heights=new FramebufferTexture(this.size*E,this.size*E)
    this.heights.format=RedFormat
    this.heights.magFilter=this.heights.minFilter=LinearFilter
    this.heights.flipY=false
    this.heights.unpackAlignment=1
    this.table=new DataTexture(this.texels,NX,NY)
    this.table.minFilter=this.table.magFilter=NearestFilter
    this.table.needsUpdate=true
    for(let j=0;j<this.size**2;j++)this.slots.push({id:-1,age:-1,uploaded:-1})
    void fetch('./earth/pages.json').then(response=>response.json()).then((list:string[])=>{
      for(const key of list){
        const [x,y]=key.split('-').map(Number)
        this.available.add(id(x,y))
      }
      this.lastId=-1
    }).catch(()=>{})
    renderer.domElement.addEventListener('webglcontextrestored',()=>{
      this.texels.fill(0)
      this.table.needsUpdate=true
      this.slots.forEach(slot=>{slot.id=-1;slot.age=-1})
      this.lastId=-1
    })
  }
  private async request(i:number){
    this.requests.add(i)
    try{
      const rgb=async()=>{
        const response=await fetch('./earth/tiles/'+name(i)+'.webp')
        if(!response.ok)throw Error()
        return createImageBitmap(await response.blob(),{colorSpaceConversion:'none'})
      }
      const [image,heights]=await Promise.all([rgb(),elevationField('relief/'+name(i),E).catch(()=>undefined)])
      this.pending.push({id:i,image,heights})
    }catch{this.available.delete(i)}
    finally{this.requests.delete(i)}
  }
  private prioritize(frame:Location,now:number) {
    const u=(.5+frame.lon/360)*NX,v=(.5-frame.lat/180)*NY
    const center=id(Math.floor(u),Math.floor(v))
    if(center===this.lastId && now-this.previous<500)return
    this.previous=now
    this.lastId=center
    const targets:{i:number;cost:number}[]=[]
    const scale=Math.cos(frame.lat*Math.PI/180)
    for(let j=-3;j<=3;j++)for(let k=-4;k<=4;k++){
      const x=Math.floor(u)+k,y=Math.floor(v)+j
      const i=id(x,y),cost=((x+.5-u)*scale)**2+(y+.5-v)**2
      if(this.available.has(i)&&cost<10)targets.push({i,cost})
    }
    this.candidates=targets.sort((a,b)=>a.cost-b.cost).slice(0,this.slots.length).map(p=>p.i)
    for(const slot of this.slots)if(this.candidates.includes(slot.id))slot.age=now
  }
  update(frame:Location,now:number,dark=false) {
    this.prioritize(frame,now)
    let dirty=false
    const item=this.pending.shift()
    if(item){
      if(this.candidates.includes(item.id)){
        const slot=this.slots.reduce((l,r)=>l.age<=r.age?l:r)
        const index=this.slots.indexOf(slot)
        const x=index%this.size,y=Math.floor(index/this.size)
        const texture=new Texture(item.image)
        texture.flipY=false
        texture.generateMipmaps=false
        this.renderer.copyTextureToTexture(texture,this.atlas,null,new Vector2(x*W,y*H))
        texture.dispose()
        if(slot.id!==-1)this.texels.fill(0,slot.id*4,slot.id*4+4)
        if(item.heights){
          const width=Math.sqrt(item.heights.length)
          const relief=new DataTexture(item.heights,width,width,RedFormat)
          this.renderer.copyTextureToTexture(relief,this.heights,null,new Vector2(x*E,y*E))
          relief.dispose()
        }
        // Alpha selects an empty cell, color only, 30" posts, or 15" posts.
        const kind=!item.heights?128:item.heights.length===E*E?255:192
        this.texels.set([x,y,0,kind],item.id*4)
        slot.id=item.id
        slot.lights=undefined
        slot.uploaded=slot.age=now
        dirty=true
      }
      item.image.close()
    }
    const night=this.night
    for(const i of night.ready.keys())if(!this.candidates.includes(i))night.ready.delete(i)
    let uploaded=false
    for(const i of this.candidates){
      const k=i*4
      if(!this.texels[k+3])continue
      const s=this.slots[(this.texels[k]&3)+this.size*this.texels[k+1]]
      let phase=0
      if(s.lights===undefined&&dark&&night.available.has(i)){
        const data=night.ready.get(i)
        if(data&&!uploaded){
          const x=(this.texels[k]&3)*W+2*nightSize,y=this.texels[k+1]*H+nightSize
          const image=new DataTexture(data,nightSize,nightSize)
          this.renderer.copyTextureToTexture(image,this.atlas,null,new Vector2(x,y))
          image.dispose()
          s.lights=now
          night.ready.delete(i)
          uploaded=true
        }else night.request(i)
        phase=1
      }
      // The two low bits select the column (at most 4). Phase 0 reads
      // the original map, 1 waits at global resolution, 2–63 fade in.
      if(s.lights!==undefined)phase=1+MathUtils.clamp(Math.floor((now-s.lights)*.164),0,62)
      if(this.texels[k]>>2!==phase){
        this.texels[k]=(this.texels[k]&3)+(phase<<2)
        dirty=true
      }
    }
    for(const s of this.slots){
      if(s.id<0)continue
      const idx=4*s.id+2
      if(this.texels[idx]===255)continue
      const alpha=Math.min(255,Math.max(0,Math.floor((now-s.uploaded)*.55)))
      if(this.texels[idx]===alpha)continue
      this.texels[idx]=alpha
      dirty=true
    }
    if(dirty)this.table.needsUpdate=true
    for(const i of this.candidates) {
      if(this.requests.size+this.pending.length>=3)break
      if(!this.texels[i*4+3]&&!this.requests.has(i)&&!this.pending.some(entry=>entry.id===i)&&this.available.has(i))
        void this.request(i)
    }
  }
}
