import type {Material} from 'three'

// Extra shading that exists only while one lighting level is selected.
// A material keeps its usual program, key and source until then. Three
// holds on to both versions, so switching back does not link again.
export class ShaderVariant {
  private materials=new Set<Material>()
  private using=false
  get on(){return this.using}
  add(material:Material){
    if(this.materials.has(material))return
    this.materials.add(material)
    const release=()=>{
      this.materials.delete(material)
      material.removeEventListener('dispose',release)
    }
    material.addEventListener('dispose',release)
  }
  enable(on:boolean){
    if(this.using===on)return false
    this.using=on
    for(const material of this.materials)material.needsUpdate=true
    return true
  }
}
