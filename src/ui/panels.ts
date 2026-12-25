import {icon,tool,keys,type Glyph} from './icons'
import type {Simulation} from '../simulation'

export function head(title:string){
  return `<div class="panel-header"><div class="panel-name">
    <button data-action="back" class="tool" title="Back" aria-label="Back" hidden>${icon('ChevronLeft',20)}</button>
    <h2 id="panel-title">${title}</h2></div>${tool('close','X','Close (Esc)')}</div>`
}

const toggle=(name:string,caption:string,checked:boolean)=>
  `<label class="setting switch"><span>${caption}</span><input type="checkbox" role="switch" data-pref="${name}" ${checked?'checked':''}><i aria-hidden="true"></i></label>`
const range=(name:string,caption:string,value:number,min:number,max:number)=>
  `<label class="setting slider"><span>${caption}</span>
    <input aria-label="${caption}" type="range" data-pref="${name}" min="${min}" max="${max}" step=".05" value="${value}" style="--fill:${100*(value-min)/(max-min)}%"></label>`

// Everything here is one click deep. Station, time and ground track already
// have their own buttons on screen, so they are not repeated.
export function menu(sim:Simulation){
  const button=(action:string,glyph:Glyph,label:string,hint:string,extra='')=>
    `<button data-action="${action}" title="${hint}" aria-label="${hint}"${extra}>
      ${icon(glyph,19)}<span>${label}</span></button>`
  const audio=sim.audio.enabled
  const dialog=' aria-haspopup="dialog"'
  return `<h2 id="panel-title" class="sr">Menu</h2>
    <div class="quick">
      ${button('audio',audio?'Volume2':'VolumeX','Sound',audio?'Mute (V)':'Sound (V)',` aria-pressed="${audio}"`)}
      ${button('picture','Camera','Photo','Photo (P)')}
      ${button('hide','EyeOff','Hide','Hide (H)')}
      ${button('reset','Focus','Reset','Reset (R)')}
    </div>
    <div class="preferences">
      ${range('exposure','Brightness',sim.space.exposure,.55,1.8)}
      ${range('sensitivity','Look speed',sim.controls.sensitivity,.25,2.4)}
      ${toggle('inverted','Invert Y',sim.controls.invertY)}
      ${toggle('assist','Movement assist',sim.pilot.assist)}
    </div>
    <div class="quick links">
      ${button('guide','BookOpen','Guide','Guide',dialog)}
      ${button('power','Satellite','Systems','Systems (U)',dialog)}
      ${button('help','CircleQuestionMark','Controls','Controls (?)',dialog)}
      ${button('about','Info','About','About',dialog)}
    </div>
    <button class="sr" data-action="close">Close menu</button>`
}

const binding=(name:string,button:string)=>`<div class="binding"><span>${name}</span><span>${keys(button)}</span></div>`
export function help(sim:Simulation){
  const touch=matchMedia('(pointer:coarse)').matches
  const point=touch?'Tap':'Click'
  const orbit=`Drag to orbit and ${touch?'pinch':'scroll'} to zoom.${touch?' Move two fingers to pan.':''} ${point} any part of the station to look closer. From there you can start a spacewalk or go inside a module.`
  const base=touch?'Use the stick to float and push past its edge to go faster. Drag anywhere else to turn, and twist two fingers to roll. The arrows rise and descend, and the button between them levels you out.':'Float with W A S D. Drag to turn. Press Space to rise, C to descend and X to brake.'
  const camera=touch?'Use the camera button to switch to third person. Drag two fingers to look around your astronaut and pinch to zoom.':
    'Press 4 for third person. Right-drag or hold Alt and drag to look around your astronaut. Scroll to zoom.'
  const task=sim.mode==='inside'?point+' an open hatch to float through. You can also fly through under your own control.':point+' a nearby handrail to hold on, and again to push off.'
  const note=(label:string,value:string)=>`<p><b>${label}</b> ${value}</p>`
  const section=(label:string,glyph:Glyph,body:string,open=false)=>
    `<details${open?' open':''}><summary>${icon(glyph,18)}${label}${icon('ChevronDown',16)}</summary><div>${body}</div></details>`
  return head('Controls')+`<div class="panel-inner manual">
    <p class="intro">${sim.mode==='orbit'?orbit:base+' '+task}</p>
    ${section('Movement','Move',`
      ${sim.mode==='orbit'?note('Movement',base):note('Orbit',orbit)}
      ${note('Camera',camera)}
      ${note('Free drift','Turn off movement assist in the menu to keep floating when you let go.'+(touch?' A brake button replaces Level.':''))}`,touch)}
    ${section('Discoveries','BookOpen',`
      ${note('Info',touch?'Tap an object to read about it. The info button names whatever is in the middle of the view.':
        'Point at an object. If a label appears, press I or click to read about it. Press I in an empty spot to read about the module.')}
      ${note('Guide','Open it from the menu to see what you have found and jump to anything on the list.')}
      ${note('Easter eggs','A few odd things are hidden on board and outside. Every one has a true story behind it.')}`)}
    ${section('Inside','Box',`
      ${note('Hatches',point+' an opening to glide through it. In the station map, select Glide to follow a route through several modules.')}
      ${note('Harmony',point+' a crew door to open it, the opening to float inside, or the frame to close it.')}
      ${note('Shutters',point+' a black knob in the Cupola to turn it. The aperture button opens a diagram. Select a window to toggle its shutter, or set an angle for all seven.')}
      ${note('Laptops',point+' a screen to switch its display.')}
      ${note('Airlocks','Use the hatch in the Quest crew lock or a round side hatch in Poisk.')}`)}
    ${section('Spacewalk','Helmet',`
      ${note('Handrails',point+' a nearby rail to hold on. Select it again to push off.')}
      ${note('Safety line','Center a surface within 25 m and use the cable button to move your tether. On a solar blanket, the hook seeks a nearby support.')}
      ${note('Canadarm2','Use the pause button next to the lamp to stop the arm. Release your boots to float free. Aim at the foot restraint to get back on.')}`)}
    ${section('Shortcuts','Keyboard',`<div class="binding-table">
      <div>
        ${binding('Orbit','1')}
        ${binding('Inside','2')}
        ${binding('Spacewalk','3')}
        ${binding('Camera','4')}
        ${binding('Station map','M')}
        ${binding('Shutters','Y')}
        ${binding('Ground track','G')}
        ${binding('Earth','J')}
        ${binding('Systems','U')}
        ${binding('Time','O')}
        ${binding('Pause time','K')}
        ${binding('Reset','R')}
        ${binding('Pan','Shift Drag')}
        ${binding('Hide','H')}
        ${binding('Photo','P')}
        ${binding('Sound','V')}
      </div>
      <div>
        ${binding('Float','W A S D')}
        ${binding('Rise, descend','Space C')}
        ${binding('Roll','Q E')}
        ${binding('Boost','Shift')}
        ${binding('Brake','X')}
        ${binding('Look','← ↑ ↓ →')}
        ${binding('Level','Z')}
        ${binding('Mouse look','B')}
        ${binding('Interact','F')}
        ${binding('Tether','T')}
        ${binding('Lights','L')}
        ${binding('Clouds','N')}
        ${binding('Info','I')}
        ${binding('Controls','?')}
        ${binding('Cancel','Esc')}
      </div></div>`,!touch)}
    </div>`
}

