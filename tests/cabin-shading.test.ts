import assert from 'node:assert/strict'
import {test} from 'node:test'
import {
  BufferGeometry,Color,Float32BufferAttribute,InterleavedBuffer,InterleavedBufferAttribute,Mesh,
  RectAreaLight,RedFormat,RGFormat,Scene,Texture,Uint8BufferAttribute,Vector3,
} from 'three'
import {CabinPanels,panel,panelBands,panelPixels} from '../src/render/cabin-panels'
import {CabinLightmaps,type LightTexture} from '../src/render/cabin-lightmaps'
import {modules} from '../src/station/layout'
import {lightCompartment,openingLight} from '../src/station/compartment-light'
import {serviceBacking} from '../src/station/service-window'

test('the extended highlight uses the actual diffuser plane including in a rotated module',async()=>{
  const lights=new CabinPanels(),scene=new Scene()
  const room=modules.kibo,at=room.world(.2,.971,.1)
  // Local X cross local Z points down, into the cabin.
  const source=panel(at,room,[.05,0,0],[0,0,.275],1.57,[1,.94,.87])
  const down=new Vector3(0,-1,0).applyQuaternion(room.rotation)
  assert.ok(source.normal.distanceTo(down)<1e-7)
  lights.add(source)
  await lights.initialize(scene)
  lights.update(at.clone().add(down),new Color(1,1,1),1)
  const strip=scene.children.find(l=>l instanceof RectAreaLight&&l.intensity>0) as RectAreaLight
  assert.ok(strip)
  assert.ok(new Vector3(0,0,-1).applyQuaternion(strip.quaternion).distanceTo(down)<1e-7)
  assert.ok(strip.position.distanceTo(at)<1e-7)
  assert.ok(Math.abs(strip.width-.1)<1e-7&&Math.abs(strip.height-.55)<1e-7)
  const output=strip.intensity
  lights.update(at.clone().add(down),new Color(1,1,1),.5)
  assert.ok(Math.abs(strip.intensity-output*.5)<1e-7)
  // A glancing pass beside the bezel should fade, even if no other
  // panel is competing for its slot.
  const beside=at.clone().addScaledVector(room.across,.42)
  lights.update(beside.clone().addScaledVector(down,.095),new Color(1,1,1),1)
  assert.ok(strip.intensity>output*.25&&strip.intensity<output*.75)
  lights.update(beside,new Color(1,1,1),1)
  assert.ok(strip.intensity<1e-8)
  lights.update(at.clone().sub(down),new Color(1,1,1),1)
  assert.equal(strip.intensity,0)
  lights.enable(false)
  assert.ok(scene.children.every(l=>!l.visible))
})

test('hardware uses its own room lights regardless of eye position, with independent live displays',async()=>{
  const lights=new CabinPanels(),room=modules.kibo
  const eye=room.world(0,0,-3.5),far=room.world(.45,1,3.6)
  const lamp=panel(far,room,[.17,0,0],[0,0,.05],1.7,[1,.9,.85])
  const display=panel(room.world(1,0,3.5),room,[0,0,.159],[0,.11,0],.07,[1,1,1])
  display.display=new Vector3(.4,.5,.6)
  lights.add(display)
  const {uPanelFrame:frame,uPanelBands:bands}=lights.field(room).uniforms
  lights.add(lamp)
  lights.add(panel(modules.destiny.center,modules.destiny,[0,0,.16],[0,.11,0],5,[1,1,1]))
  await lights.initialize(new Scene())
  const white=new Color(1,1,1)
  lights.update(eye,white,1)
  const data=frame.value
  const axis=(i:number)=>new Vector3().fromArray(data,i)
  assert.ok(axis(0).distanceTo(far)<1.e-6)
  assert.ok(axis(4).cross(axis(8)).normalize().dot(lamp.normal)<-.9999)
  assert.ok(Math.abs(data[3]-lamp.intensity)<1.e-5)
  assert.ok(Math.abs(data[7]-lamp.intensity*.9)<1.e-5)
  assert.ok(Math.abs(data[15]-display.intensity*.4)<1.e-5)
  assert.equal(Math.max(...bands.value),2)
  const same=data.slice()
  lights.update(far,white,1)
  assert.deepEqual(data,same)
  display.display.set(.8,.12,.2)
  lights.update(far,white,0)
  assert.deepEqual([data[3],data[7],data[11]],[0,0,0])
  assert.ok(Math.abs(data[15]-display.intensity*.8)<1.e-5)
  assert.ok(Math.abs(data[19]-display.intensity*.12)<1.e-5)
})

