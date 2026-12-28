// Check the decoded sounds and their synchronization with the actual
// mechanisms. Run with npm run test:audio [-- chromium|webkit].
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {packaged} from './packaged.mjs'

const serve=await packaged()
const host='http://localhost/'
for(const target of process.argv.length>2?process.argv.slice(2):['chromium','webkit']){
  // Chromium's silent output sink advances the real audio graph and
  // delivers ended events even when the host has no active speakers.
  const browser=await (target==='chromium'?chromium.launch({channel:'chromium',args:['--enable-gpu','--disable-audio-output']}):webkit.launch())
  try{
    const page=await browser.newPage({viewport:{width:928,height:612}})
    const errors=[],audio=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route(/^https?:/,route=>{
      const url=route.request().url()
      if(url.includes('/audio/'))audio.push(url)
      return url.startsWith(host)?serve(route):route.abort()
    })
    await page.addInitScript(()=>{
      localStorage.setItem('orbital.preferences.1',JSON.stringify({quality:'fast'}))
      window.cues=[]
      window.starts=0
      window.typing=[]
      const start=AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start=function(when,offset){
        window.starts++
        if(this.buffer===window.sim?.audio.contacts){
          const bus=window.operator?window.typing:window.cues
          bus.push(Math.floor(offset))
        }
        return start.apply(this,arguments)
      }
    })
    const wait=fn=>page.waitForFunction(fn,null,{timeout:60000})
    const cues=()=>page.evaluate(()=>window.cues.splice(0))
    await page.goto(host+'?renderer='+(target==='chromium'?'webgpu':'webgl'))
    await wait(()=>window.ready)
    const visit=async id=>{
      await page.evaluate(async id=>{
        const k=sim.discovery.keepsakes.find(id)
        await sim.go(k.room)
        await sim.discovery.keepsakes.load(k)
        window.object=k
      },id)
      await wait(()=>!sim.waiting&&window.object.ready&&window.object.root.parent&&window.object.root.visible)
    }
    const touch=(times=1)=>page.evaluate(n=>{
      while(n-->0)sim.discovery.touch(window.object)
    },times)
    assert.equal(audio.length,0,'no audio requests before opt-in')
    await page.keyboard.press('v')
    await wait(()=>sim.audio.enabled&&sim.audio.context.state==='suspended')
    assert.equal(audio.length,0,'silent orbit view needs no audio files')
    await page.keyboard.press('v')
    await wait(()=>!sim.audio.enabled)
    await visit('guitar')
    await touch()
    assert.equal(await page.evaluate(()=>window.starts),0,'a muted strum starts no voices')
    assert.equal(audio.length,0,'sound requires opt-in')
    await page.keyboard.press('v')
    await wait(()=>sim.audio.contacts&&sim.audio.acoustics)
    const requests=id=>audio.filter(url=>url.includes('/audio/'+id+'.m4a')).length
    assert.deepEqual(['breath','helmet','orlan'].map(requests),[0,0,0],'no suit downloads on a cabin visit')
    assert.ok(await page.evaluate(()=>{
      // Nearby operators keep working when we turn away from them.
      // Keep their contacts separate from user-operated mechanisms.
      const equipment=sim.audio.foley,press=equipment.operator
      equipment.operator=function(){
        window.operator=true
        try{return press.apply(this,arguments)}
        finally{window.operator=false}
      }
      const buffer=sim.audio.contacts
      const samples=buffer.getChannelData(0),rate=buffer.sampleRate
      // The bell spans two seconds and each strum spans three.
      const slots=[...Array(59).keys(),60,61,62,65,68,71,...Array.from({length:38},(_,i)=>74+i)]
      for(const i of slots){
        if(!samples.subarray(rate*i,rate*(i+1)).some(x=>Math.abs(x)>.05))return false
      }
      return true
    }),'all 103 cues decode')
    const hits=await page.evaluate(()=>{
      const {contacts}=sim.audio
      const pcm=contacts.getChannelData(0),rate=contacts.sampleRate
      const times=[2,9,10,26,27,29].map(slot=>{
        let peak=0,at=0
        for(let i=0;i<rate;i++){
          const amplitude=Math.abs(pcm[rate*slot+i])
          if(amplitude>peak){peak=amplitude;at=i}
        }
        return at/rate
      })
      return times
    })
    assert.ok(hits.every(t=>t>.018&&t<.16)&&hits[2]<.085,'timely contact with the hardware')
    await wait(()=>sim.audio.systems)
    assert.equal(audio.filter(url=>url.includes('/audio/systems.m4a')).length,1)
    assert.ok(await page.evaluate(()=>{
      const {buffer}=sim.audio.systems
      const n=buffer.sampleRate,x=buffer.getChannelData(0)
      for(let i=0;i<6;i++){
        const start=Math.round((i*4+.35)*n),end=Math.round((i*4+3.65)*n)
        let step=0,peak=0
        for(let j=start;j<end;j++){
          step=Math.max(step,Math.abs(x[j+1]-x[j]))
          peak=Math.max(peak,Math.abs(x[j]))
        }
        if(!(peak>.05&&peak<.5&&Math.abs(x[end-1]-x[start])<1.1*step))return false
      }
      return true
    }),'all six ventilation and machinery loops decode with smooth joins')
    await page.evaluate(()=>{
      const {pilot}=sim
      const port=pilot.quarters.doors[0]
      pilot.position.copy(port.berth.world(pilot.room,.025,.044,-.643))
    })
    await wait(()=>sim.audio.systems.tracks.size===2)
    assert.deepEqual(await page.evaluate(()=>[...sim.audio.systems.tracks.keys()].map(t=>t.sound)),
      ['supply','return'],'supply at the head and return at the foot')
    // Aim from the pillow. Let the physical pointer pass the detents.
    // Both fans change speed without replacing either loop.
    await page.evaluate(()=>{
      const {pilot:p,interior}=sim
      const dial=interior.mechanisms.rooms.get('harmony').find(d=>d.motion.fan===0)
      const eye=p.position
      const aim=dial.origin.clone().applyMatrix4(p.room.transform)
      p.target.setFromRotationMatrix(sim.camera.matrix.clone().lookAt(eye,aim,p.room.up))
      p.settle()
      window.dial=dial
      window.rotors=[...sim.audio.systems.tracks.values()].map(v=>v.source)
    })
    for(const [label,setting,ratio,contacts] of [
      ['Set fan high',1,2.6/2.3,[36]],
      ['Set fan low',0,1.8/2.3,[36,36]],
      ['Set fan medium',.5,1,[36]],
    ]){
      assert.equal(await page.evaluate(()=>sim.action),label)
      await page.keyboard.press('f')
      await page.waitForFunction(f=>!window.dial.moving&&window.dial.fraction===f,setting,{timeout:4000})
      await page.waitForFunction(r=>window.rotors.every(source=>Math.abs(source.playbackRate.value-r)<.02),
        ratio,{timeout:6000})
      assert.ok(await page.evaluate(()=>[...sim.audio.systems.tracks.values()].every((v,i)=>v.source===window.rotors[i])))
      assert.deepEqual(await cues(),contacts,label)
    }
    await touch(4)
    assert.ok(await page.evaluate(()=>{
      const {audio,pilot}=sim
      const deck=pilot.quarters.doors[2]
      const path=audio.reflections.paths.get(deck)
      return path?.loss===1&&path.filter.frequency.value<1300&&
        path.tail.buffer.numberOfChannels===2&&path.tail.buffer.duration<.06
    }),'the guitar sounds through the shut deck door from the port berth')
    assert.deepEqual(await cues(),[62,65,68,71],'one strum per touch, no automatic notes')
    // Free drift into a cargo bag, then the rail on the other side.
    // Use the collision mesh selected by the pilot, including its material.
    await page.evaluate(()=>sim.go('leonardo'))
    await wait(()=>!sim.waiting&&sim.interior.ready('leonardo'))
    for(const [sign,material] of [[1,'soft'],[-1,'metal']]){
      const hit=await page.evaluate(sign=>{
        const p=sim.pilot,r=p.room
        p.position.copy(r.center)
        p.velocity.copy(r.across).add(r.up).normalize().multiplyScalar(sign*1.44)
        p.move(1.16)
        p.velocity.setScalar(0)
        return p.impact.mesh?.material.name
      },sign)
      assert.equal(hit,material)
      await wait(()=>window.cues.length===1)
      const [tap]=await cues()
      assert.ok((sign===1?[88,89]:[94,95]).includes(tap),material+' contact')
      await wait(()=>!sim.audio.playing.size)
    }
    await visit('chess')
    assert.equal(await page.evaluate(()=>sim.audio.systems.tracks.size),0,'the berth fans stay in Harmony')
    await touch(2)
    assert.deepEqual(await cues(),[55],'one piece lifted, busy board ignores second touch')
    await wait(()=>window.object.pieces.every(p=>p.t===1))
    assert.deepEqual(await cues(),[56],'piece seated on the board')
    await visit('bell')
    await touch()
    await wait(()=>window.cues.length===2)
    assert.deepEqual(await cues(),[58,58],'swing and return strike')
    await page.evaluate(async()=>{
      sim.discovery.touch(window.object)
      await sim.audio.toggle()
    })
    assert.deepEqual(await cues(),[58],'mute silences the return contact')
    assert.ok(await page.evaluate(()=>!sim.audio.playing.size&&!sim.audio.reflections.paths.size))
    await wait(()=>sim.audio.context.state==='suspended')
    await page.evaluate(()=>sim.audio.toggle())
    await wait(()=>sim.audio.context.state==='running'&&window.object.state.arc<0)
    assert.deepEqual(await cues(),[],'unmuting cannot revive a pending strike')
    await visit('int-ball')
    await touch(2)
    await wait(()=>window.object.state.trick===0&&!sim.audio.playing.size)
    assert.deepEqual(await cues(),[57],'one set of fans runs through the turn and stops')
    await wait(()=>!sim.audio.reflections.paths.size)
    await page.evaluate(()=>sim.go('cupola'))
    await wait(()=>!sim.waiting&&sim.mode==='inside'&&sim.interior.ready('cupola'))
    await page.evaluate(()=>sim.exterior.shutters.all(1,true))
    assert.deepEqual(await cues(),[],'window presets')
    await page.evaluate(()=>sim.exterior.shutters.toggle(0))
    await wait(()=>sim.exterior.shutters.open[0]===0&&!sim.audio.playing.size)
    assert.deepEqual(await cues(),[14,15,16],'shutter release, rotation and stop')
    await page.evaluate(()=>sim.exterior.shutters.set(1,.55))
    await wait(()=>sim.exterior.shutters.open[1]===.55&&!sim.audio.playing.size)
    assert.deepEqual(await cues(),[14,15],'partial rotation has no stop')
    await page.evaluate(()=>sim.discovery.visit('cupola-cameras'))
    // The Guide places the pilot immediately. Project through the
    // displayed view only after the camera has followed on the next frame.
    await wait(()=>sim.interior.workstations.viewfinder?.lastDraw>0&&sim.action==='Magnify'&&
      sim.camera.position.distanceTo(sim.pilot.position)<.001&&sim.camera.quaternion.angleTo(sim.pilot.attitude)<.001)
    const cameraKey=async key=>{
      const [x,y]=await page.evaluate(key=>{
        const finder=sim.interior.workstations.viewfinder
        const v=finder[key].getWorldPosition(sim.pilot.position.clone()).project(sim.camera)
        return [(1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2]
      },key)
      await page.mouse.click(x,y)
    }
    const finder=()=>page.evaluate(()=>{
      const f=sim.interior.workstations.viewfinder
      return [f.camera.zoom,f.reviewing,f.screen.material.map===f.image.texture]
    })
    await cameraKey('screen')
    await wait(()=>sim.interior.workstations.viewfinder.camera.zoom===2)
    assert.deepEqual(await cues(),[36],'live magnification click')
    await cameraKey('release')
    await wait(()=>sim.action==='Save photo')
    assert.deepEqual(await cues(),[106],'one curtain cycle')
    assert.deepEqual(await finder(),[2,true,false])
    const [photo]=await Promise.all([page.waitForEvent('download'),cameraKey('screen')])
    assert.match(photo.suggestedFilename(),/^Orbital-Cupola-.*Z\.png$/)
    const {width,height}=await sharp(await photo.path()).metadata()
    const full=await page.evaluate(()=>!sim.limited)
    assert.deepEqual([width,height],full?[1536,1024]:[960,640])
    await photo.delete()
    assert.deepEqual(await cues(),[35],'confirmation button')
    assert.deepEqual(await finder(),[2,false,true])
    await cameraKey('release')
    await wait(()=>sim.action==='Save photo')
    assert.deepEqual(await cues(),[107],'the next exposure has its own return')
    await wait(()=>sim.action==='Magnify')
    assert.deepEqual(await finder(),[2,false,true],'live view returns after review')
    await cameraKey('release')
    await wait(()=>sim.action==='Save photo')
    assert.deepEqual(await cues(),[106])
    const released=await page.evaluate(async()=>{
      let count=0
      sim.interior.workstations.viewfinder.shot.target.addEventListener('dispose',()=>count++)
      await sim.go('orbit')
      return count
    })
    assert.equal(released,1,'a departure releases a still immediately')
    assert.deepEqual(await finder(),[2,false,true])
    await page.evaluate(()=>sim.go('window/worf'))
    await wait(()=>!sim.waiting&&sim.interior.ready('destiny'))
    assert.equal(await page.evaluate(()=>{
      const wheel=sim.interior.mechanisms.rooms.get('destiny').find(p=>p.motion.shade===0)
      const eye=sim.pilot.position
      const control=sim.target(wheel.mount.getWorldPosition(eye.clone()).sub(eye).normalize(),false)
      control?.perform()
      return control?.label
    }),'Close lab shutter')
    await wait(()=>sim.interior.lighting.daylight.worf.closed===1&&!sim.audio.playing.size)
    assert.deepEqual(await cues(),[14,15,16],'lab handwheel release, rotation and stop')
    await page.evaluate(()=>sim.go('window/worf'))
    await wait(()=>!sim.waiting&&sim.interior.lighting.daylight.worf.closed===0)
    assert.deepEqual(await cues(),[],'returning to the open lab window is silent')
    await page.evaluate(()=>sim.go('destiny'))
    await wait(()=>!sim.waiting&&sim.crew.task('destiny')&&sim.pilot.crew.has('destiny'))
    await page.evaluate(()=>{
      const job=sim.crew.task('destiny')
      const eye=sim.pilot.position
      job.site.world(eye.clone().set(0,0,1.02),eye)
      window.typing=[]
    })
    await wait(()=>window.typing.length>0)
    assert.ok(await page.evaluate(()=>window.typing.every(i=>i===33||i===34)),'keys follow Rae’s fingers')
    // Lift the quilt and follow the same running pump through both detents.
    await page.evaluate(()=>{
      const {pilot,interior}=sim
      window.quilt=interior.mechanisms.rooms.get('destiny').find(m=>m.motion.name==='Pump access')
      pilot.position.copy(pilot.room.world(-.19,.26,-2.75))
      window.motor=()=>[...sim.audio.systems.tracks.values()].find(v=>v.filter)
    })
    await wait(()=>window.motor()?.tone<1000)
    assert.ok(await page.evaluate(()=>{
      window.pump=window.motor().source
      return window.quilt.toggle(sim.pilot.position)
    }))
    await wait(()=>window.quilt.fraction===1&&window.motor()?.tone>6000)
    assert.deepEqual(await cues(),[44,43],'peel and fold')
    assert.ok(await page.evaluate(()=>window.quilt.toggle(sim.pilot.position)))
    await wait(()=>window.quilt.fraction===0&&window.motor()?.tone<1000)
    assert.ok(await page.evaluate(()=>window.motor().source===window.pump),'opening and closing leaves the pump running')
    assert.deepEqual(await cues(),[43,45],'fold and press')
    await page.evaluate(()=>sim.go('window/lab'))
    await wait(()=>!sim.waiting&&sim.interior.ready('kibo'))
    assert.deepEqual(await cues(),[],'entering Kibo is quiet')
    for(const [pane,side] of ['forward','aft'].entries()){
      assert.equal(await page.evaluate(i=>{
        const {pilot,interior,exterior}=sim
        const wheel=interior.mechanisms.rooms.get('kibo').find(p=>p.motion.shade===i)
        if(i){
          const [a,b]=exterior.kibo
          pilot.position.add(b.spec.center.clone().sub(a.spec.center))
        }
        const aim=wheel.mount.getWorldPosition(pilot.position.clone()).sub(pilot.position).normalize()
        const control=sim.target(aim,false)
        control?.perform()
        return control?.label
      },pane),'Close '+side+' shutter')
      await page.waitForFunction(i=>sim.interior.lighting.daylight.kibo.open[i]===0&&!sim.audio.playing.size,
        pane,{timeout:60000})
      assert.deepEqual(await cues(),[14,15,16],side+' window release, rotation and stop')
    }
    await page.evaluate(()=>sim.go('window/lab'))
    await wait(()=>!sim.waiting&&sim.interior.lighting.daylight.kibo.open[0]===1)
    assert.equal(await page.evaluate(()=>sim.interior.lighting.daylight.kibo.open[1]),0)
    assert.deepEqual(await cues(),[],'the porch preset resets only the forward window and stays quiet')
    const furnace=()=>page.evaluate(()=>{
      const p=sim.pilot,items=sim.interior.mechanisms.rooms.get('kibo')
      const loader=items.find(m=>m.motion.name==='Kobairo exchange')
      p.position.copy(p.room.world(-.268,.191,loader.origin.z-.305))
      const key=loader.followers.find(m=>m.motion.name==='Kobairo key 2')
      const target=key.bounds.getCenter(p.position.clone()).applyMatrix4(key.mount.matrixWorld)
      const action=sim.target(target.sub(p.position).normalize(),false)
      action?.perform()
      return action?.label
    })
    assert.equal(await furnace(),'Load furnace')
    await wait(()=>sim.interior.mechanisms.rooms.get('kibo').find(m=>m.motion.name==='Kobairo exchange').fraction===1)
    assert.deepEqual(await cues(),[35,39,40,48,41,39,40,39,40,48,42],'reach, grip, withdraw, lower and lock')
    assert.equal(await furnace(),'Unload furnace')
    await wait(()=>sim.interior.mechanisms.rooms.get('kibo').find(m=>m.motion.name==='Kobairo exchange').fraction===0)
    assert.deepEqual(await cues(),[35,48,42,39,40,39,40,48,41,39,40],'unlock, lift, return, release and park')
    await page.evaluate(()=>sim.discovery.visit('emu'))
    await wait(()=>!sim.waiting&&sim.pilot.room.id==='quest')
    const visor=()=>page.evaluate(()=>{
      const {ray}=window.coverTest
      const action=sim.target(ray,false)
      action?.perform()
      return action?.label
    })
    await page.evaluate(()=>{
      const {pilot}=sim
      const cover=sim.interior.mechanisms.rooms.get('quest').find(p=>p.origin.x>0&&p.motion.name.startsWith('EMU '))
      const center=cover.bounds.getCenter(pilot.position.clone()).applyMatrix4(cover.mount.matrixWorld)
      window.coverTest={cover,ray:center.sub(pilot.position).normalize()}
    })
    assert.equal(await visor(),'Uncover visor')
    await wait(()=>coverTest.cover.fraction===1)
    assert.deepEqual(await cues(),[108,109],'the elastic releases before the cover lifts')
    assert.equal(await visor(),'Cover visor')
    await wait(()=>coverTest.cover.fraction===0)
    assert.deepEqual(await cues(),[110,111],'fabric slides down before seating around the helmet')
    await page.evaluate(()=>sim.discovery.visit('service-fan'))
    await wait(()=>sim.action==='Stop fan'&&sim.audio.systems.tracks.size===2)
    await page.evaluate(()=>{
      const air=sim.interior.mechanisms.blower
      const source=type=>[...sim.audio.systems.tracks].find(([m])=>m.sound===type)?.[1]
      window.fanTest={air,source,duct:source('duct').source}
      sim.interact()
    })
    await wait(()=>fanTest.air.speed<.4&&fanTest.air.rotor.visible)
    await wait(()=>fanTest.air.speed===0&&!fanTest.source('fan'))
    assert.deepEqual(await cues(),[37],'the blower stops with one switch click')
    assert.equal(await page.evaluate(()=>sim.action),'Start fan')
    await page.evaluate(()=>sim.interact())
    await wait(()=>fanTest.air.speed===1&&!fanTest.air.rotor.visible&&fanTest.source('fan')?.rate===1)
    assert.ok(await page.evaluate(()=>fanTest.source('duct').source===fanTest.duct),'the other duct keeps running')
    assert.deepEqual(await cues(),[37],'the switch clicks on the return stroke')
    await page.evaluate(()=>sim.go('window/service'))
    await wait(()=>!sim.waiting&&sim.interior.ready('zvezda'))
    const cover=()=>page.evaluate(()=>{
      const part=sim.interior.mechanisms.rooms.get('zvezda').find(p=>p.motion.shade===0)
      const eye=sim.pilot.position
      const point=part.bounds.getCenter(eye.clone()).applyMatrix4(part.mount.matrixWorld)
      const control=sim.target(point.sub(eye).normalize(),false)
      control?.perform()
      return control?.label
    })
    // Move back from the eyepoint, beyond the lid's swept volume.
    await page.evaluate(()=>sim.pilot.position.addScaledVector(sim.pilot.room.up,.70))
    assert.equal(await cover(),'Close window cover')
    await wait(()=>sim.interior.lighting.daylight.service.closed===1&&!sim.audio.playing.size)
    assert.deepEqual(await cues(),[17,18,19],'window retainer, hinge and latch')
    assert.equal(await cover(),'Open window cover')
    await wait(()=>sim.interior.lighting.daylight.service.closed===0&&!sim.audio.playing.size)
    assert.deepEqual(await cues(),[17,18,23],'release, hinge and open stop')
    await page.evaluate(()=>sim.go('tranquility'))
    await wait(()=>!sim.waiting&&sim.interior.ready('tranquility'))
    const belt=()=>page.evaluate(()=>{
      const p=sim.pilot
      p.position.copy(p.room.world(.172,.01,-1.923))
      const {workstations:w}=sim.interior
      const panel=[...w.experiments.values()].find(f=>f.drive===w.treadmill).monitor
      const aim=panel.getWorldPosition(p.position.clone()).sub(p.position).normalize()
      const control=sim.target(aim,false)
      control?.perform()
      return control?.label
    })
    assert.deepEqual(await cues(),[],'T2 idle on arrival')
    assert.equal(await belt(),'Run belt')
    await wait(()=>sim.interior.workstations.treadmill.fraction>.46)
    assert.equal(await belt(),'Stop belt')
    await wait(()=>!sim.interior.workstations.treadmill.active&&!sim.audio.playing.size)
    assert.deepEqual(await cues(),[38,32,38],'T2 switch contacts and one drive loop through acceleration and coast')
    await page.evaluate(()=>sim.go('harmony'))
    await wait(()=>!sim.waiting&&sim.interior.ready('harmony'))
    assert.ok(await page.evaluate(()=>{
      const quarters=sim.interior.quarters
      return quarters.doors.some(d=>!d.open&&d.toggle(sim.pilot.position))
    }))
    await wait(()=>sim.interior.quarters.doors.every(d=>!d.moving)&&!sim.audio.playing.size)
    assert.deepEqual(await cues(),[17,18,23],'quarter door opens')
    // The fan and quilt belong to the same berth, on different walls.
    await page.evaluate(()=>{
      const p=sim.pilot
      window.berth=p.quarters.doors[0]
      p.position.copy(window.berth.berth.world(p.room,.025,.044,.665))
      p.useBerth(window.berth,true)
    })
    await wait(()=>sim.pilot.berth===window.berth&&!sim.pilot.traveling&&!sim.audio.playing.size)
    assert.deepEqual(await cues(),[104],'settling by the sleep restraint')
    await page.evaluate(()=>sim.pilot.useBerth(window.berth,false))
    await wait(()=>!sim.pilot.berth&&!sim.pilot.traveling&&!sim.audio.playing.size)
    assert.deepEqual(await cues(),[105],'sliding clear of the quilt')
    await page.evaluate(()=>sim.pilot.glide('destiny'))
    await wait(()=>sim.pilot.room.id==='destiny'&&!sim.pilot.traveling&&!sim.audio.playing.size)
    const sleeve=await cues()
    assert.ok(sleeve.length===1&&sleeve[0]>=100&&sleeve[0]<=103,'one sleeve movement through the pressure seal')
    await page.evaluate(()=>sim.go('crewlock'))
    for(const [dest,expected] of [['eva/quest',[24,8,0,11,1,9,25,2,3,26,13,4,5,10]],['crewlock',[4,5,24,25,3,6,26,8,12,7,9]]]){
      const {begin,duration}=await page.evaluate(async dest=>{
        await sim.go(dest,1,true)
        return {begin:sim.suit.elapsed,duration:sim.passage.duration}
      },dest)
      await wait(()=>!sim.waiting&&!sim.passage)
      const elapsed=await page.evaluate(()=>sim.suit.elapsed)
      assert.ok(elapsed>=begin+duration,'the suit clock covers the whole passage')
      assert.ok(await page.evaluate(()=>sim.suit.astronaut.display.last===Math.floor(sim.suit.elapsed)))
      assert.deepEqual(await cues(),expected,dest)
      assert.ok(await page.evaluate(()=>!sim.audio.reflections.paths.size),'no cabin returns during a spacewalk')
      if(dest==='eva/quest'){
        await wait(()=>sim.audio.ventilation.current&&sim.audio.breathing)
        assert.ok(await page.evaluate(()=>{
          window.breath=sim.audio.breathing.source
          window.emuFan=sim.audio.ventilation.current.source.buffer
          return window.breath.buffer.duration>22&&window.emuFan.duration>22
        }),'separate breathing and EMU circulation')
      }else assert.ok(await page.evaluate(()=>!sim.audio.ventilation.current),'no active fan after return')
      const pace=await page.evaluate(()=>sim.audio.breathing.source.playbackRate.value)
      assert.ok(pace>1&&pace<1.1,'moderate breathing response after working the latch')
      assert.ok(await page.evaluate(()=>sim.mode===sim.audio.mode&&!sim.audio.playing.size))
    }
    // Sample the suit clock during the skip itself. The renderer can
    // keep advancing it while a busy browser returns a test result.
    const departure=await page.evaluate(async()=>{
      await sim.go('eva/quest',1,true)
      const start=sim.suit.elapsed
      sim.skipPassage()
      const skipped=sim.suit.elapsed
      for(let i=0;i<30&&sim.passage;i++)await new Promise(requestAnimationFrame)
      return {start,skipped,finished:!sim.passage&&sim.mode==='eva',elapsed:sim.suit.elapsed}
    })
    assert.equal(departure.start,0,'a new departure resets the suit clock')
    assert.equal(departure.skipped,0,'skipping the animation adds no time')
    assert.ok(departure.finished&&departure.elapsed>0&&departure.elapsed<.25)
    assert.deepEqual(await cues(),[],'skipping cannot play queued impacts')
    assert.ok(await page.evaluate(()=>!sim.suit.walker.orlan&&!sim.orlan),'Quest loads only the EMU')
    assert.deepEqual(['breath','helmet','orlan'].map(requests),[1,1,0],'no Orlan download through Quest')
    await page.evaluate(()=>sim.go('poisk'))
    await wait(()=>!sim.waiting&&sim.interior.ready('poisk'))
    const side=target==='chromium'?1:-1
    assert.equal(await page.evaluate(side=>{
      const p=sim.pilot,r=p.room
      p.attitude.setFromRotationMatrix(r.transform.clone().lookAt(p.position,r.world(side*1.123,0,-.356),r.up))
      p.target.copy(p.attitude)
      return sim.action
    },side),'Begin spacewalk')
    await page.evaluate(()=>sim.interact())
    await wait(()=>!sim.waiting&&!sim.passage&&sim.mode==='eva')
    await wait(()=>sim.audio.ventilation.current?.source.loopEnd>0)
    assert.ok(await page.evaluate(()=>{
      const {source}=sim.audio.ventilation.current
      const {buffer,loopStart,loopEnd}=source
      if(window.emuFan===buffer||window.breath!==sim.audio.breathing.source)return false
      if(!source.loop||buffer.numberOfChannels!==2||Math.abs(loopEnd-loopStart-13.3)>.001)return false
      for(let channel=0;channel<2;channel++){
        const pcm=buffer.getChannelData(channel)
        const start=Math.round(loopStart*buffer.sampleRate),end=Math.round(loopEnd*buffer.sampleRate)
        if(!(Math.abs(pcm[end-1]-pcm[start])<.018))return false
      }
      return true
    }),'a smooth Orlan fan loop with uninterrupted breathing')
    assert.deepEqual(await cues(),[24,8,27,28,9,25,29,26,10],'Poisk key, rollers, handle, plug and hook')
    assert.ok(await page.evaluate(()=>{
      const {walker,hatchHand,elapsed}=sim.suit
      return walker.orlan&&walker.display.last===Math.floor(elapsed)&&!sim.emu.walker.model.visible&&
        sim.avatar.outside===walker&&hatchHand.meshes.some(m=>m.material.name==='glove-optical')
    }),'Poisk uses the Orlan clock, body and hatch glove')
    assert.deepEqual(await page.evaluate(()=>[sim.pilot.openPoisk,sim.pilot.tether.onRail,sim.interior.poiskInboard.visible,sim.action]),
      [side,true,true,'Enter Poisk'])
    await page.evaluate(()=>sim.interact())
    await wait(()=>!sim.waiting&&!sim.passage&&sim.mode==='inside')
    assert.deepEqual(await cues(),[24,25,30,26,8,31,9],'Poisk gasket seats before securing the key')
    assert.deepEqual(await page.evaluate(()=>[sim.pilot.openPoisk,sim.interior.poiskInboard.visible,sim.audio.mode]),[0,false,'inside'])
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.evaluate(side=>sim.go('eva/poisk',side,true),side)
    assert.ok(await page.evaluate(()=>!sim.passage&&sim.mode==='eva'&&!sim.pilot.openPoisk&&sim.suit.walker.orlan))
    assert.deepEqual(['breath','helmet','orlan'].map(requests),[1,1,1],'each suit decoded once')
    assert.deepEqual(await cues(),[],'reduced motion bypasses the latch sequence')
    await page.emulateMedia({reducedMotion:'no-preference'})
    // Skip after the hook is seated, during the turn back to the hatch.
    // Check the first pose before the normal body damping can hide a jump.
    await page.evaluate(()=>sim.go('poisk'))
    await page.evaluate(side=>sim.go('eva/poisk',side,true),side)
    await wait(()=>sim.passage?.hands>.5)
    const skipped=await page.evaluate(async()=>{
      const start=sim.suit.elapsed
      sim.skipPassage()
      for(let i=0;i<30&&sim.passage;i++)await new Promise(requestAnimationFrame)
      if(sim.passage)throw Error('The exit did not finish on skip')
      return {angle:sim.suit.astronaut.model.quaternion.angleTo(sim.pilot.attitude),
        elapsed:sim.suit.elapsed-start,hook:sim.pilot.tether.onRail,open:sim.pilot.openPoisk}
    })
    assert.ok(skipped.angle<.24,'suit follows the helmet on a late skip')
    assert.ok(skipped.hook&&skipped.open===side&&skipped.elapsed>0&&skipped.elapsed<.25)
    assert.deepEqual(await cues(),[24,8,27,28,9,25,29,26,10],'no extra contact when skipping the turn')
    await page.evaluate(()=>sim.go('eva/rail'))
    await wait(()=>!sim.waiting&&sim.audio.movement.left===false&&sim.pilot.handrailAt(sim.pilot.forward))
    assert.ok(await page.evaluate(()=>sim.suit.walker.orlan),'moving to a rail preserves the current suit')
    await page.keyboard.press('l')
    await page.keyboard.press('l')
    assert.deepEqual(await cues(),[74,75],'a separate contact for each helmet lamp position')
    await page.evaluate(()=>sim.pilot.grab())
    await wait(()=>sim.suit.squeeze(0)>.9&&sim.suit.squeeze(1)>.9)
    assert.deepEqual((await cues()).sort(),[81,82],'one contact per glove')
    await page.evaluate(()=>{
      const clip=sim.pilot.clip
      sim.pilot.clip=()=>false
      sim.attach()
      sim.pilot.clip=clip
    })
    assert.deepEqual(await cues(),[],'failed attachment')
    await page.evaluate(()=>sim.attach())
    assert.deepEqual(await cues(),[10],'hook closes')
    await page.evaluate(()=>sim.pilot.pushOff())
    await wait(()=>!sim.suit.squeeze(0)&&!sim.suit.squeeze(1))
    await wait(()=>window.cues.includes(78))
    assert.deepEqual(await cues(),[83,84,78],'both gloves release before line runs out')
    await page.evaluate(()=>sim.go('eva/arm'))
    await wait(()=>sim.armRide.speed>.012)
    assert.deepEqual(await cues(),[85],'arriving on the moving arm, boots already secured')
    await page.evaluate(()=>sim.attach())
    await wait(()=>sim.armRide.paused&&!sim.audio.playing.size)
    assert.equal(await page.evaluate(()=>sim.action),'Release boots')
    await page.evaluate(()=>sim.interact())
    await wait(()=>!sim.pilot.ride&&window.cues.length>0)
    assert.deepEqual(await cues(),[77],'feet slide clear')
    assert.equal(await page.evaluate(()=>{
      const down=sim.armRide.arm.feet.clone().sub(sim.pilot.position).normalize()
      const target=sim.target(down,false)
      target?.perform()
      return target?.label
    }),'Ride Canadarm2')
    await wait(()=>sim.pilot.ride&&window.cues.includes(76))
    assert.equal((await cues())[0],76,'deliberately boarding seats the boots')
    await page.keyboard.press('v')
    assert.ok(await page.evaluate(()=>!sim.audio.enabled&&!sim.pilot.impact&&!sim.audio.playing.size&&!sim.audio.systems.tracks.size))
    const riding=await page.evaluate(async()=>{
      const before=sim.suit.elapsed
      await sim.go('eva/arm')
      return sim.sortie==='arm'&&sim.suit.elapsed>=before
    })
    assert.ok(riding,'boarding the arm preserves time in the suit')
    await page.keyboard.press('l')
    await page.evaluate(()=>sim.interact())
    await wait(()=>!sim.pilot.ride)
    assert.deepEqual(await cues(),[],'lamp and release stay muted')
    await page.evaluate(async()=>{await sim.go('crewlock');await sim.go('eva/quest',1,true)})
    await wait(()=>sim.passage?.pressure>.1)
    assert.deepEqual(await cues(),[],'muted passage')
    await wait(()=>sim.audio.context.state==='suspended')
    assert.ok(await page.evaluate(()=>!sim.audio.ventilation.current))
    assert.deepEqual(errors,[])
    console.log(target,'Quest visor covers, Zvezda fan, camera shutter, clothing, EMU and Orlan fans, audio suspension, drift contacts, berth fan speeds, cabin reflections, ventilation, pump cover, bell, guitar, chess, Int-Ball, cabin controls, crew keys, sample exchange, EVA hatches, gloves, helmet lamp, tether, foot restraint and mute passed')
  }finally{await browser.close()}
}
