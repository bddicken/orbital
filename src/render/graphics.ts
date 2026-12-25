import {LinearMipmapLinearFilter,NearestFilter,NearestMipmapLinearFilter,type Texture,type WebGLRenderer} from 'three'
import {stageTexture} from './staged-upload'

// The Ultra button selects 'max'. 'ultra' is the older name of High.
export type Quality='auto'|'fast'|'high'|'ultra'|'max'
export const cabinDetail:readonly Quality[]=['fast','auto','high','ultra']
export const pixelBudget=10_000_000
export interface GraphicsSettings {
  resolution:number // CSS pixel percentage, or 0 for adaptive resolution
  aa:number // 0 off, 1 FXAA, otherwise the number of MSAA samples
  lighting:number // 3 traces a further reflection and the solar disc
  effects:number
  detail:number
  filtering:number // 0 uses the texture's authored anisotropy
  windows:number // 0 shades the windows during free flight inside
}
interface Capabilities {
  available:boolean
  samples:number[]
  canvasSamples:number
  limited:boolean
  anisotropy:number
}

// Keep a preset as the starting point. Store only differences so moving a
// preference to a different device won't override its hardware defaults.
export class Graphics {
  preset:Quality='auto'
  readonly choices:Record<Exclude<keyof GraphicsSettings,'resolution'>,number[]>
  private defaults:GraphicsSettings
  private manualScale=false
  values:GraphicsSettings
  constructor(private device:Capabilities){
    const {available,samples,canvasSamples,limited,anisotropy}=device
    this.choices={
      aa:available?[0,1,...samples]:[canvasSamples],
      lighting:limited?[0,1]:available?[0,1,2,3]:[0,1,2],
      effects:available?[0,1,2]:[0],
      detail:[0,1,2,3],
      filtering:[1,2,4,8,16].filter(v=>v<=Math.max(1,anisotropy)),
      windows:[0,1],
    }
    this.defaults=this.settings(this.preset)
    this.values={...this.defaults}
  }
  /** The finest lighting needs half-float targets and a desktop GPU. */
  get finest(){return this.choices.lighting.includes(3)}
  private settings(preset:Quality):GraphicsSettings{
    const {available,limited,samples,canvasSamples}=this.device
    const fast=preset==='fast',max=preset==='max'
    const enhanced=!fast&&available&&!limited
    return {
      // Ultra stays at the pixels of a Retina display. High draws more and
      // scales them down, which costs as much as the finer lighting.
      resolution:fast?81:max?200:preset==='ultra'?240:preset==='high'?150:0,
      aa:enhanced?samples.at(-1)??0:canvasSamples,
      lighting:fast?0:limited?1:max&&this.finest?3:2,
      effects:enhanced?2:0,detail:max?3:cabinDetail.indexOf(preset),filtering:0,windows:1,
    }
  }
  select(preset:Quality){
    this.preset=preset
    this.manualScale=false
    this.defaults=this.settings(preset)
    this.values={...this.defaults}
  }
  tune(changes:unknown){
    if(!changes||typeof changes!=='object')return
    for(const key of Object.keys(this.defaults) as (keyof GraphicsSettings)[]){
      const v=(changes as Partial<GraphicsSettings>)[key]
      if(v===undefined||!Number.isInteger(v))continue
      if(key==='resolution'){
        if(v!==0&&(v<64||v>240))continue
        // Dragging across 81% on a large display must not suddenly apply
        // Low's 1.4 MP cap. The cap belongs to the preset, not that number.
        this.manualScale=v>0&&(this.preset==='fast'||this.preset==='high')
      }else if(!(key==='filtering'&&v===0)&&!this.choices[key].includes(v))continue
      this.values[key]=v
    }
    // The default framebuffer and half-float targets need not support
    // the same MSAA sample counts.
    if(this.values.effects&&!this.choices.aa.includes(this.values.aa))
      this.values.aa=this.device.samples.at(-1)??0
  }
  get overrides():Partial<GraphicsSettings>{
    const out:Partial<GraphicsSettings>={}
    for(const k of Object.keys(this.defaults) as (keyof GraphicsSettings)[])
      if(this.values[k]!==this.defaults[k])out[k]=this.values[k]
    if(this.manualScale)out.resolution=this.values.resolution
    return out
  }
  size(width:number,height:number,dpr:number,automatic:number){
    const {resolution}=this.values
    // A fixed percentage can supersample a 1× screen. Retain the original
    // device and pixel budgets for all three presets and the benchmark.
    const full=resolution>0&&(this.manualScale||this.preset==='ultra'||this.preset==='max'||this.preset==='auto')
    const max=full?pixelBudget:resolution===81?1_400_000:this.device.limited?1_800_000:4_950_000
    const limit=Math.min(full?2.4:Math.max(1,dpr),Math.sqrt(max/(width*height)))
    return {
      scale:Math.min(resolution?resolution/100:automatic,limit),
      automaticLimit:Math.min(this.device.limited?1.13:1.56,limit),
    }
  }
}

// Only the persistent station atlases and surface maps are registered.
// Leave render targets, dynamic displays and data textures untouched.
export class TextureFiltering {
  private maps=new Map<Texture,number>()
  private level=0
  add(texture:Texture,original=texture.anisotropy){
    if(this.maps.has(texture))return
    this.maps.set(texture,original)
    this.set(texture,this.level||original)
  }
  // Upload the shared cabin atlas and finishes during entry. Otherwise the
  // first turn towards a new material can pay for decoding and mipmaps.
  // A large atlas goes over in rows across several frames.
  async upload(renderer:WebGLRenderer){
    for(const map of this.maps.keys()){
      if(renderer.getContext().isContextLost())return
      await stageTexture(map,renderer)
    }
  }
  apply(level:number,renderer?:WebGLRenderer){
    if(level===this.level)return
    this.level=level
    for(const [texture,original] of this.maps)this.set(texture,level||original,renderer)
  }
  private set(texture:Texture,value:number,renderer?:WebGLRenderer){
    if(texture.anisotropy===value)return
    texture.anisotropy=value
    if(!renderer||!this.resample(renderer,texture))texture.needsUpdate=true
  }
  // Three includes anisotropy in its upload cache key. For these static
  // 2D maps only the sampler changes. A pending upload, an unavailable
  // handle or a restored context still uses Three's normal upload path.
  private resample(renderer:WebGLRenderer,texture:Texture){
    if(texture.magFilter===NearestFilter||
      texture.minFilter!==LinearMipmapLinearFilter&&texture.minFilter!==NearestMipmapLinearFilter)return false
    const gl=renderer.getContext()
    if(gl.isContextLost())return false
    const ext=gl.getExtension('EXT_texture_filter_anisotropic')
    const props=renderer.properties.get(texture) as {__webglTexture?:WebGLTexture; __version?:number}
    if(!ext||!props.__webglTexture||props.__version!==texture.version)return false
    const limit=renderer.capabilities.getMaxAnisotropy()
    renderer.state.bindTexture(gl.TEXTURE_2D,props.__webglTexture)
    gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(texture.anisotropy,limit))
    renderer.state.unbindTexture()
    return true
  }
}
