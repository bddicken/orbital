import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {Group,Matrix4,Mesh,PerspectiveCamera,ShaderMaterial,Texture,TextureLoader,Vector3} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {cabinAssets} from './cabin-assets'
import {stationOperators} from './crew-asset'
import {Hull} from '../src/flight/collision'
import {Interior} from '../src/station/interior'
import {cabins,modules,type Room,type RoomId} from '../src/station/layout'
import {exhibits,moduleText} from '../src/discovery/catalog'
import {eggs,festive} from '../src/discovery/eggs'
import {contains,exhibitAt,outline,vantage} from '../src/discovery/finder'
import {Sightlines} from '../src/station/sightlines'
import {Keepsakes} from '../src/discovery/keepsakes'
import {DiscoveryLog,eggTotal} from '../src/discovery/log'
import {opening,place,ranks} from '../src/discovery/chess'

const assets=cabinAssets(new URL('../public/interior/',import.meta.url))
const hulls=new Map<RoomId,Hull>()
async function hullOf(id:RoomId){
  const known=hulls.get(id)
  if(known)return known
  const model=await assets.room(id),room=modules[id],solids:Mesh[]=[]
  model.position.copy(room.center)
  model.quaternion.copy(room.rotation)
  model.updateMatrixWorld(true)
  model.traverse(o=>{
    if(o instanceof Mesh&&!['lamp','growLight','screen','print'].includes(o.material.name))solids.push(o)
  })
  const hull=new Hull()
  await hull.prepare(solids)
  hulls.set(id,hull)
  return hull
}

