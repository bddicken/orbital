import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Vector4} from 'three'
import {domePower,openingArc,shutterIndices,Shutters} from '../src/station/cupola'
import {LuminaireControls} from '../src/station/ssla'

test('the Cupola seen from outside follows the dimmer even before a cabin visit',()=>{
  const lamps=new LuminaireControls(),power=new Vector4()
  domePower(power,undefined,1,1)
  const reference=power.clone()
  domePower(power,lamps,1,1)
  assert.ok(power.equals(reference))
  lamps.press('dimmer')
  domePower(power,lamps,1,1)
  assert.ok(Math.abs(power.x/reference.x-lamps.cd/210)<1e-6)
  lamps.program='sleep'
  domePower(power,lamps,1,1)
  assert.ok(power.x>power.z&&power.y<reference.y)
  lamps.program='alert'
  domePower(power,lamps,1,1)
  assert.ok(power.z>power.x&&power.y>reference.y)
  domePower(power,lamps,0,1)
  assert.ok(power.y<reference.y*.1)
  lamps.program='dark'
  domePower(power,lamps,1,1)
  assert.equal(power.x+power.y+power.z,0)
  assert.ok(power.w>0&&power.w<reference.w)
})

function step(s:Shutters,dt:number){
  const start=s.open.slice()
  s.tick(dt)
  for(const i of shutterIndices){
    const x=s.open[i]
    assert.ok(x>=0&&x<=1)
    assert.ok(Math.abs(s.hinges[i].rotation.y-openingArc*x)<1e-8)
    assert.ok(Math.abs(start[i]-x)<dt,'no jump on reversal')
    if((i===2||i===3)&&x>.1&&x<.4)assert.ok(s.open[6]<=.88,'W7 clear of W'+(i+1))
  }
}

function settle(s:Shutters,dt:number){
  for(let n=0;s.moving&&n<15/dt;n++)step(s,dt)
  assert.deepEqual(s.open,s.goals)
  const revision=s.revision
  s.tick(dt)
  assert.equal(s.revision,revision)
}

test('all seven shutters use the marked angles and respect the W7 sweep',()=>{
  for(const dt of [1/16,1/60]){
    const s=new Shutters()
    s.all(1,true)
    for(const to of [0,1,.2,.8,.2,0,1]){
      s.all(to)
      settle(s,dt)
      assert.ok(s.open.every(v=>v===to))
    }
    s.set(2,.2)
    settle(s,dt)
    assert.equal(s.open[2],.2)
    assert.equal(s.open[6],.8)
    s.set(6,1)
    settle(s,dt)
    assert.equal(s.open[2],.8)
    assert.equal(s.open[6],1)
    s.set(6,Number.NaN)
    s.set(40,.3)
    assert.equal(s.moving,false)
  }
})

test('rapid commands through the corners always settle and keep covers separated',()=>{
  const s=new Shutters()
  s.all(1,true)
  const dt=.058
  for(let j=0;j<61;j++){
    if(j%4===0)s.all([.2,0,1,.8][(j/4)%4])
    else if(j%5===0)s.set(2,.2)
    else s.toggle([2,3,6][j%3])
    for(let k=0;k<1+7*j%31;k++)step(s,dt)
  }
  settle(s,dt)
})

test('an immediate Earth observation clears the two adjacent covers',()=>{
  const shutters=new Shutters()
  shutters.all(.2,true)
  shutters.view(6)
  assert.equal(shutters.open[2],.8)
  assert.equal(shutters.open[3],.8)
  assert.equal(shutters.open[6],1)
  assert.equal(shutters.clearance,false)
  assert.equal(shutters.moving,false)
  shutters.all(0)
  for(let i=0;i<22;i++)shutters.tick(.049)
  shutters.view(6)
  assert.equal(shutters.clearance,false)
  settle(shutters,.043)
})
