import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {Group,MeshBasicMaterial,PerspectiveCamera,Scene,Texture,Vector3} from 'three'
import {CabinFittings,expectFittings,fitted,swiftLink} from '../src/station/fittings'
import {modules,type RoomId} from '../src/station/layout'
import {Interior} from '../src/station/interior'
import {Hull} from '../src/flight/collision'
import {cabinAssets} from './cabin-assets'

const detail=new URL('../public/interior/detail/',import.meta.url)

// Serve the packaged files to the loader and count the requests for
// models. Each also asks for the reduced triangle lists baked beside it.
function served(){
  const previous=globalThis.fetch,requests:string[]=[]
  globalThis.fetch=(async(input:string)=>{
    const name=new URL(input,detail).pathname.split('/').pop()!
    if(name.endsWith('.glb'))requests.push(name)
    const bytes=await readFile(new URL(name,detail))
    return new Response(new Uint8Array(bytes))
  }) as typeof fetch
  return {requests,restore(){globalThis.fetch=previous}}
}
function station(limited=false,canLoad?:()=>boolean){
  const scene=new Scene(),material=new MeshBasicMaterial()
  const fittings=new CabinFittings(()=>material,limited,undefined,undefined,undefined,canLoad)
  const rooms=new Map<RoomId,Group>()
  const mount=(id:RoomId,visible=true)=>{
    const group=new Group()
    group.visible=visible
    group.position.copy(modules[id].center)
    group.quaternion.copy(modules[id].rotation)
    scene.add(group)
    group.updateWorldMatrix(true,true)
    rooms.set(id,group)
    fittings.register(id,group)
    return group
  }
  return {fittings,mount,rooms}
}
const settle=async(fittings:CabinFittings)=>{
  for(let i=0;i<400&&fittings.active;i++)await new Promise(resolve=>setTimeout(resolve,5))
}
const bays=(group:Group)=>group.children[0]?.children??[]

test('every room listed as fitted has a file, and every file is listed',async()=>{
  const files=(await readdir(detail)).filter(name=>name.endsWith('.glb')).map(name=>name.slice(0,-4)).sort()
  assert.deepEqual([...fitted].sort(),files)
})

test('an arrival waits for the fittings, downloaded once beside the room',async()=>{
  const files=served()
  try{
    // The room is asked for before it exists, on the way in.
    expectFittings('unity')
    const {fittings,mount}=station()
    const unity=mount('unity')
    assert.equal(fittings.furnished('unity'),false)
    await fittings.require('unity','auto',1000)
    assert.deepEqual(files.requests,['unity.glb'])
    assert.equal(fittings.loaded,1)
    assert.ok(fittings.furnished('unity'))
    // Drawn whole on the first frame, wherever in the room the eye is.
    assert.ok(bays(unity).length>3)
    for(const at of [modules.unity.center,modules.unity.world(0,0,2.4),modules.unity.world(0,0,-2.4)]){
      fittings.update('unity',at,1016,'auto')
      assert.ok(unity.children[0].visible)
      assert.ok(bays(unity).every(bay=>bay.visible))
    }
    // Asking again neither downloads nor waits.
    await fittings.require('unity','auto',1100)
    assert.deepEqual(files.requests,['unity.glb'])
    // Low draws no fittings and waits for none.
    const low=station()
    low.mount('quest')
    await low.fittings.require('quest','fast',1000)
    assert.equal(low.fittings.loaded,0)
    assert.deepEqual(files.requests,['unity.glb'])
  }finally{files.restore()}
})

test('a slow direct arrival keeps its equipment while another visible room finishes assembling',async()=>{
  const files=served()
  try{
    const {fittings,mount}=station()
    const destiny=mount('destiny'),harmony=mount('harmony')
    // Assembly and uploads for a neighbour can advance the streaming
    // clock beyond the lifetime of a speculative request.
    const arrival=fittings.require('destiny','auto',1000)
    const neighbour=fittings.require('harmony','auto',14000)
    await Promise.all([arrival,neighbour])
    assert.ok(bays(destiny).length&&bays(harmony).length)
    assert.equal(fittings.loaded,2)
  }finally{files.restore()}
})

test('releasing an incoming room still discards its pending fittings',async()=>{
  const files=served()
  try{
    const {fittings,mount}=station()
    const room=mount('quest')
    const pending=fittings.require('quest','auto',1000)
    fittings.release('quest')
    await pending
    assert.equal(bays(room).length,0)
    assert.equal(fittings.loaded,0)
    assert.equal(fittings.bytes,0)
    await fittings.require('quest','auto',1500)
    assert.ok(bays(room).length)
    assert.equal(fittings.loaded,1)
  }finally{files.restore()}
})

test('switching to Low stops downloads while the previous picture is still on screen',async()=>{
  const files=served()
  try{
    let enabled=true
    const {fittings,mount}=station(false,()=>enabled)
    const unity=mount('unity')
    await fittings.require('unity','ultra',1000)
    enabled=false
    fittings.expect('quest')
    mount('quest')
    assert.equal(fittings.awaited('quest'),false)
    await fittings.require('quest','ultra',1100)
    fittings.update('unity',modules.unity.center,1120,'ultra')
    await settle(fittings)
    assert.ok(unity.children[0]?.visible)
    assert.deepEqual(files.requests,['unity.glb'])
    fittings.update('quest',modules.quest.center,1200,'fast')
    assert.equal(fittings.loaded,0)
    enabled=true
    await fittings.require('quest','auto',1300)
    assert.deepEqual(files.requests,['unity.glb','quest.glb'])
    assert.ok(fittings.furnished('quest'))
  }finally{files.restore()}
})