test('every entry has a unique id, a readable length and a source',()=>{
  const all=[...exhibits,...eggs]
  assert.ok(exhibits.length>=50)
  assert.equal(new Set(all.map(e=>e.id)).size,all.length)
  for(const {id,name,text,source} of all){
    const words=text.split(/\s+/).length
    assert.ok(words>=28&&words<=70,id+' has '+words+' words')
    assert.ok(name.split(' ').length<=2,name)
    assert.match(source[1],/^https?:\/\//,id)
    assert.match(text,/[.”]$/,id)
  }
  for(const {id} of cabins)assert.ok(moduleText[id].text.length>60,id)
})

test('each indoor exhibit can be seen from a clear place in its module',async()=>{
  const missing:string[]=[]
  for(const exhibit of exhibits)for(const zone of exhibit.zones??[]){
    assert.ok(zone.min.every((v,i)=>v<zone.max[i]),exhibit.id)
    const hull=await hullOf(zone.room)
    const view=vantage(exhibit,hull,zone)
    if(!view){missing.push(exhibit.id+' in '+zone.room);continue}
    const contact=hull.contact(view.eye,new Vector3(0,0,-1).applyQuaternion(view.attitude),5)!
    assert.equal(exhibitAt(modules[zone.room],contact.point)?.exhibit.id,exhibit.id)
    assert.ok(!hull.near(view.eye,.22),exhibit.id+' puts the visitor in a wall')
  }
  assert.deepEqual(missing,[])
})

test('visitors and props stay clear of the crew at work',async()=>{
  const interior=new Interior(new Texture()),geometry=new Group()
  for(const id of ['kibo','destiny','zvezda'] as const)geometry.add(...(await assets.room(id)).children)
  interior.install(geometry,new Texture())
  const jobs=await stationOperators(interior,true)
  assert.equal(jobs.length,3)
  for(const job of jobs){
    const {profile,site:{room}}=job,hull=await hullOf(room.id)
    for(const exhibit of exhibits)for(const zone of exhibit.zones??[]){
      if(zone.room!==room.id)continue
      job.update(0)
      const view=vantage(exhibit,hull,zone,profile)
      assert.ok(view,exhibit.id)
      for(let t=0;t<40;t+=2){
        job.update(t)
        assert.ok(profile.gap(view.eye)>.25,exhibit.id+' puts the visitor in a crewmate')
      }
    }
    for(const egg of eggs)for(const {room:id,at} of egg.spots)
      if(id===room.id)assert.ok(profile.gap(room.world(...at))>.5,egg.id)
  }
})

test('the smallest matching box wins and the outline sits on the rack',async()=>{
  const room=modules.destiny
  const atom=room.world(1.1,-.3,1.6),express=room.world(1.1,.6,1.6)
  assert.equal(exhibitAt(room,atom)?.exhibit.id,'cold-atom')
  assert.equal(exhibitAt(room,express)?.exhibit.id,'express')
  assert.equal(exhibitAt(room,room.world(0,0,0)),undefined)
  const zone=exhibits.find(e=>e.id==='glovebox')!.zones![0]
  const hull=await hullOf('destiny')
  const corners=outline(room,zone,[],hull).map(c=>room.local(c))
  for(const c of corners){
    // On the face of the rack, not at the edge of the reach of its gloves.
    assert.ok(c.x<-.75&&c.x>-1.35,String(c.x))
    assert.ok(contains(zone,c))
  }
})

test('Unity prepares the water once and keeps it off screen until its shader is ready',async t=>{
  const interior=new Interior(new Texture()),cabin=new Group()
  const props=new Keepsakes(interior,{} as never)
  const k=props.find('water-ball')!
  props.all.splice(0,props.all.length,k)
  interior.cabins.set('unity',cabin)
  const room=modules.unity
  let downloads=0,links=0,release!:()=>void
  const waiting=new Promise<void>(done=>{release=done})
  t.mock.method(TextureLoader.prototype,'loadAsync',async(path:string)=>{
    assert.equal(path,'./interior/light/water.webp?rev=1')
    downloads++
    const map=new Texture()
    map.image={width:1536,height:768}
    return map
  })
  interior.prepare=async(root,id,prop)=>{
    if(root===k.root&&id==='unity'&&prop)links++
    await waiting
  }
  const when=Date.now()
  props.prefetch('kibo',when)
  assert.equal(downloads,0)
  let prepared=false
  const arrival=props.prefetch('unity',when).then(()=>{prepared=true})
  const ready=props.load(k)
  await new Promise(done=>setTimeout(done,0))
  assert.equal(links,1)
  assert.equal(k.ready,false)
  assert.ok(!prepared)
  props.update(true,'unity',room.center,when,10)
  assert.equal(k.root.parent,null)
  release()
  await arrival
  assert.ok(prepared)
  await ready
  assert.ok(k.ready&&k.water)
  props.update(true,'unity',room.center,when,26)
  assert.equal(k.root.parent,cabin)
  const material=k.water.mesh.material
  assert.ok(material instanceof ShaderMaterial)
  const map=material.uniforms.uRoom.value
  assert.ok(map instanceof Texture&&!map.isRenderTargetTexture)
  k.water.poke(new Vector3(1,0,0))
  props.update(true,'unity',room.center,when,42)
  assert.ok(material.uniforms.uWave.value.length()>.05)
  props.update(true,'kibo',modules.kibo.center,when,58)
  props.update(true,'unity',room.center,when,74)
  assert.equal(material.uniforms.uRoom.value,map)
  assert.equal(k.root.children.length,1)
  assert.equal(downloads,1)
  assert.equal(links,1)
  k.water.dispose(k.root)
})

async function movingProp(room:Room,id:'gorilla'|'brick-station'){
  const hull=await hullOf(room.id)
  const cabin=new Group()
  cabin.position.copy(room.center)
  cabin.quaternion.copy(room.rotation)
  cabin.updateMatrixWorld()
  const props=new Keepsakes({cabins:new Map([[room.id,cabin]])} as unknown as Interior,{} as never,hulls)
  const k=props.find(id)!
  assert.equal(k.room,room.id)
  props.all.splice(0,props.all.length,k)
  const model=await assets.keepsake(k.egg.model)
  k.bounds.setFromObject(model)
  for(const node of [...model.children]){
    k.root.add(node)
    k.parts.set((node.userData.name??node.name).replaceAll('_',' '),node)
  }
  k.ready=true
  k.dress()
  const parts:Mesh[]=[]
  k.root.traverseVisible(o=>{
    if(!(o instanceof Mesh))return
    o.geometry.boundsTree=new MeshBVH(o.geometry,{indirect:true})
    parts.push(o)
  })
  assert.ok(parts.length>0)
  const local=new Matrix4()
  function check(i:number){
    for(const surface of hull.surfaces)for(const part of parts){
      local.multiplyMatrices(surface.inverse,part.matrixWorld)
      assert.ok(!surface.tree.intersectsGeometry(part.geometry,local),'clipped rack at step '+i)
    }
  }
  return {props,k,hull,check}
}

test('the suit can rise above the Leonardo cargo and settle back behind it',async()=>{
  const room=modules.leonardo
  const {props,k,hull,check}=await movingProp(room,'gorilla')
  const far=room.world(.03,.009,-1.697),near=room.world(.075,.044,1.489)
  for(let i=1;i<=130;i++){
    const eye=i<15||i>95?far:near
    props.update(true,room.id,eye,0,i*50)
    check(i)
    if(i===1||i===130)assert.ok(k.offset.y<-.15)
    if(i<50||i>95)continue
    assert.ok(k.offset.y>-.01)
    // Check both eyes, the nose and the chin against bags and lashings.
    for(const point of [[-.038,.024,.17],[.038,.024,.17],[0,-.019,.195],[0,-.086,.168]]){
      const ray=new Vector3().fromArray(point).applyMatrix4(k.root.matrixWorld).sub(eye)
      const limit=ray.length()
      assert.ok(!hull.contact(eye,ray.normalize(),limit),'mask hidden at step '+i)
    }
  }
})

test('a nudge and a spin keep the brick station clear of the overhead cargo',async()=>{
  const room=modules.logistics
  const {props,k,check}=await movingProp(room,'brick-station')
  k.state.rate=2.3
  const below=k.home.clone().add(new Vector3(0,-.13,0)).applyMatrix4(room.transform)
  let travel=0
  for(let i=1;i<=120;i++){
    props.update(true,room.id,below,0,i*50)
    travel=Math.max(travel,k.offset.y)
    check(i)
  }
  assert.ok(travel>.14&&travel<.31,'the model must actually drift and contact the load')
  for(let i=121;i<=360;i++)props.update(true,room.id,room.center,0,i*50)
  assert.ok(k.offset.length()<.003,'returns to its berth after a nudge')
})

test('floating objects behind the wall beside an open hatch do not animate the current room',()=>{
  const room=modules.kibo,next=modules.logistics,cabin=new Group()
  cabin.position.copy(next.center)
  cabin.quaternion.copy(next.rotation)
  const sightlines=new Sightlines()
  const props=new Keepsakes({sightlines,cabins:new Map([[next.id,cabin]])} as unknown as Interior,{} as never)
  const model=props.find('brick-station')!
  model.ready=true
  model.bounds.min.setScalar(-.08)
  model.bounds.max.setScalar(.08)
  cabin.add(model.root)
  cabin.updateMatrixWorld(true)
  const camera=new PerspectiveCamera(76,1.6,.021,400)
  const door=room.openings.find(o=>o.destination===next)!
  camera.position.copy(room.center)
  camera.up.copy(room.up)
  camera.lookAt(door.center)
  camera.updateMatrixWorld()
  const now=performance.now()
  assert.equal(props.motion(camera,now),'drifting')
  sightlines.update(room,camera)
  assert.equal(props.motion(camera,now),undefined)
  camera.position.copy(next.center)
  camera.lookAt(model.world())
  camera.updateMatrixWorld()
  sightlines.update(next,camera)
  assert.equal(props.motion(camera,now),'drifting')
})

test('only props in view keep the cabin redrawing',()=>{
  const room=modules.unity,cabin=new Group()
  cabin.position.copy(room.center)
  cabin.quaternion.copy(room.rotation)
  const props=new Keepsakes({sightlines:new Sightlines(),cabins:new Map([['unity',cabin]])} as unknown as Interior,{} as never)
  const show=(id:string)=>{
    const k=props.find(id)!
    k.ready=true
    k.bounds.min.setScalar(-.1)
    k.bounds.max.setScalar(.1)
    cabin.add(k.root)
    cabin.updateMatrixWorld(true)
    return k
  }
  const camera=new PerspectiveCamera(70,1.6,.02,100)
  const face=(id:string,away=false)=>{
    const at=props.find(id)!.world()
    camera.position.copy(at).addScaledVector(room.axis,1)
    camera.up.copy(room.up)
    camera.lookAt(away?camera.position.clone().add(room.axis):at)
    camera.updateMatrixWorld()
  }
  const now=performance.now()
  const bell=show('bell')
  face('bell')
  assert.equal(props.motion(camera,now),undefined)
  bell.livelyUntil=now+500
  assert.equal(props.motion(camera,now),'lively')
  assert.equal(props.motion(camera,now+501),undefined)
  show('water-ball')
  face('water-ball')
  assert.equal(props.motion(camera,now+501),'drifting')
  face('water-ball',true)
  assert.equal(props.motion(camera,now+501),undefined)
  face('water-ball')
  cabin.visible=false
  assert.equal(props.motion(camera,now+501),undefined)
})

test('the log survives a reload and ignores ids it does not know',()=>{
  const data=new Map<string,string>()
  const storage={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>void data.set(k,v)}
  const log=new DiscoveryLog(storage)
  assert.ok(log.add('gorilla'))
  assert.ok(!log.add('gorilla'))
  assert.ok(!log.add('module/kibo'))
  assert.ok(log.add('stockings'))
  assert.ok(log.add('glovebox'))
  const again=new DiscoveryLog(storage)
  assert.equal(again.read,1)
  // The seasonal extra does not count toward the set.
  assert.equal(again.found,1)
  assert.equal(eggTotal,eggs.length-1)
  data.set('orbital.discoveries.1','{broken')
  assert.equal(new DiscoveryLog(storage).read,0)
})

test('the stockings hang only around the turn of the year',()=>{
  for(const [day,on] of [['2026-12-14',false],['2026-12-15',true],['2026-12-25',true],['2027-01-06',true],['2027-01-07',false],['2026-07-04',false]] as const)
    assert.equal(festive(Date.parse(day+'T12:00:00Z')),on,day)
})

test('all props are bundled and the replayed chess moves are legal squares',()=>{
  assert.ok(existsSync(new URL('../public/interior/light/water.webp',import.meta.url)))
  for(const egg of eggs)if(egg.model!=='water')
    assert.ok(existsSync(new URL('../public/interior/keepsakes/'+egg.model+'.glb',import.meta.url)),egg.model)
  const board=new Map(ranks.map(man=>[man.square,man.kind]))
  assert.equal(board.size,32)
  opening.forEach(([san,from,to],i)=>{
    const piece=board.get(from)
    assert.ok(piece,san)
    assert.equal(piece![0],i%2?'b':'w',san)
    assert.ok(!board.has(to),san)
    board.delete(from)
    board.set(to,piece!)
  })
  assert.deepEqual(place('a1').map(v=>Math.sign(v)),[-1,1])
})
