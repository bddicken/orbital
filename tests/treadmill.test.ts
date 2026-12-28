import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Group,Mesh,Vector3} from 'three'
import {TreadmillDrive,beltSpeed,slatPitch} from '../src/station/treadmill-drive'

const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)

test('the unloaded belt stops at the same position after a slow frame or a full run',()=>{
  const drive=new TreadmillDrive()
  drive.advance(8900)
  assert.ok(!drive.active)
  near(drive.distance,0)
  drive.toggle()
  drive.advance(9000)
  for(let i=1;i<=600;i++){
    drive.advance(9000+i*1000/60)
    assert.ok(drive.offset>=0&&drive.offset<slatPitch)
    near(drive.scroll.value+drive.offset,drive.distance)
    if(i===39)near(drive.fraction,.5)
    if(i===160)near(drive.fraction,1)
    if(i===546){
      assert.ok(drive.coasting)
      near(drive.fraction,.5)
    }
  }
  assert.equal(drive.active,false)
  near(drive.fraction,0)
  near(drive.elapsed,10)
  near(drive.distance,beltSpeed*(10-.5*(1.3+1.8)))
  const skip=new TreadmillDrive()
  skip.toggle()
  skip.advance(0)
  skip.advance(14000)
  near(skip.distance,drive.distance)
  near(skip.offset,drive.offset)
  assert.equal(skip.active,false)
})

test('stopping during run-up coasts from the speed reached, including a second press',()=>{
  const drive=new TreadmillDrive()
  drive.toggle()
  drive.advance(100)
  drive.advance(620)
  near(drive.fraction,.4)
  near(drive.distance,.104*beltSpeed)
  drive.toggle()
  drive.advance(980)
  near(drive.fraction,.2)
  drive.toggle()
  drive.advance(1200)
  drive.advance(1020)
  near(drive.elapsed,1.1)
  drive.advance(1400)
  near(drive.elapsed,1.24)
  near(drive.fraction,0)
  near(drive.distance,.5*.4*1.24*beltSpeed)
  assert.equal(drive.active,false)
  const offset=drive.offset,scroll=drive.scroll.value
  drive.toggle()
  drive.advance(5000)
  near(drive.offset,offset)
  near(drive.distance,0)
  near(drive.scroll.value,scroll)
  drive.toggle()
  drive.advance(5001)
  assert.ok(!drive.active)
  near(drive.offset,offset)
  near(drive.scroll.value,scroll)
})

test('the same tread phase survives release and decoding into a differently scaled room',()=>{
  const drive=new TreadmillDrive()
  function attach(scale:number){
    const room=new Group(),belt=new Mesh()
    room.scale.setScalar(scale)
    room.add(belt)
    drive.mount(belt)
    return ()=>belt.getWorldPosition(new Vector3()).y
  }
  const first=attach(3.204)
  near(first(),0)
  drive.toggle()
  drive.advance(0)
  drive.advance(3175)
  const old=drive.offset
  near(first(),old)
  drive.mount()
  drive.advance(4260)
  near(first(),old)
  const second=attach(3.12)
  near(second(),drive.offset)
  assert.ok(Math.abs(second()-old)>.001)
  drive.advance(10250)
  near(second(),drive.offset)
})
