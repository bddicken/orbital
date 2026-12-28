// Compare the full simulator on the same hardware, with no live feeds or
// dev server. Chromium's WebGPU run must work even with WebGL disabled.
// FRAMES=36 adds an uncapped test of seven short pans per view. It includes
// the simulator, all rendering passes and the wait for the last GPU fence.
// It excludes the compositor's refresh interval, loading and shader warmup.
// ALL_VIEWS=1 npm run test:renderers covers every model destination.
// QUALITY=ultra SCALE=150 npm run test:renderers -- ship/dragon eva/arrays kibo
// CABIN_LIGHT=alert npm run test:renderers -- kibo columbus unity
// HELMET_LIGHT=1 QUALITY=ultra npm run test:renderers -- eva/rail eva/quest
// GRIP=1 npm run test:renderers -- eva/poisk eva/rail shows the Orlan wrist mirrors.
// ORBIT_TIME=2026-12-24T07:13:59.259Z selects sunrise with the bundled orbit.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import sharp from 'sharp'
import {sorties} from '../src/flight/pilot.ts'
import {pixelBudget} from '../src/render/graphics.ts'
import {cabins} from '../src/station/layout.ts'
import {programs} from '../src/station/ssla.ts'
import {windowIds,windows} from '../src/station/viewpoints.ts'
import {visiting} from '../src/station/visitors.ts'
import {packaged} from './packaged.mjs'

const frames=Number(process.env.FRAMES??0)
const program=process.env.CABIN_LIGHT
const epoch=Date.parse(process.env.ORBIT_TIME??'2026-12-24T06:13:00Z')
const width=Number(process.env.WIDTH??1280),height=Number(process.env.HEIGHT??800)
const resolution=Number(process.env.SCALE??100)
const quality=({low:'fast',medium:'auto',high:'ultra',ultra:'max'})[process.env.QUALITY??'medium']
const scale=Math.min(resolution/100,Math.sqrt(pixelBudget/(width*height)))
const expected=[width,height].map(n=>Math.max(1,Math.floor(n*scale)))
const all=['orbit','aurora',...visiting.map(s=>'ship/'+s.id),...Object.keys(sorties).map(id=>'eva/'+id),'eva/arm',
  ...cabins.map(room=>room.id),...windowIds.map(id=>'window/'+id)]
const views=process.argv.length>2?process.argv.slice(2):process.env.ALL_VIEWS==='1'?all:
  ['orbit','eva/truss','kibo','cupola','window/worf','destiny','unity']
const results=new Map()
const url='http://localhost/'
assert.ok(Number.isInteger(frames)&&frames>=0)
assert.ok(Number.isFinite(epoch),'ORBIT_TIME must be a valid date and time')
assert.ok([width,height].every(n=>Number.isInteger(n)&&n>0),'Invalid viewport size')
assert.ok(quality,'QUALITY must be low, medium, high or ultra')
assert.ok(!program||programs.includes(program),'CABIN_LIGHT must be '+programs.join(', '))
assert.ok(Number.isInteger(resolution)&&resolution>=64&&resolution<=240,'SCALE must be 64 to 240')
for(const view of views)assert.ok(all.includes(view),'Unknown destination '+view)
const serve=await packaged()

async function offlinePage(browser,viewport,prefs={quality:'auto',graphics:{resolution:100}}){
  const page=await browser.newPage({viewport,deviceScaleFactor:1})
  await page.route(/^https?:/,route=>route.request().url().startsWith(url)?serve(route):route.abort())
  await page.addInitScript(prefs=>{
    localStorage.setItem('orbital.preferences.1',JSON.stringify(prefs))
  },prefs)
  return page
}
async function ready(page,renderer){
  await page.waitForFunction(()=>window.ready||document.querySelector('#loader.error'),null,{timeout:90000})
  assert.equal(await page.evaluate(()=>window.ready&&document.querySelector('#flight').dataset.renderer),renderer)
}

