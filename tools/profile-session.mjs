// Fly a scripted visit on the real animation loop and report every hitch.
// Unlike benchmark-render, nothing here steps the simulator by hand: the
// page runs exactly as it does for a visitor, with streaming, background
// uploads and adaptive resolution all live. A sampling CPU profile covers
// the whole run, so each long frame is attributed to the code inside it.
//
//   node tools/profile-session.mjs                 every route on Medium
//   QUALITY=low node tools/profile-session.mjs tour eva
//   MINIFY=1 HITCH_MS=30 node tools/profile-session.mjs orbit
//   NET_MS=40 NET_KBPS=20000 node tools/profile-session.mjs tour   (slower link)
//   CPU_RATE=4 QUALITY=low node tools/profile-session.mjs tour     (slower CPU)
//   WATCH=0 leaves WebGL uninstrumented. By default each call that blocks
//   is reported with the material, object and render target it was drawing.
//   HZ=120 emulates a faster display (see display() below).
//   SCREEN=1 uses a real window on this machine's display instead.
//   TRACE=1 adds the GPU process's own long slices to the report.
//   HEADED=1 opens a window. Each run is saved to .work/session.json (or OUT).
//   ANALYZE=.work/session.json ONLY='glide|look' WORST=30 node tools/profile-session.mjs
import {chromium} from 'playwright'
import {backendURL,gpuFlags} from './packaged.mjs'
import {createServer} from 'node:http'
import {createReadStream,existsSync,mkdirSync,mkdtempSync,readFileSync,statSync,writeFileSync} from 'node:fs'
import {extname,join,normalize} from 'node:path'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'

const preset=process.env.QUALITY??'medium'
const quality=({low:'fast',medium:'auto',high:'ultra',ultra:'max',fixed:'high'})[preset]
if(!quality)throw Error('QUALITY must be low, medium, high, ultra or fixed')
const graphics=JSON.parse(process.env.GRAPHICS??'{}')
const minify=process.env.MINIFY==='1'
const hitchMs=Number(process.env.HITCH_MS??40)
const cpuRate=Number(process.env.CPU_RATE??1)
const netMs=Number(process.env.NET_MS??0)
const netKbps=Number(process.env.NET_KBPS??0)
const mobile=process.env.MOBILE==='1'
const viewport={width:Number(process.env.WIDTH??(mobile?844:1512)),height:Number(process.env.HEIGHT??(mobile?390:982))}
const deviceScaleFactor=Number(process.env.DPR??(mobile?3:2))
const routes=process.argv.length>2?process.argv.slice(2):['orbit','eva','tour','windows','modes']
const hz=Number(process.env.HZ??0)
const top=Number(process.env.TOP??6)
const only=process.env.ONLY?new RegExp(process.env.ONLY):undefined
// A statement run once the simulator is up, for an A/B of one switch:
// SIM='sim.reductions=0' draws every cabin triangle.
const adjust=process.env.SIM
mkdirSync('.work',{recursive:true})

const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.woff2':'font/woff2','.wasm':'application/wasm',
  '.json':'application/json','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml',
  '.glb':'model/gltf-binary','.bin':'application/octet-stream','.txt':'text/plain','.m4a':'audio/mp4'}

