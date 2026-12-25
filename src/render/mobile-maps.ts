import {Texture,type WebGLRenderer} from 'three'
import type {GLTF} from 'three/addons/loaders/GLTFLoader.js'

interface Sheet {
  textures:Texture[]
  source:Blob|HTMLImageElement
  width:number
  height:number
  compact:boolean
}

// Windows and onboard cameras share the station with the outside view.
// On phones the largest level of these atlases alone can use over 100 MiB.
// Keep compressed GLB images so raising Detail needs no second download.
export class MobileMaps {
  private sheets:Sheet[]=[]
  private compact=false
  private ready=false
  private busy=false
  constructor(private renderer:WebGLRenderer){}

  async prepare(models:GLTF[],extra:Texture[]){
    if(typeof createImageBitmap!=='function'||typeof ImageBitmap==='undefined')return
    for(const {parser} of models){
      const seen=new Map<ImageBitmap,Sheet>()
      for(const [texture,ref] of parser.associations){
        if(!(texture instanceof Texture)||texture.flipY||ref.textures===undefined)continue
        const image=texture.image
        if(!(image instanceof ImageBitmap))continue
        const {width,height}=image
        // Preserve the fine, high-contrast solar cell and truss patterns.
        if(width*height<=512**2||/^(Truss|IROSA)_/.test(texture.name))continue
        const existing=seen.get(image)
        if(existing){existing.textures.push(texture);continue}
        const def=parser.json.textures[ref.textures]
        const index=def.extensions?.EXT_texture_webp?.source??def.source
        const data=parser.json.images[index]
        if(data?.bufferView===undefined)continue
        const bytes=await parser.getDependency('bufferView',data.bufferView).catch(()=>undefined)
        if(!bytes)continue
        const source=new Blob([bytes],{type:data.mimeType})
        const sheet={source,textures:[texture],width,height,compact:false}
        seen.set(image,sheet)
        this.sheets.push(sheet)
      }
    }
    for(const texture of extra){
      const source=texture.image
      if(!(source instanceof HTMLImageElement)||texture.flipY)continue
      this.sheets.push({source,textures:[texture],width:source.naturalWidth,height:source.naturalHeight,compact:false})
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
        for(const sheet of this.sheets){
          if(this.compact!==compact)break
          if(sheet.compact===compact)continue
          // After startup replace at most one sheet per animation frame.
          if(this.ready)await new Promise(requestAnimationFrame)
          if(this.compact===compact)await this.replace(sheet,compact)
        }
      }while(compact!==this.compact)
    }finally{this.busy=false}
  }
  private async replace(sheet:Sheet,compact:boolean){
    const {textures,source}=sheet
    const width=compact?sheet.width>>1:sheet.width,height=compact?sheet.height>>1:sheet.height
    const previous=textures[0].image as ImageBitmap|HTMLImageElement
    let next:ImageBitmap|HTMLImageElement
    try{
      next=!compact&&source instanceof HTMLImageElement?source:await createImageBitmap(compact?previous:source,{
        resizeWidth:width,resizeHeight:height,resizeQuality:'medium',
        premultiplyAlpha:'none',colorSpaceConversion:'none',
      })
    }catch{return} // Unsupported resize. The original stays usable.
    if(compact!==this.compact||next.width!==width||next.height!==height){
      if(next instanceof ImageBitmap)next.close()
      return
    }
    // UV transforms can share a source. Update all the aliases together,
    // and only re-upload textures that were already resident.
    const active=textures.filter(t=>this.renderer.properties.has(t))
    for(const t of textures)t.dispose()
    for(const t of textures){t.image=next;t.needsUpdate=true}
    sheet.compact=compact
    if(previous instanceof ImageBitmap)previous.close()
    if(!this.renderer.getContext().isContextLost())for(const t of active)this.renderer.initTexture(t)
  }
}
