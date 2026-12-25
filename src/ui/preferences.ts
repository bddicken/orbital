import type {Simulation,Quality} from '../simulation'
import {programs,type Program} from '../station/lighting'
const key='orbital.preferences.1'
const clamp=(v:number,a:number,b:number,fallback:number)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):fallback
export class Preferences {
  private sim:Simulation
  private defaults
  constructor(sim:Simulation){
    this.sim=sim
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)sim.overview.drift=false
    // Phones and tablets start on Low. A saved choice below still wins.
    if(matchMedia('(pointer:coarse)').matches)sim.quality='fast'
    this.defaults=this.get()
    try{
      const {graphics,...prefs}=JSON.parse(localStorage.getItem(key)??'{}')
      for(const [name,value] of Object.entries(prefs)){
        if(name in this.defaults&&typeof value===typeof this.defaults[name as keyof typeof this.defaults])
          this.apply(name,value as string|boolean|number)
      }
      if(graphics)sim.tuneGraphics(graphics)
    }catch{/* Storage is optional. */}
  }
  private get(){
    const s=this.sim
    return {
      quality:s.quality,exposure:s.space.exposure,assist:s.pilot.assist,inverted:s.controls.invertY,
      cabin:s.interior.lighting.program,sensitivity:s.controls.sensitivity,
    }
  }
  save(){
    try{localStorage.setItem(key,JSON.stringify({...this.get(),graphics:this.sim.graphics.overrides}))}catch{/* Storage is optional. */}
  }
  apply(name:string,value:string|boolean|number){
    const s=this.sim
    switch(name){
      case 'quality':
        // The old fixed High setting falls between Medium and High.
        if(value==='high')value='auto'
        // A choice made on a desktop can reach a device without Ultra.
        if(value==='max'&&!s.graphics.finest)value='ultra'
        if(!['fast','auto','ultra','max'].includes(String(value)))break
        s.quality=value as Quality
        break
      case 'exposure':
        s.space.exposure=clamp(+value,.55,1.8,1)
        s.renderer.toneMappingExposure=s.space.exposure*1.05
        break
      case 'cabin':if(programs.includes(value as Program))s.interior.lighting.program=value as Program;break
      case 'assist':s.pilot.assist=!!value;break
      case 'inverted':s.controls.invertY=!!value;break
      case 'sensitivity':s.controls.sensitivity=clamp(+value,.25,2.4,1);break
    }
  }
}