test('the room beyond an open hatch is furnished before it comes into view',async()=>{
  const next=modules.unity.openings.map(h=>h.destination.id).find(id=>id==='quest')
  assert.equal(next,'quest')
  const far=[...fitted].find(id=>id!=='unity'&&!modules.unity.openings.some(h=>h.destination.id===id))!
  const files=served()
  try{
    const {fittings,mount}=station()
    mount('unity')
    const quest=mount('quest',false)
    mount(far,false)
    const eye=new Vector3().copy(modules.unity.center)
    // While the view moves, only what it shows is prepared.
    for(let i=0;i<6;i++){
      fittings.update('unity',eye,900+i*16,'auto',false)
      await settle(fittings)
    }
    assert.deepEqual(files.requests,['unity.glb'])
    assert.equal(quest.children.length,0)
    for(let i=0;i<6;i++){
      fittings.update('unity',eye,1000+i*16,'auto')
      await settle(fittings)
    }
    // The room in view first, then its neighbour. Never one out of sight
    // that no hatch of this room leads to.
    assert.deepEqual(files.requests,['unity.glb','quest.glb'])
    assert.equal(quest.children.length,1)
    // A phone keeps to what it can see.
    const phone=station(true)
    phone.mount('unity')
    phone.mount('quest',false)
    for(let i=0;i<6;i++){
      phone.fittings.update('unity',eye,1000+i*16,'auto')
      await settle(phone.fittings)
    }
    assert.deepEqual(files.requests,['unity.glb','quest.glb','unity.glb'])
  }finally{files.restore()}
})

test('the room beyond a hatch changes once, from its shell to the furnished cabin',async()=>{
  const rooms=cabinAssets(new URL('../public/interior/',import.meta.url))
  const files=served()
  try{
    const inside=new Interior(new Texture(),rooms.room)
    inside.configure(new Texture())
    inside.installDistant(await rooms.distant())
    await inside.indexCabin('unity',new Hull())
    await inside.indexCabin('quest',new Hull())
    const fittings=inside.fittings!
    const camera=new PerspectiveCamera()
    camera.position.copy(modules.unity.center)
    camera.updateMatrixWorld()
    const both=new Set<RoomId>(['unity','quest'])
    const shown=(id:RoomId)=>[inside.cabins.get(id)!.visible,inside.scene.getObjectByName(id+' distant')!.visible]
    const frame=(now:number)=>{
      inside.visibleFrom(modules.unity,camera)
      inside.showCabins(both)
      fittings.update('unity',camera.position,now,'auto')
    }
    // The room the visitor is in is never held back. Its neighbour keeps
    // the distant shell while its racks are on their way.
    fittings.setQuality('auto')
    inside.showCabins(both)
    assert.deepEqual(shown('quest'),[false,true])
    frame(1000)
    inside.showCabins(both)
    assert.deepEqual(shown('unity'),[true,false])
    assert.deepEqual(shown('quest'),[false,true])
    for(let i=1;i<8;i++){
      await settle(fittings)
      frame(1000+16*i)
    }
    assert.deepEqual(files.requests,['unity.glb','quest.glb'])
    assert.equal(fittings.loaded,2)
    assert.deepEqual(shown('quest'),[true,false])
    assert.ok(inside.cabins.get('quest')!.children.some(child=>child.children.some(bay=>/^Rack/.test(bay.name))))
    // Low draws no fittings, and waits for none.
    const low=new Interior(new Texture(),rooms.room)
    low.configure(new Texture())
    low.installDistant(await rooms.distant())
    await low.indexCabin('unity',new Hull())
    await low.indexCabin('quest',new Hull())
    low.visibleFrom(modules.unity,camera)
    low.fittings!.update('unity',camera.position,1000,'fast')
    low.showCabins(both)
    assert.ok(low.cabins.get('quest')!.visible)
    assert.ok(!low.scene.getObjectByName('quest distant')!.visible)
    // Upgrading the graphics or resuming downloads while its fittings
    // are still pending must not put the low-detail shell back in view.
    low.fittings!.update('unity',camera.position,1016,'auto')
    assert.equal(low.fittings!.awaited('quest'),true)
    low.showCabins(both)
    const stillVisible=low.cabins.get('quest')!.visible
    await settle(low.fittings!)
    assert.ok(stillVisible)
    assert.ok(!low.scene.getObjectByName('quest distant')!.visible)
  }finally{files.restore()}
})

test('only a fast connection fetches the fittings beside their room',()=>{
  const file=(megabytes:number,seconds:number,from=100)=>(
    {encodedBodySize:megabytes*1048576,responseStart:from,responseEnd:from+seconds*1000})
  // Nothing large has arrived yet, or everything came from the cache.
  assert.ok(swiftLink([]))
  assert.ok(swiftLink([file(.2,3)]))
  assert.ok(swiftLink([file(12,.01),file(6,.004)]))
  // Twenty-five megabits a second: the room first.
  assert.ok(!swiftLink([file(12,3.9),file(20,6.4),file(6.8,2.2)]))
  // A hundred, and the two together cost a fraction of a second.
  assert.ok(swiftLink([file(12,.96),file(20,1.6),file(6.8,.55)]))
  // The latest files decide, not a slow start half an hour ago.
  assert.ok(swiftLink([...Array.from({length:6},()=>file(8,4)),...Array.from({length:7},()=>file(8,.4))]))
  // A response with no body time, such as one still arriving, is not a measurement.
  assert.ok(swiftLink([{encodedBodySize:9e6,responseStart:50,responseEnd:0}]))
})
