import {before,test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Texture,Vector3,type Material} from 'three'
import {CrewRig} from '../src/crew/rig'
import {CrewPose,resting} from '../src/crew/pose'
import {StationCrew} from '../src/crew/station-crew'
import {CrewStation} from '../src/crew/station'
import {Operator} from '../src/crew/operator'
import {CabinFoley} from '../src/station/cabin-foley'
import {Pilot} from '../src/flight/pilot'
import {Hull} from '../src/flight/collision'
import {Interior} from '../src/station/interior'
import {bodyRadius,modules} from '../src/station/layout'
import {cabinAssets} from './cabin-assets'
import {crewModel,stationOperators} from './crew-asset'
import {checkWorkwear} from './workwear'

const rooms=['kibo','destiny','zvezda'] as const
const interior=new Interior(new Texture())
const files=cabinAssets(new URL('../public/interior/',import.meta.url))
before(async()=>{
  const geometry=new Group()
  for(const id of rooms)geometry.add(...(await files.room(id)).children)
  interior.install(geometry,new Texture())
})

// Sample the deformed skin itself. The point used by the IK target can
// be correct even when the finger tip is several millimetres away.
function fingertip(job:Operator,side:number,t:number){
  const {rig,site,task}=job
  job.update(t)
  rig.model.updateMatrixWorld(true)
  const skin=rig.meshes.find(m=>(m.material as Material).name==='face')!
  skin.skeleton.update()
  const inverse=site.transform.clone().invert()
  const {skinIndex}=skin.geometry.attributes
  const hand=task.hands[side]
  assert.ok(task.press[side]>.98)
  const normal=site.person==='mina'?new Vector3(0,0,1):task.keyboard
  const pos=new Vector3()
  let nearest=Infinity,offset=Infinity
  const label=side?'fingerR2':'fingerL2'
  for(let i=0;i<skinIndex.count;i++){
    if(!skin.skeleton.bones[skinIndex.getX(i)].name.startsWith(label))continue
    skin.getVertexPosition(i,pos).applyMatrix4(skin.matrixWorld).applyMatrix4(inverse).sub(hand.at)
    if(pos.dot(normal)<nearest){
      nearest=pos.dot(normal)
      offset=pos.length()
    }
  }
  const id=`${site.person} at ${t} s`
  assert.ok(nearest>-.00035&&nearest<.0009,id+' contact gap '+nearest)
  assert.ok(offset<.0085,id+' tip missed key '+offset)
}

for(const compact of [false,true])test((compact?'mobile':'full')+' rigs stay anchored through each task cycle',async()=>{
  const jobs=await stationOperators(interior,compact)
  assert.deepEqual(jobs.map(j=>j.site.person),['mina','rae','lev'])
  const point=new Vector3()
  for(const job of jobs){
    const {rig,site,task,profile}=job
    assert.equal(!!rig.tiedHair,site.person==='mina')
    assert.equal(rig.meshes.some(m=>(m.material as Material).name==='strands'),!compact)
    const head=profile.head.clone()
    let travel=0
    for(let k=0;k<431;k++){
      job.update(k/24)
      travel=Math.max(travel,head.distanceTo(profile.head))
      assert.ok(job.pose.sightDistance>.18)
      for(const h of task.hands){
        assert.ok(h.miss<.0001,site.person+' reach')
        rig.world(h.limb.hand,point)
        assert.ok(point.distanceTo(h.wrist.clone().applyMatrix4(site.transform))<.00035,
          site.person+' floating wrist')
        const elbow=h.limb.reach.axis
        assert.ok(elbow.angleTo(elbow.clone().applyQuaternion(h.limb.hand.quaternion))<1.09)
      }
    }
    assert.ok(travel>.026,site.person+' should move around the grips')
    if(site.person==='mina'){
      fingertip(job,1,1.36)
      fingertip(job,1,7.63)
    }else if(site.person==='rae'){
      for(const time of [.8,1.17,1.54,1.96,2.35,3.4,3.77,4.11,7.96,8.25,8.62,9.01,10.29,10.64,11.08]){
        job.update(time)
        fingertip(job,task.press[1]>.98?1:0,time)
      }
    }
  }
})

for(const compact of [false,true])test((compact?'mobile':'full')+' work clothes fit through each task',async()=>{
  for(const job of await stationOperators(interior,compact)){
    const check=checkWorkwear(job.rig)
    for(const time of [8.17,2.91,5.96,12.82]){
      job.update(time)
      check(job.site.person+' at '+time)
    }
  }
})

test('the flight polo stays tucked through a free turn and a straight passage',async()=>{
  const rig=new CrewRig(await crewModel('flight'))
  const check=checkWorkwear(rig,true)
  const pose=new CrewPose()
  for(const turn of [1,.75,.5,.25,0]){
    pose.float(2.6,{...resting(),turn,narrow:1-turn})
    rig.pose(pose)
    check('turn '+turn)
  }
})

