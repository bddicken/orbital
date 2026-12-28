import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {connections} from './attachments'
import {Matrix4,Mesh,PerspectiveCamera,Raycaster,Vector2,Vector3,type Material} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {identify} from '../src/station/components'
import {Hull,requiresSupport} from '../src/flight/collision'
import {offsetForShip,shipCenter,visiting} from '../src/station/visitors'
import {modules} from '../src/station/layout'
import {windows} from '../src/station/viewpoints'
import {Overview} from '../src/flight/overview'
import type {Controls} from '../src/flight/controls'
import {Orbit} from '../src/orbit'

const vehicles=readFile('public/models/visitors.glb').then(async file=>{
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const {scene}=await loader.parseAsync(new Uint8Array(file).buffer,'')
  scene.updateMatrixWorld(true)
  return scene
})

test('each docked ship retains its own bounds, pick target and complete surface data',async()=>{
  const scene=await vehicles
  assert.deepEqual(scene.children.map(o=>o.userData.craft).sort(),visiting.map(s=>s.id).sort())
  for(const ship of visiting){
    const model=scene.children.find(o=>o.userData.craft===ship.id)!
    const origin=new Vector3(...ship.origin),axis=new Vector3(...ship.axis)
    const point=new Vector3(),offset=new Vector3()
    let first=Infinity,last=-Infinity,radius=0
    model.traverse(mesh=>{
      if(!(mesh instanceof Mesh))return
      const {position,normal,uv}=mesh.geometry.attributes
      assert.equal(normal.count,position.count)
      if(/^craft-(cells|fan|wing|print|shield)$/.test(mesh.material.name))assert.equal(uv.count,position.count)
      for(let i=0;i<position.count;i++){
        point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld)
        const z=offset.subVectors(point,origin).dot(axis)
        const lateral=offset.addScaledVector(axis,-z).length()
        if(lateral<1)first=Math.min(first,z)
        last=Math.max(last,z)
        radius=Math.max(radius,lateral)
      }
      assert.equal(identify({mesh,point,normal:axis}).ship,ship)
    })
    assert.ok(first<.1&&first>-.08,ship.id+' docking ring')
    assert.ok(last>7&&last<9.8,ship.id+' engine or trunk')
    assert.ok(radius>1.81&&radius<5.9,ship.id+' individual bounds')
  }
})

test('the open Dragon nose cap projects outboard of the docking tunnel',async()=>{
  const model=(await vehicles).getObjectByName('dragon')!
  const origin=new Vector3(...visiting.find(s=>s.id==='dragon')!.origin)
  const p=new Vector3()
  let rim=0
  model.traverse(mesh=>{
    if(!(mesh instanceof Mesh))return
    const attr=mesh.geometry.attributes.position
    for(let i=0;i<attr.count;i++){
      p.fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld).sub(origin)
      if(p.y<-.07){
        assert.ok(p.x>1.15,'open cap intrudes into the adapter')
        if(p.y< -1.47)rim++
      }
    }
  })
  assert.ok(rim>50,'missing far edge of the deployed cover')
})

