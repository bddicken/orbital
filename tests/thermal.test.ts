import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {Radiators,thermalGoal} from '../src/station/thermal'
import {ArrayDrive} from '../src/station/arrays'
import {JointBuffer,angleIds,joints,measurementTime,radians,type JointAngles} from '../src/station/angles'
import {Downlink} from '../src/station/downlink'

import {steppedBearing} from '../src/station/service-arrays'

const close=(a:number,b:number,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)

test('autotrack minimizes insolation and returns the two wings to broadside in eclipse',()=>{
  for(const [y,z] of [[.81,.58],[.4,-.61],[-.27,.21],[-.64,-.61]]){
    const sun=new Vector3(.41,y,z).normalize()
    const gamma=thermalGoal({sun,solarElevation:27})
    assert.ok(Math.abs(gamma)<Math.PI/2)
    close(sun.dot(new Vector3(0,Math.cos(gamma),Math.sin(gamma))),0)
    close(thermalGoal({sun,solarElevation:-21}),0)
    close(thermalGoal({sun,solarElevation:0}),gamma/2)
  }
  const sun=new Vector3(1,0,0)
  close(thermalGoal({sun,solarElevation:12}),0)
})

// One rounded Standard archive sample from ISS-Mimic. The port and
// starboard alpha encoders run in opposite directions. Gimbal signs
// alternate across the forward and aft wings.
const snapshot:JointAngles={
  P1:49.926,S1:49.926,port:327.438,starboard:32.568,
  '2A':38.64,'4A':321.68,'4B':37.58,'2B':322.06,
  '1A':141.65,'3A':218.47,'3B':141.79,'1B':218.84,
}

test('rotary joints use independently parked examples and a bounded slew rate',()=>{
  const r=new Radiators(new Group())
  const solar={sun:new Vector3(.6,.8,0),solarElevation:48}
  r.point({...solar,when:0})
  close(r.angles.P1/radians,-40)
  close(r.angles.S1/radians,25)
  r.auto=true
  r.point({...solar,when:12000})
  close(r.angles.P1/radians,-49)
  close(r.angles.S1/radians,16)
  r.point({...solar,when:12000})
  close(r.angles.P1/radians,-49)
  assert.ok(r.moving)
  r.point({...solar,when:560000},snapshot)
  close(r.angles.P1/radians,49.926)
  close(r.angles.S1/radians,49.926)
  assert.equal(r.moving,false)
  r.point({...solar,when:530000})
  close(r.angles.P1/radians,27.426)
  r.point({...solar,when:200000})
  close(r.angles.P1,thermalGoal(solar))
})

test('telemetry lookup respects fractional ISS hours across year boundaries',()=>{
  const now=Date.parse('2027-01-01T00:00:00Z')
  close(measurementTime(24,now),now)
  close(measurementTime(366*24-2/3600,now),now-2000,.001)
  close(measurementTime(24.125,now-2000),now+450000)
  const leap=Date.parse('2028-12-31T23:00Z')
  close(measurementTime(367*24-1,leap),leap)
  for(const h of [NaN,0,24*366+.4,24*367,4890])assert.ok(Number.isNaN(measurementTime(h,now)))
})

function stamp(now:number){
  return String((now-Date.UTC(new Date(now).getUTCFullYear(),0,0))/3600000)
}
test('a partial, stale or malformed joint frame cannot change pointing',()=>{
  const q=new JointBuffer()
  const now=Date.parse('2026-12-24T12:52:03Z'),t=stamp(now)
  for(const key of joints.slice(1))q.read(angleIds[key],t,String(snapshot[key]),now)
  const id=angleIds.port
  for(const wrong of [' ',null,'none','9999','Infinity','-35']){
    assert.ok(!q.read(id,t,wrong,now))
  }
  assert.ok(!q.read('unknown',t,'0',now))
  assert.ok(!q.read(id,stamp(now-80000),'40',now))
  assert.ok(!q.read(id,stamp(now+4000),'40',now))
  assert.equal(q.snapshot(now),undefined)
  assert.equal(q.read(id,stamp(now-19000),'4',now),false)
  assert.equal(q.snapshot(now),undefined)
  assert.ok(q.read(id,t,String(snapshot.port),now))
  assert.deepEqual(q.snapshot(now),snapshot)
  assert.ok(!q.read(id,stamp(now-3000),'62',now))
  assert.ok(!q.read(angleIds.S1,stamp(now+500),'108',now))
  assert.deepEqual(q.snapshot(now+14000),snapshot)
  assert.equal(q.snapshot(now+46000),undefined)
})

