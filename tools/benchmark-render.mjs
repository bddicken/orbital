// Use the Vite dev server, or set BENCH_BUILD=1 for an offline production build.
// RENDERER=webgpu or RENDERER=webgl selects a backend and fails on fallback.
// STABLE=1 waits for crew, furnishings and room streaming to settle before a pan.
// Chromium also disables WebGL in forced WebGPU runs. The GPU timings use
// each backend's asynchronous timer when available. This includes any
// passes issued between the beginning and end of the frame.
// QUALITY=high FRAMES=360 node tools/benchmark-render.mjs kibo window/dome eva/truss
// WIDTH=1920 HEIGHT=1200 RATE=30 FRAMES=480 npm run bench:render -- cupola
// BENCH_BUILD=1 WIDTH=1280 HEIGHT=760 DPR=1 QUALITY=high PAN=0 SETTLE_MS=9000 FRAMES=150 npm run bench:render -- destiny kibo cupola
// TURN=1 sweeps a complete circle after entry. Repeat the room to compare
// first use and cached materials. PAN=0 SETTLE_MS=3500 measures idle draws.
// A hatch run turns 180° from facing away to looking into the next room.
// BENCH_BUILD=1 QUALITY=high FRAMES=66 npm run bench:render -- hatch/unity/destiny hatch/harmony/kibo
// IMMEDIATE=1 starts on entry, while neighbouring rooms are still streaming.
// GRAPHICS='{"resolution":180,"aa":4}' overrides individual controls on the selected preset.
// MOBILE=1 emulates a coarse pointer, viewport and compact assets on the host
// GPU. Camera turns use the same scripted input on both browser engines.
// MOBILE=1 BROWSER=webkit FRAMES=90 npm run bench:render -- hatch/tranquility/cupola
// MOUSE_HZ drives a steady Chromium mouse drag at the requested input
// rate for FRAMES/60 seconds. speedVariationPct is the standard deviation
// of angular speed as a percentage of its mean during the steady portion.
// Measure speed between drawn frames, including the full elapsed interval
// when the renderer chooses a lower cadence than the display.
// BENCH_BUILD=1 QUALITY=low MOUSE_HZ=90 SETTLE_MS=3500 FRAMES=129 npm run bench:render -- destiny destiny kibo
// TOUCH_HZ measures the same steady move with a single timed swipe
// across up to 80% of the phone viewport, using real pointer handlers.
// BENCH_BUILD=1 QUALITY=low MOBILE=1 TOUCH_HZ=90 SETTLE_MS=3500 FRAMES=129 npm run bench:render -- destiny kibo
// TOUCH=1 on Chromium drives the real pointer handlers with horizontal
// swipes. FRAMES selects the number of moves, independent of callback count.
// MOBILE=1 TOUCH=1 FRAMES=48 IMMEDIATE=1 GLIDE=1 npm run bench:render -- hatch/unity/quest hatch/harmony/kibo
// Prefer direct asset requests for WebKit timings. Fulfilling large GLBs
// through Playwright in the offline build can stall WebKit during transfer.
// GLIDE=1 also crosses each hatch, separating waits for the collision hull
// from the longest interval between callbacks. finishMs measures any time
// after arrival until the room's final surfaces and instruments are ready.
// drawMaxMs and glideDrawMaxMs count the gaps between submitted frames,
// including skipped callbacks. Static rooms intentionally draw less often.
// GPU_QUEUE=1 samples every fourth submitted frame of the turn. gpuByP95Ms
// includes time waiting behind earlier draws and for the next animation
// tick to observe completion. It is an upper bound from frame start.
// ROOM_DELAY_MS delays room files.
// BENCH_BUILD=1 MOBILE=1 CPU_RATE=4 ROOM_DELAY_MS=550 IMMEDIATE=1 GLIDE=1 FRAMES=66 npm run bench:render -- hatch/harmony/kibo
// MEMORY=1 collects garbage between views. oldModels counts previously
// sampled room meshes still reachable after eviction. backingMiB includes
// array buffers and other external storage in the page, excluding GPU memory.
// BENCH_BUILD=1 MOBILE=1 MEMORY=1 FRAMES=75 npm run bench:render -- kibo unity crewlock nauka poisk kibo
// MEMORY=natural also works in WebKit. Leave collection to the browser
// and count the bytes still attached to old sampled room meshes. Indices
// shared with a retained mechanism still count toward oldMiB.
// BROWSER=webkit MOBILE=1 MEMORY=natural FRAMES=45 npm run bench:render -- kibo destiny unity quest nauka poisk kibo
// GRAPHICS='{"windows":0}' shades windows during cabin and hatch runs.
// The dedicated window/* destinations deliberately retain a live view.
// Use 'fixed' for a controlled 1.5x run (subject to the device and pixel caps).
// Compare the same browser, hardware, window size and quality with other GPU jobs idle.
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {backendURL,gpuFlags,packaged} from './packaged.mjs'