async function open(renderer){
  const gpu=renderer==='webgpu'
  const browser=await chromium.launch({channel:'chromium',args:['--enable-gpu',...(gpu?['--disable-webgl']:[])]})
  try{
    const page=await offlinePage(browser,{width,height},{quality,graphics:{resolution}})
    // Hold orbital time from the opening frame. The solar wings and
    // distance-based model choices can retain state from the warm-up.
    await page.clock.setFixedTime(epoch)
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    page.on('console',m=>{
      if(m.type()==='error'&&!/Failed to load resource|blocked by|CORS policy|Fetch API cannot load/i.test(m.text())||
        m.type()==='warning'&&/unavailable|deferred/i.test(m.text()))errors.push(m.text().slice(0,600))
    })
    await page.goto(url+'?renderer='+renderer,{waitUntil:'domcontentloaded'})
    await ready(page,renderer)
    assert.deepEqual(errors,[])
    await page.evaluate(async({gpu,quality,resolution})=>{
      const s=window.sim
      if(gpu&&(!(s.backend.device instanceof GPUDevice)||!(s.canvas.getContext('webgpu') instanceof GPUCanvasContext)))
        throw Error('Expected a native WebGPU device and canvas')
      if(s.quality!==quality||s.graphics.values.resolution!==resolution)throw Error('Unexpected graphics settings')
      s.renderer.setAnimationLoop(null)
      s.overview.drift=false
      s.space.weather=false
      s.pacing.gate=()=>true
      s.pacing.sample=()=>undefined
      await s.pilot.hull.prepare(s.exterior.meshes)
    },{gpu,quality,resolution})
    const rows=new Map()
    results.set(renderer,rows)
    const prepare=async view=>{
      await page.bringToFront()
      const ship=visiting.find(s=>view==='ship/'+s.id)
      const room=view.startsWith('window/')?windows[view.slice(7)].room:view
      const data=await page.evaluate(async({view,ship,room,frames,index,epoch,program,helmet,grip})=>{
        const s=window.sim,gl=s.renderer.getContext()
        // Give each view the same animation times on both devices. Keep
        // moving forward across visits and pans, since the terrain atlas
        // uses the frame clock to choose the oldest tile for replacement.
        const interval=1000/60,panTime=(frames+1)*interval
        const base=100000+index*(130000+8*panTime),frameTime=base+129000
        const wait=()=>new Promise(requestAnimationFrame)
        const drain=async()=>{
          const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
          if(!fence)throw Error('Could not create fence')
          gl.flush()
          try{
            const start=performance.now()
            for(;;){
              const status=gl.clientWaitSync(fence,0,0)
              if(status===gl.WAIT_FAILED||performance.now()-start>60000)throw Error('GPU did not finish')
              if(status!==gl.TIMEOUT_EXPIRED)break
              await new Promise(resolve=>setTimeout(resolve,1))
            }
          }finally{gl.deleteSync(fence)}
        }
        const enter=async()=>{
          s.time.seek(epoch,0)
          s.frame=s.orbit.frame(epoch)
          s.controls.clear()
          if(view==='eva/arm')s.armRide.elapsed=s.armRide.duration*.82
          if(ship)await s.inspect(ship)
          else await s.go(view)
          if(grip&&view==='eva/rail'&&!s.pilot.grab())throw Error('Destiny rail out of reach')
          if(helmet&&s.mode==='eva')s.pilot.lamp=true
          if(program&&s.mode==='inside'){
            // Settle the eye and the lamps at the same step on both APIs.
            s.interior.lighting.program=program
            s.interior.lighting.invalidate()
          }
          if(view==='eva/arm')s.armRide.paused=true
          if(s.suit.astronaut)s.suit.astronaut.balance.clock=0
          if(view==='orbit')s.overview.home(s.frame)
          const correct=ship?s.mode==='orbit'&&s.inspected?.id===ship.id:view==='orbit'?s.mode==='orbit':
            view==='aurora'?s.mode==='eva'&&Math.abs(s.frame.lat)>11&&s.frame.sun.y<-.23:
            view.startsWith('eva/')?s.mode==='eva'&&s.sortie===view.slice(4):s.mode==='inside'&&s.pilot.room.id===room
          if(!correct)throw Error('Wrong destination '+view)
          s.snap=true
          s.last=0
        }
        await enter()
        // Opening a room can start another upload on the next animation
        // tick. Wait for a quiet interval rather than a fixed frame count.
        const start=performance.now()
        let stable=start
        do{
          const now=await wait()
          s.loop(base+Math.max(0,now-start))
          // A closed cabin doesn't consume pending Earth tiles.
          const terrain=s.space.terrain
          if(s.interior.fittings?.active||s.cabinStream.active||
            s.mode==='inside'&&[...s.crew.assignments.values()].some(job=>!job.person)||
            s.mode!=='inside'&&(terrain.requests.size||terrain.pending.length||terrain.transfer))stable=performance.now()
          if(performance.now()-start>120000)throw Error('Streaming did not settle in '+view)
        }while(performance.now()-stable<650||performance.now()-start<1600)
        await s.pipelines.idle()
        await enter()
        // The dome refreshes one side of its reflection at a time.
        // Loading takes a different number of ticks on each API. Give
        // both the same starting face, then let all six cycle as usual.
        if(s.panes){
          s.panes.face=0
          s.panes.reset()
        }
        // Earthshine uses the pilot camera to refresh two offscreen maps.
        // Count only the canvas and the pilot's HDR target as the view.
        // The backends draw the same fittings, but only WebGL draws all
        // of them twice. Separate the measured prepass from scene detail.
        const depth=s.interior.depth
        let geometry=0,offscreen=0,prepass=0
        const render=s.renderer.render
        s.renderer.render=function(scene,camera){
          const before=this.info.render.triangles,target=this.getRenderTarget(),start=depth.prefilled
          render.call(this,scene,camera)
          if(camera!==s.camera)return
          const count=this.info.render.triangles-before
          if(!target||target===s.optics.full){
            prepass+=depth.prefilled-start
            geometry+=count-(depth.prefilled-start)
          }
          else offscreen+=count
        }
        try{
          for(let i=0;i<5;i++){
            s.controls.look.x+=.8
            s.controls.onActivity()
            s.loop(frameTime+i*interval)
          }
        }finally{s.renderer.render=render}
        const png=s.canvas.toDataURL()
        const {calls,triangles}=s.renderer.info.render
        await drain()
        let batch=0
        window.pan=async()=>{
          // A fixed input sequence and time step keep camera motion
          // independent of browser pacing and processor speed.
          await enter()
          await wait()
          s.loop(frameTime+5*interval+batch++*panTime)
          await drain()
          let total=0
          const start=depth.prefilled
          const begin=performance.now()
          for(let i=0;i<frames;i++){
            s.controls.look.x+=1.5*Math.sin((i+.5)*2*Math.PI/frames)
            s.controls.onActivity()
            s.loop(s.last+interval)
            total+=s.renderer.info.render.triangles
          }
          await drain()
          return {cost:(performance.now()-begin)/frames,total,prepass:depth.prefilled-start}
        }
        return {png,calls,triangles,geometry,offscreen,prepass}
      },{view,ship,room,frames,index:rows.size,epoch,program,helmet:process.env.HELMET_LIGHT==='1',
        grip:process.env.GRIP==='1'})
      if(view==='aurora')await page.evaluate(verifyAurora)
      assert.deepEqual(errors,[])
      assert.ok(data.calls>0&&data.triangles>0&&data.geometry>0,'Empty view '+view)
      const png=Buffer.from(data.png.split(',')[1],'base64')
      const source=sharp(png)
      const meta=await source.metadata()
      assert.deepEqual([meta.width,meta.height],expected)
      // Slight differences in animation timing and subpixel coverage
      // should not hide a missing surface or a lighting regression.
      const pixels=await source.resize(128).removeAlpha().raw().toBuffer()
      assert.ok(pixels.some((value,i)=>Math.abs(value-pixels[i%3])>12),'Flat frame '+view)
      const {calls,triangles,geometry,offscreen,prepass}=data
      rows.set(view,{png,pixels,calls,triangles,geometry,offscreen,prepass,times:[],totals:[],passes:[]})
      if(!frames)console.log(JSON.stringify({renderer,view,calls,triangles,geometry,offscreen,prepass}))
    }
    const pan=async(view,warm)=>{
      await page.bringToFront()
      const {cost,total,prepass}=await page.evaluate(()=>window.pan())
      assert.deepEqual(errors,[])
      assert.ok(total>prepass&&prepass>=0,'No frames drawn in '+view)
      if(warm)return
      const row=rows.get(view)
      row.times.push(cost)
      row.totals.push(total)
      row.passes.push(prepass)
    }
    return {prepare,pan,browser}
  }catch(error){
    await browser.close()
    throw error
  }
}

