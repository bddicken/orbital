import {exhibits} from './catalog'
import {eggs} from './eggs'

const key='orbital.discoveries.1'
const known=new Set([...exhibits.map(e=>e.id),...eggs.map(e=>e.id)])

/** What this visitor has read about or found, kept in the browser. */
export class DiscoveryLog {
  private ids=new Set<string>()
  constructor(private storage:Pick<Storage,'getItem'|'setItem'>|undefined=safeStorage()){
    try{
      const saved:unknown=JSON.parse(storage?.getItem(key)??'[]')
      if(Array.isArray(saved))for(const id of saved)if(typeof id==='string'&&known.has(id))this.ids.add(id)
    }catch{/* Start over with an empty log. */}
  }
  has(id:string){return this.ids.has(id)}
  /** True the first time. */
  add(id:string){
    if(!known.has(id)||this.ids.has(id))return false
    this.ids.add(id)
    try{this.storage?.setItem(key,JSON.stringify([...this.ids]))}catch{/* Storage is optional. */}
    return true
  }
  get read(){return exhibits.filter(e=>this.ids.has(e.id)).length}
  // The stockings are a bonus. They never hold up a complete set.
  get found(){return eggs.filter(e=>this.ids.has(e.id)&&!e.seasonal).length}
}
export const eggTotal=eggs.filter(e=>!e.seasonal).length
function safeStorage(){
  try{return typeof localStorage==='undefined'?undefined:localStorage}catch{return undefined}
}