const offline=process.env.BENCH_BUILD==='1'
const base=offline?'http://localhost/':process.env.ORBITAL_URL??'http://localhost:5173/'
const origin=new URL(base).origin
const mobile=process.env.MOBILE==='1'
const mouseHz=Number(process.env.MOUSE_HZ??0)
const touchHz=Number(process.env.TOUCH_HZ??0)
const touch=process.env.TOUCH==='1'||touchHz>0
const dragHz=mouseHz||touchHz
const engine=process.env.BROWSER??'chromium'
assert.ok(['chromium','webkit'].includes(engine),'BROWSER must be chromium or webkit')
const preset=process.env.QUALITY??(mobile?'low':'medium')
const graphics=JSON.parse(process.env.GRAPHICS??'{}')
assert.ok(graphics&&typeof graphics==='object'&&!Array.isArray(graphics),'GRAPHICS must be a JSON object')
const quality=({low:'fast',medium:'auto',high:'ultra',ultra:'max',fixed:'high'})[preset]
const frames=Number(process.env.FRAMES??240)
const rate=Number(process.env.RATE??1)
const pan=Number(process.env.PAN??1.5)
const turn=process.env.TURN==='1'
const immediate=process.env.IMMEDIATE==='1'
const stable=process.env.STABLE==='1'
assert.ok(!stable||!immediate,'Choose either STABLE or IMMEDIATE')
const glide=process.env.GLIDE==='1'
const gpuQueue=process.env.GPU_QUEUE==='1'
const memory=process.env.MEMORY==='1'
const natural=process.env.MEMORY==='natural'
const cpu=Number(process.env.CPU_RATE??1)
const roomDelay=Number(process.env.ROOM_DELAY_MS??0)
const settle=Number(process.env.SETTLE_MS??0)
const viewport={width:Number(process.env.WIDTH??(mobile?844:1512)),height:Number(process.env.HEIGHT??(mobile?390:982))}
const deviceScaleFactor=Number(process.env.DPR??(mobile?3:2))
const views=process.argv.length>2?process.argv.slice(2):dragHz?['destiny','kibo','unity']:['orbit','eva/truss','kibo','cupola','window/worf','destiny']
assert.equal(typeof quality,'string','QUALITY must be low, medium, high, ultra, or fixed')
assert.ok(Number.isInteger(frames)&&frames>=30,'Use at least 30 frames')
assert.ok(Number.isFinite(rate)&&rate>=0&&rate<=600,'RATE must be between 0 and 600')
assert.ok(Number.isFinite(pan)&&pan>=0,'PAN must be a nonnegative number')
assert.ok(Number.isFinite(settle)&&settle>=0,'SETTLE_MS must be a nonnegative number')
assert.ok(Number.isFinite(cpu)&&cpu>=1,'CPU_RATE must be at least 1')
assert.ok(cpu===1||engine==='chromium','CPU_RATE requires Chromium')
assert.ok(!memory||engine==='chromium','MEMORY requires Chromium')
assert.ok(Number.isFinite(roomDelay)&&roomDelay>=0,'ROOM_DELAY_MS must be a nonnegative number')
assert.ok(!glide||views.some(v=>v.startsWith('hatch/')),'GLIDE requires a hatch route')
assert.ok(Number.isFinite(mouseHz)&&mouseHz>=0,'MOUSE_HZ must be a nonnegative number')
assert.ok(Number.isFinite(touchHz)&&touchHz>=0,'TOUCH_HZ must be a nonnegative number')
const inside=views.every(v=>!['orbit','eva','aurora'].includes(v.split('/')[0]))
assert.ok(!mouseHz||!mobile&&!touch&&engine==='chromium'&&inside,
  'MOUSE_HZ requires desktop Chromium and interior views')
