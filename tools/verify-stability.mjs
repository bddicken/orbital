// Reproduce a sunlit truss with a narrow panel gap and a slow first
// visit inside. Exercise the packaged app, including its normal controls.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import sharp from 'sharp'
import {backendURL,gpuFlags,packaged} from './packaged.mjs'

const origin='http://localhost/'
const start=Date.parse('2026-12-27T13:29:00Z')
const serve=await packaged()
const browser=await chromium.launch({channel:'chromium',args:['--enable-gpu',...gpuFlags]})
const page=await browser.newPage({viewport:{width:960,height:600},deviceScaleFactor:1})
const wait=fn=>page.waitForFunction(fn,null,{timeout:90000})
const errors=[]
page.on('pageerror',error=>errors.push(error.message))
page.on('console',m=>{
  if(m.type()==='error'&&!/Failed to load resource|blocked by|CORS policy|Fetch API cannot load/i.test(m.text()))
    errors.push(m.text().slice(0,500))
})
const equipment=Promise.withResolvers()
let requests=0
await page.route(/^https?:/,async route=>{
  const url=route.request().url()
  if(!url.startsWith(origin))return route.abort()
  if(url.includes('/detail/destiny.glb')){
    requests++
    await equipment.promise
  }
  return serve(route)
})
await page.addInitScript(()=>{
  localStorage.setItem('orbital.preferences.1',JSON.stringify({quality:'max',graphics:{resolution:100}}))
})

async function shadows(){
  await page.evaluate(async start=>{
    const s=window.sim
    s.renderer.setAnimationLoop(null)
    s.pacing.gate=()=>true
    s.pacing.sample=()=>undefined
    s.overview.drift=false
    s.space.weather=false
    s.time.seek(start,0)
    await s.pilot.hull.prepare(s.exterior.meshes)
    // Keep the array geometry and the background fixed. The orbital Sun,
    // actual shadow caches and camera-relative shader transforms still run.
    const sky=s.space.render.bind(s.space),point=s.exterior.point
    const frame=s.orbit.frame(start)
    s.space.render=(_, ...args)=>sky(frame,...args)
    s.exterior.point=()=>{}
    const v=s.camera.position
    s.overview.inspect(v.clone().set(0,-3,0),v.clone().set(-23,11,17))
    s.last=0
    s.snap=true
    s.loop(100000)
    await s.pipelines.idle()
    const key=s.exterior.sun
    if(!s.exterior.nearby.disc.variant.on||key.intensity<1)throw Error('Expected a sunlit Ultra view')
    key.shadow.needsUpdate=true
    s.exterior.nearby.reset()
    for(let i=1;i<=9;i++)s.loop(100000+50*i)
    window.sample=time=>{
      s.time.seek(start+time,0)
      s.loop(100500+time)
      return s.canvas.toDataURL().split(',')[1]
    }
    window.resume=()=>{
      s.exterior.point=point
      s.space.render=sky
      s.last=0
      s.snap=true
      s.renderer.setAnimationLoop(s.loop)
    }
  },start)
  // Count pixels that abruptly reverse brightness, allowing steady
  // motion of a sunlit edge. The uncorrected shot has hundreds of them.
  let previous,last,flips,change=0
  for(let time=0;time<=5000;time+=100){
    const png=await page.evaluate(t=>window.sample(t),time)
    const data=await sharp(Buffer.from(png,'base64')).greyscale().raw().toBuffer()
    if(!previous){
      last=new Int16Array(data.length)
      flips=new Set()
    }else for(let j=0;j<data.length;j++){
      const delta=data[j]-previous[j]
      change+=Math.abs(delta)
      if(Math.abs(delta)>32&&Math.abs(last[j])>32&&delta*last[j]<0)flips.add(j)
      if(Math.abs(delta)>=3)last[j]=delta
    }
    previous=data
  }
  assert.ok(change>previous.length,'Sunlight never moved')
  assert.ok(flips.size<30,flips.size+' pixels repeatedly jumped by more than 32 grey levels')
  console.log('Ultra truss, 5 seconds, abrupt reversals',flips.size)
  await page.evaluate(()=>window.resume())
}

