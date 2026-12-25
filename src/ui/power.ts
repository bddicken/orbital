import type {Simulation} from '../simulation'
import {joints,radians,type Wing,type JointAngles} from '../station/angles'
import {serviceModules,type ServiceWing} from '../station/service-arrays'
import {parked} from '../station/thermal'
import {clock} from './track'
import {el,icon} from './icons'

// Zenith schematic. Keep the forward/aft wings on their physical sides
// and their targets large enough to select even on edge-on passes.
function wing(key:Wing,at:number,forward:boolean){
  return `<button class="wing ${forward?'forward':'aft'}" style="--at:${at}" data-joint="${key}"
    title="Wing ${key}"><b>${key}</b><span id="angle-${key}"></span>
    <i class="wafers" aria-hidden="true"><i></i><i></i></i></button>`
}
function side(port:boolean){
  const key=port?'port':'starboard',bank=port?'P1':'S1'
  return `<button class="truss-angle ${key}" data-joint="${key}" title="${port?'Port':'Starboard'} truss">
      <b>${port?'Port':'Starboard'}</b><i></i><span id="angle-${key}"></span></button>
    <button class="cooling ${key}" data-joint="${bank}" title="${port?'Port':'Starboard'} radiators">
      <i aria-hidden="true"><i></i><i></i><i></i></i><b>${bank}</b><span id="angle-${bank}"></span>
    </button>`
}
const diagram=`<div id="systems-map" aria-label="Station viewed from above">
  <i class="girder"></i>
  <svg viewBox="0 0 180 280" aria-hidden="true" class="station-outline">
    <defs>
      <linearGradient id="shield-tint"><stop stop-color="#425873"/><stop offset=".42" stop-color="#758aa6"/><stop offset="1" stop-color="#324965"/></linearGradient>
      <linearGradient id="shield-end" x2="0" y2="100%"><stop stop-color="#788eac"/><stop offset=".64" stop-color="#415677"/><stop offset="1" stop-color="#314765"/></linearGradient>
    </defs>
    <g stroke="#8ba4bb" stroke-width="1.1" stroke-linejoin="round" fill="url(#shield-tint)">
      <path d="m90 9-5 6h10zM87 24h6v20h-6z" fill="#9abfd2"/>
      <path d="M84 42h12v12l4 5v18l-3 4v6h-14v-6l-3-4V59l4-5z"/>
      <rect x="78.5" y="87" width="23" height="48" rx="6"/>
      <path d="M67 63h49v11H67z"/>
      <rect x="13" y="57" width="57" height="23" rx="6" fill="url(#shield-end)"/>
      <rect x="111" y="57" width="43" height="23" rx="6" fill="url(#shield-end)"/>
      <path d="M5 64h8v10H5zm26-7V43h21v14zm123 7h4v9h-4z"/>
      <path d="M80 145h19v38H80zm-1 47 6-5h10l6 5v32l-6 5H85l-6-5zM85 181h10v12h-10z"/>
      <path d="M83 229h14v10H83zM79 241l6-4h10l6 4v28H79z"/>
      <path d="M71 152h40v12H71zM83 274h14" fill="none" stroke-width="2"/>
      <rect x="42" y="147" width="31" height="20" rx="4" fill="url(#shield-end)"/>
      <rect x="108" y="150" width="22" height="18" rx="6" fill="url(#shield-end)"/>
      <path d="M47 167h18v23H47zm23 82h9v6h-9zm31 0h9v6h-9z"/>
      <path d="M14 245h55v15H14zm96 0h58v15h-58z" fill="#34476b"/>
      <path d="M31 246v13m19-13v13m75-13v13m21-13v13M30 58v21m21-21v21m73-20v20m16-20v20M79 99h22m-22 11h22m-22 11h22m-21 80h20m-20 13h20" fill="none" opacity=".75"/>
      <path d="M5 131h170v18H5z" fill="#283e59"/>
      <path d="m6 132 17 16 17-16 17 16 17-16 17 16 17-16 17 16 17-16 17 16 15-16m-95 0v16m23-16v16" fill="none"/>
    </g>
  </svg>
  ${wing('2B',0,true)}${wing('4A',1,true)}${wing('1A',6,true)}${wing('3B',7,true)}
  ${side(true)}${side(false)}
  ${wing('4B',0,false)}${wing('2A',1,false)}${wing('3A',6,false)}${wing('1B',7,false)}
  <button id="module-inset" data-systems="modules" aria-label="Module arrays" title="Module arrays"></button>
  <div class="diagram-key port"><i></i>Solar wings</div>
  <div class="diagram-key starboard"><i></i>Radiators</div>
</div>`

