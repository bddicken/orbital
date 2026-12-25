import {before,test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Texture,Vector3,type Material} from 'three'
import {CrewRig} from '../src/crew/rig'
import {StationCrew} from '../src/crew/station-crew'
import {CrewStation} from '../src/crew/station'
import {Operator} from '../src/crew/operator'
import {Pilot} from '../src/flight/pilot'
import {Interior} from '../src/station/interior'
import {modules} from '../src/station/layout'
import {cabinAssets} from './cabin-assets'
import {crewModel,stationOperators} from './crew-asset'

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
