import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,CubeCamera,Frustum,Group,Matrix4,PerspectiveCamera,Sphere,Vector3,Vector4,WebGLCoordinateSystem,WebGLCubeRenderTarget,type Camera} from 'three'
import {cabins,deckWindows,labPitch,modules,poiskHatchZ,poiskPorts} from '../src/station/layout'
import {Sightlines} from '../src/station/sightlines'
import {poiskGlass,PoiskShades} from '../src/station/poisk'
import {kiboAxis,kiboGlass,windowsOf} from '../src/station/window-layout'
import {windows,type Viewpoint} from '../src/station/viewpoints'

function volume(camera:PerspectiveCamera){
  camera.updateMatrixWorld()
  return new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
}

test('cabin draws past two doors use the first opening and leave other cameras alone',()=>{
  const sight=new Sightlines(),room=modules.unity
  const door=room.openings.find(o=>o.destination===modules.destiny)!
  const camera=new PerspectiveCamera(76,1.6,.021,200)
  camera.position.copy(door.center).addScaledVector(door.normal,-1.2)
  camera.up.copy(room.up)
  camera.lookAt(door.center)
  const main=volume(camera)
  assert.ok(sight.update(room,camera).has('harmony'))
  const opening=sight.section('destiny',main)
  assert.equal(sight.section('unity',main),main)
  assert.notEqual(opening,main)
  const through=sight.section('harmony',main)
  assert.deepEqual(through.planes,opening.planes)
  // The first opening admits both boxes, but Destiny's far bulkhead
  // hides the one above the passage to Harmony. Keep protruding gear.
  const next=modules.destiny.openings.find(o=>o.destination===modules.harmony)!
  const point=next.center.clone().addScaledVector(room.up,.98).addScaledVector(next.normal,.35)
  const sphere=new Sphere(point,.03),box=sphere.getBoundingBox(new Box3())
  assert.ok(opening.intersectsBox(box)&&opening.intersectsSphere(sphere))
  assert.ok(!through.intersectsBox(box)&&!through.intersectsSphere(sphere))
  box.expandByPoint(point.clone().addScaledVector(next.normal,-.42))
  assert.ok(through.intersectsBox(box))
  point.addScaledVector(room.up,-.45)
  assert.ok(through.intersectsSphere(sphere))
  const rim=door.connection.b.clone().addScaledVector(room.up,door.connection.radius)
  assert.ok(opening.containsPoint(rim))
  const side=new Vector3(.8,0,.99).unproject(camera)
  assert.ok(main.containsPoint(side)&&!opening.containsPoint(side))
  const shadow=camera.clone()
  shadow.position.y+=.25
  const other=volume(shadow)
  assert.equal(sight.section('destiny',other),other)
  camera.rotateY(Math.PI)
  const behind=volume(camera)
  sight.update(room,camera)
  assert.equal(sight.section('destiny',behind),behind)
})

test('a narrow look along the wide Unity end of PMA-1 still shows Zarya',()=>{
  const room=modules.unity,door=room.openings.find(o=>o.destination===modules.zarya)!
  const sight=new Sightlines(),camera=new PerspectiveCamera(76,.45,.021,200)
  const near=door.center.clone().addScaledVector(room.across,.618)
  const far=door.connection.b.clone().addScaledVector(room.across,.23)
  camera.position.copy(near).lerp(far,-.3/door.connection.length)
  camera.up.copy(room.up)
  camera.lookAt(far)
  camera.zoom=3.2
  camera.updateProjectionMatrix()
  // The cube probe's face cameras also have parent-relative positions.
  const mount=new Group()
  mount.position.copy(camera.position)
  camera.position.set(0,0,0)
  mount.add(camera)
  mount.updateMatrixWorld()
  const main=volume(camera)
  assert.ok(sight.update(room,camera).has('zarya'))
  const past=far.clone().lerp(near,-.25/door.connection.length)
  assert.ok(sight.section('zarya',main).intersectsSphere(new Sphere(past,.02)))
})