test('Dragon has four clear forward bells and a hollow cap after compression',async()=>{
  const model=(await vehicles).getObjectByName('dragon')!
  const ship=visiting.find(s=>s.id==='dragon')!
  const center=new Vector3(...ship.origin),out=new Vector3(...ship.axis),up=new Vector3(...ship.vertical)
  const right=new Vector3().crossVectors(up,out)
  const point=(r:number,a:number)=>center.clone().addScaledVector(up,r*Math.sin(a)).addScaledVector(right,r*Math.cos(a))
  const sample=(r:number,a:number)=>{
    const hits=new Raycaster(point(r,a),out,0,.5).intersectObject(model,true)
    assert.equal(hits.length,1,'gap or overlapping layers on the nose')
    return hits[0].distance
  }
  for(const n of [-5,-1,1,5]){
    const a=n*Math.PI/6
    const bell=sample(.818,a+.002)
    const lip=sample(.82,a-Math.sign(Math.sin(2*a))*.19)
    assert.ok(bell>.34&&bell<.351&&bell-lip>.20,'shallow forward port')
  }
  const normal=out.clone().applyAxisAngle(right,115*Math.PI/180)
  const rim=center.clone().addScaledVector(up,1.117).addScaledVector(out,.285)
    .add(up.clone().multiplyScalar(-1.117).applyAxisAngle(right,115*Math.PI/180))
    .addScaledVector(normal,.068).addScaledVector(right,.011)
  const hits=new Raycaster(rim,normal.negate(),0,1).intersectObject(model,true)
  assert.equal(hits.length,2)
  assert.ok(hits[0].distance>.59&&hits[1].distance>.89,'the well must be recessed inside the curved shield')
})

test('inspection keeps each deployed vehicle in frame on rotation and releases framing after input',async()=>{
  const scene=await vehicles,overview=new Overview()
  const camera=new PerspectiveCamera(40,1,.021,800)
  const frame=new Orbit().frame(Date.parse('2026-12-24T06:18:00Z'))
  const controls={key:()=>0,sensitivity:1,pan:new Vector2(),look:new Vector2(),zoom:0} as unknown as Controls
  const p=new Vector3(),toScreen=new Matrix4()
  for(const ship of visiting)for(const side of [-1,1]){
    const model=scene.getObjectByName(ship.id)!
    const center=new Vector3(...ship.origin).addScaledVector(new Vector3(...ship.axis),shipCenter(ship))
    overview.inspect(center,new Vector3(...offsetForShip(ship,side)),model)
    for(const aspect of [1.92,.39,.682,.92,1,1.18,2.4,.476]){
      camera.aspect=aspect
      camera.updateProjectionMatrix()
      overview.tick(camera,controls,frame,1/60)
      camera.updateMatrixWorld()
      let x=0,y=0,z=0
      model.traverse(m=>{
        if(!(m instanceof Mesh))return
        const position=m.geometry.attributes.position
        toScreen.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(m.matrixWorld)
        for(let i=0;i<position.count;i++){
          p.fromBufferAttribute(position,i).applyMatrix4(toScreen)
          x=Math.max(x,Math.abs(p.x))
          y=Math.max(y,Math.abs(p.y))
          z=Math.max(z,Math.abs(p.z))
        }
      })
      assert.ok(x<.87&&y<.84&&z<1,ship.id+' cropped at '+aspect)
      assert.ok(Math.max(x,y)>.56,ship.id+' too distant at '+aspect)
    }
    overview.zoomBy(-.39)
    overview.tick(camera,controls,frame,1/60,true)
    const eye=camera.position.clone()
    camera.aspect=1.92
    overview.tick(camera,controls,frame,1/60)
    assert.ok(camera.position.distanceTo(eye)<.0001,ship.id+' interrupted manual zoom')
  }
})

