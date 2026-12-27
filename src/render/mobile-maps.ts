import {Texture,TextureLoader,type WebGLRenderer} from 'three'
import type {GLTF} from 'three/addons/loaders/GLTFLoader.js'
import revisions from './mobile-assets.json'

interface Sheet {
  textures:Texture[]
  small:Blob|string
  full:[number,number]|string
  compact:boolean
}

type Asset=keyof typeof revisions
export const mobileFile=(name:Asset)=>'./models/mobile/'+name+'?rev='+revisions[name]

function close(image:unknown){
  if(typeof ImageBitmap!=='undefined'&&image instanceof ImageBitmap)image.close()
}

async function decode(source:Blob):Promise<ImageBitmap|HTMLImageElement>{
  if(typeof createImageBitmap==='function'){
    try{return await createImageBitmap(source,{premultiplyAlpha:'none',colorSpaceConversion:'none'})}
    catch{/* Use the same image loader as older WebKit. */}
  }
  const url=URL.createObjectURL(source)
  try{return (await new TextureLoader().loadAsync(url)).image as HTMLImageElement}
  finally{URL.revokeObjectURL(url)}
}

// The compact GLBs contain only the small images. The originals share
// one optional download so changing Detail never fetches geometry again.
export class MobileMaps {
  private sheets:Sheet[]=[]
  private files=new Map<string,Blob>()
  private compact=false
  private ready=false
  private busy=false
  constructor(private renderer:WebGLRenderer){}

  private async file(url:string){
    const cached=this.files.get(url)
    if(cached)return cached
    const response=await fetch(url)
    if(!response.ok)throw Error('Missing station texture '+url)
    const blob=await response.blob()
    this.files.set(url,blob)
    return blob
  }
  async load(full:string){
    const name=full.split('/').at(-1)!.split('?')[0]
    if(!Object.hasOwn(revisions,name))return new TextureLoader().loadAsync(full)
    const small=mobileFile(name as Asset)
    const compact=this.compact
    const texture=new Texture(await decode(await this.file(compact?small:full)))
    texture.flipY=false
    texture.needsUpdate=true
    this.sheets.push({textures:[texture],small,full,compact})
    return texture
  }
  async prepare(models:GLTF[]){
    for(const {parser} of models){
      const seen=new Map<number,Sheet>()
      for(const [texture,ref] of parser.associations){
        if(!(texture instanceof Texture)||texture.flipY||ref.textures===undefined||!texture.image)continue
        const def=parser.json.textures[ref.textures]
        const index=def.extensions?.EXT_texture_webp?.source??def.source
        const data=parser.json.images[index]
        const full=data?.extras?.full
        if(!full)continue
        const existing=seen.get(index)
        if(existing){existing.textures.push(texture);continue}
        const bytes=await parser.getDependency('bufferView',data.bufferView)
        const small=new Blob([bytes],{type:data.mimeType})
        const sheet={small,full,textures:[texture],compact:true}
        seen.set(index,sheet)
        this.sheets.push(sheet)
      }
    }
    await this.resize()
    this.ready=true
  }
  reset(){
    for(const {textures} of this.sheets)for(const t of textures)t.dispose()
  }
  select(compact:boolean){
    if(this.compact===compact)return
    this.compact=compact
    if(this.ready&&!this.busy)void this.resize().catch(error=>console.warn('Station texture update deferred',error))
  }
  private async resize(){
    this.busy=true
    try{
      let compact:boolean
      do{
        compact=this.compact
        // One failed supplement must leave every small map usable.
        const originals=compact?undefined:await this.file(mobileFile('full.bin')).catch(()=>undefined)
        for(const sheet of this.sheets){
          if(this.compact!==compact)break
          if(sheet.compact===compact)continue
          const {small,full}=sheet
          const source=compact?small:typeof full==='string'?full:
            originals?.slice(full[0],full[0]+full[1],'image/webp')
          if(!source)continue
          // After startup replace at most one sheet per animation frame.
          if(this.ready)await new Promise(requestAnimationFrame)
          if(this.compact!==compact)break
          const blob=typeof source==='string'?await this.file(source).catch(()=>undefined):source
          if(!blob||this.compact!==compact)continue
          const image=await decode(blob).catch(()=>undefined)
          if(!image)continue
          if(this.compact!==compact){close(image);break}
          this.replace(sheet,image,compact)
        }
      }while(compact!==this.compact)
    }finally{this.busy=false}
  }
  private replace(sheet:Sheet,next:ImageBitmap|HTMLImageElement,compact:boolean){
    const {textures}=sheet
    const previous=new Set(textures.map(t=>t.image))
    // UV transforms can share a source. Update all the aliases together,
    // and only re-upload textures that were already resident.
    const active=textures.filter(t=>this.renderer.properties.has(t))
    for(const t of textures)t.dispose()
    for(const t of textures){t.image=next;t.needsUpdate=true}
    sheet.compact=compact
    for(const image of previous)close(image)
    if(!this.renderer.getContext().isContextLost())for(const t of active)this.renderer.initTexture(t)
  }
}