assert.ok(!touchHz||mobile&&engine==='chromium'&&inside,
  'TOUCH_HZ requires MOBILE=1, Chromium and interior views')
assert.ok(!touch||touchHz||mobile&&engine==='chromium'&&views.every(v=>v.startsWith('hatch/')),
  'TOUCH requires MOBILE=1, Chromium and hatch routes')
assert.ok(Object.values(viewport).every(v=>Number.isInteger(v)&&v>0)&&Number.isFinite(deviceScaleFactor)&&deviceScaleFactor>0,'Invalid display size')
const respond=offline?await packaged():undefined
const browser=engine==='webkit'?await webkit.launch():await chromium.launch({channel:'chromium',args:['--enable-gpu',...gpuFlags]})
try{
  const page=await browser.newPage({viewport,deviceScaleFactor,isMobile:mobile,hasTouch:mobile})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',message=>{
    const line=message.text()
    if(message.type()==='error'&&!/Failed to load resource|CORS policy|blocked by access|Fetch API cannot load/i.test(line))
      errors.push(line)
    // A missing crew member or cabin can make a broken run look faster.
    if(message.type()==='warning'&&/^(Crew unavailable|Keepsake unavailable|Neighbouring cabin unavailable|Cabin detail unavailable|Shader preparation unavailable|.*upload deferred)/.test(line))
      errors.push(line)
  })
  await page.route(/^https?:/,async route=>{
    const url=new URL(route.request().url())
    if(url.origin!==origin||url.pathname.startsWith('/api/'))return route.abort()
    if(roomDelay&&url.pathname.includes('/interior/rooms/')&&url.pathname.endsWith('.glb'))
      await new Promise(resolve=>setTimeout(resolve,roomDelay))
    return respond?respond(route,url):route.continue()
  })
  // The detail setting also determines the texture sizes at startup.
  await page.addInitScript(prefs=>{
    localStorage.setItem('orbital.preferences.1',JSON.stringify(prefs))
  },{quality,graphics})
  const opened=Date.now()
  await page.goto(backendURL(base),{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>window.ready&&window.sim,null,{timeout:45000})
  const startupMs=Date.now()-opened
  const hardware=await page.evaluate(async ({quality,graphics})=>{
    const s=window.sim
    s.renderer.setAnimationLoop(null)
    s.space.weather=false
    s.overview.drift=false
    // Preferences migrate the legacy fixed scale to the adaptive preset.
    if(quality==='high'){
      s.quality=quality
      s.tuneGraphics(graphics)
    }
    await s.pilot.hull.prepare(s.exterior.meshes)
    return {renderer:s.canvas.dataset.renderer,gpu:s.deviceName(),limited:s.limited,quality:s.quality,initialScale:s.automaticScale,
      graphics:s.graphics.values,msaa:s.optics.active?s.optics.full.samples:s.optics.canvasSamples}
  },{quality,graphics})
  if(process.env.RENDERER)assert.equal(hardware.renderer,process.env.RENDERER)
  assert.equal(hardware.quality,quality)
  if(mobile)assert.ok(hardware.limited,'The touch configuration must exercise compact assets')
  for(const [key,value] of Object.entries(graphics))assert.equal(hardware.graphics[key],value,'Unsupported setting '+key)
  const session=cpu>1||memory||touch||mouseHz?await page.context().newCDPSession(page):undefined
  if(cpu>1)await session.send('Emulation.setCPUThrottlingRate',{rate:cpu})
  if(touch&&!touchHz)await page.exposeFunction('dragAcrossCabin',async({x,y,width,strokes})=>{
    const send=(type,offset=0)=>session.send('Input.dispatchTouchEvent',{type,
      touchPoints:type==='touchEnd'?[]:[{x:x-offset,y,id:1,radiusX:4,radiusY:4,force:.4}],
    })
    for(let i=0;i<strokes;i++){
      const moves=Math.floor((i+1)*frames/strokes)-Math.floor(i*frames/strokes)
      await send('touchStart')
      // Clear the tap threshold on the first move even on a narrow screen.
      for(let j=0;j<moves;j++)await send('touchMove',8+(width-8)*j/(moves-1))
      await send('touchEnd')
    }
  })
  if(dragHz)await page.exposeFunction('dragAcrossCabin',async({x,y,width})=>{
    const send=(phase,offset=0,at=performance.now())=>{
      const timestamp=(performance.timeOrigin+at)/1000
      if(touch)return session.send('Input.dispatchTouchEvent',{
        type:{start:'touchStart',move:'touchMove',end:'touchEnd'}[phase],timestamp,
        touchPoints:phase==='end'?[]:[{x:x-offset,y,id:1,radiusX:4,radiusY:4,force:.4}],
      })
      return session.send('Input.dispatchMouseEvent',{
        type:{start:'mousePressed',move:'mouseMoved',end:'mouseReleased'}[phase],timestamp,
        x:Math.round(x-offset),y,button:'left',buttons:phase==='end'?0:1,clickCount:phase==='move'?0:1,
      })
    }
    await send('start')
    // Pace independently of display callbacks. If a timer wakes late,
    // follow the actual clock so the drag still has constant speed.
    const start=performance.now(),duration=frames*1000/60,events=[]
    const period=1000/dragHz
    for(let next=period;;next+=period){
      const wait=Math.min(next,duration)-(performance.now()-start)
      if(wait>0)await new Promise(resolve=>setTimeout(resolve,wait))
      const at=performance.now(),t=at-start
      events.push(send('move',width*Math.min(1,t/duration),at))
      if(t>=duration)break
      if(t>=next+period)next=t
    }
    await Promise.all(events)
    await send('end',width)
  })
  console.log({engine,browser:browser.version(),mobile,touch,mouseHz,touchHz,offline,startupMs,preset,...hardware,viewport,deviceScaleFactor,
    frames,rate,pan,turn,immediate,stable,settle,glide,gpuQueue,roomDelay,cpu,memory:natural?'natural':memory})
  if(/swiftshader|llvmpipe/i.test(hardware.gpu))console.warn('Software rendering detected')
  const results=[]
  for(const view of views){
    const result=await page.evaluate(async({view,frames,rate,pan,turn,touch,dragHz,immediate,stable,settle,glide,gpuQueue,initialScale})=>{
      const s=window.sim,r=s.renderer,epoch=Date.parse('2026-12-24T06:13:00Z')
      const hatch=view.startsWith('hatch/')
      const destination=hatch?view.split('/')[1]:view
      const enter=async()=>{
        s.time.seek(epoch,1)
        s.frame=s.orbit.frame(epoch)
        s.controls.clear()
        await s.go(destination)
        const mode=view==='orbit'?'orbit':view==='eva'||view.startsWith('eva/')?'eva':'inside'
        if(s.mode!==mode||(mode==='inside'&&!view.startsWith('window/')&&s.pilot.room.id!==destination)||
           (view.startsWith('eva/')&&s.sortie!==view.slice(4)))throw Error('Could not enter '+view)
        if(view==='orbit')s.overview.home(s.frame)
        if(hatch){
          const p=s.pilot,door=p.room.openings.find(h=>h.destination.id===view.split('/')[2])
          if(!door)throw Error('Not a connected hatch: '+view)
          p.position.copy(door.center).addScaledVector(door.normal,-1.05)
          p.velocity.setScalar(0)
          p.target.setFromUnitVectors(door.normal.clone().set(0,0,-1),door.normal.clone().negate())
          p.attitude.copy(p.target)
        }
        s.last=0
        s.snap=true
      }
      const gl=r.getContext(),pending=[],completed=[]
      const tick=async()=>{
        const now=await new Promise(requestAnimationFrame)
        while(pending.length){
          const {marker,start}=pending[0]
          const state=gl.clientWaitSync(marker,0,0)
          if(state===gl.TIMEOUT_EXPIRED&&performance.now()-start<10000)break
          gl.deleteSync(marker)
          pending.shift()
          if(state===gl.TIMEOUT_EXPIRED||state===gl.WAIT_FAILED)throw Error('GPU timing failed in '+view)
          completed.push(performance.now()-start)
        }
        return now
      }
      const startEntry=performance.now()
      await enter()
      const entryMs=Math.round(performance.now()-startEntry)
      // Allow streaming, reflections and shaders to settle before the timed pan.
      if(!immediate){
        const start=performance.now()
        let quiet=start
        for(let i=0;stable||i<180;i++){
          s.loop(await tick())
          const rooms=s.interior.fittings?.active||s.cabinStream.active
          const terrain=s.space.terrain.requests.size||s.space.terrain.pending.length||s.space.terrain.transfer
          if(!stable){
            if(i>=60&&!rooms&&!terrain)break
            continue
          }
          // Closed cabins don't consume queued Earth tiles. An operator
          // may still be finishing a rig after the cabin itself is ready.
          const busy=s.mode==='inside'?[...s.crew.assignments.values()].some(job=>!job.person):terrain
          const now=performance.now()
          if(rooms||busy)quiet=now
          if(i>=60&&now-quiet>=650)break
          if(now-start>120000)throw Error('Streaming did not settle in '+view)
        }
        if(stable)await s.pipelines.idle()
        await enter()
      }
      s.time.seek(epoch,rate)
      // Keep one slow scene from lowering the starting resolution of the next.
      if(!s.graphics.values.resolution){s.automaticScale=initialScale;s.resize()}
      if(settle){
        const stop=performance.now()+settle
        while(performance.now()<stop)s.loop(await tick())
        // Seeking or snapping intentionally wakes a quiet cabin.
        if(pan||turn||hatch||s.mode!=='inside'){
          s.time.seek(epoch,rate)
          s.last=0
          s.snap=true
        }
      }
      const sizes=[s.resolution.toArray().join('×')]
      let scale=s.renderScale
      let last=await tick(),wall=performance.now(),elapsed=0
      s.loop(last)
      // rAF timestamps can snap to refresh boundaries even when callbacks
      // arrive between them. Record both clocks without waiting on the GPU.
      const intervals=[],arrivals=[],draws=[],gpu=[],cpu=[]
      const clock=s.gpuClock,read=clock.read
      clock.read=function(){
        const ms=read.call(clock)
        if(ms!==undefined)gpu.push(ms)
        return ms
      }
      let lastDraw=wall,lastPose=last
      // Count actual links, including background submissions between ticks.
      const link=gl.linkProgram
      let drawn=0,links=0,syncLinks=0,calls=0,triangles=0
      const swipe={},drag=touch||dragHz>0,speeds=[]
      const previous=s.camera.quaternion.clone()
      let started=0,expected=180
      let swiping=false,lastMove=0,moves=0,lag=0,failure
      const move=e=>{
        if(e.pointerType!==(touch?'touch':'mouse')||!e.buttons)return
        if(!started)started=e.timeStamp
        if(!lastMove)lastMove=e.timeStamp
        moves++
      }
      const facing=s.camera.quaternion.clone()
      if(drag){
        const gain=touch?Math.min(1.5,Math.max(1,600/Math.min(innerWidth,innerHeight))):1
        const distance=Math.PI*s.pilot.zoom/(.0031*s.controls.sensitivity*gain)
        const strokes=touch&&!dragHz?Math.ceil(distance/(innerWidth*.8)):1,width=Math.min(innerWidth*.8,distance/strokes)
        expected*=width*strokes/distance
        const x=(innerWidth+width)/2
        const y=[.38,.3,.42,.24,.5,.18].map(v=>v*innerHeight)
          .find(v=>document.elementFromPoint(x,v)===r.domElement)
        if(!y||width<=8||frames<2*strokes)throw Error('No room for a drag in '+view)
        r.domElement.addEventListener('pointermove',move)
        swiping=true
        window.dragAcrossCabin({x,y,width,strokes})
          .catch(error=>{failure=error}).finally(()=>{swiping=false})
      }
      gl.linkProgram=function(program){links++;return link.call(gl,program)}
      // Frame pacing can skip an animation tick before the simulator
      // resets Three's counters. Never count the previous draw twice.
      const advance=now=>{
        r.info.reset()
        s.loop(now)
        return r.info.render.calls>0
      }
      // Let the next paced frame consume the last scripted input.
      const scripted=!drag&&view!=='orbit'&&(hatch||turn||pan)
      let follow=0
      for(let i=0;drag?swiping||follow<2:i<frames||scripted&&s.controls.look.x!==0;i++){
        if(failure)throw failure
        if(drag&&elapsed>60000)throw Error('Timed out swiping in '+view)
        if(!drag&&i>frames+120)throw Error('Timed out waiting for a drawn frame in '+view)
        const now=await tick(),start=performance.now(),dt=now-last
        arrivals.push(start-wall)
        wall=start
        elapsed+=dt
        if(scripted&&i<frames){
          if(hatch||turn)s.controls.look.x+=(hatch?1:2)*Math.PI*s.pilot.zoom/(.0031*s.controls.sensitivity*frames)
          else if(pan)s.controls.look.x+=pan*Math.cos(elapsed*.0038)*Math.min(3,dt*.06)
        }
        const before=links
        const rendered=advance(now)
        syncLinks+=links-before
        if(rendered){
          if(drag&&!swiping)follow++
          if(dragHz){
            const t=now-started,span=now-lastPose
            if(started&&span>0&&t>300&&t<frames*1000/60-90)speeds.push(previous.angleTo(s.camera.quaternion)/span)
            previous.copy(s.camera.quaternion)
            lastPose=now
          }
          cpu.push(s.loopCost)
          draws.push(start-lastDraw)
          lastDraw=start
          if(lastMove){lag=Math.max(lag,performance.now()-lastMove);lastMove=0}
          if(gpuQueue&&drawn%4===0){
            const marker=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
            if(!marker)throw Error('Could not sample GPU completion in '+view)
            pending.push({marker,start})
          }
          drawn++
        }
        calls+=r.info.render.calls
        triangles+=r.info.render.triangles
        if(scale!==s.renderScale){
          scale=s.renderScale
          sizes.push(s.resolution.toArray().join('×'))
        }
        intervals.push(dt)
        last=now
      }
      gl.linkProgram=link
      clock.read=read
      if(drag){
        r.domElement.removeEventListener('pointermove',move)
        const degrees=Math.round(facing.angleTo(s.camera.quaternion)*180/Math.PI)
        if(moves<10||degrees<expected*.8)throw Error('Swipe did not turn toward '+view+' ('+moves+' moves, '+degrees+'°)')
        if(dragHz){
          const mean=speeds.reduce((sum,x)=>sum+x,0)/speeds.length
          if(!(mean>0))throw Error('Too few samples to measure a steady drag in '+view)
          const variance=speeds.reduce((sum,x)=>sum+(x/mean-1)**2,0)/speeds.length
          swipe.speedVariationPct=Number((100*Math.sqrt(variance)).toFixed(2))
        }
        Object.assign(swipe,{moves,degrees,maxInputToDrawMs:Number(lag.toFixed(1))})
      }
      const crossing={}
      if(hatch&&glide){
        const p=s.pilot,id=view.split('/')[2],wait=p.waitForCabin
        let paused=false,blocked=0,max=0,over100=0
        const start=performance.now()
        let previous=start,painted=start,drawMax=0,drawOver100=0
        try{
          p.waitForCabin=room=>{paused=true;wait(room)}
          p.glide(id)
          do{
            const now=await tick(),at=performance.now(),gap=at-previous
            if(paused)blocked+=gap
            max=Math.max(max,gap)
            if(gap>100)over100++
            paused=false
            previous=at
            if(advance(now)){
              drawMax=Math.max(drawMax,at-painted)
              if(at-painted>100)drawOver100++
              painted=at
            }
            if(at-start>60000)throw Error('Timed out crossing '+view)
          }while(p.traveling)
          if(p.room.id!==id)throw Error('Failed to cross '+view)
        }finally{p.waitForCabin=wait}
        const arrival=previous
        let finishMax=0
        while(!s.interior.ready(id)){
          const now=await tick(),at=performance.now()
          finishMax=Math.max(finishMax,at-previous)
          previous=at
          s.loop(now)
          if(at-arrival>60000)throw Error('Timed out finishing '+view)
        }
        Object.assign(crossing,{glideMs:Math.round(arrival-start),hatchWaitMs:Math.round(blocked),
          glideMaxMs:Number(max.toFixed(1)),glideOver100:over100,
          glideDrawMaxMs:Number(drawMax.toFixed(1)),glideDrawOver100:drawOver100,finishMs:Math.round(previous-arrival),
          finishMaxMs:Number(finishMax.toFixed(1))})
      }
      // Let a crossing start immediately, then drain any remaining samples.
      while(pending.length)await tick()
      completed.sort((a,b)=>a-b)
      // Avoid any synchronous GPU readbacks during the measurement.
      if(gl.isContextLost()||gl.getError()||r.getScissorTest()||r.getRenderTarget())throw Error('Unexpected render state in '+view)
      intervals.sort((a,b)=>a-b)
      arrivals.sort((a,b)=>a-b)
      draws.sort((a,b)=>a-b)
      gpu.sort((a,b)=>a-b)
      cpu.sort((a,b)=>a-b)
      const percentile=(p,values=intervals)=>values.length?Number(values[Math.ceil(p*values.length)-1].toFixed(1)):null
      return {view,resolution:sizes.join(' → '),entryMs,
        fps:Number((1000*drawn/elapsed).toFixed(1)),drawn,callsPerSec:Math.round(1000*calls/elapsed),
        trianglesPerFrame:Math.round(triangles/Math.max(1,drawn)),
        cpuP50ms:percentile(.5,cpu),gpuP50ms:percentile(.5,gpu),gpuP95ms:percentile(.95,gpu),timerSamples:gpu.length,
        syncLinks,backgroundLinks:links-syncLinks,p50ms:percentile(.5),p95ms:percentile(.95),
        p99ms:percentile(.99),over25ms:intervals.filter(t=>t>25).length,
        wallP50ms:percentile(.5,arrivals),wallP95ms:percentile(.95,arrivals),
        drawP95ms:percentile(.95,draws),drawP99ms:percentile(.99,draws),drawMaxMs:percentile(1,draws),
        drawOver100:draws.filter(t=>t>100).length,
        ...(gpuQueue?{gpuSamples:completed.length,gpuByP50Ms:percentile(.5,completed),gpuByP95Ms:percentile(.95,completed)}:{}),
        wallMaxMs:percentile(1,arrivals),over100ms:arrivals.filter(t=>t>100).length,...swipe,...crossing}
    },{view,frames,rate,pan,turn,touch,dragHz,immediate,stable,settle,glide,gpuQueue,initialScale:hardware.initialScale})
    if(memory){
      await session.send('HeapProfiler.collectGarbage')
      const {backingStorageSize}=await session.send('Runtime.getHeapUsage')
      result.backingMiB=Number((backingStorageSize/1048576).toFixed(1))
    }
    if(memory||natural){
      Object.assign(result,await page.evaluate(()=>{
        const current=new Set(Array.from(window.sim.interior.cabins.values(),room=>room.children[0]))
        const old=(window.roomSamples??[]).filter(ref=>ref.deref()&&!current.has(ref.deref()))
        window.roomSamples=old.concat(Array.from(current,model=>new WeakRef(model)))
        const buffers=new Set()
        for(const ref of old)ref.deref().traverse(o=>{
          if(!o.isMesh)return
          const g=o.geometry
          if(g.index)buffers.add(g.index.array.buffer)
          for(const a of Object.values(g.attributes))buffers.add(a.array.buffer)
        })
        let bytes=0
        for(const buffer of buffers)bytes+=buffer.byteLength
        return {oldModels:old.length,oldMiB:Number((bytes/1048576).toFixed(1))}
      }))
    }
    results.push(result)
    assert.deepEqual(errors,[])
  }
  if(process.env.JSON)console.log(JSON.stringify({startupMs,...hardware,results}))
  else console.table(results)
}finally{await browser.close()}
