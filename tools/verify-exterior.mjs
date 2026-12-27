// Run against the Vite dev server with node tools/verify-exterior.mjs
// or node tools/verify-exterior.mjs webkit-touch. Uses the DEV simulation
// handle to step the same orbit and rigidly follow each wing.
import {backendURL,gpuFlags,packaged} from './packaged.mjs'
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'

const respond=process.env.BENCH_BUILD==='1'?await packaged():undefined
const base=backendURL(respond?'http://localhost/':process.env.ORBITAL_URL??'http://localhost:5173/')
const targets=process.argv.length>2?process.argv.slice(2):['chromium']
for(const target of targets){
  const touch=target.includes('touch'),safari=target.startsWith('webkit')
  const browser=await (safari?webkit:chromium).launch(safari?{}:{
    channel:'chromium',args:['--enable-gpu','--ignore-gpu-blocklist',...gpuFlags],
  })
  try{
    const page=await browser.newPage({viewport:{width:600,height:366},hasTouch:touch,isMobile:touch})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{
      if(m.type()==='error'&&!/Failed to load resource/i.test(m.text()))errors.push(m.text())
    })
    await page.route('https://**/*',r=>r.abort())
    await page.route('**/api/iss-*',r=>r.fulfill({status:204}))
    if(respond)await page.route('http://localhost/**',route=>respond(route))
    await page.goto(base)
    await page.waitForFunction(()=>window.ready&&window.sim,null,{timeout:45000})
    if(process.env.RENDERER)assert.equal(await page.locator('#flight').getAttribute('data-renderer'),process.env.RENDERER)
    const report=await page.evaluate(async()=>{
      const {renderer,depth,exterior,orbit,space,camera,optics,sunGlare,pilot}=window.sim
      renderer.setAnimationLoop(null)
      await pilot.hull.prepare(exterior.meshes)
      const probeBytes=exterior.nearby.bounced.map.value.image.data.byteLength
      if(probeBytes<=4||window.sim.limited&&probeBytes>4257792)
        throw Error('Missing or oversized station light field '+probeBytes)
      const gl=renderer.getContext(),start=Date.parse('2026-12-24T06:13:02Z')
      const {width,height}=renderer.domElement
      const w=Math.floor(width*.42),h=Math.floor(height*.25),data=new Uint8Array(w*h*4)
      const read=(x,y,w,h,bytes)=>window.sim.backend?window.sim.backend.pixels(x,y,w,h,bytes):
        gl.readPixels(x,y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
      const brightness=async()=>{
        await read((width-w)>>1,(height-h)>>1,w,h,data)
        let sum=0
        for(let i=0;i<data.length;i+=4)sum+=.299*data[i]+.587*data[i+1]+.114*data[i+2]
        return sum/(w*h)
      }
      const first=orbit.frame(start)
      space.weather=false
      space.render(first,camera,performance.now())
      camera.fov=40
      camera.zoom=1
      camera.near=.085
      camera.updateProjectionMatrix()
      const {arrays,scene,station,sun,nearby}=exterior
      const rows=[],shadows=[],wide=[],reflections=[],strips=[]
      const a=new Uint8Array(width*height*4),b=new Uint8Array(a.length)
      const changedFraction=()=>{
        let changed=0
        for(let i=0;i<a.length;i+=4){
          const delta=.299*(a[i]-b[i])+.587*(a[i+1]-b[i+1])+.114*(a[i+2]-b[i+2])
          if(Math.abs(delta)>32)changed++
        }
        return changed/(width*height)
      }
      for(const {wing,group} of arrays.betas){
        const sign=Math.sign(group.position.x)
        const point=group.position.clone()
        const eye=point.clone()
        const draw=async(ms,front,close,x=26,y=2.84,normalRange=0,roll=false)=>{
          const frame=orbit.frame(start+ms)
          exterior.point(frame)
          exterior.light(frame,ms)
          station.updateMatrixWorld(true)
          point.set(sign*x,y,0)
          const z=-Math.sign(group.position.z)*(front?1:-1)
          if(roll){
            // Reflect the Sun across the ten-degree installation angle.
            point.z=z*2.8
            const tilt=Math.PI/9
            eye.set(-sign*Math.sin(tilt),0,z*Math.cos(tilt)).multiplyScalar(normalRange).add(point)
          }else if(normalRange)eye.set(0,0,z*normalRange).add(point)
          else eye.set(3.8,1,z*9).multiplyScalar(close?.267:1).add(point)
          camera.position.copy(eye).applyMatrix4(group.matrixWorld)
          camera.up.set(0,1,0).transformDirection(group.matrixWorld)
          camera.lookAt(point.applyMatrix4(group.matrixWorld))
          camera.updateMatrixWorld()
          exterior.details(camera)
          const casting=sun.shadow.needsUpdate
          nearby.update(camera,sun,close,false)
          depth.clear(()=>renderer.clear())
          renderer.render(scene,camera)
          return {casting,value:await brightness()}
        }
        for(const front of [true,false])for(const close of [false,true]){
          sun.shadow.needsUpdate=true
          const series=[]
          let refreshed=0
          for(const ms of [0,86,171,257,343,429,515,601,687,773,859,945,1031]){
            const {value,casting}=await draw(ms,front,close)
            if(casting)refreshed++
            series.push(value)
          }
          rows.push({wing,front,close,refreshed,low:Math.min(...series),high:Math.max(...series)})
        }
        // Look through the amber backsheet towards the tilted roll-out
        // wing. Removing just its shadow must restore solar transmission.
        let rollout
        group.traverse(o=>{if(o.material?.name==='Roll-out blanket')rollout=o})
        if(rollout){
          const measure=async()=>{
            sun.shadow.needsUpdate=true
            return (await draw(0,false,false,11,1.4)).value
          }
          const covered=await measure()
          rollout.castShadow=false
          const clear=await measure()
          rollout.castShadow=true
          shadows.push({wing,covered,clear})
        }
        // A face-on view sees two streaks, one from each slope of the
        // folds. At this distance several cells contribute to a pixel.
        // Blending glass and tape roughness whites out the centre too.
        await draw(0,true,false,25.4,3.55,74)
        const f=height*.5*camera.projectionMatrix.elements[5]
        const r=Math.round(.014*f),offset=Math.round(.082*f)
        const patch=x=>{
          let total=0
          for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
            const k=4*(((h>>1)+j)*w+(w>>1)+x+i)
            total+=.299*data[k]+.587*data[k+1]+.114*data[k+2]
          }
          return total/(2*r+1)**2
        }
        reflections.push({wing,left:patch(-offset),center:patch(0),right:patch(offset)})
        // The roll-out covers bow across the wing. Even when only a
        // few pixels wide, each column has its own long reflection.
        // Keep at least four samples across each 739 mm module.
        const range=Math.min(92,f*.739/4),scale=f/range
        await draw(0,true,false,10.42,0,range,true)
        const reach=Math.round(.4*scale)
        for(const side of [-1,1]){
          const peaks=[],gaps=[]
          for(let column=0;column<5;column++){
            const samples=[]
            const y=.514+.3694*column
            for(let j=Math.ceil((y-.27)*scale);j<=(y+.27)*scale;j++){
              let total=0
              for(let i=-reach;i<=reach;i++){
                const k=4*(((h>>1)+j*side)*w+(w>>1)+i)
                total+=.299*data[k]+.587*data[k+1]+.114*data[k+2]
              }
              samples.push(total/(2*reach+1))
            }
            if(column%2)gaps.push(Math.min(...samples))
            else peaks.push(Math.max(...samples))
          }
          strips.push({wing,side,peaks,gaps})
        }
        // Stress the moving receiver transform independently of the
        // refresh policy. Hold a map long enough for the original bug
        // to darken a whole wing, then compare with a fresh projection.
        for(const front of [true,false]){
          const wideView=async(dt,refresh,pixels)=>{
            const frame=orbit.frame(Date.parse('2026-12-24T06:03:17Z')+dt)
            exterior.point(frame)
            exterior.light(frame,dt)
            station.updateMatrixWorld(true)
            sun.shadow.needsUpdate=refresh
            point.set(sign*17.7,0,0).applyMatrix4(group.matrixWorld)
            const z=-Math.sign(group.position.z)*(front?1:-1)
            camera.position.set(sign*(13.5+dt/210),4.2-dt/300,z*34).applyMatrix4(group.matrixWorld)
            camera.up.set(.175+dt*.00021,1,0).transformDirection(group.matrixWorld)
            camera.lookAt(point)
            camera.updateMatrixWorld()
            exterior.details(camera)
            nearby.update(camera,sun,true,false)
            depth.clear(()=>renderer.clear())
            renderer.render(scene,camera)
            if(pixels)await read(0,0,width,height,pixels)
          }
          await wideView(0,true)
          await wideView(1140,false,a)
          await wideView(1140,true,b)
          wide.push({wing,front,fraction:changedFraction()})
        }
      }
      // Move the arm under a fixed Sun. The scissored clear must erase
      // the previous silhouette without disturbing the surrounding map.
      // Compare each update with a complete redraw of the same pose.
      const arm=[]
      exterior.point(first)
      exterior.light(first,0)
      nearby.reset()
      camera.position.set(11,-25,9)
      camera.up.set(0,0,1)
      camera.lookAt(6,-9,1)
      camera.updateMatrixWorld()
      exterior.details(camera)
      const drawArm=async(full,pixels)=>{
        if(full)sun.shadow.needsUpdate=true
        depth.clear(()=>renderer.clear())
        renderer.render(scene,camera)
        await read(0,0,width,height,pixels)
        const map=sun.shadow.map
        if(map.scissorTest===full)throw Error('Incorrect arm shadow refresh')
        return map.scissor.z*map.scissor.w/(map.width*map.height)
      }
      await drawArm(true,b)
      for(const angle of [.05,.14,.23,.12,0]){
        exterior.arm.pose([0,angle,0,-1.5*angle,.5*angle,0,0])
        const area=await drawArm(false,a),motion=changedFraction()
        await drawArm(true,b)
        arm.push({area,motion,fraction:changedFraction()})
      }
      // Aim through a solid blanket, then move the same sightline into
      // the gap next to the mast. Check both the resolved alpha path
      // and the ray tests used by the fast renderer.
      const glints=[]
      const group=arrays.betas[0].group
      const readCenter=async()=>{
        await read((width>>1)-2,(height>>1)-2,4,4,data)
        let sum=0
        for(let i=0;i<64;i+=4)sum+=data[i+1]
        return sum/16
      }
      for(const resolved of optics.available?[true,false]:[false])for(const blocked of [true,false]){
        const frame=orbit.frame(Date.parse('2026-12-24T06:08:00Z'))
        exterior.point(frame)
        exterior.light(frame,0)
        station.updateMatrixWorld(true)
        pilot.hull.update()
        const aim=group.position.clone().set(Math.sign(group.position.x)*27,blocked?2.61:.75,0)
          .applyMatrix4(group.matrixWorld)
        camera.position.copy(aim).addScaledVector(frame.sun,-94)
        camera.up.set(0,0,1)
        camera.lookAt(aim)
        camera.zoom=1.84
        camera.updateProjectionMatrix()
        camera.updateMatrixWorld()
        nearby.reset()
        depth.clear(()=>renderer.clear())
        if(resolved)optics.begin(camera,false)
        renderer.render(scene,camera)
        if(resolved)optics.end()
        const before=await readCenter()
        sunGlare.draw(renderer,camera,frame,1,pilot.hull,{coverage:resolved?optics.coverage:undefined})
        glints.push({resolved,blocked,gain:await readCenter()-before})
      }
      // Look directly into each pair of reflectors, then down the beam
      // onto the real pressure shell. An intervening helmet should shade
      // the shell independently of the static hardware and moonlight.
      const lamps=[]
      const frame=orbit.frame(Date.parse('2026-12-24T07:10:12Z'))
      exterior.point(frame)
      exterior.light(frame,0)
      station.updateMatrixWorld(true)
      nearby.reset()
      camera.zoom=1
      camera.near=.04
      camera.up.set(0,1,0)
      camera.updateProjectionMatrix()
      const {work}=nearby,profile=window.sim.avatar.profile
      for(const [i,origin] of work.origins.value.entries()){
        const axis=origin.clone().set(0,0,1).applyMatrix3(work.bases.value[i].clone().transpose())
        const helmet=origin.clone().addScaledVector(axis,.71)
        const sample=(power,head)=>{
          work.set(power)
          if(head){
            profile.begin(head,head)
            profile.add(head,head,.222)
          }
          work.shadow(head?profile:undefined)
          camera.updateMatrixWorld()
          depth.clear(()=>renderer.clear())
          renderer.render(scene,camera)
          return brightness()
        }
        camera.position.copy(helmet)
        camera.lookAt(origin)
        const lens=await sample(1)-await sample(0)
        camera.position.copy(origin)
        camera.lookAt(helmet)
        const dark=await sample(0),on=await sample(1),blocked=await sample(1,helmet)
        const clear=await sample(1,helmet.clone().addScalar(10))
        lamps.push({i,lens,light:on-dark,shadow:on-blocked,restored:clear-on})
      }
      // A turn of the head or a camera toggle with both hands planted
      // must leave the beam attached to exactly the same suit pose.
      const {suit}=window.sim
      await window.sim.go('eva/rail')
      const body=await suit.pressure(),{lamp}=exterior
      pilot.lamp=true
      if(!pilot.grab())throw Error('Missing Destiny grip')
      camera.position.copy(pilot.position)
      camera.quaternion.copy(pilot.attitude)
      camera.rotateY(-.44)
      camera.updateMatrixWorld()
      suit.update(true,camera,pilot,100,1/60)
      const source=lamp.position.clone(),aim=lamp.target.position.clone(),up=lamp.up.clone()
      camera.position.addScalar(2)
      camera.rotateX(.32)
      camera.updateMatrixWorld()
      suit.update(true,camera,pilot,100,0,1,body)
      const mismatch=lamp.position.distanceTo(source)+lamp.target.position.distanceTo(aim)+lamp.up.distanceTo(up)
      const alignment=aim.sub(source).normalize().dot(pilot.grip.point.clone().sub(source).normalize())
      // Lose the context while the helmet depth buffer is still a
      // placeholder. Restore a lamp-off view first, then resize and light
      // the hull. This previously left a 2x2 attachment on a 1024px map.
      if(gl.getError()!==gl.NO_ERROR)throw Error('Graphics error in exterior views')
      if(gl.getExtension('WEBGL_lose_context')){
        const canvas=renderer.domElement
        await new Promise((resolve,reject)=>{
          const timeout=setTimeout(()=>reject(Error('Context restore timed out')),15000)
          canvas.addEventListener('webglcontextrestored',()=>{clearTimeout(timeout);resolve()},{once:true})
          canvas.addEventListener('webglcontextlost',()=>setTimeout(()=>renderer.forceContextRestore(),250),{once:true})
          renderer.forceContextLoss()
        })
        camera.position.copy(pilot.position)
        camera.quaternion.copy(pilot.attitude)
        camera.updateMatrixWorld()
        exterior.light(frame,0)
        suit.update(true,camera,pilot,116,1/60)
        space.render(frame,camera,performance.now(),false,'live')
        function illuminate(intensity){
          lamp.intensity=intensity
          nearby.update(camera,sun,true,false)
          depth.clear(()=>renderer.clear())
          if(optics.available)optics.begin(camera,false)
          renderer.render(scene,camera)
          if(optics.available)optics.end()
          return brightness()
        }
        const strength=lamp.intensity
        await illuminate(0)
        renderer.setSize((width+4)/renderer.getPixelRatio(),(height+4)/renderer.getPixelRatio(),false)
        const dark=await illuminate(0),lit=await illuminate(strength)
        if(!(lit>dark+5))throw Error('No lamp after graphics reset '+JSON.stringify({dark,lit,strength}))
      }
      return {rows,shadows,wide,arm,glints,lamps,mismatch,alignment,reflections,strips,error:gl.getError()}
    })
    console.log(target,report.rows.length,'wing views, peak luminance range',
      Math.max(...report.rows.map(r=>r.high-r.low)).toFixed(3),
      'peak wide-view change', (100*Math.max(...report.wide.map(r=>r.fraction))).toFixed(3)+'%',
      'peak arm shadow difference', (100*Math.max(...report.arm.map(r=>r.fraction))).toFixed(3)+'%')
    assert.equal(report.error,0)
    assert.deepEqual(errors,[])
    assert.equal(report.rows.length,32)
    assert.equal(report.shadows.length,8)
    assert.equal(report.wide.length,16)
    assert.equal(report.reflections.length,8)
    for(const row of report.reflections)
      assert.ok(row.center>25&&Math.min(row.left,row.right)>row.center+55,
        'Lost the paired reflections from opposite folds '+JSON.stringify(row))
    assert.equal(report.strips.length,16)
    for(const row of report.strips)
      assert.ok(Math.min(...row.peaks)>Math.max(...row.gaps)+60,
        'Merged or missing roll-out reflections '+JSON.stringify(row))
    for(const row of report.arm)
      assert.ok(row.area>0&&row.area<.05&&row.motion>.001&&row.fraction<.001,
        'Arm shadow differs from a full redraw '+JSON.stringify(row))
    assert.ok(report.mismatch<.00001&&report.alignment>.96,
      'Helmet lamp drifted on a camera switch '+JSON.stringify([report.mismatch,report.alignment]))
    assert.equal(report.lamps.length,2)
    for(const row of report.lamps)
      assert.ok(row.lens>24&&row.light>5&&row.shadow>row.light*.85&&Math.abs(row.restored)<.25,
        'Floodlight and moving suit '+JSON.stringify(row))
    for(const row of report.wide)
      assert.ok(row.fraction<.003,'Delayed map changed a wide view '+JSON.stringify(row))
    for(const row of report.glints)
      assert.ok(row.blocked?row.gain<2:row.gain>60,'Solar glare occultation '+JSON.stringify(row))
    for(const row of report.shadows)
      assert.ok(row.clear-row.covered>20,'Missing roll-out panel shadow '+JSON.stringify(row))
    for(const row of report.rows){
      assert.ok(row.refreshed>=2&&row.refreshed<10,'Expected both cached and fresh maps '+JSON.stringify(row))
      assert.ok(row.low>10&&row.high-row.low<1,'Solar blanket flickered '+JSON.stringify(row))
    }
  }finally{await browser.close()}
}
