import assert from 'node:assert/strict'
import {test} from 'node:test'
import {BoxGeometry,Group,Mesh,Raycaster,Vector3} from 'three'
import {Hull} from '../src/flight/collision'
import {ScreenField} from '../src/render/screen-meter'
import type {ConsoleLocation} from '../src/station/workstations'
import {WorkLight} from '../src/station/work-light'

const lamp:ConsoleLocation={at:[.4,.6,-.12],normal:[0,-.8,.6],up:[0,.6,.8],width:.145,height:.085,
  channel:10,work:{power:1,white:[1,.82,.6]}}
const panel:ConsoleLocation={at:[.5,.2,0],normal:[0,0,1],up:[0,1,0],width:.33,height:.19,channel:0}

test('the work lamp keeps its battery level and tint when the cabin and displays dim',()=>{
  for(const count of [0,1,3,4,11,15]){
    const sites=Array<ConsoleLocation>(count).fill(panel).concat(lamp)
    const field=new ScreenField('unity',sites)
    assert.equal(field.sparse,count>3)
    assert.equal(field.work,count)
    const output=field.values[count],source=field.sources[count]
    const fixture=new WorkLight(lamp,source)
    const low=output.clone()
    assert.ok(low.x>0&&low.x>low.y&&low.y>low.z)
    field.adjust(1,1,0,0,true)
    assert.ok(low.distanceTo(output)<1e-7)
    if(count)assert.equal(field.values[0].length(),0)
    assert.equal(fixture.toggle(0),'High')
    field.adjust(17,1,0,0,false)
    assert.ok(output.x>low.x&&output.x<source.target.x)
    field.adjust(500,0,1,0,true)
    assert.ok(output.x>low.x*4)
    assert.ok(output.clone().normalize().distanceTo(low.clone().normalize())<1e-7)
    const monitor=field.values[0].clone()
    assert.equal(fixture.toggle(220),'Off')
    field.adjust(400,0,1,0,true)
    assert.ok(output.length()<.00012)
    if(count)assert.ok(monitor.distanceTo(field.values[0])<1e-6)
    assert.equal(fixture.toggle(470),'Low')
    field.adjust(50,1,0,0,true)
    assert.ok(output.distanceTo(low)<.0001)
  }
  assert.throws(()=>new ScreenField('unity',[lamp,panel]))
  assert.throws(()=>new ScreenField('unity',[lamp,lamp]))
})

test('the case can be used from both sides of a rotated module but not through a wall',async()=>{
  const field=new ScreenField('destiny',[lamp])
  const fixture=new WorkLight(lamp,field.sources[0])
  const room=new Group()
  room.position.set(-2,2,3)
  room.rotation.set(.3,-.52,1.55)
  room.add(fixture.housing)
  room.updateMatrixWorld(true)
  const center=fixture.housing.getWorldPosition(new Vector3())
  const dir=new Vector3(...lamp.normal).applyQuaternion(room.quaternion)
  const aim=(side:number,x=0)=>{
    const eye=fixture.housing.localToWorld(new Vector3(x,0,.62*side))
    return new Raycaster(eye,dir.clone().multiplyScalar(-side),0,1)
  }
  assert.ok(fixture.hit(aim(-1)))
  assert.ok(fixture.hit(aim(1)))
  assert.ok(!fixture.hit(aim(-1,.103)))
  const wall=new Mesh(new BoxGeometry(.12,.12,.017))
  wall.position.copy(center).addScaledVector(dir,.245)
  fixture.housing.getWorldQuaternion(wall.quaternion)
  wall.updateMatrixWorld(true)
  const hull=new Hull()
  await hull.prepare([wall])
  assert.equal(fixture.hit(aim(1),hull),false)
  assert.equal(fixture.hit(aim(-1),hull),true)
})
