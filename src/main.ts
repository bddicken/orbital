import {Simulation} from './simulation'
import {Hud} from './ui/hud'
import {el} from './ui/icons'
import './ui/style.css'
import './ui/panels.css'
import './ui/destinations.css'
import './ui/observation.css'
import './ui/power.css'
import './ui/discovery.css'

const requested=new URLSearchParams(location.search).get('renderer')
function recover(){
  // Changing canvas APIs after startup also invalidates every resident
  // scene resource. Reload once with the fallback explicitly selected.
  const url=new URL(location.href)
  url.searchParams.set('renderer','webgl')
  location.replace(url)
}

async function graphics(){
  const canvas=el<HTMLCanvasElement>('flight')
  if(requested!=='webgpu'){
    if(requested==='webgl'||!navigator.gpu)return {canvas}
    // On phones a second set of vertex streams and translated pipelines
    // can push a cabin crossing over the device budget. WebGL can also
    // restore a lost context without navigating away from the flight.
    // Use the flight canvas itself so Three reuses this context. Leave
    // WebGPU available on devices without WebGL 2 and for explicit tests.
    if(matchMedia('(pointer:coarse)').matches&&
      canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance'}))return {canvas}
  }
  try{
    const {openWebGPU}=await import('./render/webgpu')
    const backend=await openWebGPU(canvas)
    const fail=(reason:string)=>{
      if(backend.lost)return
      backend.stop()
      console.error('WebGPU',reason)
      recover()
    }
    if(requested!=='webgpu')backend.onFailure=fail
    void backend.device.lost.then(info=>fail('Device lost. '+info.message))
    backend.device.addEventListener('uncapturederror',event=>{
      event.preventDefault()
      if(backend.lost)return
      if(requested==='webgpu')console.error('WebGPU',event.error.message)
      else fail(event.error.message)
    })
    return {canvas,backend}
  }catch(error){
    if(requested==='webgpu')throw error
    console.warn('WebGPU unavailable, using WebGL',error)
    // A canvas committed to WebGPU cannot switch context type in place.
    const replacement=canvas.cloneNode(false) as HTMLCanvasElement
    canvas.replaceWith(replacement)
    return {canvas:replacement}
  }
}

async function start(){
  const {canvas,backend}=await graphics()
  try{
    const sim=new Simulation(canvas,backend)
    const hud=new Hud(sim)
    await sim.init((status,p)=>{
      el('loading-label').textContent=status
      el<HTMLProgressElement>('progress').value=p
    })
    if(import.meta.env.DEV)Object.assign(window,sim,{sim,hud,ready:true})
  }catch(error){
    if(backend?.recover(error))return
    throw error
  }
  const loader=el('loader')
  el<HTMLProgressElement>('progress').value=100
  loader.classList.add('complete')
  window.setTimeout(()=>loader.remove(),780)
  document.body.classList.add('ready')
}
void start().catch(error=>{
  console.error(error)
  el('loader').classList.add('error')
  el('progress').hidden=true
  el('loading-label').textContent=/WebGL|WebGPU|context/i.test(String(error))
    ?'WebGPU or WebGL 2 is required. Enable hardware acceleration or try a different browser.'
    :'The station could not finish loading. Refresh to try again, or check that the model and Earth imagery are available.'
  const retry=document.createElement('button')
  retry.textContent=requested==='webgpu'?'Use WebGL':'Reload'
  retry.className='primary'
  retry.style.marginTop='22px'
  retry.onclick=requested==='webgpu'?recover:()=>location.reload()
  el('loader').append(retry)
})
