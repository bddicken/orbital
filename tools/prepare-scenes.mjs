// Render north-up location cards with the simulated terrain and cloudless
// reference lighting. Runtime observations always use the orbital frame.
import {chromium} from 'playwright'
import sharp from 'sharp'
import {mkdir} from 'node:fs/promises'
import landmarks from '../src/flight/landmarks.json' with {type:'json'}
const out='public/views/earth'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({headless:true,channel:'chromium',args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:920,height:500},deviceScaleFactor:1})
  page.on('pageerror',console.error)
  await page.route('https://**/*',r=>r.abort())
  await page.route('**/api/iss-*',r=>r.fulfill({status:204}))
  await page.goto((process.env.ORBITAL_URL||'http://localhost:5173')+'/?qa=1')
  await page.waitForFunction(()=>window.ready,null,{timeout:45000})
  await page.evaluate(async()=>{
    const {sitePosition,surfaceNormal}=await import('/src/earth.ts')
    document.getElementById('hud').style.display='none'
    document.getElementById('notice').style.display='none'
    sim.time.seek(Date.parse('2026-12-24T06:12:00Z'),0)
    sim.space.weather=false
    sim.exterior.station.visible=false
    sim.optics.enabled=false
    const frame=sim.orbit.frame(sim.time.read())
    const render=sim.space.render.bind(sim.space)
    sim.space.render=(...args)=>{sim.space.clear=true;render(...args)}
    window.aim=({id,lat,lon})=>{
      const rad=Math.PI/180
      const position=sitePosition({lat,lon,height:418})
      const up=surfaceNormal({lat,lon})
      const east=up.clone().set(-Math.sin(lon*rad),Math.cos(lon*rad),0)
      const north=up.clone().cross(east)
      const world=frame.worldToEarth.clone().set(north.x,up.x,east.x,north.y,up.y,east.y,north.z,up.z,east.z)
      const alt=['everest','canyon','alps','fuji','patagonia','richat'].includes(id)?24:49
      const sun=up.clone().set(.68*Math.cos(alt*rad),Math.sin(alt*rad),-.7332*Math.cos(alt*rad)).normalize()
      sim.orbit.frame=()=>({...frame,lat,lon,position,worldToEarth:world,sun,solarElevation:alt+20,illumination:1})
      const width=({richat:97,fuji:93,uluru:54,victoria:93,alps:133,kilimanjaro:108,hongkong:112,
        vesuvius:96,everest:129,lagoon:292,bahamas:285,nile:308,nyc:115,rio:108,sf:135,dubai:115,hawaii:191})[id]??191
      sim.overview.tick=camera=>{
        camera.position.set(0,0,0)
        camera.up.set(1,0,0)
        camera.lookAt(0,-1,0)
        camera.zoom=Math.tan(20*rad)*836*camera.aspect/width
        camera.updateProjectionMatrix()
      }
    }
  })
  const shots=[]
  const filter=process.argv.slice(2)
  for(const target of landmarks){
    if(filter.length&&!filter.includes(target.id))continue
    await page.evaluate(t=>window.aim(t),target)
    await page.waitForFunction(id=>sim.space.regional.active?.id===id&&sim.space.regional.placement.z>=.999,target.id)
    const buffer=await page.locator('#flight').screenshot()
    console.log(target.id)
    shots.push([target.id,buffer])
  }
  for(const [id,buffer] of shots){
    await sharp(buffer).resize(448,244).modulate({brightness:1.14,saturation:1.13})
      .sharpen({sigma:.78,m1:1.21,m2:1.32}).webp({quality:87}).toFile(out+'/'+id+'.webp')
  }
}finally{await browser.close()}