test('a drag on the first inspection frame starts at the fitted view and takes control',async t=>{
  const scene=await vehicles,frame=new Orbit().frame(Date.parse('2026-12-24T06:18:00Z'))
  const prior=Object.getOwnPropertyDescriptor(globalThis,'innerHeight')
  Object.defineProperty(globalThis,'innerHeight',{value:800,configurable:true})
  t.after(()=>{
    if(prior)Object.defineProperty(globalThis,'innerHeight',prior)
    else Reflect.deleteProperty(globalThis,'innerHeight')
  })
  for(const ship of visiting)for(const aspect of [.39,1.92]){
    const model=scene.getObjectByName(ship.id)!
    const center=new Vector3(...ship.origin).addScaledVector(new Vector3(...ship.axis),shipCenter(ship))
    const inspect=(dx:number,pan=new Vector2())=>{
      const camera=new PerspectiveCamera(40,aspect,.021,800),overview=new Overview()
      const controls={key:()=>0,sensitivity:1,pan,look:new Vector2(dx,0),zoom:0} as unknown as Controls
      overview.inspect(center,new Vector3(...offsetForShip(ship,-1)),model)
      overview.tick(camera,controls,frame,1/60,true)
      return {camera,overview,controls}
    }
    const reference=inspect(0).camera
    const panned=inspect(0,new Vector2(8,-6)).camera
    const offset=panned.position.clone().sub(reference.position).applyQuaternion(reference.quaternion.clone().invert())
    assert.ok(offset.normalize().distanceTo(new Vector3(-.8,-.6,0))<1e-9,ship.id+' first pan')
    const {camera,overview,controls}=inspect(.8)
    const rotation=reference.quaternion.angleTo(camera.quaternion)
    assert.ok(rotation>.003&&rotation<.004,ship.id+' first turn')
    assert.ok(reference.position.distanceTo(camera.position)<.25,ship.id+' first frame jumped')
    const eye=camera.position.clone()
    controls.look.set(0,0)
    camera.aspect=1/aspect
    overview.tick(camera,controls,frame,1/60)
    assert.ok(camera.position.distanceTo(eye)<.0001,ship.id+' recentered after dragging')
  }
})

test('Dragon glass and rocket ports are recessed while the hatch and ink follow the hull',async()=>{
  const model=(await vehicles).getObjectByName('dragon')!
  const ship=visiting.find(s=>s.id==='dragon')!
  const axis=new Vector3(...ship.axis),up=new Vector3(...ship.vertical)
  const right=new Vector3().crossVectors(up,axis)
  function sample(angle:number,z:number,finish:string){
    const a=angle*Math.PI/180
    const outward=up.clone().multiplyScalar(Math.sin(a)).addScaledVector(right,Math.cos(a))
    const origin=new Vector3(...ship.origin).addScaledVector(axis,z).addScaledVector(outward,2.5)
    const hits=new Raycaster(origin,outward.negate(),0,2.5).intersectObject(model,true)
    assert.equal(hits.length,1,'overlapping or open faces at '+angle+'°, '+z+' m')
    const mesh=hits[0].object as Mesh
    const name=(mesh.material as Material).name
    if(name==='craft-hull'){
      const color=mesh.geometry.attributes.color
      const tag=Math.round(2*color.getW(hits[0].face!.a))
      assert.equal(['rubber','paint','metal'][tag],finish)
    }else assert.equal(name,'craft-'+finish)
    return 2.5-hits[0].distance
  }
  const r=sample(90,1.742,'paint')
  for(const side of [-1,1]){
    assert.ok(sample(-90+side*28,1.742,'visor')<r-.068)
    for(const z of [2.44,2.635]){
      const nose=sample(90,z,'paint')
      for(const center of [-90,90])assert.ok(sample(center+side*25.45,z,'rubber')<nose-.069)
    }
    for(const face of [-90,90])
      assert.ok(Math.abs(sample(face+side*45,1.742,'print')-r)<.045)
  }
  for(const angle of [-97,-90,-83,-76]){
    const offset=sample(angle,1.742,'paint')-r
    assert.ok(offset>0&&offset<.004)
  }
})

