import {Build,palette as p,TAU} from '../interior/mesh'
import {orbitalModule} from './blankets'
import {polar} from './shell'
import {wings} from './ferry-wing'
import {antenna} from './rendezvous'
import {middle} from './descent'
import {serviceModule} from './service-module'

// ISS075-E-0280136 and ISS074-E-0814100 show the forward end of
// Progress and Soyuz from the docking port. Leave the probe retracted.
function dockingAdapter(b:Build,cargo:boolean){
  // Only the mating rim is bare on a docked ship. Gather the dark
  // blanket behind the retaining band and tuck it into the shoulder
  // of the orbital module (ISS075-E-0279362, ISS075-E-0145003).
  const cloth=cargo?0x36363a:0x404044,hem=0x29282c
  const rows=[
    [-.044,.646,p.bolt],[.036,.646,p.alum],[.052,.657,p.silver],[.068,.657,p.gray],
    [.073,.666,hem],[.091,.688,cloth],[.163,.703,cloth],[.257,.708,cloth],
    [.276,.709,hem],[.288,.713,cloth],[.354,.72,cloth],[.416,.729,hem],
    [.439,cargo?.705:.72,hem],
  ]
  const rings=rows.map(([z,r],j)=>Array.from({length:96},(_,i)=>{
    const a=i*TAU/96
    const loose=j>4&&j<rows.length-1
    const gather=loose?.007*Math.cos(a*23+z*8)+.004*Math.sin(a*39-z*5):0
    return polar(r+gather,a,z)
  }))
  b.loft(rings,(i,j)=>i>=5&&j%12===1?hem:rows[i][2],c=>c===hem||c===cloth?'soft':'metal')
  b.disc([0,0,.039],.65,.027,p.gray,'metal',48)
}

function ferry(b:Build,cargo:boolean){
  dockingAdapter(b,cargo)
  orbitalModule(b,cargo)
  antenna(b,false)
  antenna(b,true)
  middle(b,cargo)
  serviceModule(b,cargo)
}
export function russian(b:Build,cargo:boolean,tilt:number){
  ferry(b,cargo)
  wings(b,tilt)
}
