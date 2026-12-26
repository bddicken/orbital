import {windowIds,windows} from '../station/viewpoints'
import {configurationDate,visiting} from '../station/visitors'
import {cabins,modules,passages,findPath,type RoomId} from '../station/layout'
import {sorties} from '../flight/pilot'
import {tool} from './icons'
import {hardwareName} from './labels'
import type {Simulation} from '../simulation'

export type StationTab='rooms'|'windows'|'earth'|'walk'|'vehicles'
export interface Explorer {
  tab:StationTab
  glide:boolean
}
const shortRole:Partial<Record<RoomId,string>>={
  kibo:'Japanese lab',logistics:'Storage',leonardo:'Storage',zarya:'Cargo block',destiny:'U.S. lab',
  columbus:'European lab',nauka:'Russian lab',rassvet:'Research module',poisk:'Research module',
}
const roomName=(id:RoomId)=>hardwareName(modules[id].name)
const roleName=(id:RoomId)=>shortRole[id]??modules[id].role
// Center, width and height as percentages of the map. Port is up and the bow
// points right, with vertical modules folded out beside their neighbors.
// The two round modules take their size from the stylesheet.
const plan:Record<RoomId,[number,number,number,number]>={
  zvezda:[11,50,17,14],zarya:[30.5,50,15,13],unity:[48,50,13,14.5],destiny:[67,50,18,14],harmony:[88,50,15.5,14.5],
  poisk:[11,30,12.5,15],nauka:[11,70,14,16.5],prichal:[11,90,0,0],rassvet:[30.5,70,12.5,15.5],
  tranquility:[48,30,15,15],beam:[30.5,30,12,14],bishop:[48,10.5,11.5,14],cupola:[65,10.5,0,0],leonardo:[67,30,16,13],
  quest:[48,70,13,14.5],crewlock:[48,90,15,13],
  kibo:[88,30,16.5,16],logistics:[88,10.5,14.5,14],columbus:[88,70,15,15.5],
}
const upright=new Set<RoomId>(['poisk','nauka','rassvet','tranquility','bishop','quest','crewlock','kibo','logistics','columbus'])
const image=(id:RoomId)=>`<img src="./views/cabin-${id}.webp" alt="" width="190" height="106">`

function deck(glide:boolean,here?:RoomId){
  const tunnels=(kind:string,link=false)=>passages.map(p=>{
    const [x1,y1]=plan[p.from.id],[x2,y2]=plan[p.to.id]
    return `<line class="${kind}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${link?` data-link="${p.to.id}"`:''}/>`
  }).join('')
  const rooms=cabins.map(r=>{
    const selected=here===r.id
    const [x,y,w,h]=plan[r.id]
    const title=r.id==='crewlock'?'Crew lock':r.id==='logistics'?'Logistics':r.name
    const shape=!w?'round':upright.has(r.id)?'upright':'level'
    return `<button data-place="${r.id}" data-room="${r.id}" class="${shape}" style="--x:${x}%;--y:${y}%;--w:${w}%;--h:${h}%"
      aria-current="${selected?'location':'false'}" aria-label="${roomName(r.id)}">
      <span class="hull">${image(r.id)}</span>
      <span class="module-name">${title}</span>
    </button>`
  }).join('')
  return `<div class="deck"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    ${tunnels('tunnel')}${tunnels('bore')}${tunnels('route',true)}</svg>${rooms}</div>
    <div class="deck-bar"><div id="room-detail">${here?roomDetail(here,here):''}</div>
    ${here?`<div class="chooser">${choose('direct','Jump',!glide)}${choose('glide','Glide',glide)}</div>`:''}</div>`
}

function roomDetail(id:RoomId,origin?:RoomId){
  const count=origin?findPath(origin,id).length:0
  const distance=!origin?'':count===0?'Here':count===1?'1 hatch':count+' hatches'
  return `<b>${roomName(id)}</b><span>${roleName(id)}</span>${distance?`<small>${distance}</small>`:''}`
}

export function describeRoom(box:HTMLElement,id:RoomId){
  const area=box.querySelector<HTMLElement>('#room-detail')
  if(!area||area.dataset.roomId===id)return
  const here=box.querySelector<HTMLElement>('[aria-current=location]')?.dataset.room as RoomId|undefined
  area.dataset.roomId=id
  area.innerHTML=roomDetail(id,here)
  if(!here)return
  const path=findPath(here,id)
  const links=new Set(path.map(gate=>gate.connection.to.id))
  for(const wire of box.querySelectorAll<SVGElement>('[data-link]'))
    wire.classList.toggle('path',links.has(wire.dataset.link as RoomId))
  const stops=new Set(path.map(gate=>gate.destination.id))
  for(const item of box.querySelectorAll<HTMLElement>('[data-room]'))
    item.classList.toggle('path',stops.has(item.dataset.room as RoomId))
}

const card=(key:string,img:string,title:string,sub='',ship=false)=>`
  <button data-${ship?'ship':'place'}="${key}">
    <img src="./views/${img}.webp" alt="" width="544" height="278">
    <span>${title}${sub?`<small>${sub}</small>`:''}</span>
  </button>`
const choose=(action:string,name:string,active:boolean)=>
  `<button data-action="${action}" aria-pressed="${active}">${name}</button>`

export function station(sim:Simulation,{tab,glide}:Explorer){
  const tabs=[choose('room-tab','Inside',tab==='rooms'),choose('window-tab','Windows',tab==='windows'),
    choose('observe','Earth',tab==='earth'),
    choose('walk-tab','Spacewalk',tab==='walk'),choose('vehicle-tab','Vehicles',tab==='vehicles')]
  const here=sim.mode==='inside'?sim.pilot.room.id:undefined
  const inner=()=>{
    switch(tab){
      case 'windows':return `<div class="cards">${windowIds.map(id=>card('window/'+id,'window-'+id,windows[id].name.replace(' · ',' '))).join('')}</div>`
      case 'earth':return '<div id="observer"></div>'
      case 'vehicles':return `<div class="cards">${visiting.map(ship=>card(ship.id,ship.id,ship.name,ship.port,true)).join('')}</div>
        <p class="caption">Docked on ${configurationDate}</p>`
      case 'walk':return `<div class="cards">${card('eva/arm','arm','Canadarm2')}${Object.entries(sorties).map(([k,s])=>card('eva/'+k,k,hardwareName(s.name))).join('')}</div>`
      default:return deck(glide,here)
    }
  }
  // The tabs name the panel, so its title is only for screen readers.
  return `<div class="panel-header"><h2 id="panel-title" class="sr">Explore</h2>
    <div class="chooser station-tabs">${tabs.join('')}</div>${tool('close','X','Close (Esc)')}</div>
    <div class="panel-inner explore">${inner()}</div>`
}