function moduleWing(name:ServiceWing,side:'port'|'starboard'){
  const long=name==='Zvezda',folded=name==='Zarya'
  const leaves=long?9:4
  const panels=[]
  for(let i=0;i<leaves;i++){
    const h=long?i<5?18:21:i?21:11
    const w=long?16:i?32:16
    const x=long?3+i*16:folded?48+10*i:19+(i?16+32*(i-1):0)
    const y=folded?.44*(86-x):0
    const strips=long||i===0?2:4
    const path=Array.from({length:strips-1},(_,j)=>`M${(j+1)*w/strips} 2V${h}`).join('')
    const leaf=`<rect x=".65" y="2" width="${w-1.3}" height="${h-2}" rx=".32"/>
      <path d="${path}M1 ${h*.55}H${w-1}" stroke="#97abc8" stroke-width=".65"/>`
    panels.push(`<g transform="translate(${x} ${y}) ${folded?'skewY(-29)':''}">
      ${leaf}<g transform="scale(1 -1)">${leaf}</g></g>`)
  }
  return `<button data-joint="${name}-${side}" class="module-wing ${side}" aria-label="${name} ${side}" title="${name} ${side}">
    <svg viewBox="0 -32 150 64" aria-hidden="true" fill="#28425f" stroke="#c1e1ee" stroke-width="1.1" stroke-linecap="round">
      <path d="M0 0h${folded?75:long?147:130}" stroke="#9bbed6" stroke-width="2.4"/>
      <g transform="${folded?'translate(-11 4) scale(1.24 .85)':''}">${panels.join('')}</g>
      ${long?'<path d="M147 0h3m-3 14h3"/>':''}
    </svg></button>`
}
const moduleMap=`<div id="module-map" hidden aria-label="Module arrays">
  <span>Port</span><span>Module</span><span>Starboard</span>
  ${serviceModules.map(name=>`
    ${moduleWing(name,'port')}
    <div class="module-name"><b>${name}</b><span id="bearing-${name}">${name==='Zarya'?'Folded':''}</span></div>
    ${moduleWing(name,'starboard')}`).join('')}
</div>`
export function power(){
  return `<div class="panel-inner power">
    <div class="equipment-top"><strong id="angle-mode"></strong><span id="system-time"></span></div>
    ${diagram}${moduleMap}
    <div class="inspect-caption">
      <button class="link" data-systems="modules" id="module-toggle" aria-controls="module-map">Module arrays ${icon('ChevronRight',15)}</button>
      <div><button class="link" data-joint="impact">P4 impact ${icon('ArrowUpRight',15)}</button>
      <button class="link" data-joint="panel7">Panel 7 ${icon('ArrowUpRight',15)}</button></div></div>
    <section id="module-guide" class="system-control" hidden>
      <div class="system-row"><h3>Tracking</h3></div>
      <p class="caption">Select either wing to follow it. The angle measures rotation from the top of the station toward the rear.</p>
      <p class="caption">Zvezda turns in 22.5° steps. Nauka tracks the Sun continuously in this model. Zarya’s wings have been folded since 2007 to leave room for the radiators.</p>
      <p class="caption">These angles are simulated. The live feed covers the main truss.</p>
    </section>
    <div id="truss-controls">
    <section class="system-control">
      <div class="system-row"><h3>Radiators</h3>
        <div class="chooser"><button data-action="park">Parked</button><button data-action="track-sun">Tracking</button></div></div>
      <p class="caption" id="system-radiators"></p>
    </section>
    <section class="system-control">
      <div class="system-row"><h3>Telemetry</h3>
        <button class="link" data-action="downlink">${icon('Radio',17)}<span></span></button></div>
      <p class="caption" id="system-telemetry" role="status"></p>
    </section>
    </div>
    <div class="panel-actions">
      <button class="link" data-action="track">${icon('Globe2',16)}Ground track</button>
      <button class="link" data-action="time">${icon('Clock3',16)}Time</button>
    </div>
  </div>`
}