test('neighbouring aisle bands share every emitter with nonzero weight at their boundary',()=>{
  const lights=new CabinPanels(),room=modules.destiny,field=lights.field(room)
  const positions=[.12,1.43,2.7,4.11,5.07,6.5,7.3]
  for(const z of positions.slice().reverse())for(const lcd of [true,false]){
    const p=panel(room.world(0,.92,z-room.length*.5),room,[0,0,.16],[.05,0,0],1,[1,1,1])
    if(lcd)p.display=new Vector3(.3,.3,.3)
    lights.add(p)
  }
  const {uPanelBands:{value:bands},uPanelAxis:{value:axis},uPanelRange:{value:range}}=field.uniforms
  const counts=[]
  for(const fine of [false,true,false]){
    lights.fine.enable(fine)
    field.update(new Color(1,1,1),1)
    let count=0
    for(let j=1;j<panelBands;j++){
      const z=room.length*j/panelBands
      const p=room.world(0,0,z-room.length*.5)
      assert.ok(Math.abs(p.dot(new Vector3(axis.x,axis.y,axis.z))+axis.w-z)<1.e-6)
      for(let i=0;i<positions.length;i++)for(const lcd of [false,true]){
        const reach2=lcd?range.y:range.x
        if((1+range.z)*(positions[i]-z)**2>=reach2)continue
        const index=i+(lcd?positions.length:0)
        count++
        for(const k of [j-1,j]){
          const first=k*4+(lcd?2:0)
          assert.ok(bands[first]<=index&&index<bands[first+1])
        }
      }
    }
    counts.push(count)
  }
  assert.ok(counts[1]>counts[0]&&counts[0]>0)
  assert.equal(counts[0],counts[2])
})

function build(slots=false){
  const g=new BufferGeometry()
  const channel=(name:string,value:number[],width=3)=>g.setAttribute(name,new Uint8BufferAttribute(value,width,true))
  channel('_irradiance',[10,10,10,18,18,18])
  if(slots)channel('color_1',[60,72,56,1,24,32,29,2],4)
  else channel('color_1',[60,72,56,24,32,29])
  channel('_powered',[236,209,173,0,0,0])
  channel('_powered_1',[12,28,56,0,0,0])
  return new Mesh(g)
}

test('a moving lamp carrier restores both solved fields after reversal',()=>{
  const mesh=build(),update=openingLight(mesh)!
  const field=(key:string)=>[...mesh.geometry.getAttribute(key).array]
  const base=field('_irradiance'),power=field('_powered')
  update(.5)
  assert.deepEqual(field('_irradiance'),[35,41,33,21,25,24])
  assert.deepEqual(field('_powered'),[124,119,115,0,0,0])
  update(1)
  assert.deepEqual(field('_powered'),[12,28,56,0,0,0])
  update(.28)
  update(0)
  assert.deepEqual(field('_irradiance'),base)
  assert.deepEqual(field('_powered'),power)
  assert.ok(!mesh.geometry.hasAttribute('_powered_1'))
})

test('an illuminated bay can be retired without leaking callbacks or changing its neighbour',()=>{
  const mesh=build(true),bindings=new Map<number,(fraction:number)=>void>()
  const covers=[0,1].map(id=>({
    onLight(callback:(fraction:number)=>void){
      bindings.set(id,callback)
      return ()=>bindings.delete(id)
    },
  }))
  lightCompartment(mesh,covers)
  bindings.get(1)!(1)
  assert.deepEqual([...mesh.geometry.getAttribute('_irradiance').array],[10,10,10,24,32,29])
  assert.deepEqual([...mesh.geometry.getAttribute('_powered').array],[236,209,173,0,0,0])
  bindings.get(0)!(1)
  assert.deepEqual([...mesh.geometry.getAttribute('_powered').array],[12,28,56,0,0,0])
  mesh.geometry.dispose()
  assert.equal(bindings.size,0)
})

