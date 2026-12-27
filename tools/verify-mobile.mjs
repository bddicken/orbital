// Cross the first junction with the phone defaults. Exercise automatic
// renderer selection and the recovery path on a real WebGL 2 context.
import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {packaged} from './packaged.mjs'

const serve=await packaged()
const origin='http://localhost/'
for(const name of process.argv.length>2?process.argv.slice(2):['webkit','chromium']){
  // WebKit clears an ephemeral context's Cache Storage on navigation.
  // Give each browser its own temporary profile for the repeat visit.
  const browser=await (name==='webkit'?webkit:chromium).launchPersistentContext('',{
    ...(name==='webkit'?{}:{channel:'chromium',args:['--enable-gpu','--ignore-gpu-blocklist']}),
    viewport:{width:402,height:874},hasTouch:true,isMobile:true,deviceScaleFactor:3,
  })
  try{
    const page=browser.pages()[0]??await browser.newPage()
    const errors=[],files=[],navigations=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('crash',()=>errors.push('Tab crashed'))
    page.on('console',m=>{
      if(m.type()==='error'&&/WebGL|WebGPU|shader/i.test(m.text()))errors.push(m.text().slice(0,500))
    })
    page.on('framenavigated',frame=>{if(frame===page.mainFrame())navigations.push(frame.url())})
    await page.route(/^https?:/,route=>{
      const url=route.request().url()
      if(!url.startsWith(origin))return route.abort()
      files.push(new URL(url).pathname)
      return serve(route)
    })
    const wait=fn=>page.waitForFunction(fn,null,{timeout:90000})
    await page.goto(origin,{waitUntil:'domcontentloaded'})
    await wait(()=>window.ready||document.querySelector('#loader.error'))
    assert.deepEqual(await page.evaluate(()=>[window.sim?.graphicsAPI,window.sim?.quality]),['WebGL 2','fast'])
    assert.ok(!files.some(file=>file.includes('naga_bg')||file.includes('/rooms/')))
    const basic=['station.glb','worksites.glb','exterior-levels.bin','hardware.webp','markings.webp',
      'plates.webp','grain.webp','insulation.webp','foil.webp','node-shield.webp','hull-print-small.webp']
    for(const file of basic){
      assert.ok(files.includes('/models/mobile/'+file),'Missing compact '+file)
      assert.ok(!files.includes('/models/'+file),'Unexpected full '+file)
    }
    assert.ok(!files.some(file=>/full\.bin|earth\/(pages|lights)\.json|earth\/(tiles|scenes)\//.test(file)))
    const rooms=()=>files.filter(file=>file.includes('/rooms/')&&file.endsWith('.glb'))
    await page.locator('#hud [data-action=mode-inside]').tap()
    await wait(()=>window.sim.mode==='inside'&&!window.sim.waiting)
    await page.keyboard.down('w')
    await wait(()=>window.sim.pilot.position.x>12)
    // Keep pushing at the far wall. A small side velocity used to fetch,
    // evict and fetch the same 22 MiB lab over and over.
    await page.waitForTimeout(5500)
    await page.keyboard.up('w')
    await wait(()=>window.sim.pilot.velocity.length()<.01)
    assert.deepEqual(rooms(),['/interior/rooms/destiny.glb','/interior/rooms/harmony.glb'])
    assert.deepEqual(await page.evaluate(()=>[...window.sim.interior.cabins.keys()]),['harmony'])
    console.log(name,'flew through Destiny and Harmony without loading either side lab')

    const restored=await page.evaluate(async()=>{
      const s=window.sim,{renderer,pilot,canvas}=s,gl=renderer.getContext()
      if(!gl.getExtension('WEBGL_lose_context'))return false
      const position=pilot.position.clone()
      await new Promise((resolve,reject)=>{
        const timeout=setTimeout(()=>reject(Error('Context restore timed out')),20000)
        canvas.addEventListener('webglcontextrestored',()=>{clearTimeout(timeout);resolve()},{once:true})
        canvas.addEventListener('webglcontextlost',()=>setTimeout(()=>renderer.forceContextRestore(),250),{once:true})
        renderer.forceContextLoss()
      })
      await s.cabinSetup
      await s.pipelines.idle()
      if(position.distanceTo(pilot.position)>.03)throw Error('Flight position lost')
      return true
    })
    if(name==='chromium')assert.ok(restored,'Missing context loss test extension')
    if(restored){
      const x=await page.evaluate(()=>window.sim.pilot.position.x)
      await page.keyboard.down('s')
      await page.waitForFunction(start=>window.sim.pilot.position.x<start-.25,x,{timeout:20000})
      await page.keyboard.up('s')
      assert.equal(await page.evaluate(()=>window.sim.renderer.getContext().getError()),0)
      console.log(name,'restored the context in place and continued flying')
    }
    assert.equal(await page.locator('body').getAttribute('data-mode'),'inside')
    await page.evaluate(()=>window.sim.go('orbit'))
    const tune=async detail=>{
      await page.evaluate(detail=>window.sim.tuneGraphics({detail}),detail)
      await wait(()=>!window.sim.exterior.mobileMaps.busy)
      const state=await page.evaluate(()=>{
        const {space,exterior}=window.sim
        const {sheets}=exterior.mobileMaps
        return [space.detail,exterior.markings.width,sheets.length,sheets.filter(s=>s.compact).length,
          space.material.uniforms.uAtlas.value===space.terrain.atlas]
      })
      assert.ok(state[2]>30)
      assert.deepEqual(state,[!!detail,detail?2048:1024,state[2],detail?0:state[2],!!detail])
    }
    await tune(1)
    await tune(0)
    await tune(1)
    await tune(0)
    for(const file of [...basic.map(f=>'/models/mobile/'+f),'/models/mobile/full.bin','/models/markings.webp']){
      assert.equal(files.filter(f=>f===file).length,1,'Expected one request for '+file)
    }
    assert.ok(files.includes('/earth/pages.json'))
    assert.ok(!files.some(f=>/^\/models\/(station|worksites)\.glb/.test(f)))
    console.log(name,'loaded larger maps only on demand and reused both sizes')
    assert.deepEqual(navigations,[origin])
    assert.deepEqual(errors,[])

    // Page routing disables the HTTP cache. A return visit can still
    // reuse both models. Never let a stale revision strand the loader.
    const models=()=>files.filter(file=>/^\/models\/mobile\/.*\.glb$/.test(file))
    const visit=async()=>{
      files.length=0
      await page.goto(origin,{waitUntil:'domcontentloaded'})
      await wait(()=>window.ready||document.querySelector('#loader.error'))
      assert.ok(await page.evaluate(()=>window.ready))
    }
    await visit()
    assert.deepEqual(models(),[])
    await page.evaluate(async()=>{
      const cache=await caches.open('orbital-mobile-station-v1')
      await cache.put('./models/mobile/worksites.glb',new Response('stale',{headers:{'X-Revision':'previous'}}))
    })
    await visit()
    assert.deepEqual(models(),['/models/mobile/worksites.glb'])
    assert.deepEqual(errors,[])
    console.log(name,'reused both models on return and refreshed only the stale one')
  }finally{await browser.close()}
}
