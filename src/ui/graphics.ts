import {screenRatio} from '../render/display-size'
import {pixelBudget,type GraphicsSettings} from '../render/graphics'
import type {Quality,Simulation} from '../simulation'
import {el,icon,tool} from './icons'

const names={
  resolution:'Resolution',aa:'Anti-aliasing',lighting:'Lighting',effects:'Shadows & glow',
  detail:'Model detail',filtering:'Texture filtering',
}
type Setting=keyof typeof names
const descriptions:Record<Setting,string>={
  resolution:'Render scale relative to the window. Auto adapts to the frame rate.',
  aa:'Smooths stair-stepped edges. FXAA filters the image. MSAA samples geometry edges.',
  lighting:'Adjusts window light, lamp reflections and exterior lighting. Ultra adds soft sunlight shadows and more detailed reflections from cabin fixtures.',
  effects:'Adjusts contact shadows and glow. With Ultra lighting, Medium and Full also add reflections and light bounced between visible surfaces.',
  detail:'Adjusts the distance at which cabin fittings appear. On phones and tablets, Basic uses smaller exterior textures and skips high-resolution terrain downloads.',
  filtering:'Sharpens station textures viewed at an angle. Auto uses each texture’s original setting.',
}
const settings=Object.keys(names) as Setting[]
const automatic=(key:Setting)=>key==='resolution'||key==='filtering'

export const presets:[Quality,string,number][]=[['fast','Low',2],['auto','Medium',3],['ultra','High',4],['max','Ultra',5]]
/** A finer grid for each step up, or the sliders for a custom mix. */
export function levelIcon(quality?:Quality){
  const columns=presets.find(([id])=>id===quality)?.[2]
  if(!columns)return icon('SlidersHorizontal',18)
  // Two pixels of space between cells keep the finer grids legible at 1×.
  const cell=[7,4,3,2][columns-2],step=cell+2,size=columns*step-2
  const cells=Array.from({length:columns*columns},(_,i)=>
    `<rect x="${i%columns*step}" y="${Math.floor(i/columns)*step}" width="${cell}" height="${cell}" rx="${cell*.18}"/>`).join('')
  return `<svg class="glyph" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="currentColor">${cells}</svg>`
}

export function graphicsPanel({graphics,graphicsAPI}:Simulation){
  const rows=settings.map(key=>{
    const auto=automatic(key)?`<button type="button" data-auto="${key}" aria-label="Auto ${key}">Auto</button>`:''
    return `<div class="graphics-setting">
      <div><label for="graphics-${key}">${names[key]}</label>${auto}<output for="graphics-${key}"></output></div>
      <input id="graphics-${key}" type="range" step="1" aria-description="${descriptions[key]}">
    </div>`
  }).join('')
  const custom=Object.keys(graphics.overrides).length>0
  // Ultra is only for devices that can draw it.
  const levels=presets.filter(([id])=>id!=='max'||graphics.finest)
  return `<div class="panel-header">
    <h2 id="panel-title">Graphics</h2>
    <span class="graphics-status">
      <span class="graphics-api">${graphicsAPI}</span>
      <span class="graphics-progress" role="status">Applying…</span>
    </span>
    ${tool('close','X','Close (Esc)')}
  </div>
  <div class="chooser levels" role="group" aria-label="Graphics level">${levels.map(([id,name])=>
    `<button type="button" data-quality="${id}">${name}</button>`).join('')}</div>
  <details${custom?' open':''}><summary>Custom${icon('ChevronDown',16)}</summary>
    <div class="graphics-meter"><span id="graphics-pixels"></span><span id="graphics-fps">— fps</span>
      <button type="button" id="graphics-reset" class="link" title="Reset preset"
        aria-description="Restore the last graphics preset you selected.">Reset</button></div>
    <label class="setting switch">
      <span>Live windows</span>
      <input id="graphics-windows" type="checkbox" role="switch"
        aria-description="Turn off to reduce GPU use inside the station. Window destinations still show the view.">
      <i aria-hidden="true"></i>
    </label>
    <div class="graphics-list">${rows}</div>
  </details>`
}

function label(key:Setting,value:number){
  switch(key){
    case 'resolution':return value+'%'
    case 'aa':return value===0?'Off':value===1?'FXAA':value+'× MSAA'
    case 'lighting':return ['Basic','Balanced','Full','Ultra'][value]
    case 'effects':return ['Off','Medium','Full'][value]
    case 'detail':return ['Basic','Standard','Fine','Full'][value]
    case 'filtering':return value+'×'
  }
}