// Fly for long enough to repaint several skies in bands. Interrupt a
// banded image with a different lens to exercise the shared render target.
function verifyAurora(){
  const s=window.sim,{space,renderer}=s,{aurora,screen}=space
  const render=renderer.render,camera=s.camera.clone(),other=camera.clone()
  other.rotateY(.8)
  other.updateMatrixWorld()
  const images=new Set()
  let painted,draws=0,strips=0,interrupted=false
  renderer.render=function(scene,lens){
    if(scene===aurora.sky){
      painted=lens.matrixWorld.clone()
      if(lens!==other)draws++
    }
    if(scene===screen&&!space.material.uniforms.uReflection.value){
      const u=space.material.uniforms
      if(!(u.uAurora.value>0)||!painted?.equals(lens.matrixWorld)||
        !aurora.material.uniforms.uEye.value.equals(u.uPosition.value))throw Error('Aurora belongs to another sky')
      images.add(u.uPosition.value)
      strips++
    }
    return render.call(this,scene,lens)
  }
  try{
    space.sky.forget()
    const start=performance.now()
    for(let i=0;i<25;i++){
      const dt=1000*i/60,frame=s.orbit.frame(s.frame.when+dt)
      const before=strips
      space.render(frame,camera,start+dt,false,'live',false)
      if(!interrupted&&strips-before>1){
        aurora.render(frame,other,aurora.update(frame,start+dt))
        interrupted=true
      }
    }
    if(!interrupted||strips<=draws||draws!==images.size+1)
      throw Error('Expected one aurora per sky plus one repair after changing lenses')
  }finally{
    renderer.render=render
    space.sky.forget()
  }
}