test('packed cabin lighting respects GLB offsets, padding, unassigned vertices and float fields',()=>{
  const mesh=build(true),g=mesh.geometry
  const interleaved=(values:number[])=>new InterleavedBufferAttribute(
    new InterleavedBuffer(new Uint8Array(values),6),4,1,true)
  g.setAttribute('_irradiance',interleaved([99,5,12,76,4,0,99,90,79,3,6,0]))
  g.setAttribute('color_1',interleaved([99,58,63,72,0,1,99,58,94,125,1,2]))
  g.setAttribute('_powered_1',new Float32BufferAttribute([0,0,0,.25,1,.5],3))
  let move!:(open:number)=>void
  lightCompartment(mesh,[{onLight(fn){move=fn;return ()=>{}}}])
  const field=()=>[...g.getAttribute('_irradiance').array]
  assert.deepEqual(field(),[5,12,76,255,90,79,3,255])
  move(1)
  assert.deepEqual(field(),[5,12,76,255,58,94,125,0])
  assert.deepEqual([...g.getAttribute('_powered').array],[236,209,173,64,255,128])
  move(0)
  assert.deepEqual(field(),[5,12,76,255,90,79,3,255])
})

test('Fast can clear a shadow early while the mapped surface still follows the hinge',()=>{
  const mesh=build(true),g=mesh.geometry
  g.setAttribute('_irradiance',new Uint8BufferAttribute([10,10,10,255,18,18,18,255],4,true))
  let move!:(t:number)=>void
  lightCompartment(mesh,[{backingLight:serviceBacking,onLight(fn){move=fn;return ()=>{}}}])
  const values=()=>[...g.getAttribute('_irradiance').array].slice(0,4)
  move(.5)
  assert.deepEqual(values(),[60,72,56,128])
  move(.2)
  assert.deepEqual(values(),[35,41,33,204])
  move(0)
  assert.deepEqual(values(),[10,10,10,255])
})

test('mapped panels and their fixed surrounds switch texture halves only for the right door',()=>{
  function make(fixed:boolean){
    const mesh=build(fixed)
    mesh.geometry.setAttribute('_irradiance',new Uint8BufferAttribute([10,10,10,255,18,18,18,255],4,true))
    return mesh
  }
  const door=make(false),wall=make(true)
  const weight=(m:Mesh)=>{
    const a=m.geometry.getAttribute('_irradiance')
    return [a.getW(0),a.getW(1)].map(v=>Math.round(v*255))
  }
  const move=openingLight(door)!
  const bindings=new Map<number,(t:number)=>void>()
  lightCompartment(wall,[0,1].map(id=>({
    onLight(callback:(t:number)=>void){
      bindings.set(id,callback)
      return ()=>bindings.delete(id)
    },
  })))
  const closed=[255,255]
  for(const m of [door,wall])assert.deepEqual(weight(m),closed)
  move(.5)
  bindings.get(1)!(.5)
  assert.deepEqual(weight(door),[128,128])
  assert.deepEqual(weight(wall),[255,128])
  move(1)
  bindings.get(1)!(1)
  bindings.get(0)!(.2)
  assert.deepEqual(weight(door),[0,0])
  assert.deepEqual(weight(wall),[204,0])
  move(0)
  for(const update of bindings.values())update(0)
  for(const m of [door,wall])assert.deepEqual(weight(m),closed)
})

const map=()=>{
  const t:LightTexture=new Texture<{width:number;height:number}>()
  t.image={width:192,height:128}
  return t
}
const next=()=>new Promise(resolve=>setImmediate(resolve))

test('lamp visibility streams once per room, with no stale textures after a crossing',async()=>{
  const lights=new CabinPanels(),room=modules.destiny,field=lights.field(room)
  const {uPanelDepth:depth,uPanelAtlas:atlas}=field.uniforms
  const image=()=>{
    const t=map()
    t.image={width:panelPixels*4,height:panelPixels*2}
    return t
  }
  assert.equal(field.prepare(async()=>image()),undefined)
  for(let i=0;i<6;i++)lights.add(panel(room.world(0,.91,i-3),room,[.08,0,0],[0,0,.21],1,[1,1,1]))
  const old=image(),current=image()
  let released=0
  for(const t of [old,current])t.addEventListener('dispose',()=>released++)
  let finish!:(tex:LightTexture)=>void
  const pending=field.prepare(()=>new Promise(resolve=>{finish=resolve}))
  assert.equal(field.prepare(),pending)
  lights.release(room.id)
  let file=''
  await field.prepare(async path=>{file=path;return current},true)
  assert.equal(file,'./interior/light/destiny.lamps.webp?rev=1&coverage=1')
  finish(old)
  await pending
  assert.equal(released,1)
  assert.equal(depth.value,current)
  assert.equal(current.generateMipmaps,false)
  assert.equal(current.format,RGFormat)
  assert.deepEqual(atlas.value.toArray(),[.5,1])
  lights.release(room.id)
  assert.equal(released,2)
  assert.equal(depth.value,null)
  assert.deepEqual(atlas.value.toArray(),[0,0])
  // Eviction while the decoded image is queued behind other uploads.
  const queued=image()
  queued.addEventListener('dispose',()=>released++)
  const staged=field.prepare(async()=>queued,true)
  await Promise.resolve()
  assert.equal(queued.generateMipmaps,false)
  lights.release(room.id)
  await staged
  assert.equal(released,3)
  assert.equal(depth.value,null)
  assert.deepEqual(atlas.value.toArray(),[0,0])
})