export class GraphicsPanel {
  private start=0
  private frames=0
  private idle=false
  private pixels=''
  private pending?:number
  constructor(private sim:Simulation,private changed:()=>void){
    const {choices}=sim.graphics
    const windows=el<HTMLInputElement>('graphics-windows')
    windows.onchange=()=>this.apply('windows',Number(windows.checked))
    for(const key of settings){
      const range=el<HTMLInputElement>('graphics-'+key)
      range.min=key==='resolution'?'64':'0'
      if(key!=='resolution')range.max=String(Math.max(1,choices[key].length-1))
      range.disabled=key!=='resolution'&&choices[key].length<2
      const commit=()=>{
        if(!range.isConnected)return
        const value=key==='resolution'?+range.value:choices[key][+range.value]
        this.apply(key,value)
      }
      // A drag can cross dozens of sizes in one frame. Preview the value
      // immediately and commit on a short pause or on pointer release.
      range.oninput=()=>{
        this.preview(key,range,key==='resolution'?+range.value:choices[key][+range.value])
        window.clearTimeout(this.pending)
        this.pending=window.setTimeout(commit,100)
      }
      range.onchange=commit
      if(automatic(key)){
        const button=this.auto(key)
        button.disabled=range.disabled
        button.onclick=()=>this.apply(key,sim.graphics.values[key]?0:this.effective(key))
      }
    }
    el('graphics-reset').onclick=()=>{
      sim.quality=sim.graphics.preset
      this.changed()
    }
    this.sync()
  }
  private auto(key:Setting){
    return document.querySelector<HTMLButtonElement>('[data-auto="'+key+'"]')!
  }
  private effective(key:Setting){
    if(key==='resolution'){
      // The displayed frame can still have the previous preset's scale.
      const {graphics,renderer}=this.sim
      const scale=graphics.values.resolution?graphics.size(innerWidth,innerHeight,devicePixelRatio,1).scale:screenRatio(renderer)
      return Math.round(scale*100)
    }
    return Math.min(this.sim.limited?4:8,this.sim.graphics.choices.filtering.at(-1)!)
  }
  private apply(key:keyof GraphicsSettings,value:number){
    window.clearTimeout(this.pending)
    if(key==='resolution'&&value)value=Math.max(64,value)
    this.sim.tuneGraphics({[key]:value})
    this.changed()
  }
  private preview(key:Setting,range:HTMLInputElement,value:number,auto=false){
    const text=(auto&&key==='filtering'?'≤':'')+label(key,value)
    range.style.setProperty('--fill',100*(+range.value- +range.min)/(+range.max- +range.min)+'%')
    range.setAttribute('aria-valuetext',(auto?'Automatic, ':'')+text)
    range.parentElement!.querySelector('output')!.value=text
    if(automatic(key))this.auto(key).setAttribute('aria-pressed',String(auto))
  }
  private show(key:Setting){
    const {values,choices}=this.sim.graphics
    const range=el<HTMLInputElement>('graphics-'+key)
    const auto=automatic(key)&&!values[key]
    const value=auto||key==='resolution'?this.effective(key):values[key]
    if(key==='resolution'){
      const cap=Math.ceil(100*Math.sqrt(pixelBudget/(innerWidth*innerHeight)))
      range.max=String(Math.max(65,Math.min(240,cap)))
      range.value=String(value)
    }else{
      const index=choices[key].indexOf(value)
      range.value=String(index<0?choices[key].length-1:index)
    }
    this.preview(key,range,value,auto)
  }
  sync(){
    window.clearTimeout(this.pending)
    this.pending=undefined
    el<HTMLInputElement>('graphics-windows').checked=!!this.sim.graphics.values.windows
    for(const key of settings)this.show(key)
    el<HTMLButtonElement>('graphics-reset').disabled=!Object.keys(this.sim.graphics.overrides).length
    this.meter()
  }
  private meter(){
    const {width,height}=this.sim.renderer.domElement
    const pixels=width+' × '+height
    if(pixels===this.pixels)return
    el('graphics-pixels').textContent=this.pixels=pixels
    if(!this.pending)this.show('resolution')
  }
  // Only collect presentation intervals while the settings are visible.
  frame(now:number){
    this.meter()
    if(this.idle!==this.sim.resting){
      this.idle=this.sim.resting
      this.start=0
      el('graphics-fps').textContent=this.idle?'Idle':'— fps'
    }
    if(!this.start||now-this.start>2000){
      this.start=now
      this.frames=0
    }else{
      this.frames++
      if(now-this.start>=750){
        const fps=Math.round(1000*this.frames/(now-this.start))
        el('graphics-fps').textContent=(this.idle?'Idle · ':'')+fps+' fps'
        this.start=now
        this.frames=0
      }
    }
  }
}