async function arrival(){
  await page.evaluate(()=>{
    const s=window.sim
    const entries=performance.getEntriesByType.bind(performance)
    performance.getEntriesByType=type=>type==='resource'?
      [...entries(type),...Array(7).fill({responseStart:1,responseEnd:5000,encodedBodySize:6e6})]:entries(type)
    s.announcements('Test notice')
    const step=s.step.bind(s)
    s.step=now=>{
      step(now)
      if(s.mode!=='inside'||window.first)return
      const room=s.interior
      const equipped=id=>!!room.fittings.rooms.get(id)?.root?.parent
      window.first={
        loading:document.body.classList.contains('loading-view'),
        destiny:equipped('destiny'),harmony:equipped('harmony'),
        crew:s.pilot.crew.has('destiny'),light:room.lightmaps.maps.get('destiny')?.bytes>0,
        reflection:room.reflections.active?.id,
      }
    }
  })
  const click=mode=>page.locator('[data-action=mode-'+mode+']').click()
  const loading=()=>page.evaluate(()=>{
    const pill=document.querySelector('.small-loading'),style=getComputedStyle(pill)
    return window.sim.waiting&&window.sim.mode==='orbit'&&style.opacity==='1'&&
      style.visibility==='visible'&&pill.textContent.includes('Destiny')
  })
  await click('inside')
  assert.ok(await loading(),'Expected an immediate loader even with a notice')
  await wait(()=>window.sim.interior.ready('destiny')&&window.sim.crew.assignments.get('destiny')?.person)
  assert.ok(await loading(),'An unfurnished cabin was shown on a slow connection')
  assert.equal(requests,1)
  await click('orbit')
  assert.ok(await page.evaluate(()=>!window.sim.waiting&&!document.body.classList.contains('loading-view')))
  equipment.resolve()
  await wait(()=>window.sim.interior.fittings.rooms.get('destiny')?.root?.parent)
  assert.ok(await page.evaluate(()=>window.sim.mode==='orbit'&&!window.first),'A cancelled trip reopened')
  await click('inside')
  await wait(()=>window.first&&!document.body.classList.contains('loading-view'))
  const first=await page.evaluate(()=>window.first)
  assert.deepEqual(first,{loading:true,destiny:true,harmony:true,crew:true,light:true,reflection:'destiny'})
  assert.equal(requests,1,'The second trip downloaded the same model again')
  console.log('Orbit to Destiny, delayed equipment, cancellation and first frame passed')

  // On a return trip the cabin is cached, so there may be no more GPU
  // uploads to wait for a preset change. Hold that change across the
  // click and supersede it while the cabin is ready to open.
  await click('orbit')
  await wait(()=>!window.sim.waiting&&window.sim.mode==='orbit')
  await page.evaluate(()=>{
    const s=window.sim,prepare=s.prepareGraphics.bind(s),room=s.interior
    s.prepareGraphics=async(next,current)=>{
      s.prepareGraphics=prepare
      await new Promise(resolve=>{window.releasePreset=resolve})
      if(current())await prepare(next,current)
    }
    const furnish=room.furnish.bind(room)
    room.furnish=async(...args)=>{
      room.furnish=furnish
      await furnish(...args)
      window.furnished=true
    }
    s.tuneGraphics({lighting:1,detail:0})
  })
  await wait(()=>window.releasePreset!==undefined)
  await click('inside')
  await wait(()=>window.furnished)
  assert.ok(await loading(),'A cached arrival opened under an unfinished graphics preset')
  await page.evaluate(()=>window.sim.tuneGraphics({lighting:3,detail:3}))
  await wait(()=>window.sim.mode==='inside'&&!document.body.classList.contains('loading-view'))
  await page.evaluate(()=>window.releasePreset())
  assert.ok(await page.evaluate(()=>window.sim.interior.fittings.furnished('destiny')&&window.sim.shown.detail===3))
  assert.equal(requests,1)
  console.log('Cached arrival during a superseded graphics switch passed')
}

try{
  await page.clock.setFixedTime(start)
  await page.goto(backendURL(origin),{waitUntil:'domcontentloaded'})
  await wait(()=>window.ready||document.querySelector('#loader.error'))
  const api=await page.evaluate(()=>window.ready&&document.querySelector('#flight').dataset.renderer)
  assert.ok(api)
  if(process.env.RENDERER)assert.equal(api,process.env.RENDERER)
  console.log(api)
  await shadows()
  await arrival()
  assert.deepEqual(errors,[])
}finally{
  equipment.resolve()
  await browser.close()
}