test('a lower lighting setting frees resident and pending lamp maps across rooms',async()=>{
  const lights=new CabinPanels()
  await lights.initialize(new Scene())
  const [here,next]=[modules.unity,modules.destiny].map(room=>{
    lights.add(panel(room.center,room,[.12,0,0],[0,0,.11],1,[1,1,1]))
    return lights.field(room)
  })
  let released=0
  const load=async()=>{
    const texture=map()
    texture.image={width:4*panelPixels,height:panelPixels}
    texture.addEventListener('dispose',()=>released++)
    return texture
  }
  await here.prepare(load,true)
  const pending=next.prepare(load)
  // The temporary light switches used by the shader warm-up keep the old picture.
  lights.enable(false)
  assert.ok(here.uniforms.uPanelDepth.value)
  lights.releaseMaps()
  await pending
  assert.equal(released,2)
  for(const field of [here,next]){
    assert.equal(field.uniforms.uPanelDepth.value,null)
    assert.deepEqual(field.uniforms.uPanelAtlas.value.toArray(),[0,0])
  }
  lights.enable(true)
  await here.prepare(load,true)
  assert.equal(here.uniforms.uPanelAtlas.value.y,1)
})

test('missing and incompatible lamp maps leave the diffuse visibility estimate intact',async()=>{
  const lights=new CabinPanels(),room=modules.unity,field=lights.field(room)
  lights.add(panel(room.center,room,[.12,0,0],[0,0,.11],1,[1,1,1]))
  const {uPanelDepth:depth,uPanelAtlas:atlas}=field.uniforms
  const outdated=map()
  let released=false
  outdated.addEventListener('dispose',()=>{released=true})
  await field.prepare(async()=>outdated)
  assert.equal(released,true)
  assert.equal(depth.value,null)
  lights.release(room.id)
  let loads=0
  const missing=async()=>{loads++;throw Error('offline')}
  await field.prepare(missing)
  await field.prepare(missing)
  field.update(new Color(),1)
  assert.equal(loads,1)
  assert.equal(depth.value,null)
  assert.deepEqual(atlas.value.toArray(),[0,0])
})

test('the cabin light atlas has a bounded LRU and releases texture memory on Fast',async()=>{
  const maps=new CabinLightmaps(2*32768,async()=>map())
  const kibo=maps.register('kibo'),unity=maps.register('unity'),harmony=maps.register('harmony')
  const now=performance.now()
  maps.update('kibo',now)
  await next()
  assert.equal(kibo.bytes,32768)
  assert.equal(kibo.sampler.value.format,RedFormat)
  maps.update('unity',now+20)
  await next()
  maps.update('kibo',now+500)
  assert.equal(kibo.size.value.z,1)
  maps.update('harmony',now+540)
  await next()
  assert.equal(unity.bytes,0)
  assert.equal(kibo.bytes,harmony.bytes)
  assert.ok(kibo.bytes>0)
  let disposed=0
  kibo.sampler.value.addEventListener('dispose',()=>disposed++)
  maps.update('harmony',now+889,false)
  assert.equal(disposed,1)
  assert.equal(kibo.bytes+harmony.bytes,0)
  assert.equal(kibo.size.value.z,0)
  maps.update('kibo',now+1420,true)
  await next()
  assert.equal(kibo.bytes,32768)
})

