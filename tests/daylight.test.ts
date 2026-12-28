import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {inflateSync} from 'node:zlib'
import {BoxGeometry,Color,DataTexture,Group,Mesh,PerspectiveCamera,Raycaster,Scene,SpotLight,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {Orbit} from '../src/orbit'
import {Shutters} from '../src/station/cupola'
import {Daylight,sightlines,WindowFields} from '../src/station/daylight'
import {modules,poiskPorts} from '../src/station/layout'
import {exposedGlass,poiskGlass,poiskShade} from '../src/station/poisk'
import {CabinLighting} from '../src/station/lighting'
import {questMouth} from '../src/station/quest'
import {stationWindows,windowsOf} from '../src/station/window-layout'
import {CabinResponse} from '../src/render/cabin-response'
import {CabinSun,ResponseTable} from '../src/render/cabin-sun'
import {Profile} from '../src/flight/profile'
import {Hull} from '../src/flight/collision'
import {sunDistance,SunMask} from '../src/render/sun-mask'
import {WindowShadows} from '../src/render/window-shadows'
import {skySamples,windowTransfers} from '../src/render/window-transfer'
import {ScreenField,ScreenLight} from '../src/render/screen-meter'

const orbit=new Orbit()
const frame=(time:string)=>orbit.frame(Date.parse('2026-12-24T'+time+':00Z'))
const day=frame('06:09'),night=frame('05:30'),rise=frame('05:42')
const near=(a:number,b:number,eps=1.e-6)=>assert.ok(Math.abs(a-b)<eps,a+' versus '+b)

test('a pane admits blue Earth light at noon and cuts it off independently in eclipse or when shut',()=>{
  const shutters=new Shutters()
  const dome=new Daylight('cupola',true)
  assert.equal(dome.solar,undefined)
  dome.update(day,shutters)
  const top=dome.weights[6].clone()
  assert.ok(top.x>1&&top.z>top.x&&dome.weights.every(v=>v.length()>0))
  shutters.all(0,true)
  dome.update(day,shutters)
  assert.ok(dome.weights.every(v=>v.length()===0))
  let last=0
  for(let i=1;i<=30;i++){
    shutters.set(6,i/30,true)
    dome.update(day,shutters)
    assert.ok(dome.weights[6].y>=last)
    last=dome.weights[6].y
    assert.ok(dome.weights.slice(0,6).every(v=>v.length()===0))
  }
  near(last,top.y)
  shutters.all(1,true)
  dome.update(night,shutters)
  assert.ok(dome.weights.every(v=>v.length()===0))
  const nadir=new Daylight('destiny')
  assert.equal(nadir.solar,undefined)
  nadir.update(day)
  assert.ok(nadir.weights[0].y>1)
})

test('Poisk shades dim only their own window and cover the actual fraction of the glass',()=>{
  const sky=new WindowFields()
  sky.portable=true
  const {weights}=sky.register('poisk')
  sky.update(day)
  const clear=weights.map(w=>w.length())
  assert.ok(clear.every(x=>x>0))
  const {angle,pivotX,pivotY,radius}=poiskShade
  let previous=1
  for(let i=0;i<=20;i++){
    const progress=i/20
    sky.poisk.move(1,progress)
    sky.update(day)
    const transmission=exposedGlass(progress)
    assert.ok(transmission>=0&&transmission<=previous)
    previous=transmission
    near(weights[0].length(),clear[0])
    near(weights[1].length(),clear[1]*transmission)
    // Independently count samples in a regular grid across the bore.
    const a=angle*(progress-1),c=Math.cos(a),s=Math.sin(a)
    const cx=pivotX*(1-c)+pivotY*s,cy=pivotY*(1-c)-pivotX*s
    let total=0,light=0
    for(let j=-80;j<80;j++)for(let k=-80;k<80;k++){
      const x=(j+.5)*poiskGlass.radius/80,y=(k+.5)*poiskGlass.radius/80
      if(x*x+y*y>poiskGlass.radius**2)continue
      total++
      if((x-cx)**2+(y-cy)**2>radius**2)light++
    }
    near(transmission,light/total,.0015)
  }
  assert.equal(weights[1].length(),0)
  sky.poisk.move(0,1)
  sky.poisk.move(1,0)
  sky.update(day)
  assert.equal(weights[0].length(),0)
  near(weights[1].length(),clear[1])
  const response=new CabinResponse()
  const adaptation=poiskPorts.map(({center,normal})=>{
    response.update(center.clone().addScaledVector(normal,-.5),sky,0,0,true)
    return response.shadows.value
  })
  assert.ok(adaptation[0]>adaptation[1])
})

test('the WORF cover progressively shades a paused Earth and clears both open stops',()=>{
  const transfer=windowTransfers(inflateSync(readFileSync('public/interior/light/exterior.bin')))
  const cover=new WindowFields().worf
  const map={when:day.when,epoch:day.epoch,side:64,pixels:new Uint8Array(4*64*64).fill(105)}
  for(const hull of [transfer.get('destiny'),undefined]){
    const room=new Daylight('destiny',true,hull)
    const measure=(angle:number)=>{
      cover.move(1-angle/180)
      room.update(day,cover,map,.86)
      return room.weights[0].y
    }
    const full=measure(180)
    assert.ok(full>.2)
    assert.ok(measure(100)>.9*full)
    assert.ok(measure(60)>.3*full&&measure(60)<.8*full)
    let last=0
    for(let angle=0;angle<=180;angle+=2){
      const y=measure(angle)
      assert.ok(y>=last-.0005,'throughput reversed at '+angle)
      last=y
    }
    assert.equal(measure(0),0)
    near(measure(180),full)
  }
})

test('the two JEM drives shade independent sky and hull returns with time paused',()=>{
  const transfer=windowTransfers(inflateSync(readFileSync('public/interior/light/exterior.bin')))
  const fields=new WindowFields(),shutters=fields.kibo
  const map={when:day.when,epoch:day.epoch,side:64,pixels:new Uint8Array(4*64*64).fill(105)}
  assert.equal(fields.covers('kibo'),shutters)
  assert.equal(transfer.get('kibo')!.length,2)
  for(const hull of [transfer.get('kibo'),undefined]){
    const room=new Daylight('kibo',true,hull)
    room.update(day,shutters,map,.86)
    const full=room.weights.map(w=>w.y)
    assert.ok(full.every(y=>y>.02))
    for(const pane of [0,1]){
      let partial=false
      for(let i=0;i<=60;i++){
        shutters.move(pane,i/60)
        room.update(day,shutters,map,.86)
        const y=room.weights[pane].y
        if(y>.1*full[pane]&&y<.9*full[pane])partial=true
        near(room.weights[1-pane].y,full[1-pane])
      }
      assert.ok(partial)
      assert.equal(room.weights[pane].length(),0)
      const revision=shutters.revision
      shutters.move(pane,1)
      assert.equal(shutters.revision,revision)
      shutters.move(pane,0)
      room.update(day,shutters,map,.86)
      near(room.weights[pane].y,full[pane])
    }
  }
})

test('window No. 9 masks both Earth and reflected light on a paused orbit, including its oblique rays',()=>{
  const transfer=windowTransfers(inflateSync(readFileSync('public/interior/light/exterior.bin')))
  const cover=new WindowFields().service
  const map={when:day.when,epoch:day.epoch,side:64,pixels:new Uint8Array(4*64*64).fill(105)}
  for(const hull of [transfer.get('zvezda'),undefined]){
    const room=new Daylight('zvezda',true,hull)
    const measure=(closed:number)=>{
      cover.move(closed)
      room.update(day,cover,map,.86)
      return room.weights[0].y
    }
    const full=measure(0)
    assert.ok(full>1)
    let prior=full
    for(let i=1;i<=90;i++){
      const value=measure(i/90)
      assert.ok(value<=prior+.0001,'light rose at '+i)
      prior=value
    }
    assert.equal(prior,0)
    assert.equal(room.weights[0].lengthSq(),0)
    // From the side, Earth is already partially hidden before the
    // leading edge of the cover crosses the centreline projection.
    if(hull)assert.ok(measure(.3)<.98*full)
    else near(measure(.3),full)
    assert.ok(measure(.5)>.5*full&&measure(.5)<.7*full)
    near(measure(0),full)
  }
})

test('the Poisk shades also gate reflected station light and a sampled Earth on a paused orbit',()=>{
  const transfer=windowTransfers(inflateSync(readFileSync('public/interior/light/exterior.bin')))
  const room=new Daylight('poisk',true,transfer.get('poisk'))
  const shades=new WindowFields().poisk
  const map={when:day.when,epoch:day.epoch,side:64,pixels:new Uint8Array(4*64*64).fill(108)}
  const measure=()=>{
    room.update(day,shades,map,.86)
    return room.weights.map(v=>v.clone())
  }
  const open=measure()
  assert.ok(open.every(v=>v.y>0))
  for(const pane of [0,1]){
    for(const fraction of [.5,1,0]){
      shades.move(pane,fraction)
      const current=measure()
      near(current[pane].distanceTo(open[pane].clone().multiplyScalar(exposedGlass(fraction))),0)
      near(current[1-pane].distanceTo(open[1-pane]),0)
    }
  }
})

test('the sunlit Poisk hatch keeps casting across the aisle until its own shade is closed',()=>{
  for(const [i,port] of poiskPorts.entries()){
    const scene=new Scene(),lights=new CabinLighting(scene)
    const beam=scene.children.find((o):o is SpotLight=>o instanceof SpotLight)!
    const direct={...day,sun:port.normal.clone(),solarElevation:18}
    const nearEye=port.center.clone().addScaledVector(port.normal,-.68)
    const farEye=poiskPorts[1-i].center.clone().addScaledVector(port.normal,.68)
    lights.update(nearEye,direct,100)
    const energy=beam.intensity
    assert.ok(energy>0)
    lights.daylight.poisk.move(1-i,1)
    lights.update(farEye,direct,150)
    near(beam.intensity,energy)
    near(beam.target.position.distanceTo(port.center),0)
    lights.daylight.poisk.move(i,.5)
    lights.update(farEye,direct,200)
    // The moving plate casts a shadow. The beam itself stays undimmed.
    near(beam.intensity,energy)
    lights.daylight.poisk.move(i,1)
    lights.update(farEye,direct,250)
    assert.equal(beam.intensity,0)
    // The blind leaves with the plug. The shadow pass must follow
    // the wider shaft, then go idle again under a stationary Sun.
    const mask=new SunMask()
    const span=(exit:number)=>{
      mask.align('poisk',port.center,port.normal,undefined,exit)
      const {outline}=mask.apertures.find(a=>a.pane===i)!
      return 2*Math.max(...outline.map(v=>v.length()))
    }
    near(span(-1),poiskGlass.radius*2,.005)
    near(span(i),.98,.02)
    for(const t of [.2,.64,1,1]){
      const moved=lights.daylight.poisk.travel!==t
      beam.shadow.needsUpdate=false
      lights.daylight.poisk.exit(port.side,t)
      lights.update(farEye,direct,300+t*200)
      near(beam.intensity,energy)
      assert.equal(beam.shadow.needsUpdate,moved)
    }
    lights.daylight.poisk.exit(port.side,0)
    lights.update(farEye,direct,550)
    assert.equal(beam.intensity,0)
  }
})

test('fixed hardware obscures part of each sky and returns light from outside the bore',()=>{
  const bytes=inflateSync(readFileSync('public/interior/light/exterior.bin'))
  assert.throws(()=>windowTransfers(bytes.subarray(1)),/Invalid exterior/)
  const fields=windowTransfers(bytes)
  const dome=fields.get('cupola')!
  const sums=dome.map((pane,i)=>{
    const rays=pane.sky(sightlines(stationWindows('cupola')[i]))
    let clear=0,bounce=0
    for(let j=3;j<rays.length;j+=4){
      if(j<4*skySamples)clear+=rays[j]
      else bounce+=rays[j]
    }
    return {clear,bounce}
  })
  assert.ok(sums[0].clear>.95&&sums[3].clear<.55)
  assert.ok(sums[6].clear>.85&&sums[6].clear<.93)
  assert.ok(sums[3].bounce>.05&&sums[3].bounce>5*sums[0].bounce)
  // An octahedral map has four copies of its upper pole.
  const pole=dome[3].reflected(new Vector3(0,1,0),new Vector3())
  for(const x of [-1,1])for(const z of [-1,1]){
    const v=dome[3].reflected(new Vector3(x*1.e-8,1,z*1.e-8),new Vector3())
    near(v.distanceTo(pole),0)
  }
})

test('the Kibo platform shades the lab or warms it as the Sun moves, with a sky-only fallback',async t=>{
  const asset=readFileSync('public/interior/light/exterior.bin')
  t.mock.method(globalThis,'fetch',async()=>new Response(asset))
  const fields=new WindowFields()
  await fields.prepare()
  const lab=fields.register('kibo')
  const lids=fields.shutters=new Shutters()
  const dome=fields.register('cupola')
  const sky=new Daylight('kibo',true)
  // Late in the sunlit pass both windows receive a warm return from
  // the platform, with different views past the airlock and arm.
  const lit=frame('06:31')
  fields.update(lit)
  sky.update(lit)
  const [port,aft]=lab.weights
  for(const [i,pane] of lab.weights.entries()){
    assert.ok(sky.weights[i].y>.1)
    assert.ok(pane.y>1.5*sky.weights[i].y&&pane.x>pane.z)
  }
  fields.update(orbit.frame(Date.parse('2026-12-19T05:32:48Z')))
  assert.ok(aft.y>1.25*port.y&&port.x>port.z)
  lids.all(0,true)
  fields.update(lit)
  assert.ok(dome.weights.every(v=>v.lengthSq()===0))
  const shade=orbit.frame(Date.parse('2027-02-14T06:36:48Z'))
  fields.update(shade)
  sky.update(shade)
  assert.ok(port.y>0&&port.y<.3*sky.weights[0].y)
  fields.update(night)
  assert.ok(lab.weights.every(v=>v.lengthSq()===0))
  t.mock.method(globalThis,'fetch',async()=>new Response(asset.subarray(0,32)))
  const offline=new WindowFields()
  await offline.prepare()
  const fallback=offline.register('kibo')
  offline.update(shade)
  assert.deepEqual(fallback.weights,sky.weights)
})

test('a moving lid changes which parts of a paused Earth light each Cupola pane',()=>{
  const field=windowTransfers(inflateSync(readFileSync('public/interior/light/exterior.bin')))
  const dome=new Daylight('cupola',true,field.get('cupola'))
  const shutters=new Shutters()
  const map={when:day.when,epoch:day.epoch,side:64,pixels:new Uint8Array(4*64*64).fill(98)}
  const measure=()=>{
    dome.update(day,shutters,map,1)
    return dome.weights.map(c=>c.y)
  }
  const open=measure()
  shutters.set(6,0,true)
  const covered=measure()
  assert.equal(covered[6],0)
  // The large lid clears the view through windows 3 and 4 as it closes.
  for(const i of [2,3])assert.ok(covered[i]>open[i]*1.06)
  for(const i of [0,1,4,5])near(covered[i],open[i])
  shutters.all(.2,true)
  const early=measure()
  assert.ok(early[0]>.4*open[0]&&early[0]<.55*open[0])
  shutters.all(0,true)
  assert.ok(measure().every(x=>x===0))
  shutters.all(1,true)
  assert.deepEqual(measure(),open)
})

test('each bore measures its own part of the reflected Earth and rejects stale readings',()=>{
  const fields=new WindowFields(),shutters=fields.shutters=new Shutters()
  const {weights}=fields.register('cupola')
  fields.update(day,undefined,100)
  const baseline=weights.map(v=>v.clone())
  const side=64,pixels=new Uint8Array(4*side*side)
  for(let p=0;p<side*side;p++){
    pixels[4*p+(p<side*side/2?0:2)]=144
    pixels[p*4+3]=255
  }
  fields.planet={when:day.when,epoch:day.epoch,side,pixels}
  fields.update(day,undefined,120)
  assert.deepEqual(weights,baseline)
  fields.update(day,undefined,660)
  assert.ok(weights[0].x>weights[0].z*2)
  assert.ok(weights[3].x*2<weights[3].z)
  const lit=weights.map(v=>v.clone())
  shutters.set(0,0,true)
  fields.update(day,undefined,680)
  assert.equal(weights[0].lengthSq(),0)
  assert.deepEqual(weights.slice(1),lit.slice(1))
  shutters.all(1,true)
  fields.update({...day,when:day.when+11000},undefined,700)
  assert.ok(weights[3].x>lit[3].x&&weights[3].x<baseline[3].x)
  fields.update({...day,when:day.when+20000},undefined,760)
  assert.deepEqual(weights,baseline)
  fields.update({...day,epoch:day.epoch+1},undefined,1400)
  assert.deepEqual(weights,baseline)
  fields.planet={...fields.planet,when:night.when}
  fields.update(night,undefined,1900)
  fields.update(night,undefined,2600)
  assert.ok(weights.every(v=>v.lengthSq()===0))
})

// A ray projected from a light's center onto the actual depth-only mesh.
// Use a plain Mesh to bypass the intentional exclusion from picking.
function blocked(mask:SunMask,source:Vector3,point:Vector3){
  const mesh=new Mesh(mask.geometry,mask.material)
  mesh.position.copy(mask.position)
  mesh.quaternion.copy(mask.quaternion)
  mesh.updateMatrixWorld()
  mesh.geometry.computeBoundingSphere()
  const ray=new Raycaster(source,point.clone().sub(source).normalize())
  return ray.intersectObject(mesh,false).length>0
}

test('a moving occupant refreshes sunlight with the orbit paused and clears its last silhouette',()=>{
  const scene=new Scene(),room=modules.cupola
  const lamps=new CabinLighting(scene)
  const beam=scene.children.find((o):o is SpotLight=>o instanceof SpotLight)!
  const body=new Profile()
  const place=(p:Vector3)=>{
    body.begin(p,p)
    body.add(p,p,.083)
  }
  lamps.shutters(new Shutters())
  lamps.update(room.center,rise,100)
  assert.ok(beam.intensity>0)
  const draw=(t:number,person?:Profile)=>{
    beam.shadow.needsUpdate=false
    lamps.update(room.center,rise,t)
    if(person)lamps.occupant(person)
    return beam.shadow.needsUpdate
  }
  assert.equal(draw(151),false)
  place(room.world(-.004,-.676,-.039))
  assert.equal(draw(195,body),true)
  assert.equal(draw(211,body),true)
  assert.equal(draw(228),true)
  assert.equal(draw(246),false)
  place(room.world(2.73,2.33,-.96))
  assert.equal(draw(264,body),false)
  const lids=new Shutters()
  lids.all(0,true)
  lamps.shutters(lids)
  place(room.center)
  assert.equal(draw(283,body),false)
})

test('sun reaches the opposite Cupola wall but cannot bypass its barrel through the Node 3 connector',()=>{
  const scene=new Scene()
  const lamps=new CabinLighting(scene)
  const room=modules.cupola
  const mask=scene.children.find((o):o is SunMask=>o instanceof SunMask)!
  const beam=scene.children.find((o):o is SpotLight=>o instanceof SpotLight)!
  const lids=new Shutters()
  lamps.shutters(lids)
  lamps.update(room.center,rise,100)
  assert.ok(!blocked(mask,beam.position,room.world(-.004,-.676,-.039)))
  for(const p of [[-.058,-.644,-.791],[-.669,-.693,-1.41],[-.968,-1.187,-3.122]] as const){
    assert.ok(blocked(mask,beam.position,room.world(p[0],p[1],p[2])))
  }
  lids.all(0,true)
  lids.set(5,1,true)
  lamps.shutters(lids)
  lamps.update(room.center,rise,200)
  assert.ok(blocked(mask,beam.position,room.world(-.004,-.676,-.039)))
  assert.equal(mask.layers.test(beam.shadow.camera.layers),true)
  assert.equal(mask.layers.test(scene.layers),false)
})

test('moving a shutter changes the beam without retracing the station at a fixed sun angle',()=>{
  const scene=new Scene(),lamps=new CabinLighting(scene)
  const station=new WindowShadows(new Scene(),new Hull())
  lamps.project(station)
  const lids=new Shutters()
  const beam=scene.children.find((o):o is SpotLight=>o instanceof SpotLight)!
  const mask=scene.children.find((o):o is SunMask=>o instanceof SunMask)!
  const {center}=modules.cupola
  lamps.shutters(lids)
  lamps.update(center,rise,100)
  const count=station.revision,panes=mask.apertures.map(a=>a.pane)
  assert.ok(count>0&&panes.length>0)
  lids.all(0,true)
  lids.set(5,1,true)
  lamps.shutters(lids)
  lamps.update(center,rise,200)
  assert.deepEqual(mask.apertures.map(a=>a.pane),panes)
  assert.equal(station.revision,count)
  assert.ok(beam.shadow.needsUpdate)
  lids.all(1,true)
  lamps.shutters(lids)
  lamps.update(center,rise,300)
  assert.equal(station.revision,count)
  lamps.update(center,orbit.frame(rise.when+2000),400)
  assert.equal(station.revision,count+1)
  lamps.reduce()
  assert.equal(beam.map,null)
})

test('two equally open Cupola lids cast different shadows as seen from the Sun',async()=>{
  const bytes=readFileSync('public/models/cupola.glb')
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const {scene}=await loader.parseAsync(new Uint8Array(bytes).buffer,'')
  const station=new Group(),lids=new Shutters(),hull=new Hull(),meshes:Mesh[]=[]
  lids.install(station,scene,o=>{if(o instanceof Mesh)meshes.push(o)})
  station.updateMatrixWorld(true)
  await hull.prepare(meshes)
  const shade=new WindowShadows(station,hull)
  const lamps=new CabinLighting(new Scene())
  lamps.project(shade)
  const bounce=new CabinSun('cupola',async()=>new ResponseTable(7,5,32))
  bounce.update(rise)
  await Promise.resolve()
  const pose=(fraction:number)=>{
    lids.all(fraction,true)
    lamps.shutters(lids)
    lamps.update(modules.cupola.center,rise,100)
    bounce.update(rise,lids,shade)
    // Racks and occupants receive the same fraction, with no second
    // cosine attenuation after the moving geometry has been tested.
    for(const i of [1,2])near(bounce.apertureSamples[3*i+2],shade.transmission[i])
  }
  pose(1)
  const fixed=shade.revision
  near(shade.transmission[1],1)
  near(shade.transmission[2],1)
  pose(.4)
  // Independent area integration through both rims and the lid meshes.
  near(shade.transmission[1],.745,.035)
  near(shade.transmission[2],.453,.035)
  assert.equal(lamps.paneSun,shade.transmission)
  pose(.01)
  near(shade.transmission[1],0)
  near(shade.transmission[2],0)
  pose(1)
  assert.equal(shade.revision,fixed)
  near(shade.transmission[1],1)
  near(shade.transmission[2],1)
  bounce.release()
})

test('clear openings stay separated through both Kibo bores, the deck barrel and the flat of the airlock',()=>{
  const mask=new SunMask(),room=modules.kibo
  const a=windowsOf('kibo').map(p=>p.center.applyMatrix4(room.transform))
  const origin=a[0].clone().lerp(a[1],.5)
  const source=origin.clone().addScaledVector(room.axis,sunDistance)
  assert.equal(mask.align('kibo',origin,room.axis),2)
  for(const window of a)assert.equal(blocked(mask,source,window),false)
  assert.equal(blocked(mask,source,origin),true)
  const down=new Vector3(0,-1,0)
  mask.align('crewlock',questMouth,down)
  source.copy(questMouth).addScaledVector(down,sunDistance)
  for(const z of [-.46,.34,.46,.63]){
    assert.equal(blocked(mask,source,questMouth.clone().add(new Vector3(0,0,z))),z>.4064)
  }
  const deck=windowsOf('destiny')[0].center.applyMatrix4(modules.destiny.transform)
  assert.equal(mask.align('destiny',deck,down),1)
  assert.equal(mask.align('destiny',deck,new Vector3(.91,-.41,0).normalize()),0)
})

test('an illuminated patch stays fixed across the room and follows the sunlit Poisk port',()=>{
  const scene=new Scene(),lamps=new CabinLighting(scene)
  const station=new WindowShadows(new Scene(),new Hull())
  const beam=scene.children.find((o):o is SpotLight=>o instanceof SpotLight)!
  lamps.project(station)
  for(const id of ['kibo','poisk','nauka'] as const){
    const room=modules[id],panes=stationWindows(id)
    lamps.daylight.register(id)
    lamps.daylight.select(id,true)
    for(const {outward} of panes){
      const sky={...day,sun:outward}
      lamps.update(room.world(-.4,0,-room.length/2+.5),sky,100)
      const sun=beam.position.clone(),revision=station.revision,level=beam.intensity
      assert.equal(station.id,id)
      assert.ok(level>1)
      if(id==='poisk')assert.ok(beam.target.position.clone().sub(room.center).dot(outward)>1)
      if(id==='kibo'){
        const midpoint=panes[0].center.clone().lerp(panes[1].center,.5)
        near(beam.target.position.x,midpoint.x)
        near(beam.target.position.y,midpoint.y)
      }
      beam.shadow.needsUpdate=false
      lamps.update(room.world(.4,0,room.length/2-.5),sky,200)
      assert.ok(beam.position.equals(sun))
      near(beam.intensity,level)
      assert.equal(station.revision,revision)
      assert.equal(beam.shadow.needsUpdate,false)
    }
  }
})

test('a fully shaded window skips the direct shadow pass until the station clears it',async()=>{
  const scene=new Scene(),lamps=new CabinLighting(scene)
  const beam=scene.children.find((o):o is SpotLight=>o instanceof SpotLight)!
  const [a,b]=stationWindows('kibo')
  const sky={...day,sun:a.outward}
  const hardware={arrays:{shadowTravel:0},radiators:{angles:{P1:0,S1:0}},arm:{feet:new Vector3(),swivel:0}}
  const hull=new Hull(),station=new Scene(),shade=new WindowShadows(station,hull,hardware)
  const wing=new Mesh(new BoxGeometry(4,2,.08))
  wing.position.lerpVectors(a.center,b.center,.5).addScaledVector(a.outward,5)
  station.add(wing)
  await hull.prepare([wing])
  lamps.project(shade)
  lamps.daylight.register('kibo')
  lamps.daylight.select('kibo',true)
  beam.shadow.needsUpdate=false
  lamps.update(modules.kibo.center,sky,100)
  assert.deepEqual([...shade.transmission.slice(0,2)],[0,0])
  assert.equal(beam.intensity,0)
  assert.equal(beam.shadow.needsUpdate,false)
  const blocked=shade.revision
  wing.position.y+=10
  // Motion accumulates independently of the exterior renderer. The
  // same projection remains usable through small changes and fast ticks.
  hardware.arrays.shadowTravel=.0006
  lamps.update(modules.kibo.center,sky,160)
  assert.equal(shade.revision,blocked)
  hardware.arrays.shadowTravel+=.0006
  lamps.update(modules.kibo.center,sky,200)
  assert.deepEqual([...shade.transmission.slice(0,2)],[1,1])
  assert.ok(beam.intensity>0&&beam.shadow.needsUpdate)
  assert.equal(shade.revision,blocked+1)
  hardware.radiators.angles.S1=.02
  lamps.update(modules.kibo.center,sky,205)
  assert.equal(shade.revision,blocked+1)
  lamps.update(modules.kibo.center,sky,260)
  assert.equal(shade.revision,blocked+2)
  hardware.arm.feet.x+=.2
  lamps.update(modules.kibo.center,sky,340)
  assert.equal(shade.revision,blocked+3)
  beam.shadow.needsUpdate=false
  lamps.update(modules.kibo.center,sky,510)
  assert.equal(shade.revision,blocked+3)
  assert.equal(beam.shadow.needsUpdate,false)
})

test('the station casts a penumbra through one Kibo port without shading the other',async()=>{
  const scene=new Scene(),hull=new Hull(),mask=new SunMask(),beam=new SpotLight()
  const [a,b]=stationWindows('kibo')
  const center=a.center.clone().lerp(b.center,.5)
  const direction=a.outward
  const sun={direction,color:new Color(),mean:1,radiusX:.00465,radiusY:.00465}
  const blade=new Mesh(new BoxGeometry(.8,.8,.002))
  scene.add(blade)
  await hull.prepare([blade])
  const map=new WindowShadows(scene,hull)
  beam.angle=Math.atan(2.825/sunDistance)
  beam.position.copy(center).addScaledVector(direction,sunDistance)
  beam.target.position.copy(center)
  beam.updateMatrixWorld()
  beam.target.updateMatrixWorld()
  mask.align('kibo',center,direction)
  const cast=(distance:number,shift=0)=>{
    blade.position.copy(a.center).addScaledVector(direction,distance).addScaledVector(a.up,shift)
    map.update('kibo',mask,beam,sun)
    beam.shadow.updateMatrices(beam)
    near(map.transmission[1],1)
    return map.transmission[0]
  }
  const sample=(height:number)=>{
    const p=a.center.clone().addScaledVector(a.up,height).applyMatrix4(beam.shadow.matrix)
    const {width,data}=map.map.image
    assert.ok(data)
    return data[4*(Math.floor(p.x*width)+Math.floor(p.y*width)*width)]/255
  }
  // Clear the pressure shell, but include hardware just beyond the glass.
  near(cast(-.1),1)
  near(cast(.001),1)
  near(cast(.012),0)
  near(cast(.22),0)
  near(cast(3),0)
  const partial=cast(16,.4)
  assert.ok(partial>.42&&partial<.58)
  near(sample(.162),0)
  near(sample(-.162),1)
  assert.ok(sample(0)>0&&sample(0)<1)
  blade.userData.shutterCover=true
  near(cast(3),1) // the higher resolution shadow pass already includes the lids
  blade.userData.shutterCover=false
  near(cast(3),0)
  map.update('crewlock',mask,beam,sun)
  assert.equal(map.id,undefined)
  near(sample(0),1)
})

test('the sunlight table decodes pane, direction and receiver axes and interpolates linear energy',()=>{
  const panes=2,stride=8,width=16*panes*stride,height=2*stride
  const table=ResponseTable.decode(panes,width,height,(y,rows)=>{
    const data=new Uint8ClampedArray(width*rows*4)
    for(let j=0;j<rows;j++)for(let x=0;x<width;x++){
      const pane=Math.floor(x/stride)%panes
      const group=16*Math.floor(y/stride)+Math.floor(x/(panes*stride))
      data[(j*width+x)*4]=pane?group+j*20:255*((x%stride===2)?1:0)
    }
    return data
  })
  assert.equal(table.count,32)
  assert.equal(table.size,5)
  const result=new Float32Array(table.count)
  table.accumulate(result,0,-.75,.23,.74)
  for(const x of result)near(x,.37)
  table.accumulate(result,1,1,1,1)
  for(let i=0;i<result.length;i++)near(result[i],.37+((i+80)/255)**2)
  assert.throws(()=>ResponseTable.decode(2,511,98,()=>new Uint8ClampedArray()))
})

test('the hull shades solar bounce on racks and occupants even with the orbit paused',async()=>{
  const table=new ResponseTable(7,5,32)
  table.values.fill(255)
  const sun=new CabinSun('cupola',async()=>table)
  const blockers=new WindowShadows(new Scene(),new Hull())
  blockers.id='cupola'
  sun.update(rise)
  await Promise.resolve()
  sun.update(rise,undefined,blockers)
  const energy=()=>(sun.sampler.value as DataTexture).image.data![0]
  const full=energy()
  const visible=sun.apertureSamples.slice()
  assert.ok(full>0)
  blockers.transmission.fill(.25)
  blockers.revision++
  sun.update(rise,undefined,blockers)
  near(energy(),full*.25)
  for(let i=2;i<visible.length;i+=3)near(sun.apertureSamples[i],visible[i]*.25)
  blockers.id='poisk'
  sun.update(rise,undefined,blockers)
  near(energy(),full)
  sun.release()
})

test('leaving during download and returning never restores an old receiver map',async()=>{
  const pending:((table:ResponseTable)=>void)[]=[]
  const sun=new CabinSun('cupola',()=>new Promise(done=>pending.push(done)))
  const empty=sun.sampler.value
  sun.update(rise)
  sun.release()
  sun.update(rise)
  assert.equal(pending.length,2)
  const first=new ResponseTable(7,5,32)
  first.values.fill(255)
  pending[0](first)
  await Promise.resolve()
  assert.equal(sun.sampler.value,empty)
  sun.update(rise)
  assert.equal(pending.length,2)
  const second=new ResponseTable(7,5,64)
  second.values.fill(128)
  pending[1](second)
  await Promise.resolve()
  const active=sun.sampler.value
  assert.notEqual(active,empty)
  assert.equal(sun.rows.value,2)
  const shutters=new Shutters()
  sun.update(rise,shutters)
  assert.ok(active instanceof DataTexture)
  const data=active.image.data as unknown as Float32Array
  assert.ok(data[0]>0)
  sun.update(night,shutters)
  assert.equal(sun.gain.g,0)
  shutters.all(0,true)
  sun.update(rise,shutters)
  assert.ok(data.every(v=>v===0))
  let disposed=0
  active.addEventListener('dispose',()=>disposed++)
  sun.release()
  sun.release()
  assert.equal(disposed,1)
  assert.equal(sun.sampler.value,empty)
})

test('exposure relaxes in real time with a stationary orbit and rapidly responds to a sunlit window',()=>{
  const fields=new WindowFields()
  fields.portable=true
  const shutters=fields.shutters=new Shutters()
  const pos=modules.cupola.center
  const response=new CabinResponse()
  fields.register('cupola')
  fields.update(day)
  response.update(pos,fields,0,0,true)
  const light=response.shadows.value
  shutters.all(0,true)
  fields.update(day)
  for(let step=0;step<30;step++)response.update(pos,fields,0,1000/60,false)
  const part=response.shadows.value
  assert.ok(part>light)
  response.update(pos,fields,0,500,false)
  const dark=response.shadows.value
  assert.ok(dark>part)
  const same=new CabinResponse()
  same.shadows.value=light
  same.update(pos,fields,0,1000,false)
  near(same.shadows.value,dark)
  shutters.all(1,true)
  fields.update(day)
  response.update(pos,fields,0,500,false)
  assert.ok(response.shadows.value<part)
  assert.ok(response.shadows.value>light)
})

test('only the open pane facing the observer drives adaptation to the bright view',()=>{
  const fields=new WindowFields()
  fields.portable=true
  const shutters=fields.shutters=new Shutters()
  fields.register('cupola')
  const camera=new PerspectiveCamera(),response=new CabinResponse()
  camera.position.copy(modules.cupola.center)
  const read=(i:number,elapsed=0)=>{
    camera.lookAt(fields.openings[i].at)
    camera.updateMatrixWorld()
    response.update(camera.position,fields,0,elapsed,!elapsed,.21,camera)
    return response.shadows.value
  }
  shutters.all(0,true)
  fields.update(day)
  near(read(0),read(3))
  for(const i of [0,3]){
    shutters.all(0,true)
    shutters.set(i,1,true)
    fields.update(day)
    const opposite=3-i
    const facing=read(i)
    const turning=read(opposite,80)
    const away=read(opposite)
    assert.ok(facing<turning&&turning<away)
    assert.ok(away-facing>.1)
    near(response.exposure,.78)
    fields.update(night)
    near(read(i),read(opposite))
  }
})

test('the four dome consoles preserve their own light colors and larger rooms share a bounded array',()=>{
  const fields=new WindowFields(),pos=modules.cupola.center
  const screens=new ScreenField('cupola',[0,2,1,3].map(channel=>({
    width:.32,height:.2,at:[0,0,0],normal:[0,0,1],up:[0,1,0],channel,
  })))
  screens.adjust(16,1,.35,0,true)
  const old=screens.values.map(v=>v.clone())
  screens.sources[3].preset(1)
  screens.sources[3].target.set(.58,.02,.03)
  screens.adjust(100,1,.35,0,false)
  for(let i=0;i<3;i++)assert.ok(old[i].equals(screens.values[i]))
  assert.ok(screens.values[3].x>screens.values[3].y*3)
  assert.equal(screens.values.length,4)
  assert.equal(screens.sparse,false)
  fields.portable=true
  fields.register('cupola')
  fields.update(day)
  screens.adjust(16,1,.35,fields.brightness('cupola'),true)
  assert.ok(screens.values[0].length()<old[0].length())
  const large=new ScreenField('kibo',Array.from({length:12},()=>({
    channel:1,normal:[0,0,1],up:[0,1,0],width:.24,height:.19,at:pos.toArray(),
  })))
  assert.equal(large.sparse,true)
  assert.equal(large.values.length,16)
  assert.ok(large.values.slice(12).every(v=>v.length()===0))
})

test('a camera behind the viewer loses its old daylight during eclipse',()=>{
  const camera=new ScreenLight(2)
  const feed=new Vector3(.183,.214,.242)
  camera.measure(2,feed,day)
  camera.adjust(2000,1,day)
  assert.ok(camera.emitted.distanceTo(feed)<1.e-6)
  camera.adjust(2000,1,night)
  assert.ok(camera.emitted.length()<feed.length()*.14)
  // A paused clock retains the metered image. Returning to its lighting
  // restores the reading even before a fresh frame arrives.
  camera.adjust(2000,1,day)
  assert.ok(camera.emitted.distanceTo(feed)<1.e-6)
  camera.preset(1)
  const chart=camera.target.clone()
  camera.measure(2,feed,day)
  camera.adjust(2000,1,night)
  assert.ok(camera.emitted.distanceTo(chart)<1.e-6)
})

test('dimming a bank of screens in darkness keeps their combined illumination bounded',()=>{
  const field=new ScreenField('cupola',Array.from({length:3},(_,monitor)=>({
    monitor,channel:2,at:[0,0,0],width:.229,height:.162,normal:[0,0,1],up:[0,1,0],
  })))
  function energy(){
    return field.values.reduce((s,v)=>s+v.y,0)
  }
  field.adjust(1000,0,1,0,true,day)
  const before=energy()
  field.adjust(1000,1,.349,0,true,day)
  assert.ok(energy()<before*2.7)
  field.adjust(1000,1,.349,0,true,night)
  assert.ok(energy()<before*.65)
})

