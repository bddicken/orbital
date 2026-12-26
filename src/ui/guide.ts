import {exhibits,type Exhibit} from '../discovery/catalog'
import {eggs} from '../discovery/eggs'
import {eggTotal} from '../discovery/log'
import {cabins,modules} from '../station/layout'
import type {Simulation} from '../simulation'
import {hardwareName} from './labels'
import {icon} from './icons'
import {head} from './panels'

const tally=(count:number,total:number)=>`<span class="tally${count===total?' done':''}">${count} / ${total}</span>`
const group=(name:string,count:number,total:number,body:string,open=false)=>
  `<details${open?' open':''}><summary>${name}${tally(count,total)}${icon('ChevronDown',16)}</summary>${body}</details>`

/** Everything there is to read about, one row for each place. Names are not
 * a secret. The Easter eggs only give a hint until they are found. */
export function guide(sim:Simulation){
  const {log,keepsakes}=sim.discovery
  const row=(e:Exhibit)=>
    `<button data-visit="${e.id}" class="${log.has(e.id)?'read':''}"><span>${e.name}</span>${log.has(e.id)?icon('CircleCheck',15):''}</button>`
  const place=(name:string,list:Exhibit[],here=false)=>!list.length?'':
    group(name,list.filter(e=>log.has(e.id)).length,list.length,`<div class="entries">${list.map(row).join('')}</div>`,here)
  const hunt=eggs.filter(e=>!e.seasonal||log.has(e.id)||keepsakes.present(keepsakes.find(e.id)!,sim.frame.when)).map(e=>{
    const spot=keepsakes.find(e.id)!
    const where=spot.room?hardwareName(modules[spot.room].name):'Outside'
    return log.has(e.id)?`<button class="egg read" data-visit="${e.id}"><b>${e.name}</b><small>${where}</small></button>`:
      `<p class="egg">${e.hint}</p>`
  })
  const here=sim.mode==='inside'?sim.pilot.room.id:undefined
  return head('Guide',tally(log.read,exhibits.length))+`<div class="panel-inner guide">
    ${group('Easter eggs',log.found,eggTotal,`<div class="hunt">${hunt.join('')}</div>`)}
    ${cabins.map(room=>place(hardwareName(room.name),exhibits.filter(e=>e.zones?.[0].room===room.id),room.id===here)).join('')}
    ${place('Outside',exhibits.filter(e=>!e.zones))}
  </div>`
}
