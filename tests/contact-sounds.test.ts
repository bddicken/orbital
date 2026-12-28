import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,Mesh,MeshBasicMaterial,Vector3} from 'three'
import {ContactSounds} from '../src/flight/contact-sounds'
import {Hull} from '../src/flight/collision'
import {Pilot} from '../src/flight/pilot'
import {bodyRadius,modules} from '../src/station/layout'

function panel(name:string){
  const mesh=new Mesh(new BoxGeometry(.08,2,2),new MeshBasicMaterial())
  mesh.material.name=name
  return mesh
}

const lab=modules.destiny
function fixture(){
  const pilot=new Pilot()
  pilot.enter('destiny')
  pilot.position.copy(lab.center)
  pilot.attitude.copy(lab.rotation)
  const hits:{cue:number;side:number;gain:number;rate:number;point:Vector3}[]=[]
  const audio=new ContactSounds(pilot,(cue,gain,side,rate,loop,_,point)=>{
    assert.equal(loop,false)
    hits.push({cue,gain,side,rate,point:point!.clone()})
    return undefined
  })
  pilot.impact=audio.impact
  return {pilot,audio,hits}
}

for(const hz of [16,30,60,144])test('one contact while braced against the rack at '+hz+' Hz',async()=>{
  const {pilot,audio,hits}=fixture()
  const rack=panel('soft')
  rack.position.copy(lab.world(.632,0,0))
  rack.quaternion.copy(lab.rotation)
  rack.updateMatrixWorld(true)
  const hull=new Hull()
  await hull.prepare([rack])
  pilot.fixtures.set('destiny',hull)
  const push=(t:number,speed:number)=>{
    pilot.velocity.copy(lab.across).multiplyScalar(speed)
    pilot.move(1/hz)
    audio.update(t/hz,false)
  }
  for(let i=0;i<2*hz;i++)push(i,1)
  assert.equal(hits.length,1)
  const {point,cue,side}=hits[0]
  assert.ok(point.distanceTo(lab.world(.592,0,0))<1e-5)
  assert.ok(Math.abs(point.distanceTo(pilot.position)-bodyRadius)<.001)
  assert.ok(side>.32&&[88,89].includes(cue))
  for(let i=2*hz;i<3*hz;i++)push(i,-.37)
  for(let i=3*hz;i<4*hz;i++)push(i,1.73)
  assert.equal(hits.length,2)
  assert.ok(hits[1].gain>hits[0].gain)
  assert.notEqual(hits[1].cue,cue)
  assert.notEqual(hits[1].rate,hits[0].rate)
  assert.equal(audio.impact.mesh,undefined)
})

test('resolve collects the strongest normal impulse without changing the slide',async()=>{
  const {pilot,audio,hits}=fixture()
  const box=panel('polymer'),rail=panel('anodized')
  rail.rotateZ(Math.PI/2).updateMatrixWorld(true)
  const hull=new Hull()
  await hull.prepare([box,rail])
  const pos=new Vector3(.225,.213,0),v=new Vector3(-.47,-1.32,.85)
  const plain=pos.clone(),velocity=v.clone()
  hull.resolve(plain,velocity,bodyRadius)
  hull.resolve(pos,v,bodyRadius,0,pilot.impact)
  assert.ok(pos.equals(plain)&&v.equals(velocity))
  assert.ok(Math.abs(v.z-.85)<1e-6)
  assert.equal(pilot.impact!.mesh,rail)
  assert.ok(Math.abs(pilot.impact!.speed-1.32)<1e-6)
  audio.update(.5,false)
  assert.equal(hits.length,1)
  assert.ok([94,95].includes(hits[0].cue))
})

test('tiny adjustments, separating contacts and a cleared impact are silent',async()=>{
  const {pilot,audio,hits}=fixture()
  const hull=new Hull()
  await hull.prepare([panel('metal')])
  for(const [i,speed] of [.08,.16,-1.5,1.3].entries()){
    hull.resolve(new Vector3(.231,0,0),new Vector3(-speed,0,0),bodyRadius,0,pilot.impact)
    if(speed>1)audio.clear()
    audio.update(i+.3,false)
  }
  assert.equal(hits.length,0)
})

test('cabin material and the pressure suit select different contacts',()=>{
  const {audio,hits}=fixture()
  const examples:[string,boolean,number[]][]=[
    ['paint',false,[90,91]],['polymer',false,[92,93]],['netting',false,[97]],
    ['Pressure window',false,[96]],['Cupola optics',false,[96]],
    ['window',false,[96]],['soft',false,[88,89]],['metal',false,[94,95]],
    ['handrail',true,[98]],['airlock blanket',true,[99]],
  ]
  for(const [i,[material,suit,options]] of examples.entries()){
    audio.impact.point.copy(lab.world(-.22,0,0))
    audio.impact.speed=.91
    audio.impact.mesh=panel(material)
    audio.update(i+.36,suit)
    assert.ok(options.includes(hits[i].cue))
    assert.ok(hits[i].side<0&&hits[i].gain>0&&hits[i].gain<1)
  }
  assert.ok(hits.at(-1)!.gain<hits[0].gain)
})