test('a partial draw through a hatch keeps the restrictions of both views',()=>{
  const sight=new Sightlines(),room=modules.unity
  const door=room.openings.find(o=>o.destination===modules.destiny)!
  const camera=new PerspectiveCamera(76,1.6,.021,200)
  camera.position.copy(door.center).addScaledVector(door.normal,-1.2)
  camera.up.copy(room.up)
  camera.lookAt(door.center)
  const main=volume(camera)
  sight.update(room,camera)
  const point=(x:number)=>new Vector3(x,0,.99).unproject(camera)
  const open=sight.section('destiny',main)
  assert.ok(open.containsPoint(point(-.1)))
  assert.ok(!open.containsPoint(point(.8)))
  sight.scissor(new Vector4(400,0,400,500),800,500)
  const slice=sight.section('destiny',main)
  assert.ok(slice.containsPoint(point(.1)))
  assert.ok(!slice.containsPoint(point(-.1)))
  assert.ok(!slice.containsPoint(point(.8)))
  assert.ok(sight.section('unity',main).containsPoint(point(.8)))
  sight.scissor(new Vector4(750,0,50,500),800,500)
  const whole=new Box3(new Vector3(-60,-60,-60),new Vector3(60,60,60))
  assert.ok(!sight.section('destiny',main).intersectsBox(whole))
  assert.ok(!sight.section('harmony',main).intersectsBox(whole))
  const other=volume(camera.clone().rotateY(.25))
  assert.equal(sight.section('destiny',other),other)
  sight.scissor(new Vector4(0,0,800,500),800,500)
  assert.ok(sight.section('destiny',main).containsPoint(point(.1)))
  sight.update(room,camera)
  assert.deepEqual(sight.section('destiny',main),open)
})

test('a moving crew member clips the main draw to the scissor for one frame',()=>{
  const sight=new Sightlines(),room=modules.unity
  const camera=new PerspectiveCamera(76,800/480,.021,200)
  camera.position.copy(room.center)
  camera.lookAt(modules.destiny.center)
  const main=volume(camera),rect=new Vector4(200,120,200,100)
  sight.update(room,camera)
  sight.scissor(rect,800,480)
  const draw=sight.section('unity',main)
  const point=(x:number,y:number)=>new Vector3(x/400-1,y/240-1,.9).unproject(camera)
  for(const x of [200,400])for(const y of [120,220])assert.ok(draw.containsPoint(point(x,y)))
  assert.ok(!draw.containsPoint(point(380,231)))
  assert.ok(!draw.containsPoint(point(186,137)))
  const mirror=camera.clone()
  mirror.rotateY(.001)
  const reflected=volume(mirror)
  assert.equal(sight.section('unity',reflected),reflected)
  sight.update(room,camera)
  assert.equal(sight.section('unity',main),main)
})