test('an arrival joins the pending crew download and adds its collider on the first cabin frame',async()=>{
  const pilot=new Pilot(),cabin=new Interior(new Texture())
  cabin.install(await files.room('kibo'),new Texture())
  const model=await crewModel('mina',true)
  let release!:()=>void,downloads=0
  const ready=new Promise<void>(resolve=>{release=resolve})
  const crew=new StationCrew(async()=>{downloads++;await ready;return model})
  const arrival=crew.prepare('kibo',cabin,pilot,true)
  assert.ok(arrival)
  assert.equal(crew.prepare('kibo',cabin,pilot,true),arrival)
  assert.equal(downloads,1)
  assert.equal(model.parent,null)
  release()
  await arrival
  assert.equal(model.parent,cabin.scene)
  assert.ok(!model.visible&&!pilot.crew.size)
  pilot.enter('kibo')
  crew.advance(cabin,pilot,16,true)
  assert.ok(pilot.crew.has('kibo'))
  assert.equal(downloads,1)
})

test('a late crew download never displaces a pilot and unloading clears the moving collider',async()=>{
  const pilot=new Pilot(),cabin=new Interior(new Texture())
  cabin.install(await files.room('kibo'),new Texture())
  const site=new CrewStation(modules.kibo,cabin.cabins.get('kibo')!.userData.desk)
  const model=await crewModel('mina',true)
  const check=new Operator(new CrewRig(await crewModel('mina',true)),site)
  check.update(2.91)
  pilot.enter('kibo')
  const crew=new StationCrew(async()=>model)
  crew.advance(cabin,pilot,0,true)
  pilot.position.copy(check.profile.center)
  await Promise.resolve()
  crew.advance(cabin,pilot,1,true)
  assert.equal(model.parent,cabin.scene)
  assert.equal(pilot.crew.size,0)
  assert.equal(model.visible,false)
  pilot.enter('kibo')
  crew.advance(cabin,pilot,16,true)
  const camera=new PerspectiveCamera(75,1.51,.021,800)
  camera.position.copy(pilot.position)
  camera.quaternion.copy(pilot.attitude)
  camera.updateMatrixWorld()
  assert.equal(crew.frame(cabin,pilot,camera),true)
  assert.equal(pilot.crew.size,1)
  camera.rotateY(Math.PI)
  camera.updateMatrixWorld()
  assert.equal(crew.frame(cabin,pilot,camera),false)
  assert.equal(pilot.crew.size,1)
  assert.ok(cabin.release('kibo'))
  crew.advance(cabin,pilot,32,true)
  assert.equal(model.parent,null)
  assert.equal(pilot.crew.size,0)
})

test('a distant crew pose can wait between draws, but a nearby hand still moves a stationary pilot',async()=>{
  const pilot=new Pilot(),cabin=new Interior(new Texture())
  const room=modules.kibo
  cabin.install(await files.room(room.id),new Texture())
  pilot.enter(room.id)
  const model=await crewModel('mina',true)
  const crew=new StationCrew(async()=>model)
  crew.advance(cabin,pilot,0,true)
  await Promise.resolve()
  crew.advance(cabin,pilot,1,true)
  const profile=pilot.crew.get(room.id)!.profile
  const prior=profile.head.clone()
  assert.ok(profile.gap(pilot.position)>.72)
  crew.advance(cabin,pilot,27,true,true)
  assert.deepEqual(profile.head,prior)
  crew.advance(cabin,pilot,55,true)
  assert.ok(profile.head.distanceTo(prior)>1e-6)
  prior.copy(profile.head)
  const resting=pilot.position.clone()
  pilot.position.copy(profile.head)
  crew.advance(cabin,pilot,88,true,true)
  assert.ok(profile.head.distanceTo(prior)>1e-6)

  const hull=new Hull()
  let tests=0
  hull.resolve=()=>{tests++}
  pilot.fixtures.set(room.id,hull)
  pilot.position.copy(resting)
  pilot.move(1/60)
  assert.equal(tests,0)
  const palm=resting.clone().addScaledVector(room.axis,.24)
  profile.begin(palm,palm)
  profile.add(palm,palm,.08)
  pilot.move(1/60)
  assert.equal(tests,1)
  assert.ok(profile.gap(pilot.position)>=bodyRadius-.0001)
})

test('crew contacts sound at the key under the finger with no arrivals or late taps',async()=>{
  const pilot=new Pilot()
  const heard:string[]=[]
  const foley=new CabinFoley(pilot,(cue,gain,pan,rate)=>{
    assert.ok(gain>0&&gain<=1&&Math.abs(pan)<=1&&Math.abs(rate-1)<.08)
    heard.push(cue)
    return undefined
  })
  for(const {task,site,pose} of await stationOperators(interior,true)){
    const tick=(t:number)=>{
      task.update(pose,t)
      foley.operator(task,t*1000)
    }
    pilot.enter(site.room.id)
    site.world(new Vector3(0,0,.93),pilot.position)
    for(const step of [1/60,.17,.20]){
      for(let t=0;t<16.2;t+=step)tick(t)
      assert.equal(heard.length,site.person==='rae'?15:site.person==='mina'?3:0)
      if(site.person==='mina')assert.ok(heard.every(k=>k==='membrane'))
      if(site.person==='rae')assert.deepEqual([...new Set(heard)],['key','return'])
      heard.length=0
      foley.clear()
    }
    tick(.8)
    tick(.81)
    tick(1.17)
    assert.equal(heard.length,0)
    site.world(new Vector3(0,0,4.2),pilot.position)
    for(let i=0;i<120;i++)tick(1.2+i/24)
    assert.equal(heard.length,0)
  }
})
