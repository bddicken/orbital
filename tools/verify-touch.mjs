// Fly with real multi-touch input on phone and tablet screens. Uses the DEV
// simulation: ORBITAL_URL=http://localhost:5173/ node tools/verify-touch.mjs
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {backendURL,gpuFlags,packaged} from './packaged.mjs'

const respond=process.env.BENCH_BUILD==='1'?await packaged():undefined
const base=backendURL(respond?'http://localhost/':process.env.ORBITAL_URL??'http://localhost:5173/')
const sizes=[[390,664],[393,852],[360,560],[320,460],[844,390],[667,331],[820,1100],[1100,820]]
const browser=await chromium.launch({channel:'chromium',args:['--enable-gpu','--ignore-gpu-blocklist',...gpuFlags]})
try{
  const page=await browser.newPage({viewport:{width:390,height:664},hasTouch:true,isMobile:true,deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{
    if(m.type()==='error'&&/WebGPU|WebGL|shader/i.test(m.text()))errors.push(m.text().slice(0,500))
  })
  if(respond)await page.route(/^https?:/,route=>route.request().url().startsWith('http://localhost/')?respond(route):route.abort())
  await page.goto(base,{waitUntil:'domcontentloaded'})
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:60000})
  await wait(()=>document.body.classList.contains('ready'))
  if(process.env.RENDERER)assert.equal(await page.locator('#flight').getAttribute('data-renderer'),process.env.RENDERER)
  const cdp=await page.context().newCDPSession(page)
  const fingers=new Map()
  const send=type=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:[...fingers].map(([id,[x,y]])=>({id,x,y}))})
  const down=(id,x,y)=>{fingers.set(id,[x,y]);return send('touchStart')}
  const move=(id,x,y)=>{fingers.set(id,[x,y]);return send('touchMove')}
  const up=id=>{fingers.delete(id);return send('touchEnd')}
  const mode=async id=>{
    await page.locator('#hud [data-action=mode-'+id+']').tap()
    await wait(m=>document.body.dataset.mode===m&&!document.body.classList.contains('loading-view'),id)
    await page.waitForTimeout(700)
  }
  const state=()=>page.evaluate(()=>{
    const {pilot,overview}=window.sim
    return {position:pilot.position.toArray(),attitude:pilot.attitude.toArray(),speed:pilot.velocity.length(),
      roll:overview.rollTarget,distance:overview.distance,center:overview.target.toArray()}
  })
  const turned=(a,b)=>2*Math.acos(Math.min(1,Math.abs(a.attitude.reduce((s,v,i)=>s+v*b.attitude[i],0))))
  const travel=(a,b)=>Math.hypot(...a.position.map((v,i)=>v-b.position[i]))
  const stick=()=>page.locator('#joystick').evaluate(e=>{const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})

  // Every control must fit, clear its neighbors and suit a fingertip.
  for(const id of ['orbit','inside','eva']){
    if(id!=='orbit')await mode(id)
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height})
      await wait(w=>innerWidth===w,width)
      await page.waitForTimeout(350)
      const issues=await page.evaluate(()=>{
        const items=[...document.querySelectorAll('#hud button,#joystick')].filter(e=>e.offsetWidth&&getComputedStyle(e).visibility!=='hidden')
          .map(e=>({at:e.getBoundingClientRect(),key:e.id||e.dataset.action||e.dataset.hold||e.dataset.quality}))
        const found=[]
        items.forEach(({at:a,key},i)=>{
          if(a.left<0||a.top<0||a.right>innerWidth||a.bottom>innerHeight)found.push(key+' offscreen')
          if(a.width<36||a.height<36)found.push(key+' is only '+a.width+' by '+a.height)
          for(const {at:b,key:other} of items.slice(i+1))
            if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)
              found.push(key+' overlaps '+other)
        })
        return found
      })
      assert.deepEqual(issues,[],id+' '+width+'x'+height)
    }
    await page.setViewportSize({width:390,height:664})
    await page.waitForTimeout(350)
  }
  console.log('layout passed')

  await mode('inside')
  let [x,y]=await stick()
  let before=await state()
  await down(1,x,y)
  await move(1,x,y-48)
  await page.waitForTimeout(700)
  const cruise=await state()
  assert.ok(travel(before,cruise)>.2,'the stick moves')
  assert.ok(turned(before,cruise)<.02,'the stick does not turn')
  await move(1,x,y-80)
  await wait(()=>document.getElementById('joystick').classList.contains('boost'))
  await page.waitForTimeout(500)
  const fast=await state()
  assert.ok(fast.speed>cruise.speed*1.3,'boost '+cruise.speed+' to '+fast.speed)
  await down(2,300,300)
  for(let i=1;i<=6;i++)await move(2,300-i*12,300)
  await page.waitForTimeout(300)
  const both=await state()
  assert.ok(turned(fast,both)>.15,'look while moving')
  assert.ok(both.speed>.4,'still moving while looking')
  await up(2);await up(1)
  await wait(()=>window.sim.pilot.velocity.length()<.05)
  console.log('stick passed',cruise.speed.toFixed(2),'then',fast.speed.toFixed(2),'m/s')

  const spin=async(cx,cy)=>{
    const at=a=>[cx+70*Math.cos(a),cy+70*Math.sin(a)]
    await down(1,...at(Math.PI));await down(2,...at(0))
    for(let a=.05;a<=.9;a+=.05){await move(1,...at(Math.PI+a));await move(2,...at(a))}
    await up(1);await up(2)
    await page.waitForTimeout(400)
  }
  await mode('eva')
  await page.locator('#hud [data-action=level]').tap()
  await page.waitForTimeout(500)
  before=await state()
  await spin(195,300)
  const rolled=await state()
  assert.ok(Math.abs(turned(before,rolled)-.69)<.15,'twist rolls '+turned(before,rolled))
  await page.locator('#hud [data-action=level]').tap()
  await page.waitForTimeout(700)
  assert.ok(turned(before,await state())<.05,'level')
  before=await state()
  const rise=await page.locator('[data-hold=Space]').boundingBox()
  await down(1,rise.x+20,rise.y+20);await page.waitForTimeout(600);await up(1)
  assert.ok(travel(before,await state())>.1,'rise')
  console.log('twist, level and rise passed')

  await mode('orbit')
  before=await state()
  await spin(195,300)
  let after=await state()
  assert.ok(after.roll-before.roll>.5,'orbit twist')
  await down(1,150,300);await down(2,240,300)
  for(let i=1;i<=10;i++){await move(1,150-i*5,300);await move(2,240+i*5,300)}
  await up(1);await up(2);await page.waitForTimeout(500)
  assert.ok((await state()).distance<after.distance*.8,'orbit pinch')
  console.log('orbit passed')
  assert.deepEqual(errors,[])
}finally{await browser.close()}