// Test automatic choice with both APIs enabled. Use a real download to
// include the browser's handling of the swapchain after a frame submits.
async function photos(page){
  for(const crop of [false,true]){
    const [file,expected]=await Promise.all([page.waitForEvent('download'),page.evaluate(crop=>{
      const s=window.sim
      if(crop){
        s.tuneGraphics({resolution:0})
        s.automaticScale=.8125
        s.applySize()
      }
      s.capture=true
      return s.resolution.toArray()
    },crop)])
    const image=sharp(await file.path())
    const {format,width,height}=await image.metadata()
    assert.equal(format,'png')
    assert.deepEqual([width,height],expected)
    assert.equal(width<900&&height<564,crop)
    assert.ok((await image.stats()).channels[1].stdev>8,'Blank photo')
    await file.delete()
  }
}

async function recovery(){
  const browser=await chromium.launch({channel:'chromium',args:['--enable-gpu']})
  try{
    const page=await offlinePage(browser,{width:900,height:564})
    // The blank-photo test needs a lit subject. During an eclipse even
    // a correctly exposed station silhouette can fall below its threshold.
    await page.clock.setFixedTime(Date.parse('2026-12-24T06:26:00Z'))
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    page.on('console',m=>{
      if(m.type()==='error'&&/WebGPU|shader/i.test(m.text())&&!/Device lost|Test pipeline failure|No WebGPU adapter|Test frame unavailable|Test submission failure/.test(m.text()))
        errors.push(m.text())
    })
    await page.addInitScript(()=>{
      const mode=new URLSearchParams(location.search).get('case')
      if(mode==='absent')Object.defineProperty(navigator,'gpu',{value:undefined})
      if(mode==='denied')navigator.gpu.requestAdapter=async()=>null
      if(mode==='canvas'){
        const context=HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext=function(type,...args){
          const result=context.call(this,type,...args)
          if(type!=='webgpu')return result
          // The canvas has committed to WebGPU before setup fails.
          // A successful WebGL retry needs a fresh canvas.
          window.originalCanvas=this
          return null
        }
      }
      if(mode==='portable'){
        const request=GPUAdapter.prototype.requestDevice
        GPUAdapter.prototype.requestDevice=function(){return request.call(this)}
      }
      if(mode==='pipeline')GPUDevice.prototype.createRenderPipelineAsync=async()=>{
        throw new GPUPipelineError('Test pipeline failure',{reason:'validation'})
      }
      if(mode==='frame')GPUCanvasContext.prototype.getCurrentTexture=function(){
        throw new DOMException('Test frame unavailable','InvalidStateError')
      }
    })
    await page.goto(url+'?case=denied&renderer=webgpu',{waitUntil:'domcontentloaded'})
    await page.getByRole('button',{name:'Use WebGL'}).click()
    await page.waitForURL(/renderer=webgl/)
    await ready(page,'webgl')
    for(const [mode,renderer] of [['absent','webgl'],['denied','webgl'],['canvas','webgl'],['pipeline','webgl'],['frame','webgl'],['portable','webgpu'],['auto','webgpu']]){
      await page.goto(url+'?case='+mode,{waitUntil:'domcontentloaded'})
      if(mode==='pipeline'||mode==='frame')await page.waitForURL(url+'?case='+mode+'&renderer=webgl')
      await ready(page,renderer)
      if(mode==='canvas')assert.ok(await page.evaluate(()=>window.originalCanvas&&!window.originalCanvas.isConnected&&
        window.sim.canvas===document.getElementById('flight')&&window.sim.renderer.getContext() instanceof WebGL2RenderingContext))
      if(mode==='portable'){
        // The half-rate check must also work without optional GPU timers.
        // Drain one real frame so the next simulated refresh is on time.
        const state=await page.evaluate(async()=>{
          const s=window.sim,interval=1000/60
          s.renderer.setAnimationLoop(null)
          const now=performance.now()+1000
          for(let i=10;i>0;i--)s.pacing.gate(now-i*interval)
          s.pacing.refresh=interval*.001
          s.pacing.cadence=2
          s.snap=true
          s.loop(now+interval)
          await s.backend.device.queue.onSubmittedWorkDone()
          let finished
          const gate=s.pacing.gate.bind(s.pacing)
          s.pacing.gate=(time,ready)=>{
            finished=ready
            return gate(time,ready)
          }
          s.loop(now+2*interval)
          return {timers:s.gpuClock.available,finished,skipped:s.last===now+interval,consumed:!s.gpuClock.finished()}
        })
        assert.deepEqual(state,{timers:false,finished:true,skipped:true,consumed:true})
      }
      if(mode==='denied'||mode==='auto')await photos(page)
    }
    // Lose the ability to submit frames after startup. Recovery should
    // preserve the flight URL and explicitly select WebGL on the retry.
    await page.evaluate(()=>{
      GPUQueue.prototype.submit=function(){
        throw new DOMException('Test submission failure','OperationError')
      }
    })
    await page.waitForURL(url+'?case=auto&renderer=webgl')
    await ready(page,'webgl')
    await page.goto(url,{waitUntil:'domcontentloaded'})
    await ready(page,'webgpu')
    await page.evaluate(()=>window.sim.backend.device.destroy())
    await page.waitForURL(/renderer=webgl/)
    await ready(page,'webgl')
    assert.deepEqual(errors,[])
    console.log('Automatic selection, device loss, fallback and photos passed')
  }finally{await browser.close()}
}

