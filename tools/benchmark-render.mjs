// Use the Vite dev server, or set BENCH_BUILD=1 for an offline production build.
// QUALITY=high FRAMES=360 node tools/benchmark-render.mjs kibo window/dome eva/truss
// WIDTH=1920 HEIGHT=1200 RATE=30 FRAMES=480 npm run bench:render -- cupola
// BENCH_BUILD=1 WIDTH=1280 HEIGHT=760 DPR=1 QUALITY=high PAN=0 SETTLE_MS=9000 FRAMES=150 npm run bench:render -- destiny kibo cupola
// GRAPHICS='{"resolution":180,"aa":4}' overrides individual controls on the selected preset.
// Use 'fixed' for a controlled 1.5x run (subject to the device and pixel caps).
// Compare the same browser, hardware, window size and quality with other GPU jobs idle.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {extname,join} from 'node:path'

// Keep the simulator handle private to this in-memory build. Playwright
// fulfills requests locally so the benchmark never writes to dist or
// competes with a running dev server for its port.
async function packaged(){
  const {build}=await import('vite')
  const result=await build({
    logLevel:'error',build:{write:false,copyPublicDir:false},
    plugins:[{name:'benchmark-entry',enforce:'pre',transform(code,id){
      if(id.endsWith('/src/main.ts'))return code.replace('import.meta.env.DEV','true')
    }}],
  })
  const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.woff2':'font/woff2'}
  const files=new Map()
  for(const {output} of [result].flat())for(const file of output){
    const body=file.type==='chunk'?file.code:file.source
    files.set(file.fileName,{body:typeof body==='string'?body:Buffer.from(body),contentType:types[extname(file.fileName)]})
  }
  return (route,url)=>{
    const name=decodeURIComponent(url.pathname.slice(1))||'index.html'
    if(name.includes('..')||name.includes('\\'))return route.abort()
    if(files.has(name))return route.fulfill(files.get(name))
    const path=join('public',name)
    return existsSync(path)?route.fulfill({path}):route.fulfill({status:404})
  }
}