test('Cygnus wing faces share a single shadow surface with separate front and reverse tiles',async()=>{
  const model=(await vehicles).getObjectByName('cygnus')!
  const mesh=model.children.find(m=>m instanceof Mesh&&m.material.name==='craft-fan') as Mesh
  const {normal,uv}=mesh.geometry.attributes
  const [dx,dy]=(mesh.material as Material).userData.reverseUV
  assert.ok(Math.abs(dx)>.4)
  for(let i=0;i<uv.count;i++){
    assert.ok(new Vector3().fromBufferAttribute(normal,i).transformDirection(mesh.matrixWorld).y<-.98)
    for(const t of [0,1]){
      const x=uv.getX(i)+dx*t,y=uv.getY(i)+dy*t
      assert.ok(x>0&&x<1&&y>0&&y<1)
    }
  }
  // One interior ray per gore. Avoid the hub and the radial frame.
  for(const s of [-1,1])for(let j=0;j<10;j++){
    const angle=(j+.3)*Math.PI/5
    const eye=new Vector3(-4.447+Math.cos(angle),-19,s*3.43+Math.sin(angle))
    const hits=new Raycaster(eye,new Vector3(0,1,0)).intersectObject(mesh,false)
    assert.equal(hits.length,1)
  }
})

test('both UltraFlex wings have open vents through every half-gore, surrounded by film',async()=>{
  const model=(await vehicles).getObjectByName('cygnus')!
  const mesh=model.children.find(m=>m instanceof Mesh&&m.material.name==='craft-fan') as Mesh
  const ray=new Raycaster(undefined,new Vector3(0,1,0))
  for(const s of [-1,1])for(let i=0;i<10;i++){
    const a=(i+.5)*Math.PI/5
    const sample=(r:number,t:number)=>{
      const x=3.43+r*Math.cos(a)-t*Math.sin(a)
      const y=(i<5?.034:-.034)+r*Math.sin(a)+t*Math.cos(a)
      ray.ray.origin.set(-4.447+s*y,-19,-s*x)
      return ray.intersectObject(mesh,false).length
    }
    for(const sign of [-1,1])for(const [r,t] of [[.432,.075],[1.432,.1325]]){
      assert.equal(sample(r,sign*t),0)
      for(const d of [-.042,.042])assert.equal(sample(r+d,sign*t),1)
    }
  }
})

test('Cygnus XL has four shield courses, flush markings, a recessed bell and an aft grapple',async()=>{
  const model=(await vehicles).getObjectByName('cygnus')!
  const ship=visiting.find(s=>s.id==='cygnus')!
  const axis=new Vector3(...ship.axis),up=new Vector3(...ship.vertical),right=up.clone().cross(axis)
  const point=(z:number)=>new Vector3(...ship.origin).addScaledVector(axis,z)
  for(let k=0;k<4;k++)for(let i=0;i<6;i++)for(const panel of [.34,1.01]){
    const a=(i+.5)*Math.PI/3+.117
    const dir=up.clone().multiplyScalar(Math.sin(a)).addScaledVector(right,Math.cos(a))
    const eye=point(.51+k*1.41+panel).addScaledVector(dir,2)
    const hits=new Raycaster(eye,dir.negate(),0,2).intersectObject(model,true)
    const finish=k===1&&i%3===1?'print':k===1&&i===0?'film':'shield'
    assert.equal(hits.length,1,'gap or overlapping faces on '+finish+' in course '+k)
    assert.equal(((hits[0].object as Mesh).material as Material).name,'craft-'+finish)
  }
  const fromAft=(x:number,y:number)=>{
    const eye=point(9).addScaledVector(right,x).addScaledVector(up,y)
    return 9-new Raycaster(eye,axis.clone().negate()).intersectObject(model,true)[0].distance
  }
  assert.ok(Math.abs(fromAft(.003,.798)-8)<.002)
  assert.ok(fromAft(.139,.015)-fromAft(.011,.017)>.35)
})

test('the Cupola sees the berthed cargo module and a gold UltraFlex backing through the nadir pane',async()=>{
  const scene=await vehicles
  const {eye,aim}=windows.cargo,room=modules.cupola
  const observer=room.world(...eye)
  const sight=new Raycaster(observer,room.world(...aim).sub(observer).normalize())
  const barrel=sight.intersectObject(scene,true)[0]
  assert.equal(barrel.object.parent?.userData.craft,'cygnus')
  assert.ok(barrel.distance>4&&barrel.distance<8)
  const center=room.world(...windows.nadir.eye)
  const wing=new Vector3(-4.15,-14.6,-3.58)
  const ray=new Raycaster(center,wing.sub(center).normalize())
  const fan=ray.intersectObject(scene,true)[0]
  assert.ok(fan.object instanceof Mesh&&fan.object.material.name==='craft-fan')
  assert.ok(fan.face!.normal.clone().transformDirection(fan.object.matrixWorld).dot(ray.ray.direction)>0)
})