test('only the upward face of the Cupola reflection can see through the hatch',()=>{
  const cube=new CubeCamera(.035,6,new WebGLCubeRenderTarget(4))
  cube.coordinateSystem=WebGLCoordinateSystem
  cube.updateCoordinateSystem()
  cube.position.copy(modules.cupola.world(0,0,-.112))
  cube.updateMatrixWorld(true)
  const view=new Sightlines()
  const faces=cube.children.map(eye=>[...view.update(modules.cupola,eye as Camera)])
  assert.equal(faces.length,6)
  assert.deepEqual(faces.filter(ids=>ids.length>1),[['cupola','tranquility']])
  assert.equal(faces.flat().includes('leonardo'),false)
})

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
      const name=room.id+' / '+door.destination.id+' / '+k
      assert.ok(view.update(room,camera).has(door.destination.id),name)
      const past=target.clone().lerp(near,-.2/connection.length)
      const draw=view.section(door.destination.id,volume(camera))
      const sphere=new Sphere(past,.008)
      assert.ok(draw.intersectsBox(sphere.getBoundingBox(new Box3())),name)
      assert.ok(draw.intersectsSphere(sphere),name)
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
      for(const pane of windowsOf('kibo'))for(let i=0;i<32;i++){
        const a=i*Math.PI/16
        const p=pane.center.clone().add(new Vector3(Math.cos(a),Math.sin(a),0).multiplyScalar(.254))
          .applyMatrix4(room.transform).project(camera)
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

test('looking across the Kibo bulkhead hides the porch until a ray can clear both ends of a sleeve',()=>{
  const room=modules.kibo,view=new Sightlines(),rect=new Vector4()
  const camera=new PerspectiveCamera(58,1.6,.021,800)
  for(const side of [-1,1]){
    const x=kiboAxis(side),z=room.length/2,y=kiboGlass.height
    camera.position.copy(room.world(0,y,z-.106))
    camera.up.copy(room.up)
    camera.lookAt(room.world(x,y,z))
    camera.updateMatrixWorld()
    view.update(room,camera)
    assert.equal(view.window,undefined)
    assert.equal(view.windowRect(960,600,rect),0)
    camera.position.copy(room.world(x-side*.25,y,z-.106))
    const glass=room.world(x,y,z+kiboGlass.recess)
    camera.lookAt(glass)
    camera.updateMatrixWorld()
    view.update(room,camera)
    assert.equal(view.window,'kibo')
    assert.ok(view.windowRect(960,600,rect)>0)
    assert.ok(rect.x<480&&rect.x+rect.z>480&&rect.y<300&&rect.y+rect.w>300)
  }
})

test('the deep deck window in Destiny stays hidden behind its rim, even on a diagonal',()=>{
  const camera=new PerspectiveCamera(76,1.7,.021,800),sight=new Sightlines()
  const room=modules.destiny,deck=deckWindows.destiny!
  const glass=room.world(0,-room.radius-deck.depth,deck.offset)
  camera.up.copy(room.axis)
  for(const tilt of [0,.3,.7,1.1,1.5]){
    for(const [x,y,z,visible] of [
      [.182,.127,-2.71,false],
      [-.62,-.45,3.2,false],
      [0,0,deck.offset,true],
      [.32,-room.radius+.05,deck.offset,true],
      [0,-.844,deck.offset,true],
    ] as const){
      camera.position.copy(room.world(x,y,z))
      camera.lookAt(glass)
      camera.rotateZ(tilt)
      camera.updateMatrixWorld()
      sight.update(room,camera)
      assert.equal(sight.window,visible?'destiny':undefined,[x,y,z,tilt].join(','))
    }
  }
})

test('a ray passing just inside a deck rim still reaches the glass at any roll',()=>{
  const camera=new PerspectiveCamera(76,.48,.021,800),sight=new Sightlines()
  for(const id of ['destiny','nauka','zvezda'] as const){
    const room=modules[id],deck=deckWindows[id]!,height=deck.height??room.radius
    const size=id==='destiny'?.423:id==='zvezda'?.317:.307
    for(const offset of [-1,1])for(const z of [.31,.75,1.1]){
      const target=room.world(0,-height-deck.depth,deck.offset-offset*(deck.radius-.01))
      const edge=room.world(0,-height,deck.offset+offset*(size-.01))
      camera.position.copy(target).lerp(edge,1+z/deck.depth)
      camera.up.copy(room.axis)
      camera.lookAt(target)
      camera.rotateZ(.72)
      camera.updateMatrixWorld()
      sight.update(room,camera)
      assert.equal(sight.window,id)
    }
  }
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

test('the Poisk window wells block axial views but admit grazing rays and the open door',()=>{
  const room=modules.poisk,camera=new PerspectiveCamera(64,1,.021,800),sight=new Sightlines()
  camera.zoom=5
  camera.updateProjectionMatrix()
  camera.up.copy(room.axis)
  for(const [i,p] of poiskPorts.entries()){
    camera.position.copy(p.center).addScaledVector(p.normal,-.52).addScaledVector(room.axis,1.38)
    camera.lookAt(p.center)
    camera.updateMatrixWorld()
    sight.update(room,camera)
    assert.equal(sight.window,undefined)
    sight.update(room,camera,i)
    assert.equal(sight.window,'poisk')
    const r=poiskGlass.radius-.003
    const glass=room.world(p.side*poiskGlass.front,0,poiskHatchZ-r)
    const lip=glass.clone().addScaledVector(p.normal,-poiskGlass.depth).addScaledVector(room.axis,2*r)
    camera.position.copy(glass).lerp(lip,4)
    camera.lookAt(glass)
    camera.rotateZ(.72)
    camera.updateMatrixWorld()
    sight.update(room,camera)
    assert.equal(sight.window,'poisk')
  }
})

test('each Poisk plug exposes its full pressure ring from lift-off until reseating',()=>{
  const room=modules.poisk,shades=new PoiskShades()
  const sight=new Sightlines(),rect=new Vector4(),eye=new PerspectiveCamera(77,1,.021,800)
  for(const {center,normal,side} of poiskPorts)for(const [w,h] of [[1436,819],[407,881]]){
    eye.aspect=w/h
    eye.updateProjectionMatrix()
    eye.position.copy(center).addScaledVector(normal,-1.1).addScaledVector(room.up,.11)
    eye.up.copy(room.axis)
    eye.lookAt(center)
    eye.rotateZ(.41)
    eye.rotateY(-.19)
    eye.updateMatrixWorld()
    const draw=()=>{
      sight.update(room,eye,shades.pane)
      assert.equal(sight.window,'poisk')
      return sight.windowRect(w,h,rect)
    }
    const seated=draw()
    shades.exit(-side,1)
    assert.equal(draw(),seated)
    for(const travel of [.001,.23,.67,1,.79,.22,.001]){
      shades.exit(side,travel)
      assert.ok(draw()>seated)
      for(let i=0;i<72;i++){
        const a=i*Math.PI/36
        const p=center.clone().addScaledVector(room.up,.5*Math.cos(a)).addScaledVector(room.axis,.5*Math.sin(a)).project(eye)
        if(Math.abs(p.x)>1||Math.abs(p.y)>1)continue
        const x=(1+p.x)*w*.5,y=(1+p.y)*h*.5
        assert.ok(x>=rect.x&&x<=rect.x+rect.z&&y>=rect.y&&y<=rect.y+rect.w)
      }
    }
    shades.exit(side,0)
    assert.equal(draw(),seated)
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
      const small=room.id==='kibo'||!!deckWindows[room.id]
      assert.equal(!!sight.singlePort,small,preset.name)
      const area=sight.windowRect(w,h,rect)
      assert.ok(area>0&&area<=1,preset.name)
      assert.ok(rect.x>=0&&rect.y>=0&&rect.x+rect.z<=w&&rect.y+rect.w<=h)
    }
  }
})

test('the Cupola skips Earth facing the hatch but includes all seven window rims under roll',()=>{
  const room=modules.cupola,sight=new Sightlines(),rect=new Vector4()
  const camera=new PerspectiveCamera(76,1,.021,800)
  camera.position.copy(room.world(.04,.03,-.21))
  camera.up.copy(room.up)
  const panes=windowsOf(room.id)
  assert.equal(panes.length,7)
  for(const [w,h] of [[390,844],[1536,720]]){
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    camera.lookAt(room.start)
    camera.updateMatrixWorld()
    sight.update(room,camera)
    assert.equal(sight.window,undefined)
    for(const p of panes){
      const side=new Vector3().crossVectors(p.outward,p.up)
      for(let k=0;k<8;k++){
        const a=k*Math.PI/4
        const v=p.round?Math.sin(a):k%2?1:-1
        const u=p.round?Math.cos(a):k%4<2?1:-1
        const rim=p.center.clone().addScaledVector(p.up,v*p.height/2)
          .addScaledVector(side,u*(v>0?p.top:p.bottom)/2).applyMatrix4(room.transform)
        camera.lookAt(rim)
        camera.rotateZ(.83*k)
        camera.rotateY(.21)
        camera.updateMatrixWorld()
        sight.update(room,camera)
        assert.equal(sight.window,'cupola')
        assert.ok(sight.windowRect(w,h,rect)>0)
        rim.project(camera)
        const x=w*(1+rim.x)/2,y=h*(1+rim.y)/2
        assert.ok(x>=rect.x&&x<=rect.x+rect.z&&y>=rect.y&&y<=rect.y+rect.w)
      }
    }
  }
})
