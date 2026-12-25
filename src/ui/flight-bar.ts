import {icon,tool,type Glyph} from './icons'
import type {Quality} from '../simulation'

const mode=(id:string,name:string,glyph:Glyph,num:number)=>
  `<button type="button" data-action="mode-${id}" aria-pressed="${num===1}" aria-keyshortcuts="${num}"
   title="${name} (${num})">${icon(glyph,17)}<span>${name}</span></button>`
// Automatic resolution is the middle step. It already reaches the old fixed
// High scale on a fast device, and backs off on a slow one.
function graphics(id:Quality,name:string,columns:2|3|4|5){
  // Two pixels of space between cells keep the finer grids legible at 1×.
  const cell=columns===2?7:columns===3?4:columns===4?3:2
  const step=cell+2,size=columns*step-2
  const pixels=Array.from({length:columns*columns},(_,i)=>
    `<rect x="${i%columns*step}" y="${Math.floor(i/columns)*step}" width="${cell}" height="${cell}" rx="${cell*.18}"/>`).join('')
  return `<button type="button" data-quality="${id}" title="${name} graphics" aria-label="${name} graphics">
    <svg class="glyph" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="currentColor">${pixels}</svg>
  </button>`
}

/** `finest` adds Ultra, for devices that can draw it. */
export function layout(finest=false){
  return `<div id="hud">
    <div class="rim"></div>
    <header>
      <button class="location" data-action="station" title="Station (M)" aria-keyshortcuts="M" aria-haspopup="dialog">
        <img width="36" height="34" src="./orbital.svg" alt="">
        ${icon('Map',18)}
        <span id="local-title">Explore</span>${icon('ChevronDown',15)}
      </button>
      <nav class="modes glass" aria-label="View">
        ${mode('orbit','Orbit','Orbit',1)}
        ${mode('inside','Inside','Box',2)}
        ${mode('eva','Spacewalk','Helmet',3)}
      </nav>
      <div class="corner">
        <div class="quality glass" role="group" aria-label="Graphics">
          ${graphics('fast','Low',2)}
          ${graphics('auto','Medium',3)}
          ${graphics('ultra','High',4)}
          ${finest?graphics('max','Ultra',5):''}
          <button type="button" data-action="graphics" title="Graphics settings" aria-label="Graphics settings"
            aria-haspopup="dialog" aria-expanded="false" aria-controls="panel">${icon('SlidersHorizontal',18)}</button>
        </div>
        <div class="tools glass">${tool('menu','Menu','Menu')}</div>
      </div>
    </header>
    <div id="reticle"></div>
    <div id="focus-mark" hidden></div>
    <svg id="sight-frame" aria-hidden="true"><path/></svg>
    <div id="sight" hidden><i></i><span></span><kbd>I</kbd></div>
    <button id="focus-label" data-action="reset" title="Overview" hidden><span></span>${icon('X',15)}</button>
    <div id="hint"></div>
    <div class="touch-walk glass">
      <button data-hold="Space" aria-label="Rise">${icon('ArrowUp',22)}</button>
      <button data-action="level" aria-label="Level">${icon('Level',22)}</button>
      <button data-hold="KeyX" aria-label="Brake" hidden>${icon('Hand',20)}</button>
      <button data-hold="KeyC" aria-label="Descend">${icon('ArrowDown',22)}</button>
    </div>
    <div id="action-box">
      <button id="context" data-action="interact" hidden></button>
      <button id="read-more" data-action="inspect" hidden>${icon('Info',17)}<span></span></button>
      <button id="step-inside" data-action="enter-focus" hidden>${icon('DoorOpen',17)} Inside</button>
    </div>
    <div class="footer">
      <button class="ground" data-action="track" title="Track (G)" aria-label="Ground track">
        <canvas id="minimap" width="528" height="264"></canvas>
        <span class="readout">
          <span class="where"><span id="place">Earth</span>${icon('ChevronRight',15)}</span>
          <span class="measurements"><span><b id="altitude"></b> km</span><span><b id="speed"></b> km/h</span></span>
        </span>
      </button>
      <div class="flight">
        <div class="readout">
          <span id="local-sub"></span>
          <span id="tether-meter" hidden><i></i></span>
        </div>
        <div class="flight-tools glass">
          <button data-action="perspective" aria-keyshortcuts="4" class="tool" id="perspective"></button>
          <div class="divider"></div>
          <div id="cabin-tools" hidden>
            ${tool('cabin-light','Lightbulb','Lights (L)')}
            <button class="tool" data-action="shutters" aria-label="Shutters" aria-keyshortcuts="Y" title="Shutters (Y)" aria-haspopup="dialog" hidden>${icon('Aperture',19)}</button>
            <button id="view-clouds" data-action="clouds" class="tool" hidden></button>
          </div>
          <div id="eva-tools" hidden>
            ${tool('lamp','Flashlight','Lamp (L)')}
            ${tool('clip','Cable','Tether (T)')}
          </div>
        </div>
      </div>
      <div class="time-widget glass">
        <button data-action="time" id="clock" title="Time (O)" aria-label="Time">
          <span id="phase"></span>
          <span id="utc"></span><span class="unit">UTC</span>
          <span id="signal"><i></i><span>Live</span></span>
          ${icon('ChevronUp',14)}
        </button>
        <div class="divider"></div>
        <button class="tool" data-action="pause" id="play" aria-label="Pause" title="Pause (K)">${icon('Pause',16)}</button>
      </div>
    </div>
  </div>
  <div id="joystick" aria-hidden="true">
    ${[0,90,180,270].map(turn=>`<svg viewBox="0 0 12 8" style="--turn:${turn}deg"><path d="m2 6 4-4 4 4"/></svg>`).join('')}
    <span></span></div>
  <button id="reveal" data-action="hide" aria-label="Show controls" title="Show (H)">${icon('Eye')}</button>
  <div id="veil"></div><div class="small-loading" role="status"><span></span>Loading view</div>
  <div id="notice" role="status"></div>
  <aside id="fact" aria-labelledby="fact-title" hidden></aside>
  <div id="shade" hidden></div>
  <div id="panel" class="panel" role="dialog" aria-modal="true" aria-labelledby="panel-title" hidden></div>`
}

