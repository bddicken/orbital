import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3,Vector4} from 'three'
import {cabins,deckWindows,labPitch,modules,poiskPorts} from '../src/station/layout'
import {Sightlines} from '../src/station/sightlines'
import {windows,type Viewpoint} from '../src/station/viewpoints'

test('a sideways look at Saibo clips the hatches at both ends of Kibo',()=>{
  const room=modules.kibo,view=new Sightlines()
  const offset=room.openings.find(p=>p.face==='ceiling')!.offset-.914-3.5*labPitch
  for(const aspect of [.48,1.6,2.12]){
    const camera=new PerspectiveCamera(76,aspect,.021,200)
    camera.position.copy(room.world(.309,.151,offset+.08))
    camera.up.copy(room.up)
    camera.lookAt(room.world(1.22,.121,offset))
    camera.updateMatrixWorld()
    assert.deepEqual([...view.update(room,camera)],['kibo'])
    assert.equal(view.window,undefined)
  }
})

test('a ray anywhere inside both collars keeps the room beyond it visible, including rolled portrait views',()=>{
  const camera=new PerspectiveCamera(73,1.5,.021,200)
  const view=new Sightlines(),up=new Vector3(),side=new Vector3()
  for(const room of cabins)for(const door of room.openings){
    const {normal,connection}=door
    const far=connection.from===room?connection.b:connection.a
    const r=connection.radius
    up.set(0,1,0)
    if(Math.abs(normal.y)>.9)up.set(1,0,0)
    side.crossVectors(up,normal).normalize()
    up.crossVectors(normal,side)
    for(let k=0;k<16;k++){
      const angle=k*2.37
      const near=door.center.clone().addScaledVector(side,.917*r*Math.cos(angle)).addScaledVector(up,.917*r*Math.sin(angle))
      const target=far.clone().addScaledVector(side,.73*r*Math.sin(angle)).addScaledVector(up,.737*r*Math.cos(angle))
      camera.position.copy(near).lerp(target,-.36/connection.length)
      camera.aspect=k%2?.47:2.164
      camera.updateProjectionMatrix()
      camera.up.copy(up)
      camera.lookAt(target)
      camera.rotateZ(angle)
      camera.rotateY(.132)
      camera.updateMatrixWorld()
      assert.ok(view.update(room,camera).has(door.destination.id),room.id+' / '+door.destination.id+' / '+k)
    }
  }
})

test('the Kibo scissor contains both clear openings at every roll and releases them on a turn',()=>{
  const room=modules.kibo,view=new Sightlines(),rect=new Vector4()
  const camera=new PerspectiveCamera(76,1,.021,800)
  const z=room.length/2
  camera.position.copy(room.world(0,0,-z+.3))
  for(const [w,h] of [[1512,982],[391,853],[1903,787]]){
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    for(const angle of [0,.54,1.57,2.712]){
      camera.up.copy(room.up)
      camera.lookAt(room.end)
      camera.rotateZ(angle)
      camera.updateMatrixWorld()
      view.update(room,camera)
      assert.equal(view.window,'kibo')
      const area=view.windowRect(w,h,rect)
      assert.ok(area>0&&area<.08)
      for(const side of [-1,1])for(let i=0;i<32;i++){
        const a=i*Math.PI/16
        const p=room.world(side*room.radius/2+.236*Math.cos(a),.756+.236*Math.sin(a),z).project(camera)
        const x=(p.x+1)*w*.5,y=(p.y+1)*h*.5
        assert.ok(x>rect.x&&x<rect.x+rect.z&&y>rect.y&&y<rect.y+rect.w)
      }
    }
  }
  camera.lookAt(room.world(1.2,0,-z+.3))
  camera.updateMatrixWorld()
  view.update(room,camera)
  assert.equal(view.window,undefined)
  assert.equal(view.windowRect(1512,982,rect),0)
})

test('the rectangle includes the visible rim of each deck and airlock window even at the screen edge',()=>{
  const camera=new PerspectiveCamera(76,1,.021,800),view=new Sightlines(),rect=new Vector4()
  const ports=poiskPorts.map(({center,normal})=>({
    room:modules.poisk,center,eye:center.clone().addScaledVector(normal,-.62),
    side:modules.poisk.up,up:modules.poisk.axis,radius:.19,
  }))
  for(const id of ['destiny','nauka','zvezda'] as const){
    const room=modules[id],d=deckWindows[id]!,y=-(d.height??room.radius)
    ports.push({room,center:room.world(0,y-d.depth,d.offset),eye:room.world(0,y+.55,d.offset),
      side:room.across,up:room.axis,radius:d.radius})
  }
  for(const {room,center,eye,side,up,radius} of ports){
    camera.position.copy(eye)
    camera.up.copy(up)
    for(const [w,h] of [[1537,901],[413,843]])for(const tilt of [0,.31,-.69,1.43]){
      camera.aspect=w/h
      camera.zoom=1.67
      camera.updateProjectionMatrix()
      camera.lookAt(center)
      camera.rotateZ(tilt)
      camera.rotateY(Math.atan(.46*camera.aspect))
      camera.updateMatrixWorld()
      view.update(room,camera)
      assert.equal(view.window,room.id)
      assert.ok(view.windowRect(w,h,rect)>0)
      for(let i=0;i<32;i++){
        const a=i*Math.PI/16
        const p=center.clone().addScaledVector(side,radius*Math.cos(a)).addScaledVector(up,radius*Math.sin(a)).project(camera)
        if(Math.abs(p.x)>1||Math.abs(p.y)>1)continue
        const x=(1+p.x)*w*.5,y=(1+p.y)*h*.5
        assert.ok(x>=rect.x&&x<=rect.x+rect.z&&y>=rect.y&&y<=rect.y+rect.w,room.id)
      }
    }
  }
})

test('window presets keep their exterior view with a bounded scissor in portrait and landscape',()=>{
  const camera=new PerspectiveCamera(76,1,.021,800),rect=new Vector4(),sight=new Sightlines()
  for(const preset of Object.values<Viewpoint>(windows)){
    const room=modules[preset.room]
    camera.position.copy(room.world(...preset.eye))
    camera.up.copy(preset.up==='ceiling'?room.up:room.axis)
    if(preset.up==='back')camera.up.negate()
    camera.lookAt(room.world(...preset.aim))
    camera.updateMatrixWorld()
    for(const [w,h] of [[735,1533],[1280,720],[1627,677]]){
      camera.aspect=w/h
      camera.zoom=preset.zoom
      camera.updateProjectionMatrix()
      sight.update(room,camera)
      assert.equal(sight.window,room.id,preset.name)
      const area=sight.windowRect(w,h,rect)
      assert.ok(area>0&&area<=1,preset.name)
      assert.ok(rect.x>=0&&rect.y>=0&&rect.x+rect.z<=w&&rect.y+rect.w<=h)
      if(room.id==='cupola')assert.equal(area,1)
    }
  }
})