// Serve the production bundle from memory and the assets from public/ over
// real HTTP, so decoding and transfer behave as they do on the deployed site.
async function serve(){
  const {build}=await import('vite')
  const result=await build({
    logLevel:'error',build:{write:false,copyPublicDir:false,minify},
    plugins:[{name:'profile-entry',enforce:'pre',transform(code,id){
      if(id.endsWith('/src/main.ts'))return code.replace('import.meta.env.DEV','true')
    }}],
  })
  const files=new Map()
  for(const {output} of [result].flat())for(const file of output){
    const body=file.type==='chunk'?file.code:file.source
    files.set(file.fileName,typeof body==='string'?Buffer.from(body):Buffer.from(body))
  }
  const server=createServer(async(req,res)=>{
    const url=new URL(req.url,'http://localhost')
    const name=decodeURIComponent(url.pathname.slice(1))||'index.html'
    if(name.startsWith('api/')){res.writeHead(204).end();return}
    const type=types[extname(name)]??'application/octet-stream'
    if(netMs)await new Promise(resolve=>setTimeout(resolve,netMs))
    const built=files.get(name)
    if(built){res.writeHead(200,{'Content-Type':type,'Content-Length':built.length}).end(built);return}
    const path=join('public',normalize(name))
    if(!path.startsWith('public/')||!existsSync(path)||!statSync(path).isFile()){res.writeHead(404).end();return}
    res.writeHead(200,{'Content-Type':type,'Content-Length':statSync(path).size,'Cache-Control':'public, max-age=3600'})
    const stream=createReadStream(path,{highWaterMark:65536})
    if(!netKbps){stream.pipe(res);return}
    // Meter each response on its own, like parallel connections to a CDN.
    const perMs=netKbps*1000/8/1000
    let sent=0
    const start=Date.now()
    for await(const chunk of stream){
      sent+=chunk.length
      const wait=sent/perMs-(Date.now()-start)
      if(wait>1)await new Promise(resolve=>setTimeout(resolve,wait))
      if(!res.write(chunk))await new Promise(resolve=>res.once('drain',resolve))
    }
    res.end()
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  return server
}

// Headless Chromium presents at 60 Hz. HZ=120 replaces the page's frame
// clock with one that ticks at another rate and, like a compositor, only
// starts a frame once the GPU has finished the one before. Timestamps land
// on the display's refresh grid, so an overrun costs a whole refresh.
function display(hz){
  const interval=1000/hz,origin=performance.now()
  const channel=new MessageChannel()
  let queue=[],id=0,armed=false,last=-1,fence,context
  const yieldNow=()=>new Promise(resolve=>{channel.port1.onmessage=resolve;channel.port2.postMessage(0)})
  async function tick(){
    // Wait for the previous frame's commands, without blocking this thread.
    const gl=context??=window.sim?.renderer?.getContext()
    if(gl&&fence){
      while(!gl.isContextLost()&&gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)await yieldNow()
      gl.deleteSync(fence)
      fence=undefined
    }
    let slot=Math.max(last+1,Math.ceil((performance.now()-origin)/interval-.02))
    const due=origin+slot*interval
    const wait=due-performance.now()
    if(wait>2.5)await new Promise(resolve=>setTimeout(resolve,wait-2))
    while(performance.now()<due)await yieldNow()
    last=slot
    armed=false
    const callbacks=queue
    queue=[]
    for(const {callback} of callbacks){
      try{callback(due)}catch(error){console.error(error)}
    }
    if(gl&&!gl.isContextLost()){
      fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      gl.flush()
    }
    if(queue.length&&!armed){armed=true;void tick()}
  }
  window.requestAnimationFrame=callback=>{
    queue.push({id:++id,callback})
    if(!armed){armed=true;void tick()}
    return id
  }
  window.cancelAnimationFrame=handle=>{queue=queue.filter(item=>item.id!==handle)}
}

// Runs in the page. Every helper advances on the simulator's own ticks.
function install(){
  const P=window.__p={frames:[],states:[],loaf:[],steer:undefined}
  let last=0
  const beat=now=>{
    // [vsync timestamp, arrival on the main thread]
    P.frames.push(now,performance.now())
    last=now
    requestAnimationFrame(beat)
  }
  requestAnimationFrame(beat)
  try{
    new PerformanceObserver(list=>{
      for(const e of list.getEntries())P.loaf.push({start:e.startTime,duration:e.duration,
        blocking:e.blockingDuration,render:e.renderStart,style:e.styleAndLayoutStart,
        scripts:e.scripts.map(s=>({invoker:s.invoker,type:s.invokerType,duration:s.duration,
          fn:s.sourceFunctionName,forced:s.forcedStyleAndLayoutDuration}))})
    }).observe({type:'long-animation-frame',buffered:true})
  }catch{/* Not available in this engine. */}
  // Remember where each decoded image came from, to name a slow upload.
  const origins=new WeakMap()
  const blob=Response.prototype.blob
  Response.prototype.blob=async function(){
    const data=await blob.call(this)
    origins.set(data,this.url)
    return data
  }
  const decode=window.createImageBitmap
  if(decode)window.createImageBitmap=async function(from,...rest){
    const image=await decode.call(this,from,...rest)
    const url=from&&typeof from==='object'?origins.get(from)??from.src:undefined
    if(url)origins.set(image,url)
    return image
  }
  P.origin=image=>{
    const url=image&&typeof image==='object'?origins.get(image)??image.src:undefined
    return typeof url==='string'?' '+url.split('/').slice(-2).join('/').slice(-48):''
  }
  // Name each draw that waits on the GPU: a program linked on first use,
  // or a texture or buffer uploaded in the middle of a frame.
  P.stalls=[]
  P.watch=()=>{
    const s=window.sim,r=s.renderer,gl=r.getContext()
    let current
    const direct=r.renderBufferDirect
    // Three also sends buffers and images while it sorts a scene, before
    // any of its draws. Name a part only while that part is being drawn.
    r.renderBufferDirect=function(camera,scene,geometry,material,object,group){
      current={material,object}
      try{return direct.call(this,camera,scene,geometry,material,object,group)}
      finally{current=undefined}
    }
    const describe=()=>{
      if(!current)return 'outside a draw'
      const {material:m,object:o}=current
      const path=[]
      for(let n=o;n&&path.length<4;n=n.parent)path.push(n.name||n.type)
      const target=r.getRenderTarget()
      return (m.name||m.type)+' ['+(m.customProgramCacheKey?.()??'')+'] on '+path.join(' < ')+
        (target?' → '+(target.texture?.name||'target')+' '+target.width+'×'+target.height+' s'+target.samples:' → canvas')
    }
    const time=(name,min,detail)=>{
      const original=gl[name]
      gl[name]=function(...args){
        const start=performance.now()
        const result=original.apply(gl,args)
        const ms=performance.now()-start
        if(ms>=min)P.stalls.push({at:start,ms,call:name,detail:detail?.(args)??'',during:describe()})
        return result
      }
    }
    time('getProgramParameter',3)
    time('getProgramInfoLog',3)
    time('getShaderInfoLog',3)
    time('getUniformLocation',3)
    time('getActiveUniform',3)
    time('uniformMatrix4fv',6)
    time('uniform4fv',6)
    time('drawElements',6)
    time('drawArrays',6)
    time('clear',6)
    time('useProgram',6)
    time('bindFramebuffer',6)
    const source=a=>{
      const image=a.at(-1)
      return image&&typeof image==='object'&&'width' in image?image.constructor.name+' '+image.width+'×'+image.height+P.origin(image):
        a.length>=9?'bytes '+a[4]+'×'+a[5]:''
    }
    time('texSubImage2D',3,source)
    time('texImage2D',3,source)
    time('texStorage2D',3,a=>a.slice(1,5).join(','))
    time('texSubImage3D',3,a=>a.slice(2,8).join(','))
    time('texImage3D',3)
    time('texStorage3D',3)
    time('compressedTexSubImage2D',3)
    time('bufferData',3,a=>String(a[1]?.byteLength??a[1]))
    time('bufferSubData',3)
    time('generateMipmap',3)
    time('readPixels',1)
    time('blitFramebuffer',3)
    time('copyTexSubImage2D',3)
    time('renderbufferStorageMultisample',2,a=>a.slice(1).join(','))
    time('clientWaitSync',2)
    time('finish',1)
    time('getError',1)
  }
  P.hook=()=>{
    const s=window.sim,loop=s.loop
    P.loops=[]
    // [arrival, GPU ms of an earlier frame, cadence, scale]
    P.gpu=[]
    const clock=s.gpuClock
    if(clock){
      const read=clock.read.bind(clock)
      clock.read=()=>{
        const ms=read()
        if(ms!==undefined)P.gpu.push(performance.now(),ms,s.pacing.cadence,s.renderScale)
        return ms
      }
    }
    // What the visitor was looking at when a frame ran long: the mode, the
    // room, whether a view was awaited and whether the veil covered it.
    let state=''
    s.renderer.setAnimationLoop(now=>{
      const start=performance.now()
      P.steer?.(now,start)
      const info=s.renderer.info.render,before=info.frame
      loop(now)
      const next=s.mode+(s.mode==='inside'?' '+s.pilot.room.id:'')+(s.avatar.active?' body':'')+(s.waiting?' waiting':'')
        +(document.body.classList.contains('loading-view')?' veiled':'')
      if(next!==state)P.states.push(start,state=next)
      // A tick left out by the frame cadence, or a quiet cabin, draws nothing.
      const drawn=info.frame!==before
      // [arrival, simulator CPU ms, draw calls, triangles, refresh timestamp]
      P.loops.push(start,performance.now()-start,drawn?info.calls:0,drawn?info.triangles:0,now)
    })
  }
  // Steer on each tick for a period of wall time.
  P.fly=(ms,steer)=>new Promise(resolve=>{
    const stop=performance.now()+ms
    let prior=0
    P.steer=(now,at)=>{
      const dt=prior?now-prior:16.7
      prior=now
      if(at>=stop){P.steer=undefined;resolve();return}
      steer?.(now,dt,1-(stop-at)/ms)
    }
  })
  P.until=(ready,limit=60000)=>new Promise((resolve,reject)=>{
    const start=performance.now()
    const check=()=>{
      if(ready())resolve()
      else if(performance.now()-start>limit)reject(Error('Timed out: '+ready))
      else requestAnimationFrame(check)
    }
    check()
  })
  // Radians of yaw per second, through the same accumulator as a mouse.
  P.turn=(rate=1)=>(now,dt)=>{
    const s=window.sim
    s.controls.look.x+=rate*dt*.001*(s.mode==='orbit'?1:s.pilot.zoom)/(.0031*s.controls.sensitivity)
    s.controls.onActivity()
  }
  P.keys=(...codes)=>{
    const s=window.sim
    s.controls.down.clear()
    for(const code of codes)s.controls.down.add(code)
  }
  P.cross=async id=>{
    const s=window.sim,p=s.pilot
    p.glide(id)
    await P.until(()=>!p.traveling)
    if(p.room.id!==id)throw Error('Did not reach '+id+' from '+p.room.id)
  }
  P.settled=()=>{
    const s=window.sim
    return !s.waiting&&!s.cabinStream.active&&!s.interior.fittings?.active&&
      !s.space.terrain.requests.size&&!s.space.terrain.pending.length
  }
}

// Each step is one named phase of the report.
const tourRooms=['unity','tranquility','cupola','tranquility','unity','harmony','kibo','harmony','columbus','harmony','destiny',
  'unity','zarya','zvezda','zarya','unity','quest']
const scripts={
  orbit:[
    ['orbit idle',async()=>{await __p.fly(4000)}],
    ['orbit drag',async()=>{await __p.fly(5000,__p.turn(.9))}],
    ['orbit zoom',async()=>{await __p.fly(3000,(now,dt,k)=>{sim.controls.zoom+=(k<.5?-1:1)*dt*.004;sim.controls.onActivity()})}],
    ['orbit fast clock',async()=>{sim.time.setRate(60);await __p.fly(5000,__p.turn(.3));sim.time.setRate(1)}],
  ],
  eva:[
    ['enter eva/truss',async()=>{await sim.go('eva/truss');await __p.fly(1500)}],
    ['eva look',async()=>{await __p.fly(6000,__p.turn(1.1))}],
    ['eva fly',async()=>{__p.keys('KeyW');await __p.fly(6000,__p.turn(.35));__p.keys()}],
    ['eva third person',async()=>{await sim.perspective();await __p.fly(5000,__p.turn(.8));await sim.perspective();await __p.fly(800)}],
    ['enter eva/quest',async()=>{await sim.go('eva/quest');await __p.fly(4000,__p.turn(.9))}],
    ['back to orbit',async()=>{await sim.go('orbit');await __p.fly(2500,__p.turn(.6))}],
  ],
  tour:[
    ['enter destiny',async()=>{await sim.go('destiny');await __p.fly(600)}],
    ['destiny first look',async()=>{await __p.fly(5200,__p.turn(1.25))}],
    ...tourRooms.flatMap(id=>[
      ['glide to '+id,async id=>{await __p.cross(id)},id],
      ['look in '+id,async()=>{await __p.fly(3200,__p.turn(1.9))}],
    ]),
    ['free flight',async()=>{
      await sim.go('destiny')
      __p.keys('KeyW')
      await __p.fly(7000,__p.turn(.5))
      __p.keys()
    }],
    ['third person inside',async()=>{await sim.perspective();await __p.fly(5000,__p.turn(1.2));await sim.perspective();await __p.fly(600)}],
  ],
  windows:[
    ['enter window/dome',async()=>{await sim.go('window/dome');await __p.fly(5000,__p.turn(.5))}],
    ['enter window/worf',async()=>{await sim.go('window/worf');await __p.fly(4000,__p.turn(.3))}],
    ['cupola look',async()=>{await sim.go('cupola');await __p.fly(6000,__p.turn(1.4))}],
  ],
  // A short crossing with a neighbour still streaming, for TRACE=1.
  crossing:[
    ['enter destiny',async()=>{await sim.go('destiny');await __p.fly(600)}],
    ['glide to unity',async()=>{await __p.cross('unity')}],
    ['glide to harmony',async()=>{await __p.cross('harmony')}],
    ['look in harmony',async()=>{await __p.fly(4000,__p.turn(1.9))}],
  ],
  // Things a first visit rarely reaches: night, the aurora, a visiting
  // ship, the arm, the airlock, a tracked pass and a change of preset.
  // A change of preset in each kind of view, for the pause it causes.
  settings:[
    ['enter destiny',async()=>{await sim.go('destiny');await __p.fly(2500,__p.turn(1.2))}],
    ['inside to low',async()=>{sim.quality='fast';await __p.fly(4000,__p.turn(1.2))}],
    ['inside to medium',async()=>{sim.quality='auto';await __p.fly(4000,__p.turn(1.2))}],
    ['to orbit',async()=>{await sim.go('orbit');await __p.fly(2500,__p.turn(.6))}],
    ['orbit to low',async()=>{sim.quality='fast';await __p.fly(4000,__p.turn(.6))}],
    ['orbit to medium',async()=>{sim.quality='auto';await __p.fly(4000,__p.turn(.6))}],
    ['enter eva/truss',async()=>{await sim.go('eva/truss');await __p.fly(2500,__p.turn(.8))}],
    ['eva to low',async()=>{sim.quality='fast';await __p.fly(4000,__p.turn(.8))}],
    ['eva to medium',async()=>{sim.quality='auto';await __p.fly(4000,__p.turn(.8))}],
  ],
  extras:[
    ['night side',async()=>{
      // Half an orbit on from the default start puts the station in eclipse.
      const now=sim.time.read()
      const dusk=sim.orbit.crossing(now,false)??now+46*60000
      sim.time.seek(dusk+8*60000,1)
      await sim.go('orbit')
      await __p.fly(5000,__p.turn(.7))
    }],
    ['aurora',async()=>{await sim.go('aurora');await __p.fly(6000,__p.turn(.5))}],
    ['inspect a ship',async()=>{
      await sim.inspect({id:'dragon',name:'Crew-13 Dragon',port:'Harmony zenith',origin:[11.669,.174,0],axis:[0,1,0],vertical:[1,0,0],tilt:0})
      await __p.fly(4000,__p.turn(.8))
    }],
    ['arm ride',async()=>{await sim.go('eva/arm');await __p.fly(6000,__p.turn(.7))}],
    ['daylight again',async()=>{
      const now=sim.time.read()
      sim.time.seek((sim.orbit.crossing(now,true)??now+46*60000)+6*60000,1)
      await sim.go('crewlock')
      await __p.fly(3000,__p.turn(1.2))
    }],
    ['airlock passage out',async()=>{
      await sim.go('eva/quest',1,true)
      await __p.until(()=>!sim.passage,90000)
      await __p.fly(2000,__p.turn(.8))
    }],
    ['airlock passage in',async()=>{
      await sim.go('crewlock',1,true)
      await __p.until(()=>!sim.passage,90000)
      await __p.fly(2000,__p.turn(.8))
    }],
    ['window nadir',async()=>{await sim.go('window/nadir');await __p.fly(5000,__p.turn(.25))}],
    ['fast clock inside',async()=>{await sim.go('cupola');sim.time.setRate(60);await __p.fly(5000,__p.turn(.6));sim.time.setRate(1)}],
    ['switch to low',async()=>{sim.quality='fast';await __p.fly(5000,__p.turn(1.2))}],
    ['switch to high',async()=>{sim.quality='high';await __p.fly(5000,__p.turn(1.2))}],
    ['switch to medium',async()=>{sim.quality='auto';await __p.fly(5000,__p.turn(1.2))}],
    ['poisk exit',async()=>{await sim.go('poisk');await __p.fly(2500,__p.turn(1.2));await sim.go('eva/poisk');await __p.fly(4000,__p.turn(.8))}],
    ['zoom inside',async()=>{
      await sim.go('destiny')
      await __p.fly(4000,(now,dt,k)=>{sim.controls.zoom+=(k<.5?-1:1)*dt*.004;sim.controls.look.x+=2;sim.controls.onActivity()})
    }],
  ],
  person:[
    ['enter destiny',async()=>{await sim.go('destiny');await __p.fly(2500,__p.turn(1))}],
    ['first person',async()=>{await __p.fly(4000,__p.turn(1.2))}],
    ['third person inside',async()=>{await sim.perspective();await __p.fly(6000,__p.turn(1.2));await sim.perspective();await __p.fly(600)}],
  ],
  // Half a minute behind the pilot's own figure, the heaviest view inside,
  // to see where the pacing settles and how long that takes.
  chase:[
    ['enter destiny',async()=>{await sim.go('destiny');await __p.fly(2500,__p.turn(1))}],
    ['flight',async()=>{__p.keys('KeyW');await __p.fly(5000,__p.turn(.5));__p.keys()}],
    ['third person 0-5 s',async()=>{await sim.perspective();await __p.fly(5000,__p.turn(1.2))}],
    ['third person 5-10 s',async()=>{await __p.fly(5000,__p.turn(1.2))}],
    ['third person 10-20 s',async()=>{await __p.fly(10000,__p.turn(1.2))}],
    ['third person 20-30 s',async()=>{await __p.fly(10000,__p.turn(1.2))}],
    ['glide to unity',async()=>{await __p.cross('unity');await __p.fly(3000,__p.turn(1.2))}],
    ['back to destiny',async()=>{await __p.cross('destiny');await __p.fly(5000,__p.turn(1.2))}],
    ['first person again',async()=>{await sim.perspective();await __p.fly(4000,__p.turn(1.2))}],
  ],
  modes:[
    ['to orbit',async()=>{await sim.switchTo('orbit');await __p.fly(2000,__p.turn(.5))}],
    ['to inside',async()=>{await sim.switchTo('inside');await __p.fly(2500,__p.turn(1))}],
    ['to eva',async()=>{await sim.switchTo('eva');await __p.fly(2500,__p.turn(1))}],
    ['to inside again',async()=>{await sim.switchTo('inside');await __p.fly(2500,__p.turn(1))}],
    ['to orbit again',async()=>{await sim.switchTo('orbit');await __p.fly(2000,__p.turn(.5))}],
  ],
}

let failed=false
async function record(){
  const server=await serve()
  const base='http://127.0.0.1:'+server.address().port+'/'
  // SCREEN=1 opens a real window on this Mac's own display, behind the
  // other applications and without taking the keyboard, to measure at the
  // display's true refresh rate. Headless Chromium always presents at 60 Hz.
  const onDisplay=process.env.SCREEN==='1'
  let browser
  if(onDisplay){
    const port=9300+Math.floor(Math.random()*400),profile=mkdtempSync(join(tmpdir(),'orbital-profile-'))
    execFileSync('open',['-g','-n','-a',chromium.executablePath().replace(/\.app\/.*/,'.app'),'--args',
      '--remote-debugging-port='+port,'--user-data-dir='+profile,'--no-first-run','--no-default-browser-check',
      '--window-position=60,80','--window-size='+viewport.width+','+(viewport.height+90),
      '--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling',
      '--disable-features=CalculateNativeWinOcclusion',...gpuFlags,'about:blank'])
    for(let i=0;!browser;i++){
      try{browser=await chromium.connectOverCDP('http://127.0.0.1:'+port)}
      catch(error){
        if(i>40)throw error
        await new Promise(resolve=>setTimeout(resolve,250))
      }
    }
  }else browser=await chromium.launch({channel:'chromium',headless:process.env.HEADED!=='1',args:['--enable-gpu',...gpuFlags]})
  try{
  const page=onDisplay?await browser.contexts()[0].newPage():
    await browser.newPage({viewport,deviceScaleFactor,isMobile:mobile,hasTouch:mobile})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',message=>{
    if(message.type()==='error'&&!/Failed to load resource|CORS policy|blocked by access|Fetch API cannot load/i.test(message.text()))
      errors.push(message.text())
    if(message.type()==='warning')errors.push('warning: '+message.text())
  })
  await page.addInitScript(prefs=>{localStorage.setItem('orbital.preferences.1',JSON.stringify(prefs))},{quality,graphics})
  if(hz)await page.addInitScript(display,hz)
  await page.addInitScript(install)
  if(process.env.WATCH!=='0')await page.addInitScript(()=>{window.__watch=true})
  const session=await page.context().newCDPSession(page)
  if(cpuRate>1)await session.send('Emulation.setCPUThrottlingRate',{rate:cpuRate})
  await session.send('Profiler.enable')
  await session.send('Profiler.setSamplingInterval',{interval:400})
  await session.send('Profiler.start')
  // TRACE=1 also records what the GPU process itself was doing. A WebGL
  // call often blocks on work that an earlier, unrelated call queued.
  const tracing=process.env.TRACE==='1'
  if(tracing)await browser.startTracing(page,{categories:['gpu','angle','disabled-by-default-gpu.service']})
  const opened=Date.now()
  await page.goto(backendURL(base),{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>window.ready&&window.sim,null,{timeout:90000})
  const loadMs=Date.now()-opened
  if(adjust)await page.evaluate(code=>{new Function('sim',code)(window.sim)},adjust)
  // Match the profile's clock to performance.now() with a recognisable spin.
  const calibrated=await page.evaluate(()=>{
    const at=performance.now()
    ;(function profileSessionCalibration(){while(performance.now()-at<12);})()
    return at
  })
  const hardware=await page.evaluate(({quality,graphics})=>{
    const s=window.sim
    if(quality==='high'){s.quality=quality;s.tuneGraphics(graphics)}
    window.__p.hook()
    if(window.__watch)window.__p.watch()
    return {renderer:s.canvas.dataset.renderer,gpu:s.deviceName(),limited:s.limited,quality:s.quality,graphics:s.graphics.values,
      window:innerWidth+'×'+innerHeight+' @'+devicePixelRatio}
  },{quality,graphics})
  if(process.env.RENDERER&&hardware.renderer!==process.env.RENDERER)throw Error('Unexpected renderer '+hardware.renderer)
  const phases=[{name:'load',from:0}]
  for(const route of routes){
    if(!scripts[route])throw Error('Unknown route '+route+'. Choose from '+Object.keys(scripts).join(', '))
    for(const [name,step,arg] of scripts[route]){
      const from=await page.evaluate(()=>performance.now())
      phases.at(-1).to??=from
      const phase={name,from,scale:''}
      phases.push(phase)
      try{
        await page.evaluate(`(${step})(${JSON.stringify(arg)})`)
      }catch(error){
        failed=true
        phase.error=String(error.message??error).split('\n')[0]
      }
      Object.assign(phase,await page.evaluate(()=>({to:performance.now(),
        scale:window.sim.resolution.toArray().join('×')})))
    }
  }
  const data=await page.evaluate(()=>({frames:__p.frames,loops:__p.loops,loaf:__p.loaf,stalls:__p.stalls,gpu:__p.gpu,marks:__p.states}))
  const {profile}=await session.send('Profiler.stop')
  let gpuWork
  if(tracing){
    const buffer=await browser.stopTracing()
    // Keep TRACE for one or two routes. A whole session does not fit a string.
    if(buffer.length>480*1048576)throw Error('The trace is too large to read. Record fewer routes.')
    const events=JSON.parse(buffer.toString()).traceEvents
    const names=new Map(),threads=new Map()
    for(const e of events){
      if(e.ph!=='M')continue
      if(e.name==='process_name')names.set(e.pid,e.args.name)
      if(e.name==='thread_name')threads.set(e.pid+'/'+e.tid,e.args.name)
    }
    // Keep only the slices long enough to matter to a frame.
    gpuWork=events.filter(e=>e.ph==='X'&&e.dur>=3000&&/GPU/i.test(names.get(e.pid)??''))
      .map(e=>({ts:e.ts,dur:e.dur,name:e.name,thread:threads.get(e.pid+'/'+e.tid)??String(e.tid),
        detail:e.args?.data?.name??e.args?.name??e.args?.command??''}))
  }
  const measured=await page.evaluate(()=>window.sim.pacing.refresh)
  return {gpuWork,settings:{preset,...hardware,viewport,deviceScaleFactor,minify,cpuRate,netMs,netKbps,loadMs,
    hz:hz||(onDisplay&&measured?Math.round(1/measured):0),refreshMs:Number((measured*1000).toFixed(2))},
    phases,data,profile,calibrated,errors}
  }finally{
    // A window opened by hand has to be told to quit.
    if(onDisplay)await (await browser.newBrowserCDPSession()).send('Browser.close').catch(()=>{})
    else await browser.close()
    server.close()
  }
}
// ANALYZE=path reports a saved run again, for example with another ONLY.
const saved=process.env.ANALYZE
const run=saved?JSON.parse(readFileSync(saved,'utf8')):await record()
if(!saved)writeFileSync(process.env.OUT??'.work/session.json',JSON.stringify(run))
{
  const {phases,data,profile,calibrated,errors,gpuWork}=run
  console.log(run.settings)

  // Index the profile: per-sample time in performance.now() milliseconds.
  const nodes=new Map(profile.nodes.map(n=>[n.id,n]))
  const parent=new Map()
  for(const n of profile.nodes)for(const c of n.children??[])parent.set(c,n.id)
  const times=new Float64Array(profile.samples.length)
  let clock=profile.startTime
  for(let i=0;i<times.length;i++){clock+=profile.timeDeltas[i];times[i]=clock/1000}
  let offset
  for(let i=0;i<times.length&&offset===undefined;i++)
    if(nodes.get(profile.samples[i]).callFrame.functionName==='profileSessionCalibration')offset=times[i]-calibrated
  if(offset===undefined)throw Error('Could not align the CPU profile')
  const label=n=>{
    const f=n.callFrame
    const file=f.url.split('/').pop().split('?')[0]
    return (f.functionName||'(anonymous)')+(file?' '+file+':'+(f.lineNumber+1):'')
  }
  const idle=new Set(['(idle)','(program)','(root)'])
  function attribute(from,to,self=new Map(),total=new Map()){
    let busy=0,count=0
    let lo=0,hi=times.length
    while(lo<hi){const mid=lo+hi>>1;if(times[mid]-offset<from)lo=mid+1;else hi=mid}
    for(let i=lo;i<times.length&&times[i]-offset<to;i++){
      const dt=(profile.timeDeltas[i+1]??400)/1000
      let node=nodes.get(profile.samples[i])
      count++
      if(node.callFrame.functionName==='(idle)')continue
      busy+=dt
      self.set(label(node),(self.get(label(node))??0)+dt)
      const seen=new Set()
      for(;node;node=nodes.get(parent.get(node.id))){
        const key=label(node)
        if(seen.has(key)||idle.has(node.callFrame.functionName))continue
        seen.add(key)
        total.set(key,(total.get(key)??0)+dt)
      }
    }
    const rank=map=>[...map].sort((a,b)=>b[1]-a[1]).slice(0,top).map(([k,v])=>v.toFixed(1)+' '+k)
    return {busy,self:rank(self),total:rank(total)}
  }

  const rows=[]
  const refresh=1000/(run.settings.hz||60)
  const hitches=[]
  const f=data.frames
  for(const phase of phases){
    const gaps=[]
    for(let i=2;i<f.length;i+=2){
      const at=f[i+1]
      if(at<phase.from||at>=phase.to)continue
      // The vsync timestamp shows dropped presentations; the arrival
      // shows a callback that started late within its own interval.
      const gap=Math.max(f[i]-f[i-2],at-f[i-1]-4)
      gaps.push(gap)
      if(gap>hitchMs&&(!only||only.test(phase.name)))hitches.push({phase:phase.name,at:f[i-1],gap,offset:f[i-1]-phase.from})
    }
    let cpu=0,cpuMax=0,loops=0,drawn=0,calls=0,triangles=0,prior=0
    // Intervals between frames that were actually drawn.
    const shown=[]
    for(let i=0;i<data.loops.length;i+=5){
      const at=data.loops[i]
      if(at<phase.from||at>=phase.to)continue
      loops++
      cpu+=data.loops[i+1]
      cpuMax=Math.max(cpuMax,data.loops[i+1])
      if(data.loops[i+2]){
        drawn++
        calls+=data.loops[i+2]
        triangles+=data.loops[i+3]
        if(prior)shown.push(data.loops[i+4]-prior)
        prior=data.loops[i+4]
      }
    }
    const gpu=[]
    let cadence=0
    for(let i=0;i<(data.gpu?.length??0);i+=4){
      if(data.gpu[i]<phase.from||data.gpu[i]>=phase.to)continue
      gpu.push(data.gpu[i+1])
      cadence=Math.max(cadence,data.gpu[i+2])
    }
    gpu.sort((a,b)=>a-b)
    const sorted=gaps.slice().sort((a,b)=>a-b)
    const pct=p=>sorted.length?Number(sorted[Math.min(sorted.length-1,Math.ceil(p*sorted.length)-1)].toFixed(1)):null
    const seconds=(phase.to-phase.from)/1000
    // Time spent beyond a 60 Hz cadence, as a share of the phase.
    const late=gaps.reduce((sum,g)=>sum+Math.max(0,g-17.5),0)
    // How evenly the frames arrived: the share at the most common interval.
    const steps=new Map()
    for(const g of shown){const k=Math.round(g/refresh);steps.set(k,(steps.get(k)??0)+1)}
    const [step,share]=[...steps].sort((a,b)=>b[1]-a[1])[0]??[0,0]
    // Drawn frames that arrived a refresh or more later than that interval.
    const uneven=shown.filter(g=>Math.round(g/refresh)>step).length
    rows.push({phase:phase.name,sec:Number(seconds.toFixed(1)),fps:Number((gaps.length/seconds).toFixed(1)),
      drawn:Number((shown.length/seconds).toFixed(1)),even:shown.length?Math.round(100*share/shown.length)+'%@'+step:'',slow:uneven,
      p50:pct(.5),p95:pct(.95),p99:pct(.99),max:pct(1),
      over20:gaps.filter(g=>g>20).length,over34:gaps.filter(g=>g>34).length,over50:gaps.filter(g=>g>50).length,
      over100:gaps.filter(g=>g>100).length,latePct:Number((late/10/seconds).toFixed(1)),
      cpuAvg:loops?Number((cpu/loops).toFixed(2)):null,cpuMax:Number(cpuMax.toFixed(1)),
      gpu50:gpu.length?Number(gpu[gpu.length>>1].toFixed(1)):null,gpu80:gpu.length?Number(gpu[Math.floor(gpu.length*.8)].toFixed(1)):null,
      cad:cadence||'',
      calls:drawn?Math.round(calls/drawn):0,ktris:drawn?Math.round(triangles/drawn/1000):0,
      scale:phase.scale,...(phase.error?{error:phase.error}:{})})
  }
  console.table(rows)
  hitches.sort((a,b)=>b.gap-a.gap)
  console.log('\n'+hitches.length+' hitches over '+hitchMs+' ms. Worst '+Math.min(hitches.length,Number(process.env.WORST??14))+':')
  for(const h of hitches.slice(0,Number(process.env.WORST??14))){
    const found=attribute(h.at,h.at+h.gap)
    // The state the frame began in, and the one it ended in when a change
    // of view fell inside it.
    const marks=data.marks??[]
    let before='',after=''
    for(let i=0;i<marks.length;i+=2){
      if(marks[i]<=h.at)before=marks[i+1]+' +'+((h.at-marks[i])/1000).toFixed(2)+'s'
      else if(marks[i]<=h.at+h.gap+20)after=' → '+marks[i+1]
    }
    console.log('\n'+h.gap.toFixed(0)+' ms  '+h.phase+' +'+(h.offset/1000).toFixed(2)+'s  main thread busy '+found.busy.toFixed(0)+' ms'
      +(before?'  ['+before+after+']':''))
    console.log('  self:  '+found.self.join('\n         '))
    console.log('  total: '+found.total.join('\n         '))
  }
  // Where the time in all of those long frames went, taken together.
  const self=new Map(),total=new Map()
  let busy=0
  for(const h of hitches)if(h.phase!=='load')busy+=attribute(h.at,h.at+h.gap,self,total).busy
  const all=attribute(0,0,self,total)
  console.log('\nAll hitches after loading: main thread busy '+busy.toFixed(0)+' ms')
  console.log('  self:  '+all.self.join('\n         '))
  console.log('  total: '+all.total.join('\n         '))
  // Individual WebGL calls that blocked, grouped by what was being drawn.
  const stalls=new Map()
  for(const stall of data.stalls??[]){
    const phase=phases.find(p=>stall.at>=p.from&&stall.at<p.to)
    if(!phase||phase.name==='load'||only&&!only.test(phase.name))continue
    const key=stall.call+(stall.call==='getProgramParameter'?'':' '+stall.detail)+'  '+stall.during
    const entry=stalls.get(key)??{ms:0,count:0,phases:new Set()}
    entry.ms+=stall.ms
    entry.count++
    entry.phases.add(phase.name)
    stalls.set(key,entry)
  }
  const ranked=[...stalls].sort((a,b)=>b[1].ms-a[1].ms)
  console.log('\nBlocking WebGL calls after loading: '+ranked.reduce((n,[,e])=>n+e.ms,0).toFixed(0)+' ms in '+ranked.length+' groups')
  for(const [key,e] of ranked.slice(0,Number(process.env.STALLS??40)))
    console.log('  '+e.ms.toFixed(0).padStart(5)+' ms ×'+String(e.count).padEnd(3)+' '+key+'   ('+[...e.phases].slice(0,3).join(', ')+')')
  if(gpuWork){
    // Trace and profile timestamps share one clock.
    const groups=new Map()
    for(const e of gpuWork){
      const at=e.ts/1000-offset
      const phase=phases.find(p=>at>=p.from&&at<p.to)
      if(!phase||phase.name==='load'||only&&!only.test(phase.name))continue
      const key=e.thread+'  '+e.name+(e.detail?' '+e.detail:'')
      const entry=groups.get(key)??{ms:0,count:0,max:0,phases:new Map()}
      entry.ms+=e.dur/1000
      entry.count++
      entry.max=Math.max(entry.max,e.dur/1000)
      entry.phases.set(phase.name,(entry.phases.get(phase.name)??0)+e.dur/1000)
      groups.set(key,entry)
    }
    console.log('\nGPU process slices of 3 ms or more, after loading:')
    for(const [key,e] of [...groups].sort((a,b)=>b[1].ms-a[1].ms).slice(0,Number(process.env.STALLS??40)))
      console.log('  '+e.ms.toFixed(0).padStart(6)+' ms ×'+String(e.count).padEnd(4)+' max '+e.max.toFixed(0).padStart(4)+'  '+key+
        '   ('+[...e.phases].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([n,v])=>n+' '+v.toFixed(0)).join(', ')+')')
  }
  const totals=rows.filter(r=>r.phase!=='load')
  const sum=key=>totals.reduce((n,r)=>n+r[key],0)
  console.log('\nSummary',{phases:totals.length,seconds:Number(sum('sec').toFixed(0)),slow:sum('slow'),over34:sum('over34'),over50:sum('over50'),
    over100:sum('over100'),worst:Math.max(...totals.map(r=>r.max??0))})
  if(errors.length){console.log('\nPage messages:');for(const e of new Set(errors))console.log('  '+e)}
  if(process.env.PROFILE)writeFileSync(process.env.PROFILE,JSON.stringify(profile))
}
if(failed)process.exitCode=1
