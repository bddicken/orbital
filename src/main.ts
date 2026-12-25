import {Simulation} from './simulation'
import {Hud} from './ui/hud'
import {el} from './ui/icons'
import './ui/style.css'
import './ui/panels.css'
import './ui/destinations.css'
import './ui/observation.css'
import './ui/power.css'
import './ui/discovery.css'

async function start(){
  const sim=new Simulation(el('flight'))
  const hud=new Hud(sim)
  const loader=el('loader')
  await sim.init((status,p)=>{
    el('loading-label').textContent=status
    el<HTMLProgressElement>('progress').value=p
  })
  el<HTMLProgressElement>('progress').value=100
  loader.classList.add('complete')
  window.setTimeout(()=>loader.remove(),780)
  if(import.meta.env.DEV)Object.assign(window,sim,{sim,hud,ready:true})
  document.body.classList.add('ready')
}
void start().catch(error=>{
  console.error(error)
  el('loader').classList.add('error')
  el('progress').hidden=true
  el('loading-label').textContent=/WebGL|context/i.test(String(error))
    ?'A WebGL 2 graphics context is required. Enable hardware acceleration or try a different browser.'
    :'The station could not finish loading. Refresh to try again, or check that the model and Earth imagery are available.'
  const retry=document.createElement('button')
  retry.textContent='Reload'
  retry.className='primary'
  retry.style.marginTop='22px'
  retry.onclick=()=>location.reload()
  el('loader').append(retry)
})