test('Russian wings have one cell sheet per leaf, two faces and gaps between the frames',async()=>{
  const scene=await vehicles
  for(const ship of visiting.filter(s=>s.id==='soyuz'||s.id.startsWith('progress'))){
    const model=scene.getObjectByName(ship.id)!
    const axis=new Vector3(...ship.axis),up=new Vector3(...ship.vertical)
    const x=up.clone().cross(axis),normal=up.applyAxisAngle(x,ship.tilt),z=x.clone().cross(normal)
    const base=new Vector3(...ship.origin).addScaledVector(axis,5.475)
    const hits=(along:number,across:number)=>{
      const eye=base.clone().addScaledVector(x,along).addScaledVector(z,across).add(normal)
      return new Raycaster(eye,normal.clone().negate(),0,2).intersectObject(model,true)
    }
    for(const s of [-1,1])for(let i=0;i<4;i++){
      const center=s*(2.092+i*.924)
      const leaf=hits(center+.112,.277)
      assert.equal(leaf.length,1,ship.id+' leaf '+i)
      const mesh=leaf[0].object as Mesh,mat=mesh.material as Material
      assert.equal(mat.name,'craft-wing')
      assert.ok(requiresSupport(mesh))
      const [dx,dy]=mat.userData.reverseUV,{x:u,y:v}=leaf[0].uv!
      assert.ok(Math.hypot(dx,dy)>.17)
      assert.ok(u+dx>0&&u+dx<1&&v+dy>0&&v+dy<1)
      const [left,top,w,h]=mat.userData.leafUV
      assert.ok(Math.abs((u-left)/w-.5-.112/.838)<.001)
      assert.ok(Math.abs((v-top)/h-.5-.277/1.696)<.001)
      // A single quad samples the occlusion bake only inside the rails,
      // making the entire panel as dark as its four corners.
      const {a,b,c,normal:face}=leaf[0].face!
      const color=mesh.geometry.attributes.color
      assert.ok(Math.min(...[a,b,c].map(i=>color.getX(i)))>.55,ship.id+' shaded across the open sheet')
      assert.ok(face.clone().transformDirection(mesh.matrixWorld).dot(normal)>.999)
      if(i<3){
        const joint=center+s*.462
        for(const offset of [-.015,0,.015])assert.equal(hits(joint+offset,.277).length,0)
        assert.equal(hits(joint,-.858).length,0)
        for(const end of [-.833,.833])assert.ok(hits(joint,end).length>0,ship.id+' missing hinge')
      }
      // The outer junction moves off the middle harness to the corner.
      const housing=(x:number,z:number)=>hits(center-s*x,z).some(hit=>
        hit.object instanceof Mesh&&hit.object.material.name==='craft-hull')
      assert.equal(housing(.259,.047),i<3)
      assert.equal(housing(.382,-.7),i===3)
    }
  }
})

test('a pick on a visiting solar array clips to the frame of the same spacecraft',async()=>{
  const scene=await vehicles,hull=new Hull()
  const meshes:Mesh[]=[]
  scene.traverse(m=>{if(m instanceof Mesh)meshes.push(m)})
  await hull.prepare(meshes)
  for(const s of [-1,1])for(const side of [-1,1]){
    const eye=new Vector3(-4.447+.827,-14.602+side*3,s*3.58)
    const hit=hull.contact(eye,new Vector3(0,-side,0))!
    assert.ok(requiresSupport(hit.mesh))
    const anchor=hull.support(eye,hit)
    assert.ok(anchor&&!requiresSupport(anchor.mesh))
    assert.equal(anchor.mesh.parent,hit.mesh.parent)
  }
})

