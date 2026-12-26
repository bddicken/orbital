import {defineConfig,type Connect,type Plugin} from 'vite'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'

type Endpoint={
  name:string
  url:string
  ttl:number
  type:string
  valid:(raw:string)=>boolean
}
// Two fixed upstream resources. Cache across tabs, preview and dev restarts.
// NASA's public S3 object lacks CORS. CelesTrak publishes GP every two hours.
const endpoints:Endpoint[]=[
  {name:'iss-oem',type:'text/plain',ttl:3600_000,
    url:'https://nasa-public-data.s3.amazonaws.com/iss-coords/current/ISS_OEM/ISS.OEM_J2K_EPH.txt',
    valid:raw=>raw.startsWith('CCSDS_OEM_VERS')&&/1998-067-?A/.test(raw)&&raw.length>4000},
  {name:'iss-gp',type:'application/json',ttl:7200_000,
    url:'https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=json',
    valid:raw=>Number(JSON.parse(raw)?.[0]?.NORAD_CAT_ID)===25544},
]

function cache(endpoint:Endpoint) {
  const folder=join(process.cwd(),'node_modules/.cache/orbital')
  const path=join(folder,endpoint.name+'.json')
  let cached=''
  let checked=0
  let cooldown=endpoint.ttl
  let pending:Promise<void>|undefined
  const load=readFile(path,'utf8').then(value=>{
    const data=JSON.parse(value)
    if(endpoint.valid(data.cached))cached=data.cached
    if(Number.isFinite(data.checked)&&data.checked<=Date.now())checked=data.checked
    if(data.cooldown>cooldown)cooldown=data.cooldown
  }).catch(()=>{})
  async function update() {
    checked=Date.now()
    cooldown=endpoint.ttl
    try{
      const response=await fetch(endpoint.url,{signal:AbortSignal.timeout(9000)})
      if(response.status===403||response.status===404)cooldown=24*3600_000
      if(response.ok) {
        const raw=await response.text()
        if(endpoint.valid(raw))cached=raw
      }
    }catch{/* Use the last valid object or the app's bundled data. */}
    try{
      await mkdir(folder,{recursive:true})
      await writeFile(path,JSON.stringify({cached,checked,cooldown}))
    }catch{/* A read-only installation can still use the in-memory cache. */}
  }
  return async()=>{
    await load
    if(Date.now()-checked>=cooldown&&!pending)pending=update().finally(()=>{pending=undefined})
    if(pending)await pending
    return cached
  }
}
function missionData():Plugin{
  const resources=endpoints.map(p=>({...p,read:cache(p)}))
  const serve:Connect.NextHandleFunction=async (req,res,next)=>{
    if(req.method!=='GET')return next()
    const url=req.url?.split('?')[0]
    if(url==='/data/services.json'){
      res.setHeader('Cache-Control','no-store')
      res.setHeader('Content-Type','application/json')
      res.end('{"relay":true}')
      return
    }
    const resource=resources.find(p=>url==='/api/'+p.name)
    if(!resource)return next()
    const body=await resource.read()
    res.statusCode=body?200:204
    res.setHeader('Content-Type',resource.type)
    res.setHeader('Cache-Control','public, max-age='+resource.ttl/1000)
    res.end(body)
  }
  return {name:'iss-ephemeris',
    configureServer(server){server.middlewares.use(serve)},
    configurePreviewServer(server){server.middlewares.use(serve)},
  }
}
export default defineConfig({
  base:'./',
  plugins:[missionData()],
  worker:{format:'es'},
  optimizeDeps:{exclude:['naga-wasm'],include:['@azohra/meteo.grib']},
  server:{watch:{ignored:['**/.work/**','**/test-results/**','**/playwright-report/**']}},
  build:{target:'es2022',chunkSizeWarningLimit:850},
})
