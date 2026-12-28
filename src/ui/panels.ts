import {icon,tool,keys,type Glyph} from './icons'
import type {Simulation} from '../simulation'

export function head(title:string,note=''){
  return `<div class="panel-header"><div class="panel-name">
    <button data-action="back" class="tool" title="Back" aria-label="Back" hidden>${icon('ChevronLeft',20)}</button>
    <h2 id="panel-title">${title}</h2>${note}</div>${tool('close','X','Close (Esc)')}</div>`
}

export const section=(label:string,glyph:Glyph,body:string,open=false)=>
  `<details${open?' open':''}><summary>${icon(glyph,18)}${label}${icon('ChevronDown',16)}</summary><div>${body}</div></details>`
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
export function help(){
  const touch=matchMedia('(pointer:coarse)').matches
  const point=touch?'Tap':'Click'
  const orbit=`Drag to orbit. ${touch?'Pinch':'Scroll'} to zoom. ${point} a part to look closer.`
  const base=touch?'Use the stick to float. Push past its edge to go faster. Drag to turn and twist two fingers to roll.':
    'Float with W A S D and drag to turn. Space rises, C descends and X brakes.'
  const camera=touch?'Drag two fingers to look around your astronaut. Pinch to zoom.':
    'Press 4 for third person, then right-drag to look around. Scroll to zoom.'
  const note=(label:string,value:string)=>`<p><b>${label}</b> ${value}</p>`
  return head('Controls')+`<div class="panel-inner manual">
    ${section('Movement','Move',`
      ${note('Orbit',orbit)}
      ${note('Float',base)}
      ${note('Camera',camera)}
      ${note('Free drift','Turn off movement assist in the menu to keep floating when you let go.')}`,touch)}
    ${section('Inside','Box',`
      ${note('Hatches',point+' an opening to float through. On the map, Glide follows a route across several modules.')}
      ${note('Harmony',point+' a crew door to open it, then the opening to go in. The dial between the grilles adjusts the fans.')}
      ${note('Cupola',point+' a black knob to turn its shutter. At window 5, use the camera screen to magnify, the upper right grip to shoot and the picture to save.')}
      ${note('Destiny',point+' the black handwheel beside the WORF window to open or close the shutter.')}
      ${note('Kibo',point+' the red handwheel below either window to open or close its shutter.')}
      ${note('Zvezda','Float back from the floor window. '+point+' the green lid to swing it open or closed.')}
      ${note('Poisk',point+' the round blue shade below either window to close it. Select it again to uncover the glass.')}
      ${note('Laptops',point+' a screen to change it.')}`)}
    ${section('Spacewalk','Helmet',`
      ${note('Handrails',point+' one to hold on, and again to push off.')}
      ${note('Safety line','Center a surface within 25 m and use the cable button to move your tether.')}
      ${note('Canadarm2','Pause the arm or release your boots at any time. Aim at the foot restraint to get back on.')}
      ${note('Airlocks','Go out through the Quest crew lock or a side hatch in Poisk.')}`)}
    ${section('Discoveries','BookOpen',`
      ${note('Info',touch?'The info button describes what is in the middle of the view.':'Point at an object and press I to read about it.')}
      ${note('Guide','Lists what you have found, with hints for the Easter eggs.')}`)}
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