function text(element:HTMLElement,value:string){
  if(element.textContent!==value)element.textContent=value
}
function control(action:string){
  return document.querySelector<HTMLButtonElement>('.power [data-action="'+action+'"]')!
}
const signed=(v:number)=>(v<0?'−':'+')+Math.abs(v).toFixed(0)+'°'
export function powerDiagram(sim:Simulation,modules:boolean){
  el('systems-map').hidden=el('truss-controls').hidden=modules
  el('module-map').hidden=el('module-guide').hidden=!modules
  const button=el('module-toggle')
  button.dataset.systems=modules?'truss':'modules'
  button.innerHTML=modules?icon('ChevronLeft',15)+'Main truss':'Module arrays '+icon('ChevronRight',15)
  updatePower(sim)
}
export function updatePower(sim:Simulation){
  const {frame,time,downlink}=sim
  const {arrays,radiators}=sim.exterior
  text(el('system-time'),clock(frame.when)+' UTC')
  if(!el('module-map').hidden){
    text(el('angle-mode'),'Russian segment')
    arrays.service.wings.forEach((pair,name)=>{
      if(name!=='Zarya')text(el('bearing-'+name),((pair.rotation.z/radians+360)%360).toFixed(1)+'°')
    })
    return
  }
  const measured=sim.measured
  const angles:JointAngles={...arrays.angles(),P1:radiators.angles.P1/radians,S1:radiators.angles.S1/radians}
  for(const key of joints){
    const value=angles[key]
    const readout=el('angle-'+key)
    const angle=(Math.abs(value)<.05?0:value>359.95?0:value).toFixed(1).replace('-','−')+'°'
    if(readout.textContent===angle)continue
    text(readout,angle)
    const part=readout.parentElement!
    const dial=part.querySelector('i')!
    if(part.classList.contains('truss-angle'))dial.style.transform=`rotate(${value}deg)`
    else dial.style.setProperty('--width',String(.46+.54*Math.abs(Math.sin(value*radians+(key==='P1'||key==='S1'?Math.PI/2:0)))))
  }
  const moving=radiators.moving||arrays.moving
  text(el('angle-mode'),(measured?'Telemetry':'Simulated')+(moving?(time.rate?' · Turning':' · Paused'):''))
  const parkedButton=control('park'),trackingButton=control('track-sun')
  parkedButton.disabled=trackingButton.disabled=!!measured
  parkedButton.setAttribute('aria-pressed',String(!measured&&!radiators.auto))
  trackingButton.setAttribute('aria-pressed',String(!measured&&radiators.auto))
  const mode=measured?'The banks follow the latest measured positions. Disconnect to change the simulation.':
    radiators.auto?'The panels turn edge-on to the Sun in daylight and face Earth in eclipse.':
    'The banks hold example angles from NASA’s thermal model ('+signed(parked.P1)+' port, '+signed(parked.S1)+' starboard).'
  text(el('system-radiators'),mode+(!time.rate&&radiators.moving?' Resume time to see them turn.':''))
  const button=control('downlink')
  text(button.querySelector('span')!,downlink.active?'Disconnect':downlink.state==='unavailable'?'Retry':'Connect')
  const msg=measured?'ISS Live · Readings from '+clock(downlink.epoch)+' UTC. The model follows all twelve joints.':
    downlink.active&&!time.live?'Only the live clock uses telemetry. Return to current time to follow the feed.':
    downlink.state==='connecting'?'Listening for twelve fresh readings from ISS Live. The simulation continues while you wait.':
    downlink.state==='receiving'?'The last readings have expired. Using simulated angles while waiting for a new set.':
    downlink.state==='unavailable'?'No fresh readings from ISS Live. Joint angles are simulated. Orbital tracking is independent.':
    'Use the public ISS Live feed from Lightstreamer when available. Only the live clock uses these readings.'
  text(el('system-telemetry'),msg)
}
