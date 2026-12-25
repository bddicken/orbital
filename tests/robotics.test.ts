import {test} from 'node:test'
import assert from 'node:assert/strict'
import {MathUtils,Vector3} from 'three'
import {Canadarm,armature} from '../src/station/canadarm'
import {ArmRide,articulation} from '../src/flight/robotics'
import {Pilot} from '../src/flight/pilot'

test('Canadarm2 respects EVA speed throughout the entire sweep and its return',()=>{
  const arm=new Canadarm(),ride=new ArmRide(arm)
  const position=arm.feet.clone()
  const previous=[new Vector3(),new Vector3(),new Vector3()]
  const last=arm.orientation.clone()
  const wrist=new Vector3(0,0,1.064).applyMatrix4(arm.wrist)
  assert.ok(wrist.distanceTo(new Vector3(9.8356,-11.899,4.9197))<.0002)
  let distance=0
  const samples=8192,dt=ride.cycle/samples
  for(let i=0;i<=samples;i++){
    ride.elapsed=dt*i
    arm.pose(articulation(ride.progress))
    const points=[arm.feet,wrist.set(0,0,1.064).applyMatrix4(arm.wrist),
      new Vector3(0,1.582,-.114).applyMatrix4(arm.platform)]
    for(let j=0;j<points.length;j++){
      const d=points[j].distanceTo(previous[j])
      if(i){
        assert.ok(d/dt<.15,'speed at sample '+i)
        if(j===0)distance+=d
      }
      previous[j].copy(points[j])
    }
    assert.ok(last.angleTo(arm.orientation)/dt<MathUtils.degToRad(1.5))
    last.copy(arm.orientation)
    for(let j=1;j<arm.links.length;j++){
      assert.ok(Math.abs(arm.links[j].position.length()-
        armature[j-1].pivot.distanceTo(armature[j].pivot))<1e-6)
    }
  }
  assert.ok(position.distanceTo(arm.feet)<1e-5)
  assert.ok(distance>19)
})

test('rider can turn and pause without drifting or moving the restraint',()=>{
  const ride=new ArmRide(new Canadarm()),p=new Pilot()
  ride.board(p)
  const p0=p.position.clone()
  ride.tick(p,1,0,0,0,false)
  assert.ok(p0.distanceTo(p.position)>.001)
  ride.tick(p,.01,0,0,0,true)
  const fixed=ride.arm.feet.clone(),q=p.target.clone()
  ride.tick(p,.03,1.1,0,0,true)
  assert.ok(ride.paused)
  for(let i=0;i<90;i++)ride.tick(p,.02,0,0,0,true)
  assert.ok(ride.arm.feet.equals(fixed))
  assert.ok(Math.abs(ride.arm.swivel)>.69)
  assert.ok(p.target.angleTo(q)>1)
  p.level()
  for(let i=0;i<90;i++)ride.tick(p,.02,0,0,0,false)
  assert.ok(p.target.angleTo(q)<1e-6)
  ride.tick(p,.01,0,0,0,true)
  assert.equal(ride.paused,false)
  p.stop()
  assert.equal(p.ride,undefined)
})
