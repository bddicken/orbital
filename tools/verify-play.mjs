// Exercise the packaged UI through real controls. This works against an
// already running dev or preview server, with all live feeds unavailable.
import {backendURL,gpuFlags,packaged} from './packaged.mjs'
import {PerspectiveCamera} from 'three'
import {spindles} from '../src/station/shutter-controls.ts'
import {windows} from '../src/station/viewpoints.ts'
import {Pilot} from '../src/flight/pilot.ts'
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'

const respond=process.env.BENCH_BUILD==='1'?await packaged():undefined
const base=backendURL(respond?'http://localhost/':process.env.ORBITAL_URL??'http://localhost:5173/')
const targets=process.argv.length>2?process.argv.slice(2):['chromium','webkit-touch']
for(const target of targets){
  const touch=target.includes('touch')
  const webKit=target.startsWith('webkit')
  const viewport=touch?{width:390,height:820}:{width:1365,height:768}
  const browser=await (webKit?webkit:chromium).launch(webKit?{}:{
    channel:'chromium',args:['--enable-gpu','--ignore-gpu-blocklist',...gpuFlags],
  })
  const page=await browser.newPage({viewport,hasTouch:touch,isMobile:touch,deviceScaleFactor:1})
  const errors=[]
  let phase='startup'
  try{
    const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:27000})
    const click=async selector=>{
      const item=page.locator(selector+':visible').first()
      if(touch)await item.tap()
      else await item.click()
    }
    const command=(name,inPanel=false)=>click((inPanel?'#panel ':'#hud ')+'[data-action="'+name+'"]')
    const panel=name=>command(name,true)
    const place=name=>click('[data-place="'+name+'"]')
    const mode=id=>command('mode-'+id)
    const at=label=>wait(title=>document.getElementById('local-title').textContent===title,label)
    const prompt=label=>wait(name=>{
      const box=document.getElementById('context')
      return !box.hidden&&box.textContent.includes(name)
    },label)
    const third=value=>wait(on=>document.getElementById('perspective').getAttribute('aria-pressed')===String(on),value)
    const body=async(name)=>{
      assert.equal(await page.locator('body').getAttribute('data-mode'),name,phase)
      const conflicts=await page.evaluate(()=>{
        const buttons=[...document.querySelectorAll('#hud button')]
          .filter(el=>el.offsetWidth&&el.offsetHeight).map(el=>({at:el.getBoundingClientRect(),key:el.dataset.action||el.dataset.hold}))
        const hits=[]
        for(const [i,{at:a,key}] of buttons.entries()){
          if(a.left<-.1||a.top<-.1||a.right>innerWidth+.1||a.bottom>innerHeight+.1)hits.push(key+' offscreen')
          for(const {at:b,key:other} of buttons.slice(i+1))
            if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)
              hits.push(key+' overlaps '+other)
        }
        return hits
      })
      assert.deepEqual(conflicts,[],phase)
      await labels()
    }
    // Check actual UI labels, separate from keycaps, data and prose.
    // Menu actions fit in one word. Other controls can use two.
    const labels=async()=>{
      const bad=await page.evaluate(()=>{
        const scope=document.querySelector('#panel[hidden]')?'#hud':'#panel'
        const issues=new Set()
        const inspect=(label,max=2)=>{
          const words=(label??'').trim().split(/\s+/).filter(s=>/[\p{L}\p{N}]/u.test(s))
          if(words.length>max)issues.add(label)
        }
        for(const item of document.querySelector(scope).querySelectorAll(
          'button,h2,h3,label,summary,.binding>span:first-child,option,[placeholder],[title],.legend span,.diagram-key'
        )){
          inspect(item.title)
          inspect(item.getAttribute('placeholder'))
          if(item.matches('button,input'))inspect(item.getAttribute('aria-label'))
          if(!item.getClientRects().length&&!item.matches('option'))continue
          const max=item.closest('.quick')?1:2
          const content=item.cloneNode(true)
          content.querySelectorAll('kbd,select,svg,output,#utc,.unit,#place,#track-place,#signal,[id^=angle-]').forEach(e=>e.remove())
          const text=document.createTreeWalker(content,NodeFilter.SHOW_TEXT)
          while(text.nextNode())inspect(text.currentNode.nodeValue,max)
        }
        return Array.from(issues)
      })
      assert.deepEqual(bad,[],phase+' labels')
    }
    const check=async name=>{
      await wait(key=>document.body.dataset.panel===key,name)
      const delta=await page.locator('#panel').evaluate(box=>box.scrollWidth-box.clientWidth)
      assert.ok(delta<=1,name+' overflow')
      await labels()
    }
    page.setDefaultTimeout(12000)
    page.on('pageerror',err=>errors.push(err.message))
    page.on('response',r=>{
      if(r.status()>=400&&new URL(r.url()).origin===new URL(base).origin)
        errors.push(r.status()+' '+r.url())
    })
    page.on('console',m=>{if(m.type()==='error'&&/WebGL|WebGPU|shader|vertex|egl/i.test(m.text()))errors.push(m.text().slice(0,500))})
    await page.route('https://**/*',route=>new URL(route.request().url()).origin===new URL(base).origin?
      route.continue():route.fulfill({status:503,headers:{'Access-Control-Allow-Origin':'*'},body:''}))
    await page.route('**/api/iss-*',route=>route.fulfill({status:204}))
    if(respond)await page.route('http://localhost/**',route=>respond(route))
    await page.goto(base,{waitUntil:'domcontentloaded'})
    await wait(()=>document.body.classList.contains('ready'))
    if(process.env.RENDERER)assert.equal(await page.locator('#flight').getAttribute('data-renderer'),process.env.RENDERER)
    await body('orbit')
    phase='graphics'
    const tune=page.locator('#hud [data-action=graphics]')
    // One button shows the current level as a grid. Its panel changes it.
    const grid=()=>tune.locator('svg rect').count()
    await command('graphics')
    await check('graphics')
    // Check the actual bundle. A prefixed-only filter can leave the moving
    // scene sharp behind the controls even when the development CSS works.
    const surfaceIssues=await page.evaluate(()=>{
      const supported=CSS.supports('backdrop-filter','blur(1px)')||CSS.supports('-webkit-backdrop-filter','blur(1px)')
      const blur=supported&&!matchMedia('(prefers-reduced-transparency:reduce)').matches
      return ['.modes','.tools','.time-widget','#panel','.location','.ground'].filter(selector=>{
        const style=getComputedStyle(document.querySelector(selector))
        const filter=style.backdropFilter||style.webkitBackdropFilter||''
        const floating=selector==='.location'||selector==='.ground'
        return filter.includes('blur(')!==(blur&&!floating)||style.borderWidth!=='0px'||
          floating&&(style.backgroundColor!=='rgba(0, 0, 0, 0)'||style.backgroundImage!=='none')
      })
    })
    assert.deepEqual(surfaceIssues,[],'Unexpected background, blur or border on the flight controls')
    assert.equal(await tune.getAttribute('aria-expanded'),'true')
    const presets=page.locator('#panel [data-quality]')
    const names=await presets.evaluateAll(buttons=>buttons.map(b=>b.textContent))
    // Ultra is offered only where the device can draw it.
    assert.deepEqual(names,['Low','Medium','High','Ultra'].slice(0,Math.max(3,names.length)))
    const chosen=()=>presets.evaluateAll(all=>all.filter(b=>b.getAttribute('aria-pressed')==='true').map(b=>b.dataset.quality))
    assert.deepEqual(await chosen(),[touch?'fast':'auto'])
    const graphics=async(id,cells)=>{
      await click('#panel [data-quality="'+id+'"]')
      assert.deepEqual(await chosen(),[id])
      assert.equal(await grid(),cells)
    }
    await graphics('ultra',16)
    await graphics('auto',9)
    if(respond&&!touch&&names.includes('Ultra')){
      // Hold one Ultra link open even on machines with a warm shader
      // cache. The old view must remain flyable, and a later selection
      // must be able to finish before that link is released.
      await wait(()=>!window.sim.changingGraphics)
      await page.evaluate(()=>{
        const {renderer,exterior}=window.sim,compile=renderer.compileAsync
        renderer.compileAsync=function(root,camera,scene){
          const ready=compile.call(this,root,camera,scene)
          if(scene!==exterior.scene||!exterior.nearby.disc.variant.on)return ready
          renderer.compileAsync=compile
          return ready.then(value=>new Promise(resolve=>{window.releaseGraphics=()=>resolve(value)}))
        }
      })
      await graphics('max',25)
      await wait(()=>{
        const progress=document.querySelector('.graphics-progress')
        return window.releaseGraphics&&progress?.offsetWidth&&getComputedStyle(progress).opacity==='1'
      })
      assert.equal(await tune.getAttribute('aria-busy'),'true')
      assert.ok(await page.evaluate(()=>!window.sim.optics.fine.on&&!window.sim.exterior.nearby.disc.variant.on))
      await page.keyboard.press('Escape')
      assert.equal(await tune.evaluate(button=>getComputedStyle(button,'::after').content),'""')
      const orientation=await page.evaluate(()=>window.sim.camera.quaternion.toArray())
      await page.mouse.move(420,360)
      await page.mouse.down()
      await page.mouse.move(580,360,{steps:5})
      await page.mouse.up()
      await wait(before=>!window.sim.overview.following&&
        window.sim.camera.quaternion.toArray().some((value,i)=>value!==before[i]),orientation)
      await command('graphics')
      await graphics('auto',9)
      await wait(()=>!document.body.classList.contains('loading-graphics'))
      assert.equal(await tune.getAttribute('aria-busy'),'false')
      await page.evaluate(()=>window.releaseGraphics())
      await page.evaluate(()=>new Promise(requestAnimationFrame))
      assert.ok(await page.evaluate(()=>window.sim.shown.lighting===2&&!window.sim.optics.fine.on))
    }
    await graphics('fast',4)
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('orbital.preferences.1')).quality),'fast')
    await click('#panel summary')
    await check('graphics')
    assert.equal(await page.locator('#panel input[type=range]').count(),6)
    const settings=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('orbital.preferences.1')).graphics)
    const windowsSwitch=page.getByRole('switch',{name:'Live windows'})
    assert.ok(await windowsSwitch.isChecked())
    await click('.switch:has(#graphics-windows)')
    assert.equal(await windowsSwitch.isChecked(),false)
    assert.deepEqual(await settings(),{windows:0})
    const resolution=page.locator('#graphics-resolution')
    await resolution.press('Home')
    await page.locator('#graphics-detail').press('End')
    assert.deepEqual(await settings(),{resolution:64,detail:3,windows:0})
    assert.equal(await grid(),0)
    assert.deepEqual(await chosen(),[])
    await wait(()=>document.querySelector('#flight').width===Math.floor(innerWidth*.64))
    await click('[data-auto=resolution]')
    assert.deepEqual(await settings(),{resolution:0,detail:3,windows:0})
    await click('#graphics-reset')
    assert.deepEqual(await settings(),{})
    assert.ok(await windowsSwitch.isChecked())
    assert.equal(await resolution.getAttribute('aria-valuetext'),'81%')
    await page.keyboard.press('Escape')
    assert.equal(await tune.getAttribute('aria-expanded'),'false')
    phase='menu'
    await command('menu')
    await check('menu')
    const assist=page.locator('[data-pref="assist"]')
    assert.ok(await assist.isChecked())
    await click('.switch:has([data-pref="assist"])')
    assert.ok(!await assist.isChecked())
    await panel('help')
    await check('help')
    await panel('back')
    await check('menu')
    assert.ok(!await assist.isChecked())
    await click('.switch:has([data-pref="assist"])')
    assert.ok(await assist.isChecked())
    await panel('help')
    await check('help')
    await panel('close')
    phase='hatch entry'
    await mode('inside')
    await at('Destiny')
    await prompt('Enter Harmony')
    await body('inside')
    if(touch)await page.touchscreen.tap(viewport.width/2,viewport.height/2)
    else await page.mouse.click(viewport.width/2,viewport.height/2)
    await prompt('Stop glide')
    await at('Harmony')
    await wait(()=>document.getElementById('context').hidden||!document.getElementById('context').textContent.includes('Stop glide'))
    phase='third person and cabin map'
    await command('perspective')
    await third(true)
    await command('station')
    await check('station')
    assert.equal(await page.locator('.deck button[aria-current=location]').getAttribute('data-room'),'harmony')
    await panel('direct')
    await place('destiny')
    await at('Destiny')
    await third(true)
    phase='rail'
    await command('station')
    await panel('vehicle-tab')
    await labels()
    await panel('walk-tab')
    await labels()
    await place('eva/rail')
    await at('Destiny handrail')
    await third(true)
    await prompt('Grab handrail')
    await body('eva')
    await command('interact')
    await prompt('Push off')
    phase='quick return'
    const suitTime=await page.evaluate(()=>window.sim.suit.elapsed)
    await mode('inside')
    await at('Destiny')
    await mode('orbit')
    await at('Explore')
    await mode('eva')
    await at('Destiny handrail')
    assert.ok(await page.evaluate(t=>window.sim.suit.elapsed>=t,suitTime),'resuming the parked EVA keeps its timer')
    await prompt('Push off')
    await command('perspective')
    await third(false)
    await prompt('Push off')
    await command('interact')
    phase='windows'
    await command('station')
    const size=()=>page.locator('#panel').evaluate(box=>[box.offsetLeft,box.offsetTop,box.offsetWidth,box.offsetHeight])
    const fixed=await size()
    for(const tab of ['room-tab','observe','walk-tab','vehicle-tab','window-tab']){
      await panel(tab)
      await check('station')
      assert.deepEqual(await size(),fixed,tab+' changed the window size')
    }
    await place('window/dome')
    await at('Cupola')
    await body('inside')
    phase='shutters'
    const narrow={width:320,height:574}
    if(touch)await page.setViewportSize(narrow)
    const {width,height}=touch?narrow:viewport
    await wait(w=>innerWidth===w,width)
    const observer=new Pilot()
    observer.observe(windows.dome)
    const lens=new PerspectiveCamera(76+Math.max(0,1-width/height)*21,width/height,.021,800)
    lens.position.copy(observer.position)
    lens.quaternion.copy(observer.attitude)
    lens.zoom=observer.zoom
    lens.updateProjectionMatrix()
    lens.updateMatrixWorld(true)
    const p=spindles[6].face.clone().project(lens)
    const xy=[width*(1+p.x)/2,height*(1-p.y)/2]
    await wait(point=>document.elementFromPoint(...point)?.id==='flight',xy)
    await body('inside')
    if(touch)await page.touchscreen.tap(...xy)
    else await page.mouse.click(...xy)
    await command('shutters')
    await check('shutters')
    assert.equal(await page.locator('[data-pane="6"]').getAttribute('aria-pressed'),'false')
    await click('[data-angle="0"]')
    await wait(()=>document.querySelectorAll('[data-pane][aria-pressed=false]').length===7)
    await click('[data-pane="0"]')
    await wait(()=>document.querySelector('[data-pane="0"]').getAttribute('aria-pressed')==='true')
    await click('[data-angle="150"]')
    await wait(()=>document.querySelectorAll('[data-pane][aria-pressed=true]').length===7)
    await panel('close')
    if(respond){
      phase='lab shutter'
      await command('station')
      await panel('window-tab')
      await place('window/worf')
      await at('Destiny')
      await wait(()=>!sim.waiting&&sim.interior.ready('destiny'))
      const wheel=await page.evaluate(()=>{
        const part=sim.interior.mechanisms.rooms.get('destiny').find(p=>p.motion.shade===0)
        const point=part.mount.getWorldPosition(sim.pilot.position.clone()).project(sim.camera)
        return [innerWidth*(1+point.x)/2,innerHeight*(1-point.y)/2]
      })
      await wait(point=>document.elementFromPoint(...point)?.id==='flight',wheel)
      if(touch)await page.touchscreen.tap(...wheel)
      else await page.mouse.click(...wheel)
      await wait(()=>sim.interior.lighting.daylight.worf.closed===1)
      if(touch)await page.touchscreen.tap(...wheel)
      else await page.mouse.click(...wheel)
      await wait(()=>sim.interior.lighting.daylight.worf.closed===0)
    }
    if(touch)await page.setViewportSize(viewport)
    phase='clock'
    await command('time')
    await check('time')
    await click('[data-rate="5"]')
    await wait(()=>document.getElementById('signal').textContent==='5×')
    await panel('live')
    await wait(()=>!document.body.dataset.panel)
    phase='other panels'
    for(const name of ['power','about','help']){
      await command('menu')
      await panel(name)
      await check(name)
      await panel('close')
    }
    await command('station')
    await panel('observe')
    await click('#ground-choice')
    await check('track')
    await panel('observe')
    await check('station')
    await panel('close')
    phase='discoveries'
    await command('menu')
    await panel('guide')
    await check('guide')
    assert.ok(await page.locator('.entries [data-visit]').count()>=50)
    assert.equal(await page.locator('.hunt [data-visit]').count(),0)
    // The guide expands the current room, which can already be Destiny.
    if(!await page.locator('[data-visit="glovebox"]').isVisible())
      await click('.guide details:has([data-visit="glovebox"]) summary')
    await click('[data-visit="glovebox"]')
    await wait(()=>document.getElementById('fact-title')?.textContent==='Science glovebox')
    assert.equal(await page.locator('body').getAttribute('data-mode'),'inside')
    await click('#fact [data-action="close-fact"]')
    await wait(()=>document.getElementById('fact').hidden)
    const center=[viewport.width/2,viewport.height/2]
    if(touch){
      await wait(()=>!document.getElementById('read-more').hidden)
      await body('inside')
      await command('inspect')
    }else{
      // The label follows the pointer, and I opens and closes the card.
      await page.mouse.move(...center)
      await wait(()=>!document.getElementById('sight').hidden)
      await page.keyboard.press('KeyI')
    }
    await wait(()=>document.getElementById('fact-title')?.textContent==='Science glovebox'&&!document.getElementById('fact').hidden)
    if(touch)await click('#fact [data-action="close-fact"]')
    else await page.keyboard.press('KeyI')
    await wait(()=>document.getElementById('fact').hidden)
    assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('orbital.discoveries.1')).includes('glovebox')))
    phase='clean view'
    await command('menu')
    await panel('hide')
    await wait(()=>document.body.classList.contains('immersive'))
    await click('#reveal')
    await wait(()=>!document.body.classList.contains('immersive'))
    assert.deepEqual(errors,[])
    console.log(target,'passed')
  }catch(error){
    console.error(target,phase,...errors)
    throw error
  }finally{await browser.close()}
}