test('a silent feed cannot be mistaken for a successful reading and late callbacks are ignored',async()=>{
  let close=0,deliver=()=>{},offline=()=>{}
  const link=new Downlink(async(receive,failed)=>{
    offline=failed
    deliver=()=>{
      const t=stamp(Date.now())
      for(const key of joints)receive(angleIds[key],t,String(snapshot[key]))
    }
    return ()=>{close++}
  })
  await link.connect()
  assert.equal(link.state,'connecting')
  assert.equal(link.sample,undefined)
  const old=deliver
  link.disconnect()
  assert.equal(close,1)
  await link.connect()
  old()
  assert.equal(link.sample,undefined)
  deliver()
  assert.deepEqual(link.sample,snapshot)
  assert.equal(link.state,'receiving')
  offline()
  assert.equal(link.state,'unavailable')
  assert.equal(link.sample,undefined)
  assert.equal(close,2)
  const denied=new Downlink(async()=>{throw Error('offline')})
  await denied.connect()
  assert.equal(denied.active,false)
  assert.equal(denied.state,'unavailable')
})

test('the archived encoders point all eight wings together and cross zero on the short arc',()=>{
  const drive=new ArrayDrive(new Group())
  for(const [side,ids] of [['PORT',['2A','4B','4A','2B']],['STBD',['3A','1B','1A','3B']]] as const){
    ids.forEach((id,index)=>{
      const node=new Group()
      node.userData={joint:side+'_BETA_ROT_'+id,pivot:[index<2?-2:2,0,0]}
      drive.attach(node)
    })
  }
  const sun=new Vector3(-.331,.52,.784).normalize()
  drive.point(sun,snapshot,0)
  for(const {group,side} of drive.betas){
    group.updateWorldMatrix(true,false)
    const normal=new Vector3(0,0,side).transformDirection(group.matrixWorld)
    assert.ok(normal.angleTo(sun)<1.2*radians)
  }
  for(const [joint,value] of Object.entries(drive.angles()))close(value,snapshot[joint as keyof JointAngles])
  drive.point(sun,{...snapshot,starboard:359.8},120000)
  drive.point(sun,{...snapshot,starboard:.2},120500)
  close(drive.angles().starboard,.1)
  drive.point(sun,{...snapshot,starboard:.2},121000)
  close(drive.angles().starboard,.2)
  drive.point(sun,undefined,121500)
  close(drive.angles().starboard,.5)
  drive.point(sun,undefined,221500)
  assert.equal(drive.moving,false)
  close(drive.angles().starboard,Math.atan2(-sun.x,sun.y)/radians)
})

test('Zvezda holds 16 positions per turn with continuous movement between stops',()=>{
  const step=Math.PI/8
  for(let i=-16;i<=16;i++){
    for(const f of [-.37,0,.37])close(steppedBearing((i+f)*step),i*step)
    close(steppedBearing((i+.5)*step),(i+.5)*step)
  }
  let before=steppedBearing(-Math.PI)
  for(let j=1;j<=3600;j++){
    const a=-Math.PI+j*Math.PI/1800
    const now=steppedBearing(a)
    assert.ok(now>=before&&now-before<=Math.PI/300)
    assert.ok(Math.abs(now-a)<=step*.5)
    close(steppedBearing(a+Math.PI*2)-now,Math.PI*2)
    before=now
  }
})
