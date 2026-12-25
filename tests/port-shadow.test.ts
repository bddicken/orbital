import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DirectionalLight,PerspectiveCamera,Sphere,Vector3} from 'three'
import {deckWindows,modules} from '../src/station/layout'
import {PortShadow} from '../src/station/port-shadow'
import {Sightlines} from '../src/station/sightlines'
import {windowsOf} from '../src/station/window-layout'

function light(){
  const sun=new DirectionalLight()
  Object.assign(sun.shadow.camera,{near:20,far:205,left:-68,right:68,bottom:-68,top:68})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.autoUpdate=false
  return sun
}

test('the shadow camera keeps both Kibo bores and the casters between each receiver and the light',()=>{
  const sun=light(),full=light(),crop=new PortShadow(sun),room=modules.kibo
  const camera=new PerspectiveCamera(76,1.5,.021,800),sight=new Sightlines()
  camera.position.copy(room.center)
  camera.lookAt(room.end)
  camera.updateMatrixWorld()
  sight.update(room,camera)
  const port=sight.singlePort
  assert.ok(port)
  const rim=windowsOf('kibo').flatMap(p=>{
    const c=p.center.addScaledVector(p.outward,-p.depth)
    return Array.from({length:16},(_,i)=>new Vector3(p.height/2,0,0).applyAxisAngle(p.outward,Math.PI*i/8)
      .add(c).applyMatrix4(room.transform))
  })
  for(const point of rim)assert.ok(port.containsPoint(point))
  for(let i=0;i<24;i++){
    const beam=new Vector3(Math.cos(i),Math.sin(i),.6*Math.sin(2*i)).normalize()
    for(const light of [sun,full]){
      light.position.copy(beam).multiplyScalar(110)
      light.updateMatrixWorld()
    }
    crop.port=port
    crop.view(camera.position,i*16)
    sun.shadow.updateMatrices(sun)
    full.shadow.updateMatrices(full)
    assert.ok(sun.shadow.matrix.equals(full.shadow.matrix))
    const limited=sun.shadow.getFrustum(),all=full.shadow.getFrustum()
    assert.ok(all.containsPoint(room.start)&&!limited.containsPoint(room.start))
    for(const point of rim){
      const ray=point.clone().sub(camera.position)
      for(const scale of [0,.7,3,5]){
        const receiver=point.clone().addScaledVector(ray,scale)
        for(const offset of [0,1,6,20]){
          const caster=receiver.clone().addScaledVector(beam,offset)
          assert.ok(!all.containsPoint(caster)||limited.containsPoint(caster))
        }
      }
    }
  }
})

test('a deck window keeps its entire mouth and the light rays beyond it during a small movement',()=>{
  for(const id of ['destiny','zvezda','nauka'] as const){
    const room=modules[id],deck=deckWindows[id]!
    const mouth=room.world(0,-(deck.height??room.radius),deck.offset)
    const camera=new PerspectiveCamera(76,1.5,.021,800),sight=new Sightlines()
    camera.position.copy(mouth).addScaledVector(room.up,2.6)
    camera.up.copy(room.axis)
    camera.lookAt(mouth)
    camera.updateMatrixWorld()
    sight.update(room,camera)
    const port=sight.singlePort
    assert.ok(port&&port.center.equals(mouth))
    const sun=light(),crop=new PortShadow(sun)
    sun.position.copy(room.axis).multiplyScalar(110)
    sun.updateMatrixWorld()
    crop.port=port
    crop.view(camera.position,0)
    sun.shadow.updateMatrices(sun)
    const wedge=sun.shadow.getFrustum()
    assert.ok(!wedge.containsPoint(camera.position))
    sun.shadow.needsUpdate=false
    const eye=camera.position.clone().addScaledVector(room.across,.55)
    crop.view(eye,50)
    assert.equal(sun.shadow.needsUpdate,false)
    for(let i=0;i<24;i++){
      const point=room.across.clone().applyAxisAngle(room.up,i*Math.PI/12).multiplyScalar(.44).add(mouth)
      const receiver=point.clone().addScaledVector(point.clone().sub(eye),5)
      assert.ok(wedge.containsPoint(receiver))
      assert.ok(wedge.containsPoint(receiver.addScaledVector(room.axis,30)))
    }
  }
})

test('a cropped shadow survives motion inside the cone and refreshes before another camera draws',()=>{
  const sun=light(),crop=new PortShadow(sun)
  sun.position.set(110,0,0)
  sun.updateMatrixWorld()
  const port=new Sphere(new Vector3(),1),eye=new Vector3(0,0,8)
  crop.port=port
  crop.view(eye,0)
  sun.shadow.updateMatrices(sun)
  const back=new Vector3(0,0,11)
  assert.ok(!sun.shadow.getFrustum().containsPoint(back))
  sun.shadow.needsUpdate=false
  crop.view(new Vector3(2,.2,9),50)
  assert.equal(sun.shadow.needsUpdate,false)
  crop.port=undefined
  crop.view(eye,100)
  assert.equal(sun.shadow.needsUpdate,true)
  sun.shadow.updateMatrices(sun)
  assert.ok(sun.shadow.getFrustum().containsPoint(back))
  crop.port=port
  crop.view(eye,200)
  sun.shadow.updateMatrices(sun)
  assert.ok(sun.shadow.getFrustum().containsPoint(back))
  crop.port=port
  crop.view(eye,3000)
  sun.shadow.updateMatrices(sun)
  assert.ok(!sun.shadow.getFrustum().containsPoint(back))
  sun.shadow.needsUpdate=false
  crop.view(new Vector3(0,3,5),3100)
  assert.equal(sun.shadow.needsUpdate,true)
})

test('face-on sunlight and nearby viewpoints keep the full projection',()=>{
  const sun=light(),crop=new PortShadow(sun)
  sun.position.set(0,0,110)
  sun.updateMatrixWorld()
  for(const eye of [new Vector3(0,0,7),new Vector3(.2,.7,0)]){
    crop.port=new Sphere(new Vector3(),1)
    crop.view(eye,0)
    sun.shadow.updateMatrices(sun)
    assert.ok(sun.shadow.getFrustum().containsPoint(new Vector3(0,12,5)))
  }
})