test('the docked reflector booms and drums leave both parabolic faces clear',async()=>{
  const scene=await vehicles
  for(const ship of visiting.filter(s=>s.id==='soyuz'||s.id.startsWith('progress'))){
    const model=scene.getObjectByName(ship.id)!
    const axis=new Vector3(...ship.axis),up=new Vector3(...ship.vertical),x=up.clone().cross(axis)
    for(const bottom of [false,true]){
      const out=bottom?up.clone().negate():x,across=bottom?x:up
      const center=new Vector3(...ship.origin).addScaledVector(out,bottom?1.57:1.729)
      const z=bottom?1.06:1.158
      // Include the inboard edge directly over the boom. Avoid the
      // narrow bridge which stands across the front of the aperture.
      for(const radius of [.066,.143,.198,.224,.243])for(let i=0;i<12;i++){
        if(i===3||i===9)continue
        const a=i*Math.PI/6
        const eye=center.clone().addScaledVector(out,radius*Math.cos(a)).addScaledVector(across,radius*Math.sin(a))
        const hit=new Raycaster(eye,axis,0,1.4).intersectObject(model,true)[0]
        assert.equal(((hit?.object as Mesh)?.material as Material)?.name,'craft-print',ship.id+' obscured reflector')
        const expected=z+.116*(1-(radius/.248)**2)
        assert.ok(Math.abs(hit.distance-expected)<.0015,ship.id+' reflector profile')
      }
    }
  }
})

test('Soyuz and Progress markings replace the blanket on both sides of the vessel',async()=>{
  const scene=await vehicles
  for(const ship of visiting.filter(s=>s.id==='soyuz'||s.id.startsWith('progress'))){
    const model=scene.getObjectByName(ship.id)!
    const cargo=ship.id!=='soyuz'
    const axis=new Vector3(...ship.axis),up=new Vector3(...ship.vertical),x=up.clone().cross(axis)
    for(const side of [-1,1]){
      const surface=(z:number,offset:number,name:string)=>{
        // Cast from just above the blanket, underneath the projecting
        // reflector. Count every layer between the eye and the axis.
        const eye=new Vector3(...ship.origin).addScaledVector(axis,z).addScaledVector(x,offset).addScaledVector(up,side*1.24)
        const ray=new Raycaster(eye,up.clone().multiplyScalar(-side),0,1.24)
        const hits=ray.intersectObject(model,true)
        assert.equal(hits.length,1,ship.id+' behind '+name+' at '+z)
        assert.equal(((hits[0].object as Mesh).material as Material).name,'craft-'+name)
      }
      for(const sign of [-1,1]){
        surface(cargo?1.263:1.137,sign*.15,'print')
        surface(cargo?1.384:1.105,sign*(cargo?.592:.419),'print')
      }
      surface(cargo?1.735:1.414,.011,'print')
      // Clear the handle at the centre of the lower cover.
      surface(cargo?2.282:1.91,.111,'soft')
    }
  }
})

test('all visiting spacecraft fittings connect to their hulls after compression',async()=>{
  const scene=await vehicles
  for(const ship of visiting){
    const model=scene.getObjectByName(ship.id)!
    const positions:number[]=[],indices:number[]=[]
    const point=new Vector3()
    model.traverse(m=>{
      if(!(m instanceof Mesh))return
      const p=m.geometry.attributes.position,base=positions.length/3
      for(let i=0;i<p.count;i++)
        positions.push(...point.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld).toArray())
      for(const i of m.geometry.index!.array)indices.push(base+i)
    })
    const root=connections(positions,indices)
    assert.equal(new Set(indices.map(root)).size,1,ship.name+' disconnected parts')
  }
})