const offline=process.env.BENCH_BUILD==='1'
const base=offline?'http://localhost/':process.env.ORBITAL_URL??'http://localhost:5173/'
const origin=new URL(base).origin
const preset=process.env.QUALITY??'medium'
const graphics=JSON.parse(process.env.GRAPHICS??'{}')
assert.ok(graphics&&typeof graphics==='object'&&!Array.isArray(graphics),'GRAPHICS must be a JSON object')
const quality=({low:'fast',medium:'auto',high:'ultra',fixed:'high'})[preset]
const frames=Number(process.env.FRAMES??240)
const rate=Number(process.env.RATE??1)
const pan=Number(process.env.PAN??1.5)
const settle=Number(process.env.SETTLE_MS??0)
const viewport={width:Number(process.env.WIDTH??1512),height:Number(process.env.HEIGHT??982)}
const deviceScaleFactor=Number(process.env.DPR??2)
const views=process.argv.length>2?process.argv.slice(2):['orbit','eva/truss','kibo','cupola','window/worf','destiny']
assert.equal(typeof quality,'string','QUALITY must be low, medium, high, or fixed')
assert.ok(Number.isInteger(frames)&&frames>=30,'Use at least 30 frames')
assert.ok(Number.isFinite(rate)&&rate>=0&&rate<=600,'RATE must be between 0 and 600')
assert.ok(Number.isFinite(pan)&&pan>=0,'PAN must be a nonnegative number')
assert.ok(Number.isFinite(settle)&&settle>=0,'SETTLE_MS must be a nonnegative number')
assert.ok(Object.values(viewport).every(v=>Number.isInteger(v)&&v>0)&&Number.isFinite(deviceScaleFactor)&&deviceScaleFactor>0,'Invalid display size')
const respond=offline?await packaged():undefined
const browser=await chromium.launch({channel:'chromium',args:['--enable-gpu']})
try{
  const page=await browser.newPage({viewport,deviceScaleFactor})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',message=>{
    if(message.type()==='error'&&!/Failed to load resource|CORS policy/i.test(message.text()))
      errors.push(message.text())
  })
  await page.route(/^https?:/,route=>{
    const url=new URL(route.request().url())
    if(url.origin!==origin||url.pathname.startsWith('/api/'))return route.abort()
    return respond?respond(route,url):route.continue()
  })
  await page.addInitScript(quality=>{
    localStorage.setItem('orbital.preferences.1',JSON.stringify({quality}))
  },quality)
  await page.goto(base,{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>window.ready&&window.sim,null,{timeout:45000})
  const hardware=await page.evaluate(async ({quality,graphics})=>{
    const s=window.sim
    s.renderer.setAnimationLoop(null)
    s.space.weather=false
    s.overview.drift=false
    // Preferences migrate the legacy fixed scale to the adaptive preset.
    if(quality==='high')s.quality=quality
    if(Object.keys(graphics).length)s.tuneGraphics(graphics)
    await s.pilot.hull.prepare(s.exterior.meshes)
    return {gpu:s.deviceName(),limited:s.limited,quality:s.quality,initialScale:s.automaticScale,
      graphics:s.graphics.values,msaa:s.optics.active?s.optics.full.samples:s.optics.canvasSamples}
  },{quality,graphics})
  assert.equal(hardware.quality,quality)
  for(const [key,value] of Object.entries(graphics))assert.equal(hardware.graphics[key],value,'Unsupported setting '+key)
  console.log({browser:browser.version(),offline,preset,...hardware,viewport,deviceScaleFactor,frames,rate,pan,settle})
  if(/swiftshader|llvmpipe/i.test(hardware.gpu))console.warn('Software rendering detected')
  const results=[]
  for(const view of views){
    const result=await page.evaluate(async({view,frames,rate,pan,settle,initialScale})=>{
      const s=window.sim,r=s.renderer,epoch=Date.parse('2026-12-24T06:13:00Z')
      const enter=async()=>{
        s.time.seek(epoch,1)
        s.frame=s.orbit.frame(epoch)
        s.controls.clear()
        await s.go(view)
        const mode=view==='orbit'?'orbit':view==='eva'||view.startsWith('eva/')?'eva':'inside'
        if(s.mode!==mode||(mode==='inside'&&!view.startsWith('window/')&&s.pilot.room.id!==view)||
           (view.startsWith('eva/')&&s.sortie!==view.slice(4)))throw Error('Could not enter '+view)
        if(view==='orbit')s.overview.home(s.frame)
        s.last=0
        s.snap=true
      }
      const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      await enter()
      // Allow streaming, reflections and shaders to settle before the timed pan.
      for(let i=0;i<180;i++){
        s.loop(await tick())
        if(i>=60&&!s.interior.fittings?.active&&!s.cabinStream.active&&
           !s.space.terrain.requests.size&&!s.space.terrain.pending.length)break
      }
      await enter()
      s.time.seek(epoch,rate)
      // Keep one slow scene from lowering the starting resolution of the next.
      if(!s.graphics.values.resolution){s.automaticScale=initialScale;s.resize()}
      if(settle){
        const stop=performance.now()+settle
        while(performance.now()<stop)s.loop(await tick())
        s.time.seek(epoch,rate)
        s.last=0
        s.snap=true
      }
      const sizes=[s.resolution.toArray().join('×')]
      let scale=r.getPixelRatio()
      let last=await tick(),wall=performance.now(),elapsed=0
      s.loop(last)
      // rAF timestamps can snap to refresh boundaries even when callbacks
      // arrive between them. Record both clocks without waiting on the GPU.
      const intervals=[],arrivals=[]
      for(let i=0;i<frames;i++){
        const now=await tick(),start=performance.now(),dt=now-last
        arrivals.push(start-wall)
        wall=start
        elapsed+=dt
        if(view!=='orbit'&&pan)s.controls.look.x=pan*Math.cos(elapsed*.0038)*Math.min(3,dt*.06)
        s.loop(now)
        if(scale!==r.getPixelRatio()){
          scale=r.getPixelRatio()
          sizes.push(s.resolution.toArray().join('×'))
        }
        intervals.push(dt)
        last=now
      }
      // Avoid any synchronous GPU readbacks during the measurement.
      if(r.getContext().getError()||r.getScissorTest()||r.getRenderTarget())throw Error('Unexpected render state in '+view)
      intervals.sort((a,b)=>a-b)
      arrivals.sort((a,b)=>a-b)
      const percentile=(p,values=intervals)=>Number(values[Math.ceil(p*frames)-1].toFixed(1))
      return {view,resolution:sizes.join(' → '),
        fps:Number((1000*frames/elapsed).toFixed(1)),p50ms:percentile(.5),p95ms:percentile(.95),
        p99ms:percentile(.99),over25ms:intervals.filter(t=>t>25).length,
        wallP50ms:percentile(.5,arrivals),wallP95ms:percentile(.95,arrivals)}
    },{view,frames,rate,pan,settle,initialScale:hardware.initialScale})
    results.push(result)
    assert.deepEqual(errors,[])
  }
  console.table(results)
}finally{await browser.close()}
