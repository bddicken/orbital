import assert from 'node:assert/strict'
import {test} from 'node:test'
import {DataTexture,Mesh,Raycaster,Scene,SpotLight,Vector3} from 'three'
import {Orbit} from '../src/orbit'
import {Shutters} from '../src/station/cupola'
import {Daylight,WindowFields} from '../src/station/daylight'
import {modules,poiskPorts} from '../src/station/layout'
import {exposedGlass,poiskGlass,poiskShade} from '../src/station/poisk'
import {CabinLighting} from '../src/station/lighting'
import {questMouth} from '../src/station/quest'
import {windowsOf} from '../src/station/window-layout'
import {CabinResponse} from '../src/render/cabin-response'
import {CabinSun,ResponseTable} from '../src/render/cabin-sun'
import {Profile} from '../src/flight/profile'
import {sunDistance,SunMask} from '../src/render/sun-mask'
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
  }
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