test('the map of a room about to be shown is waited for, beside the one still on screen',async()=>{
  // Room for one map, as with the large labs.
  const maps=new CabinLightmaps(32768,async()=>map())
  const destiny=maps.register('destiny'),harmony=maps.register('harmony')
  const now=performance.now()
  maps.update('destiny',now)
  await next()
  assert.equal(destiny.bytes,32768)
  maps.update('destiny',now+600)
  // The arrival is held for the next room's map. Both are resident
  // until the visitor has left, and the new one does not fade in.
  await maps.require('harmony',now+700)
  assert.equal(harmony.bytes,32768)
  assert.equal(destiny.bytes,32768)
  assert.equal(harmony.size.value.z,1)
  maps.update('destiny',now+720)
  assert.equal(destiny.bytes,32768)
  maps.update('harmony',now+740)
  assert.equal(harmony.size.value.z,1)
  assert.equal(destiny.bytes,0)
  // Nothing to wait for where the map is resident, was never made, or
  // the lighting that uses it is off.
  assert.equal(maps.require('harmony',now+800),undefined)
  assert.equal(maps.require('unity',now+800),undefined)
  assert.equal(maps.require('destiny',now+800,false),undefined)
  // A journey that was abandoned gives the second map back.
  await maps.require('destiny',now+900)
  assert.equal(destiny.bytes+harmony.bytes,2*32768)
  maps.update('harmony',now+11000)
  assert.equal(destiny.bytes,0)
  assert.equal(harmony.bytes,32768)
})

test('a late transfer cannot restore a map after leaving the room or lowering quality',async()=>{
  let finish!:(texture:LightTexture)=>void
  for(const leave of [false,true]){
    const maps=new CabinLightmaps(32768,()=>new Promise(resolve=>finish=resolve))
    const slot=maps.register('unity')
    const t=map()
    let disposed=0
    t.addEventListener('dispose',()=>disposed++)
    maps.update('unity',performance.now())
    if(leave)maps.release('unity')
    else maps.update('unity',performance.now(),false)
    finish(t)
    await next()
    assert.equal(disposed,1)
    assert.equal(slot.bytes,0)
  }
})

test('indicator maps share the room budget and lifetime and degrade independently',async()=>{
  let fail=false
  const main=map(),spots=map()
  const maps=new CabinLightmaps(160000,async()=>main,true,async(id,compact)=>{
    assert.equal(id,'kibo')
    assert.equal(compact,true)
    if(fail)throw Error('Offline')
    return spots
  })
  const room=maps.register('kibo',true)
  maps.update('kibo',performance.now())
  await next()
  assert.equal(room.sampler.value,main)
  assert.equal(room.indicators?.value,spots)
  assert.equal(room.bytes,32768+4*192*128)
  assert.equal(spots.flipY,false)
  assert.equal(spots.generateMipmaps,false)
  let disposed=0
  spots.addEventListener('dispose',()=>disposed++)
  maps.release('kibo')
  assert.equal(disposed,1)
  assert.notEqual(room.indicators?.value,spots)
  fail=true
  maps.update('kibo',performance.now())
  await next()
  assert.equal(room.sampler.value,main)
  assert.equal(room.bytes,32768)
})

test('indicator and overhead maps both release after a cancelled transfer',async()=>{
  let finish!:(texture:LightTexture)=>void
  const main=map(),spots=map()
  let released=0
  for(const t of [main,spots])t.addEventListener('dispose',()=>released++)
  const maps=new CabinLightmaps(160000,async()=>main,false,()=>new Promise(resolve=>finish=resolve))
  const room=maps.register('destiny',true)
  maps.update('destiny',performance.now())
  maps.release('destiny')
  finish(spots)
  await next()
  assert.equal(released,2)
  assert.equal(room.bytes,0)
})

test('a graphics reset retires old handles while keeping both decoded cabin maps',async()=>{
  const main=map(),indicators=map()
  let dropped=0
  for(const t of [main,indicators])t.addEventListener('dispose',()=>dropped++)
  const maps=new CabinLightmaps(160000,async()=>main,false,async()=>indicators)
  const slot=maps.register('kibo',true)
  maps.update('kibo',performance.now())
  await next()
  const bytes=slot.bytes
  maps.resetTextures()
  assert.equal(dropped,2)
  assert.equal(slot.sampler.value,main)
  assert.equal(slot.indicators?.value,indicators)
  assert.equal(slot.bytes,bytes)
})
