import {Orbit} from './orbit'

const gp='https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=json'
const key='iss.gp.v1'
const cooldown='iss.gp.retry.v1'
const refreshPeriod=2*3600_000

function read(key:string){
  try{return localStorage.getItem(key)}catch{return null}
}
function store(key:string,value:string) {
  try{localStorage.setItem(key,value)}catch{/* Local storage is optional. */}
}

export function startUpdates(orbit:Orbit) {
  let relay=false
  let checked=0
  function restore(){
    try{
      const cached=JSON.parse(read(key)||'null')
      if(cached&&cached.time!==checked&&orbit.setElements(cached.data))checked=Number(cached.time)||0
    }catch{/* Ignore corrupt cache entries. */}
  }
  async function refresh(){
    restore()
    const now=Date.now()
    if(now>=checked&&now-checked<refreshPeriod)return
    if(!relay){
      const next=Number(read(cooldown))
      if(next>now&&next<=now+24*3600_000)return
      store(cooldown,String(now+refreshPeriod))
    }
    checked=now
    try{
      const response=await fetch(relay?'./api/iss-gp':gp,{signal:AbortSignal.timeout(11000)})
      if(response.status===403||response.status===404)store(cooldown,String(now+24*3600_000))
      if(!response.ok||response.status===204)return
      const data=await response.json()
      if(orbit.setElements(data))store(key,JSON.stringify({time:now,data}))
    }catch{/* Continue with the last valid set and the prediction file. */}
  }
  async function ephemeris(path:string){
    try{
      const response=await fetch(path,{signal:AbortSignal.timeout(11000)})
      if(response.ok&&response.status!==204)orbit.addTable(await response.text())
    }catch{/* A static site has no server-side relay. */}
  }
  restore()
  void ephemeris('./data/iss-oem.txt')
  const update=()=>{
    void refresh()
    if(relay)void ephemeris('./api/iss-oem')
  }
  void fetch('./data/services.json',{signal:AbortSignal.timeout(4000)}).then(r=>r.json()).then(config=>{
    relay=config.relay===true
  }).catch(()=>{}).finally(update)
  window.addEventListener('storage',e=>{if(e.key===key)restore()})
  window.setInterval(update,refreshPeriod)
}
