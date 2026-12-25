import {domeStep,shutterIndices,windowNames,type Shutters} from '../station/cupola'
import {head} from './panels'
import {el} from './icons'

const stops=[0,30,120,150]
function aperture(i:number){
  const side=i<6
  const angle=side?i*domeStep:0
  const x=50-(side?32.65*Math.cos(angle):0)
  const y=50-(side?32.65*Math.sin(angle):0)
  // The plan is oriented as seen from Tranquility, with W1 at port
  // and the V of W2 / W3 facing the station's direction of travel.
  const style=`left:${x}%;top:${y}%;--roll:${angle}rad`
  return `<button class="pane" data-pane="${i}" style="${style}" title="${windowNames[i]}" aria-label="${windowNames[i]}" aria-describedby="degrees-${i}">
    <span>W${i+1}<output id="degrees-${i}"></output></span>
  </button>`
}

export function shutterPanel(){
  return head('Shutters')+`<div class="panel-inner shutter-controls">
    <div class="apertures">${shutterIndices.map(aperture).join('')}</div>
    <div class="aperture-stops"><span>All</span>${stops.map((value,i)=>
      `<button data-angle="${value}">${['Close','30°','120°','Open'][i]}</button>`).join('')}</div>
  </div>`
}

export function adjust(shutters:Shutters,e:KeyboardEvent){
  const pane=(e.target as HTMLElement).closest<HTMLElement>('[data-pane]')
  if(!pane||!['ArrowLeft','ArrowDown','ArrowUp','ArrowRight'].includes(e.code))return
  e.preventDefault()
  const i=Number(pane.dataset.pane)
  const current=Math.round(shutters.goals[i]*150)
  const opening=e.code==='ArrowUp'||e.code==='ArrowRight'
  const next=opening?stops.find(v=>v>current):stops.findLast(v=>v<current)
  if(next!==undefined)shutters.set(i,next/150)
}

export function updateShutters(shutters:Shutters){
  for(const i of shutterIndices){
    const text=el('degrees-'+i)
    const pane=text.closest('button')!
    const value=Math.round(shutters.open[i]*150)
    const degrees=value+'°'
    if(text.textContent!==degrees){
      text.textContent=degrees
      pane.style.setProperty('--open',String(value/150))
    }
    const opening=String(shutters.goals[i]>.5)
    if(pane.getAttribute('aria-pressed')!==opening)pane.setAttribute('aria-pressed',opening)
  }
  for(const b of document.querySelectorAll<HTMLButtonElement>('.aperture-stops button')){
    const angle=Number(b.dataset.angle)
    const matches=String(shutters.goals.every(target=>Math.round(150*target)===angle))
    if(b.getAttribute('aria-pressed')!==matches)b.setAttribute('aria-pressed',matches)
  }
}