const order=process.env.REVERSE?['webgpu','webgl']:['webgl','webgpu']
if(frames){
  // Keep both pages resident with their animation loops stopped. Alternate
  // which renderer goes first to reduce bias from load and clock changes.
  const sessions=[]
  try{
    for(const renderer of order)sessions.push(await open(renderer))
    for(const view of views){
      for(const session of sessions)await session.prepare(view)
      for(let run=0;run<=7;run++){
        for(const session of sessions)await session.pan(view,!run)
        sessions.reverse()
      }
      for(const renderer of order){
        const row=results.get(renderer).get(view)
        const {calls,triangles,geometry,offscreen,prepass,times,totals,passes}=row
        const ms=row.middle=times.slice().sort((a,b)=>a-b)[3]
        console.log(JSON.stringify({renderer,view,calls,triangles,geometry,offscreen,prepass,ms,times,totals,passes}))
      }
    }
  }finally{for(const session of sessions)await session.browser.close()}
}else{
  for(const renderer of order){
    const session=await open(renderer)
    try{for(const view of views)await session.prepare(view)}
    finally{await session.browser.close()}
  }
}
function meanError(a,b){
  assert.equal(a.length,b.length)
  let sum=0
  for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i])
  return sum/a.length
}
for(const view of views){
  const a=results.get('webgl').get(view),b=results.get('webgpu').get(view)
  // Check fine details before downsampling can average them away. Keep
  // the PNGs compressed until here so a tour only needs one decoded pair.
  const full=await Promise.all([a,b].map(row=>sharp(row.png).removeAlpha().raw().toBuffer()))
  // At sunrise the brightest points through a hatch can be smaller
  // than a pixel in the reduced image. Check their native brightness.
  for(const pixels of full)assert.ok(pixels.some(x=>x>100),'Dark frame '+view)
  const native=meanError(full[0],full[1]),difference=meanError(a.pixels,b.pixels)
  console.log(view,'mean RGB error',native.toFixed(2),'reduced',difference.toFixed(2),
    ...(frames?['throughput change',((a.middle/b.middle-1)*100).toFixed(1)+'%']:[]))
  assert.ok(native<3,'Check fine detail in '+view)
  assert.ok(difference<2,'Check lighting, geometry and camera in '+view)
  assert.ok(Math.abs(a.geometry-b.geometry)<.02*a.geometry,'Unequal scene detail in '+view)
  for(const [i,total] of a.totals.entries()){
    const gl=total-a.passes[i],gpu=b.totals[i]-b.passes[i]
    assert.ok(Math.abs(gl-gpu)<.02*gl,'Unequal timed scene detail in '+view)
  }
}
if(!frames)await recovery()
