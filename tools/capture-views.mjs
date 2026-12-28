import {chromium} from 'playwright'
import sharp from 'sharp'
import fs from 'node:fs'
const rooms=['destiny','harmony','kibo','logistics','columbus','unity','tranquility','leonardo','bishop','beam','cupola','quest','crewlock','zarya','rassvet','zvezda','nauka','prichal','poisk']
const times={
  ...Object.fromEntries(rooms.map(r=>['cabin-'+r,r==='cupola'?'06:06':'06:12'])),
  aurora:'14:20',arm:'05:48',
  'window-dome':'06:28','window-cargo':'06:16','window-limb':'05:57','window-nadir':'06:18','window-worf':'16:42',
  'window-service':'06:16','window-orbital':'06:24','window-hatch':'06:27','window-lab':'06:17','window-aft':'06:25',
  dragon:'05:53',cygnus:'06:23',progress95:'06:04',progress96:'05:50',progress97:'05:43',soyuz:'06:26',
  truss:'06:13',rail:'06:07',quest:'06:18',poisk:'05:54',cupola:'06:26',kibo:'06:14',arrays:'05:54',aft:'06:31',
}
const browser=await chromium.launch({channel:'chromium',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
try {
  const page=await browser.newPage({viewport:{width:1152,height:600}})
  page.on('pageerror',console.error)
  await page.route('https://**/*',r=>r.abort())
  await page.route('**/api/iss-*',r=>r.fulfill({status:204}))
  await page.goto((process.env.ORBITAL_URL||'http://localhost:5173')+'/?qa=1')
  await page.waitForFunction(()=>window.ready,null,{timeout:45000})
  await page.evaluate(()=>{
    document.getElementById('hud').style.display='none'
    document.getElementById('veil').style.display='none'
    document.getElementById('notice').style.display='none'
    sim.overview.drift=false
    sim.suit.showHands=false
    sim.space.weather=false
    sim.pilot.visor=false
  })
  const names=process.argv.length>2?process.argv.slice(2):Object.keys(times)
  const shots=[]
  for(const name of names){
    await page.evaluate(async ({name,time})=>{
      sim.time.seek(Date.parse('2026-12-24T'+time+':00Z'),0)
      sim.frame=sim.orbit.frame(sim.time.read())
      const {visiting}=await import('/src/station/visitors.ts')
      const ship=visiting.find(s=>s.id===name)
      if(name==='aurora')await sim.go('aurora')
      else if(name.startsWith('cabin-'))await sim.go(name.slice(6))
      else if(name.startsWith('window-'))await sim.go('window/'+name.slice(7))
      else if(name==='arm'){
        sim.armRide.elapsed=sim.armRide.duration*.82
        await sim.go('eva/arm')
        sim.armRide.paused=true
      }
      else if(ship)await sim.inspect(ship)
      else await sim.go('eva/'+name)
    },{name,time:times[name]})
    await page.waitForTimeout(700)
    const png=await page.locator('#flight').screenshot()
    shots.push([name,png])
    console.log(name)
  }
  const destination=process.env.VIEWS_DIR||'public/views'
  fs.mkdirSync(destination,{recursive:true})
  for(const [name,png] of shots){
    const room=name.startsWith('cabin-')
    await sharp(png).resize(room?380:544,room?211:278).webp({quality:room?84:89}).toFile(destination+'/'+name+'.webp')
  }
}finally{await browser.close()}
