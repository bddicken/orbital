import {exhibits,type Exhibit} from '../discovery/catalog'
import {eggs} from '../discovery/eggs'
import {eggTotal} from '../discovery/log'
import {cabins,modules} from '../station/layout'
import type {Simulation} from '../simulation'
import {hardwareName} from './labels'
import {icon} from './icons'
import {head} from './panels'

const bar=(count:number,total:number)=>
  `<span class="tally"><b>${count}</b> / ${total}</span><i style="--fill:${100*count/total}%"></i>`

/** Everything there is to read about, grouped by place. Names are not a
 * secret. The Easter eggs only give a hint until they are found. */
export function guide(sim:Simulation){
  const {log,keepsakes}=sim.discovery
  const row=(e:Exhibit)=>{
    const read=log.has(e.id)
    return `<button data-visit="${e.id}" class="${read?'read':''}">${icon(read?'CircleCheck':'ChevronRight',15)}<span>${e.name}</span></button>`
  }
  const place=(name:string,list:Exhibit[])=>!list.length?'':
    `<section><h3>${name}</h3><div class="entries">${list.map(row).join('')}</div></section>`
  const outside=exhibits.filter(e=>!e.zones)
  const hunt=eggs.filter(e=>!e.seasonal||log.has(e.id)||keepsakes.present(keepsakes.find(e.id)!,sim.frame.when)).map(e=>{
    const found=log.has(e.id),spot=keepsakes.find(e.id)!
    const where=spot.room?hardwareName(modules[spot.room].name):'Outside'
    return found?`<button class="egg read" data-visit="${e.id}">${icon('Sparkles',17)}<span><b>${e.name}</b><small>${where}</small></span></button>`:
      `<p class="egg">${icon('CircleQuestionMark',17)}<span>${e.hint}</span></p>`
  })
  return head('Guide')+`<div class="panel-inner guide">
    <div class="progress"><div>${icon('BookOpen',18)}<h3>Exhibits</h3>${bar(log.read,exhibits.length)}</div>
      <div>${icon('Sparkles',18)}<h3>Easter eggs</h3>${bar(log.found,eggTotal)}</div></div>
    <section><h3>Easter eggs</h3><div class="hunt">${hunt.join('')}</div></section>
    ${cabins.map(room=>place(hardwareName(room.name),exhibits.filter(e=>e.zones?.[0].room===room.id))).join('')}
    ${place('Outside',outside)}
  </div>`
}
