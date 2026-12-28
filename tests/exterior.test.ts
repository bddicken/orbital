import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {RailProfiles} from '../src/station/rail-profile'
import {Group,MeshStandardMaterial,Mesh,Vector3,Box3,Matrix4,PerspectiveCamera} from 'three'
import {inflateSync} from 'node:zlib'
import {workLamps,workMapSize,restoreDepths} from '../src/render/work-lights'
import {serviceTargets,isServiceTarget,steppedBearing,type ServiceWing} from '../src/station/service-arrays'
import {joints,isWing} from '../src/station/angles'
import {inspectEquipment} from '../src/flight/inspection'
import {frameModel} from '../src/flight/framing'
import {offsetForShip,shipCenter,visiting} from '../src/station/visitors'
import {Site} from '../src/flight/site'
import {Tether} from '../src/flight/tether'
import {Rail} from '../src/flight/rail'
import {evaClearance,flexible,requiresSupport} from '../src/flight/collision'
import {accessible,modules,poiskPorts} from '../src/station/layout'
import {poiskGlass} from '../src/station/poisk'
import {installCoolers} from '../src/station/pvr'
import {Shutters,shutterIndices,domeStep,paneNormal,paneVertical,domeGlass} from '../src/station/cupola'
import {Radiators} from '../src/station/thermal'
import {ArrayDrive} from '../src/station/arrays'
import {Canadarm} from '../src/station/canadarm'
import {Orbit} from '../src/orbit'
import {Observation,PassFinder} from '../src/flight/observation'
import landmarks from '../src/flight/landmarks.json'
import {ArmRide} from '../src/flight/robotics'
import {Passage} from '../src/flight/airlock'
import {blanketPivot,questOrigin,blanketTravel} from '../src/station/quest'
import {spacewalk} from './astronaut'
import {checkCrewLock,checkHatchLight} from './quest-exterior'
import {checkAccordion,checkBlanketBox,checkRepairView,checkRollout,checkRolloutHolds} from './solar-blankets'
import {Pilot,sorties,type Sortie} from '../src/flight/pilot'

test('EVA routes wrap and unwind on the actual station and vehicle meshes',async t=>{
// The GLB coordinates are in the builder's reference pose. Suppress
// texture loading in Node but keep local transforms and all geometry.
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
loader.register(parser=>{parser.json.materials=parser.json.materials.map((m:{name:string})=>({name:m.name}));return {name:"Untextured"}})
const pilot=new Pilot(),{hull,tether,position}=pilot,meshes:Mesh[]=[]
const cover=new Group(),assembly=new Group(),arm=new Canadarm()
let drive:ArrayDrive|undefined,radiators:Radiators|undefined
const load=async(path:string)=>{
 const buffer=await readFile('public/models/'+path+'.glb')
 return (await loader.parseAsync(new Uint8Array(buffer).buffer,'')).scene
}
for(const path of ['station','worksites','visitors','hardware']){
 const scene=await load(path)
 if(path==='station'){
   drive=checkArrayDrive(scene,await load('truss'))
   drive.service.install(await load('service'),()=>{})
   drive.coolers=installCoolers(drive.banks,await load('pvr'),()=>{})
   radiators=new Radiators(scene)
   const cooling=await load('cooling')
   for(const o of [...scene.children])if(o.userData.joint)radiators.attach(o,cooling)
 }
 if(path==='hardware'){
   arm.install(scene)
   const flap=scene.children.find(o=>o.userData.part==='Thermal cover')!
   cover.position.copy(blanketPivot)
   flap.position.sub(blanketPivot)
   cover.add(flap)
   scene.add(cover)
 }
 scene.updateMatrixWorld(true)
 assembly.add(scene)
 scene.traverse(o=>{if(o instanceof Mesh&&!o.userData.detail&&(path!=='worksites'||o.userData.layer==='solid'))meshes.push(o)})
 if(path==='worksites')radiators!.attachFittings(scene)
}
const shutters=new Shutters()
shutters.install(assembly,await load('cupola'),o=>{if(o instanceof Mesh)meshes.push(o)})
assembly.updateMatrixWorld(true)
await t.test('only the equipment behind the glazing receives cabin light',()=>{
  let monitors=0,near=0,far=0,inside=0,deep=0
  const p=new Vector3(),local=shutters.base.matrixWorld.clone().invert()
  shutters.lids.traverse(o=>{if(o instanceof Mesh)assert.ok(!o.geometry.attributes._cabin)})
  shutters.base.traverse(o=>{
    if(!(o instanceof Mesh))return
    const {position,_cabin:light}=o.geometry.attributes
    if(o.material.name==='exterior-glazing')assert.ok(!light)
    if(!light)return
    assert.equal(light.itemSize,2)
    assert.ok(light.normalized)
    for(let i=0;i<light.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld).applyMatrix4(local)
      const value=2*light.getX(i)**2
      if(p.x*p.x+p.y*p.y>1.045**2&&p.z>-.45)assert.equal(value+light.getY(i),0)
      if(light.getY(i)){
        assert.ok(Math.abs(p.x)<.39&&p.y<-.44&&Math.abs(p.z+.247)<.14)
        monitors++
      }
      if(p.z< -3.2){far+=value;deep++}
      else if(p.z>0&&value>0){near+=value;inside++}
    }
  })
  assert.ok(monitors>0&&inside>0&&deep>0)
  assert.ok(far/deep>4*near/inside)
})
await t.test('the two Quest lamps reach the throat and inner lining without lighting the top of the blanket',()=>{
  checkHatchLight(meshes)
})
new RailProfiles().install(assembly,new MeshStandardMaterial())
pilot.handrails.load(assembly)
await hull.prepare(meshes)
await t.test('the station clears the solar panels in both visiting vehicle views',()=>{
  const camera=new PerspectiveCamera(40),point=new Vector3(),ray=new Vector3()
  for(const ship of visiting){
    const model=assembly.getObjectByName(ship.id)!
    const center=new Vector3(...ship.origin).addScaledVector(new Vector3(...ship.axis),shipCenter(ship))
    const panel=model.children.find(part=>part instanceof Mesh&&/^craft-(cells|fan|wing)$/.test(part.material.name)) as Mesh
    const position=panel.geometry.attributes.position
    for(const side of [-1,1])for(const aspect of [.39,.8,1.92]){
      camera.aspect=aspect
      const offset=new Vector3(...offsetForShip(ship,side))
      const {target,distance}=frameModel(model,center,offset,camera)
      const eye=target.addScaledVector(offset,distance/offset.length())
      if(!Array.isArray(panel.material)&&panel.material.name==='craft-wing'){
        // A clear sightline alone can leave both tilted wings edge-on.
        const normal=new Vector3().fromBufferAttribute(panel.geometry.attributes.normal,0).transformDirection(panel.matrixWorld)
        const base=new Vector3(...ship.origin).addScaledVector(new Vector3(...ship.axis),5.475)
        assert.ok(Math.abs(normal.dot(ray.subVectors(eye,base).normalize()))>.38,ship.id+' edge-on at '+aspect)
      }
      // A hull, frame or wing on this vehicle can hide its own cells.
      for(let i=0;i<position.count;i++){
        point.fromBufferAttribute(position,i).applyMatrix4(panel.matrixWorld)
        const hit=hull.contact(eye,ray.subVectors(point,eye).normalize(),point.distanceTo(eye))
        assert.ok(!hit||hit.mesh.parent===model,ship.id+' array obscured at '+aspect)
      }
    }
  }
})
const depths=restoreDepths(new Uint8Array(inflateSync(await readFile('public/models/work-lights.bin'))))
for(const [i,{origin,forward,basis,samples}] of workLamps.entries()){
  const cover=hull.contact(origin,forward.clone().negate(),.04,.0001)
  assert.equal(cover?.element,i===0?298:536,'light is seated on the matching housing')
  const world=basis.clone().transpose()
  for(const [k,offset] of samples.entries()){
    const from=new Vector3(offset.x,offset.y,0).applyMatrix3(world).add(origin)
    for(const [u,v] of [[0,0],[.22,0],[0,.14],[0,-.31]]){
      const x=Math.floor((.5+u/3)*workMapSize),y=Math.floor((.5+v/3)*workMapSize)
      const direction=new Vector3((x+.5)*3/workMapSize-1.5,(y+.5)*3/workMapSize-1.5,1)
        .applyMatrix3(world).normalize()
      const point=hull.raycast(from,direction,18,.001)
      const depth=point?Math.min(16,point.sub(from).dot(forward)):16
      const row=(i*samples.length+k)*workMapSize+y
      const sample=depths[row*workMapSize+x]*16/65535
      assert.ok(Math.abs(sample-depth)<.012,'lamp '+i+' at '+u+','+v+' expected '+depth+' got '+sample)
    }
  }
}
assert.equal(pilot.handrails.count,2205)
function checkGrip(span:number[],normal:Vector3,cover:Mesh,distance=.56){
  const inward=normal.clone().negate()
  const mid=new Vector3().fromArray(span).add(new Vector3().fromArray(span,3)).multiplyScalar(.0005)
  const eye=mid.clone().addScaledVector(normal,distance)
  const grip=pilot.handrails.pick(eye,inward,pilot.attitude,hull)
  assert.ok(grip&&grip.point.distanceTo(mid)<.001,'missed grip on '+cover.userData.worksite)
  const hit=hull.contact(eye,inward,distance+.02)
  assert.ok(hit?.mesh===cover,'blocked grip')
  assert.ok(pilot.handrails.shaft(hit.point))
  const anchor=pilot.handrails.anchor(eye,hull,distance+.02)
  if(cover.userData.poiskSide){
    assert.ok(!anchor||anchor.mesh!==cover,'leave the moving plug free of the tether')
  }else assert.ok(anchor&&anchor.point.distanceTo(mid)<.015,'tether missed the grip')
  assert.ok(!hull.obstruction(mid.clone().addScaledVector(inward,.024),mid.clone().addScaledVector(inward,.062),.006))
  return grip
}
await t.test('each end of the rigid umbilical takes one glove and clears the tether hook',()=>{
  const rig=meshes.find(m=>m.userData.worksite==='Destiny rigid umbilical')!
  const normal=new Vector3(0,-.9948355,-.1015004).normalize()
  assert.equal(rig.userData.spans.length,2)
  for(const span of rig.userData.spans){
    const grip=checkGrip(span,normal,rig,.46)
    assert.equal(grip.twoHands,false)
    assert.ok(grip.fit&&Math.abs(grip.fit.section.wide.z)>.99)
  }
})
await t.test('the two short Kibo boom grips admit one glove and have room behind the rail for a tether hook',()=>{
  const boom=meshes.find(m=>m.userData.worksite==='Kibo main arm')!
  const spans:number[][]=boom.userData.spans
  assert.equal(spans.length,2)
  for(const span of spans){
    // Farther out the upper arm is close to a second rail on the lab.
    const grip=checkGrip(span,new Vector3(0,0,span[1]<0?1:-1),boom,.46)
    assert.equal(grip.twoHands,false)
    assert.ok(grip.fit&&Math.abs(grip.fit.section.wide.x)>.999)
  }
})
await t.test('the four clear arcs of the Quest guard rail support a hook between the gloves',()=>{
  const frame=meshes.find(m=>m.userData.worksite==='Quest exit rail')!
  const curves:number[][]=frame.userData.gripPaths
  assert.equal(curves.length,4)
  const line=new Tether(hull,pilot.handrails),look=new Vector3(0,1,0)
  for(const path of curves){
    const rail=new Rail(path),centre=new Vector3(),axis=new Vector3()
    for(const f of [.2,.5,.8]){
      rail.at(rail.length*f,centre,axis)
      const eye=centre.clone().addScaledVector(look,-.52)
      const up=axis.clone().cross(look)
      const attitude=pilot.attitude.clone().setFromRotationMatrix(new Matrix4().lookAt(eye,centre,up))
      const hit=hull.contact(eye,look,.54)!
      assert.equal(hit.mesh,frame)
      line.attach(eye,hit.point,hit)
      assert.ok(line.onRail&&line.anchor.distanceTo(centre)<.002)
      assert.ok(Math.abs(line.bar.dot(axis))>.999)
      const grip=pilot.handrails.pick(eye,look,attitude,hull,line.anchor)
      assert.ok(grip&&grip.fit&&grip.clearForHook(line.anchor))
      assert.equal(grip.fit.section.depth,.0125)
      assert.equal(grip.twoHands,f===.5)
      for(const side of grip.twoHands?[-1,1]:[grip.side]){
        const palm=grip.hand(side,new Vector3())
        const surface=hull.contact(palm.clone().addScaledVector(look,-.05),look,.07)
        assert.ok(surface?.mesh===frame)
        assert.ok(Math.abs(surface.point.distanceTo(palm)-.01657)<.0014)
        assert.ok(!hull.obstruction(palm.clone().addScaledVector(look,.026),palm.clone().addScaledVector(look,.065),.006))
      }
    }
  }
})
await t.test('both target grips and the long striped hold on the Poisk adapter accept a glove and hook',()=>{
  const carrier=meshes.find(m=>m.userData.worksite==='Poisk equipment')!
  const spans:number[][]=carrier.userData.spans
  assert.equal(spans.length,3)
  for(const span of spans.slice(0,2))checkGrip(span,new Vector3(.9816,0,-.1907).normalize(),carrier)
  checkGrip(spans[2],new Vector3(.52994,0,.84803).normalize(),carrier)
})
await t.test('the two carriers on each Strela can be reached and clipped from clear space',()=>{
  for(const name of ['Poisk Strela','Zarya Strela']){
    const crane=meshes.find(m=>m.userData.worksite===name)!
    const spans:number[][]=crane.userData.spans
    assert.equal(spans.length,6)
    const line=new Tether(hull,pilot.handrails)
    const points=spans.map(s=>new Vector3().fromArray(s).add(new Vector3().fromArray(s,3)).multiplyScalar(.0005))
    for(const [i,span] of spans.entries()){
      const point=points[i],axis=new Vector3().fromArray(span,3).sub(new Vector3().fromArray(span)).normalize()
      const first=i<3?0:3
      const hub=new Vector3().add(points[first]).add(points[first+1]).add(points[first+2]).divideScalar(3)
      // Zarya has nearby blankets and a rail. A direct sightline can
      // start inside them, so require a full suit clearance as well.
      const outward=point.clone().sub(hub).normalize()
      const clear=[0,.38,-.38,.7,-.7,1,-1,1.23,-1.23].some(a=>{
        const n=outward.clone().applyAxisAngle(axis,a)
        return [.55,.44,.71].some(d=>{
          const eye=point.clone().addScaledVector(n,d),look=n.clone().negate()
          if(hull.near(eye,evaClearance+.01))return false
          const hit=hull.contact(eye,look,d+.02)
          if(hit?.mesh!==crane||Math.abs(hit.point.distanceTo(point)-.0127)>.002)return false
          const pose=pilot.attitude.clone().setFromRotationMatrix(new Matrix4().lookAt(eye,point,axis))
          const grip=pilot.handrails.pick(eye,look,pose,hull)
          if(!grip||grip.point.distanceTo(point)>.001)return false
          line.attach(eye,hit.point,hit)
          return line.onRail&&line.anchor.distanceTo(point)<.0015&&Math.abs(line.bar.dot(axis))>.999
        })
      })
      assert.ok(clear,name+' grip '+i)
    }
  }
})
await t.test('one or both palms seat on the curved rails and the hook turns with the tube',()=>{
  const frame=meshes.find(m=>m.userData.worksite==='Poisk hatches')!
  const curves:number[][]=frame.userData.gripPaths
  assert.equal(curves.length,8)
  const line=new Tether(hull,pilot.handrails)
  for(const path of curves){
    const n=path.length/3-1
    const point=(i:number)=>new Vector3().fromArray(path,3*i).multiplyScalar(.001)
    const {normal}=poiskPorts.find(p=>p.outside.distanceTo(point(0))<.72)!
    const look=normal.clone().negate()
    for(const f of [.25,.5,.75]){
      const i=Math.round(f*n),mid=point(i),eye=mid.clone().addScaledVector(normal,.55)
      const attitude=pilot.attitude.clone().setFromRotationMatrix(new Matrix4().lookAt(eye,mid,modules.poisk.axis))
      const grip=pilot.handrails.pick(eye,look,attitude,hull)
      assert.ok(grip&&grip.point.distanceTo(mid)<.001)
      assert.equal(grip.twoHands,f===.5)
      for(const side of grip.twoHands?[-1,1]:[grip.side]){
        const palm=grip.hand(side,new Vector3())
        const hit=hull.contact(palm.clone().addScaledVector(normal,.05),look,.085)
        assert.ok(hit?.mesh===frame&&hit.element===265)
        assert.ok(Math.abs(hit.point.distanceTo(palm)-.0127)<.0012)
        assert.ok(!hull.obstruction(palm.clone().addScaledVector(look,.024),palm.clone().addScaledVector(look,.061),.006))
      }
      const hit=hull.contact(eye,look,.56)!
      line.attach(eye,hit.point,hit)
      assert.ok(line.onRail&&line.anchor.distanceTo(mid)<.0016)
      assert.ok(Math.abs(line.bar.dot(point(i+1).sub(point(i-1)).normalize()))>.999)
    }
  }
})
await t.test('the Poisk collar, shoulder, waist and skirt hold a glove clear of brackets and cables',()=>{
  const frame=meshes.find(m=>m.userData.worksite==='Poisk rails')!
  const curves:number[][]=frame.userData.gripPaths
  assert.equal(curves.length,30)
  const line=new Tether(hull,pilot.handrails)
  for(const path of curves){
    const rail=new Rail(path),centre=new Vector3(),axis=new Vector3()
    assert.ok(rail.length>.15)
    for(const distance of [.074,.5*rail.length,rail.length-.074]){
      rail.at(distance,centre,axis)
      const normal=centre.clone().sub(modules.poisk.center).projectOnPlane(modules.poisk.axis)
        .projectOnPlane(axis).normalize()
      const eye=centre.clone().addScaledVector(normal,.55),look=normal.negate()
      const attitude=pilot.attitude.clone().setFromRotationMatrix(new Matrix4().lookAt(eye,centre,modules.poisk.axis))
      const grip=pilot.handrails.pick(eye,look,attitude,hull)
      assert.ok(grip&&grip.point.distanceTo(centre)<.001)
      const hit=hull.contact(eye,look,.56)
      assert.ok(hit?.mesh===frame&&hit.element===265)
      assert.ok(Math.abs(hit.point.distanceTo(centre)-.0127)<.0016)
      assert.ok(!hull.obstruction(centre.clone().addScaledVector(look,.025),centre.clone().addScaledVector(look,.062),.006))
      line.attach(eye,hit.point,hit)
      assert.ok(line.onRail&&line.anchor.distanceTo(centre)<.0016)
      assert.ok(Math.abs(line.bar.dot(axis))>.999)
    }
    // A clear ray alone doesn't mean the astronaut fits there. At the
    // collar the target arm forces a slanted approach from above.
    rail.at(rail.length*.5,centre,axis)
    const radial=centre.clone().sub(modules.poisk.center).projectOnPlane(modules.poisk.axis)
      .projectOnPlane(axis).normalize()
    assert.ok([0,.4,-.4,.8,-.8].some(angle=>{
      const normal=radial.clone().applyAxisAngle(axis,angle)
      return [.55,.73,.42,.65].some(d=>{
        const eye=centre.clone().addScaledVector(normal,d)
        if(hull.near(eye,evaClearance+.009))return false
        const attitude=pilot.attitude.clone().setFromRotationMatrix(new Matrix4().lookAt(eye,centre,modules.poisk.axis))
        const grip=pilot.handrails.pick(eye,normal.clone().negate(),attitude,hull)
        return grip&&grip.point.distanceTo(centre)<.001
      })
    }),'no room to approach '+centre.toArray())
  }
})
await t.test('Poisk has two complete pressure doors with clear windows and reachable grips',()=>{
  const cover=meshes.find(m=>m.userData.worksite==='Poisk hatches')!
  const grips:number[][]=cover.userData.spans
  assert.equal(grips.length,4)
  for(const {outside,normal,side} of poiskPorts){
    const panels=meshes.filter(m=>m.userData.poiskSide===side)
    const panes=panels.find(m=>m.userData.worksite==='Poisk viewports')!
    const door=panels.find(m=>m.userData.spans)!
    assert.equal(door.userData.spans.length,2)
    const along=modules.poisk.axis,across=along.clone().cross(normal)
    const inward=normal.clone().negate()
    const at=(r:number,a:number)=>outside.clone().addScaledVector(normal,.287)
      .addScaledVector(across,r*Math.cos(a)).addScaledVector(along,r*Math.sin(a))
    // Look right up to the seal and around the radial join to the original
    // insulation. A missing triangle here lets a ray through to the cabin.
    for(let i=0;i<64;i++){
      const a=i*Math.PI/32
      for(const r of [.031,poiskGlass.radius-.001]){
        const hit=hull.contact(at(r,a),inward,.42)
        assert.ok(hit?.mesh===panes,'blocked viewport')
        assert.ok(Math.abs(hit.point.sub(modules.poisk.center).dot(normal)-poiskGlass.front)<.0002)
      }
      for(const r of [poiskGlass.radius+.001,.133,.16,.205,.273,.371,.486,.501,.529,.556,.588]){
        const hit=hull.contact(at(r,a),inward,.47)
        assert.ok(hit,'open hatch seam at '+r+' m, angle '+a)
      }
    }
    const facing=grips.filter(span=>new Vector3().fromArray(span).multiplyScalar(.001).distanceTo(outside)<.78)
    assert.equal(facing.length,2)
    for(const span of facing)checkGrip(span,normal,cover)
    for(const span of door.userData.spans)checkGrip(span,normal,door)
  }
})
// S0 rail over a narrow well, the elbow beside a cradle and two
// previously covered by MLI. Check space behind the grip in the actual
// collision mesh, including the two banks of replacement fittings.
const spans=assembly.getObjectByName('habitat')!.userData.spans
for(const [i,x,y,z] of [[926,.832,-.020,.554],[938,.631,-.775,0],[875,-.648,.762,0],[934,-.636,.772,0]]){
  const a=new Vector3().fromArray(spans[i]).multiplyScalar(.001)
  const b=new Vector3().fromArray(spans[i],3).multiplyScalar(.001)
  const inward=new Vector3(x,y,z).normalize()
  for(const fraction of [.35,.5,.65]){
    const grip=a.clone().lerp(b,fraction)
    assert.ok(pilot.handrails.shaft(grip,.001))
    const start=grip.clone().addScaledVector(inward,.02)
    const end=grip.clone().addScaledVector(inward,.049)
    assert.ok(!hull.obstruction(start,end,.004),'finger clearance on S0 rail '+i)
  }
}
await t.test('Kibo’s panel sockets clear the grips around the exposed facility end',()=>{
  // Sweep the space between each bar and the shield. A socket behind
  // the shaft can block the glove without actually touching the rail.
  for(const i of [263,277,279,286,292,300,307,340,348,356,357]){
    const a=new Vector3().fromArray(spans[i]).multiplyScalar(.001)
    const b=new Vector3().fromArray(spans[i],3).multiplyScalar(.001)
    const axis=b.clone().sub(a).normalize()
    a.z+=.043
    b.z+=.043
    assert.ok(!hull.obstruction(a.addScaledVector(axis,.043),b.addScaledVector(axis,-.043),.019),
      'glove clearance on Kibo rail '+i)
  }
})
await t.test('all eight Kibo equipment handles sit on the covers with room behind them for a glove',()=>{
  const up=new Vector3(0,1,0)
  // The near rail profile gets its depth from the far mesh. A generic
  // 86 mm support buries its flange and arches inside the insulation.
  const base=new Map<number,number>(),p=new Vector3()
  for(const mesh of meshes){
    if(mesh.parent?.name!=='habitat')continue
    const {position,_mount}=mesh.geometry.attributes
    if(!_mount)continue
    for(let k=0;k<position.count;k++){
      const id=_mount.getX(k)
      if(!id)continue
      p.fromBufferAttribute(position,k).applyMatrix4(mesh.matrixWorld)
      base.set(id,Math.min(base.get(id)??Infinity,p.y))
    }
  }
  for(const i of [188,198,207,210,246,249,250,252]){
    const a=new Vector3().fromArray(spans[i]).multiplyScalar(.001)
    const b=new Vector3().fromArray(spans[i],3).multiplyScalar(.001)
    const mid=a.clone().lerp(b,.5)
    assert.ok(pilot.handrails.shaft(mid,.001))
    const face=hull.contact(mid.clone().addScaledVector(up,-.02),up.clone().negate(),.075,0)
    assert.equal(face?.element,196)
    assert.ok(face!.point.distanceTo(mid)>.07)
    for(const id of [2*i+1,2*i+2]){
      const height:number=base.get(id)!-face!.point.y
      assert.ok(height>-.0036&&height<.0003,'seating of Kibo post '+id)
    }
    for(const f of [.3,.5,.7]){
      const at=a.clone().lerp(b,f)
      const start=at.clone().addScaledVector(up,-.025)
      const end=at.clone().addScaledVector(up,-.061)
      assert.ok(!hull.obstruction(start,end,.008),'glove clearance on Kibo handle '+i)
    }
  }
})
// The line bridging Unity and Destiny used to cross both approach
// paths. Check the pilot's clearance and the reach to each bar.
for(const [x,y,z,gy,gz] of [
  [-2.2664,-3.892,2.0786,-3.9454,1.9618],
  [-2.3813,-3.1835,1.0583,-3.0831,1.2429],
]){
  const eye=new Vector3(x,y,z),point=new Vector3(-2.761,gy,gz)
  assert.ok(!hull.near(eye,.345))
  const look=point.clone().sub(eye).normalize()
  const grip=pilot.handrails.pick(eye,look,pilot.attitude,hull)
  assert.ok(grip&&grip.point.distanceTo(point)<.001,'blocked Unity grip at '+point.toArray())
}
checkRadiators(assembly,pilot,radiators!)
checkServiceArrays(assembly,pilot,drive!)
checkCupola(assembly,pilot,shutters)
checkObservations(pilot)
await checkCrewLock(cover,hull)
const nadir=new Vector3(0,-1,0)
assert.ok(requiresSupport(hull.contact(questOrigin,nadir,1.26)!.mesh))
// The adjacent equipment tray must stay outside both cabin side walls.
for(const sign of [-1,1])for(const z of [-.26,0,.481]){
 const x=questOrigin.clone().add(new Vector3(0,0,z))
 assert.equal(hull.contact(x,new Vector3(sign,0,0),.85),undefined)
}
for(const outward of [true,false]){
 if(outward)pilot.enter('crewlock')
 else{
   pilot.exit('quest')
   assert.equal(pilot.returnRoom,'crewlock')
   assert.ok(pilot.tether.onRail)
   assert.ok(pilot.anchor.distanceTo(new Vector3(...sorties.quest.clip))<.012)
 }
 const pass=new Passage(outward,position,pilot.attitude)
 for(let i=0;i<=200;i++){
   pass.sample(pass.duration*i/200)
   cover.rotation.x=-blanketTravel*pass.cover
   cover.updateMatrixWorld(true)
   hull.update()
   assert.ok(!hull.near(pass.position,.34),'exterior clearance at '+pass.elapsed)
   if(pass.cover===1)assert.equal(hull.contact(questOrigin,nadir,2.8),undefined)
 }
}
assert.ok(hull.contact(questOrigin,nadir,1.26))
pilot.exit('rail')
assert.ok(pilot.grab())
assert.equal(pilot.grip?.twoHands,true)
assert.ok(pilot.grip!.point.distanceTo(new Vector3(1.484,-6.192,1.848))<.001)
assert.ok(pilot.pushOff())
const v=(x:number,y:number,z:number)=>new Vector3(x,y,z)
const paths:Record<Sortie|'upperRail',Vector3[]>={
 rail:[v(2.07,-6.573,3.794),v(3.99,-7.965,4.676),v(4.37,-9.71,-1.37),v(.52,-6.5,-5.45)],
 upperRail:[v(.89,-3.54,4.16),v(4.02,-3.85,5.224),v(5.4,-8.45,3.69),v(4.37,-9.71,-1.37)],
 quest:[v(-.77,-7.7,8.94),v(.11,-4.07,10.17),v(-2.8,-2.8,10.03),v(-6.3,-2.6,9.33)],
 cupola:[v(-9.7,-8.64,-10.03),v(-7.8,-7.25,-11.31),v(-6.44,-5.33,-11.4),v(-3.4,-4.24,-10.7),v(.2,-3.85,-9.79)],
 truss:[v(5.01,3.82,15.612),v(-4.75,3.11,13.207),v(-6.537,-.514,17.006),v(-3.04,-6.83,20.737)],
 kibo:[v(19,-4,-17),v(15,-12,-15),v(8,-13,-13),v(6,-8,-12)],
 arrays:[v(7,9,-25),v(2.22,9,-25),v(-7,10,-23),v(-5,2,-21)],
 aft:[v(-39,-1,12.5),v(-36,-9,10.7),v(-30,-11,9),v(-24,-12,8.23)],
 poisk:[v(-21,2,4),v(-26,2,4),v(-28,2,1),v(-28,3,-3)]
}
for(const id of Object.keys(paths) as (keyof typeof paths)[]){
 if(id==='upperRail'){
   pilot.exit('rail')
   position.set(.127,-3.089,2.41)
   pilot.aimSky(v(.339,-3.508,1.848).sub(position),1)
   pilot.tether.attachNear(position,v(-.805,-3.53,1.85))
   assert.ok(pilot.grab())
   assert.ok(pilot.grip!.point.distanceTo(v(.339,-3.508,1.848))<.001)
   assert.ok(pilot.pushOff())
 }else pilot.exit(id)
 const original=position.clone()
 const path=paths[id]!
 assert.ok(tether.count>=2,id+' hook attached')
 let bends=0,travel=0
 for(const target of [...path,...path.slice(0,-1).reverse(),original]){
  const n=Math.ceil(target.distanceTo(position)/.05)
  for(let k=0;k<n;k++){
   const old=position.clone()
   pilot.velocity.subVectors(target,position).clampLength(0,.05).multiplyScalar(60)
   pilot.move(1/60)
   const d=old.distanceTo(position)
   assert.ok(d<.064,id+' unexpected jump')
   travel+=d
   assert.ok(pilot.distance<=26.00001,id)
   bends=Math.max(tether.bends,bends)
   for(let j=1;j<tether.count;j++){
    const a=tether.guide(j),b=j<tether.count-1?tether.guide(j+1):position
    const obstacle=hull.obstruction(a,b,.005)
    assert.ok(!obstacle,id+' blocked span at '+a.toArray())
   }
  }
 }
 assert.ok(travel>10,id+' moved')
 assert.ok(bends>0,id+' edge contact')
 assert.ok(position.distanceTo(original)<.02,id+' returned')
 assert.equal(tether.bends,0,id+' line straight again')
}
for(const orlan of [false,true])await t.test((orlan?'Orlan':'EMU')+' suit, grips, restraint and follow camera stay aligned in flight',
  ()=>spacewalk(load,pilot,arm,orlan))
checkArm(arm,pilot)
checkLandings(pilot,meshes,assembly,drive!)
await t.test('every roll-out beam and support grip accepts a glove and tether after tracking',()=>{
  for(const {group} of drive!.betas)checkRolloutHolds(group,pilot)
})
checkInspections(pilot,assembly,drive!,radiators!)
})

function checkInspections(pilot:Pilot,station:Group,drive:ArrayDrive,radiators:Radiators){
 const {hull}=pilot
 const cam=new PerspectiveCamera()
 const targets={P1:'Port radiators',S1:'Starboard radiators',port:'P4 truss',starboard:'S4 truss',
   panel7:'S1-3 · Panel 7',impact:'P4 · Panel 3',repair:'4B · STS-120 repair'}
 for(let i=0;i<14;i++){
   const sun=new Vector3(Math.cos(i),Math.sin(i),Math.cos(i*.85)).normalize()
   drive.point(sun)
   radiators.auto=i%2===1
   radiators.point({when:i*3e5,sun,solarElevation:21})
   station.updateMatrixWorld(true)
   hull.update()
   for(const key of [...joints,...serviceTargets,'panel7','impact','repair'] as const){
     const view=inspectEquipment(key,hull,drive,radiators,i%3?.49:1.61)
     assert.ok(view,key+' is visible')
     if(key==='repair'&&!i)checkRepairView(view)
     const {site,offset,frame,up}=view
     const expected=isServiceTarget(key)?key.replace('-',' · ')+(key.startsWith('Zarya')?' folded wing':' solar wing'):
       key==='panel7'||key==='impact'||key==='repair'?targets[key]:isWing(key)?key+' solar wing':targets[key]
     assert.equal(site.component.name,expected)
     const at=site.position()
     cam.position.copy(offset).transformDirection(frame.matrixWorld).multiplyScalar(offset.length()).add(at)
     cam.up.copy(up).transformDirection(frame.matrixWorld)
     cam.lookAt(at)
     const aim=hull.raycast(cam.position,cam.getWorldDirection(new Vector3()),100)
     assert.ok(aim&&aim.distanceTo(at)<.04,key+' unobstructed')
     const choice=site.from(cam).choose(pilot)
     assert.ok(choice,key+' safe arrival')
     site.arrive(pilot,choice)
     assert.ok(!hull.near(pilot.position,.47))
     assert.ok(pilot.distance<26&&!requiresSupport(choice.hook.mesh))
   }
 }
}

function checkServiceArrays(station:Group,pilot:Pilot,drive:ArrayDrive){
 const {hull}=pilot
 const wings=drive.service.wings
 const rootNode={Zvezda:586,Nauka:251,Zarya:571}
 const owners=new Map<Mesh,{name:ServiceWing;side:number}>()
 assert.equal(wings.size,3)
 for(const [name,pair] of wings){
   assert.equal(pair.children.length,2)
   for(const frame of pair.children){
     const id={name,side:frame.userData.side}
     frame.traverse(m=>{if(m instanceof Mesh)owners.set(m,id)})
   }
 }
 const parts=hull.surfaces.map(s=>({...s,box:new Box3(),owner:owners.get(s.mesh)}))
 assert.equal(parts.filter(s=>s.owner&&flexible(s.mesh)).length,6)
 const toLocal=new Matrix4(),point=new Vector3()
 for(let degree=-180;degree<180;degree+=7.5){
   const a=degree*Math.PI/180
   drive.service.point(a)
   assert.ok(Math.abs(wings.get('Nauka')!.rotation.z-a)<1e-8)
   assert.ok(Math.abs(wings.get('Zvezda')!.rotation.z-steppedBearing(a))<1e-8)
   assert.ok(Math.abs(wings.get('Zarya')!.rotation.z+67.38*Math.PI/180)<1e-8)
   station.updateMatrixWorld(true)
   hull.update()
   for(const s of parts)s.box.copy(s.mesh.geometry.boundingBox!).applyMatrix4(s.mesh.matrixWorld)
   for(const a of parts){
     const owner=a.owner
     if(!owner||owner.name==='Zarya'&&degree!==-180)continue
     const pair=wings.get(owner.name)!
     for(const b of parts){
       if(b.owner===owner||!a.box.intersectsBox(b.box))continue
       toLocal.multiplyMatrices(a.inverse,b.mesh.matrixWorld)
       assert.ok(!a.tree.bvhcast(b.tree,toLocal,{
         intersectsTriangles:(u,v,_i,j)=>{
           if(!u.intersectsTriangle(v,undefined,true))return false
           const g=b.mesh.geometry
           const id=g.attributes._element?.getX(g.index!.getX(3*j))
           if(id!==rootNode[owner.name]+1)return true
           // Only the drive spindle can enter the mounting socket.
           u.getMidpoint(point).applyMatrix4(a.mesh.matrixWorld).sub(pair.position)
           return Math.hypot(point.x,point.y)>.225||Math.abs(point.z)>1.83
         },
       }),owner.name+' touches '+b.mesh.name+' at '+degree)
     }
   }
 }
 drive.service.point(0)
 station.updateMatrixWorld(true)
 hull.update()
}

function checkRadiators(station:Group,pilot:Pilot,radiators:Radiators){
 const {hull}=pilot
 const bank=new Map<Mesh,Group>(),skins:Mesh[]=[]
 assert.equal(radiators.pivots.length,2)
 for(const pivot of radiators.pivots){
   pivot.traverse(m=>{
     if(!(m instanceof Mesh))return
     bank.set(m,pivot)
     if(/^exterior-(core|peeled)$/.test(m.material.name)){
       assert.match(pivot.name,/^STBD_/)
       skins.push(m)
     }
   })
 }
 assert.equal(skins.length,2)
 assert.deepEqual([...bank.keys()].map(m=>m.userData.sourceElement)
   .filter(id=>id!==undefined).sort(),[498,498,518,518])
 const parts=hull.surfaces.map(s=>({...s,box:new Box3(),pivot:bank.get(s.mesh)}))
 const toLocal=new Matrix4(),point=new Vector3()
 for(let gamma=-105;gamma<=105;gamma+=5){
   for(const pivot of radiators.pivots)pivot.rotation.x=gamma*Math.PI/180
   station.updateMatrixWorld(true)
   hull.update()
   for(const s of parts)s.box.copy(s.mesh.geometry.boundingBox!).applyMatrix4(s.mesh.matrixWorld)
   for(const a of parts){
     if(!a.pivot)continue
     for(const b of parts){
       if(a.pivot===b.pivot||!a.box.intersectsBox(b.box))continue
       toLocal.multiplyMatrices(a.inverse,b.mesh.matrixWorld)
       assert.ok(!a.tree.bvhcast(b.tree,toLocal,{
         intersectsTriangles:(u,v,_i,j)=>{
           if(!u.intersectsTriangle(v,undefined,true))return false
           // Only the rotary bearing is allowed to touch its own truss.
           const g=b.mesh.geometry
           const base=a.pivot!.name.startsWith('PORT')?506:528
           const own=g.attributes._element?.getX(g.index!.getX(3*j))===base+1
           return !own||u.getMidpoint(point).applyMatrix4(a.mesh.matrixWorld).x<-.21
         },
       }),a.mesh.name+' touches '+b.mesh.name+' at gamma '+gamma)
     }
   }
 }
 for(const pivot of radiators.pivots)pivot.rotation.x=0
 station.updateMatrixWorld(true)
 hull.update()
}

function checkArm(arm:Canadarm,pilot:Pilot){
 const {hull,tether}=pilot
 const ride=new ArmRide(arm)
 const indices=new Map<Mesh,number>()
 arm.links.forEach((link,i)=>link.traverse(o=>{if(o instanceof Mesh)indices.set(o,i)}))
 const parts=hull.surfaces.map(s=>({...s,box:new Box3(),index:indices.get(s.mesh)??-1}))
 const toLocal=new Matrix4()
 ride.board(pilot)
 const hook=pilot.anchor.clone().applyMatrix4(arm.platform.clone().invert())
 for(let k=0;k<=64;k++){
   ride.elapsed=ride.duration*k/64
   ride.tick(pilot,0,0,0,0,false)
   const eye=new Vector3(0,1.582,-.114).applyMatrix4(arm.platform)
   assert.ok(pilot.position.distanceTo(eye)<1e-5)
   assert.equal(tether.bends,0)
   assert.ok(pilot.anchor.distanceTo(hook.clone().applyMatrix4(arm.platform))<.001)
   for(let h=.42;h<1.8;h+=.12){
     const sample=new Vector3(0,h,-.03).applyMatrix4(arm.platform)
     assert.ok(!hull.near(sample,h<.6?.26:.43),'suit clearance')
   }
   // Bearing halves touch on adjacent links. Test all other moving
   // pieces against one another, the vehicles and the static station.
   for(const a of parts)a.box.copy(a.mesh.geometry.boundingBox!).applyMatrix4(a.mesh.matrixWorld)
   for(const a of parts){
     if(a.index<1)continue
     for(const b of parts){
       if(a.index-b.index<2||!a.box.intersectsBox(b.box))continue
       toLocal.multiplyMatrices(a.inverse,b.mesh.matrixWorld)
       assert.ok(!a.tree.bvhcast(b.tree,toLocal,{
         intersectsTriangles:(u,v)=>u.intersectsTriangle(v,undefined,true),
       }),a.mesh.name+' touches '+b.mesh.name+' at sample '+k)
     }
   }
 }
 pilot.stop()
 const down=arm.feet.clone().sub(pilot.position).normalize()
 assert.ok(ride.canBoard(pilot,down))
 assert.ok(!ride.canBoard(pilot,down.negate()))
 ride.board(pilot,true)
 assert.ok(pilot.position.distanceTo(arm.feet)>1.5)
 // The rebuilt wrist rail is in this link's moving reference frame.
 pilot.stop()
 const rail=new Vector3(-.43,0,.691).applyMatrix4(arm.wrist)
 pilot.position.set(-1.04,0,.69).applyMatrix4(arm.wrist)
 assert.ok(pilot.grab(rail.clone().sub(pilot.position).normalize()))
 assert.ok(pilot.grip!.point.distanceTo(rail)<.003)
}

function checkCupola(assembly:Group,pilot:Pilot,shutters:Shutters){
  const room=modules.cupola
  const axis=new Vector3(0,0,1)
  for(const angle of [0,.2,.8,1]){
    shutters.all(angle,true)
    assembly.updateMatrixWorld(true)
    pilot.hull.update()
    pilot.exit('cupola')
    assert.ok(pilot.tether.count>1)
    for(const i of shutterIndices){
      const top=i===6
      const normal=top?axis.clone():paneNormal.clone().applyAxisAngle(axis,i*domeStep)
      const up=paneVertical.clone().applyAxisAngle(axis,i*domeStep)
      const eye=normal.clone().multiplyScalar(1.645).addScaledVector(up,top?0:domeGlass.tangent)
      const ray=normal.negate().applyQuaternion(room.rotation)
      pilot.position.copy(room.world(...eye.toArray()))
      const hit=pilot.hull.contact(pilot.position,ray)!
      const site=new Site(hit,pilot.position)
      assert.equal(site.component.room,'cupola')
      assert.equal(!!hit.mesh.userData.shutterCover,angle<.5)
      assert.ok(requiresSupport(hit.mesh))
      const visitor=site.choose(pilot)
      assert.ok(visitor&&!requiresSupport(visitor.hook.mesh))
      assert.ok(pilot.clip(ray))
      assert.ok(pilot.tether.anchor.distanceTo(hit.point)>.1)
      assert.ok(pilot.tether.onRail,'Cupola W'+(i+1)+' at '+angle)
    }
  }
}

function checkObservations(pilot:Pilot){
  const orbit=new Orbit()
  const finder=new PassFinder(orbit,pilot.hull)
  const time=Date.parse('2026-12-24T12:43:00Z')
  for(const target of landmarks){
    const passes=finder.find(target,time)
    assert.ok(passes.length>0,target.name)
    for(const pass of passes){
      const watch=new Observation(pass)
      for(let t=pass.from;t<=pass.until;t+=4000){
        assert.ok(watch.aim(pilot,orbit.frame(t)))
        // The exterior model of the Cupola is hidden in this view.
        // The interior test independently checks the window and its rim.
        assert.equal(pilot.hull.contact(watch.lens,pilot.forward,70,1.1),undefined,target.name)
      }
    }
  }
}

function checkArrayDrive(station:Group,truss:Group) {
  const drive=new ArrayDrive(station)
  for(const o of [...station.children])if(o.userData.joint)drive.attach(o)
  assert.equal(drive.betas.length,8)
  const members:Mesh[]=[],lids:Mesh[]=[],bases:Mesh[]=[],arms:Mesh[]=[],beams:Mesh[]=[],jumpers:Mesh[]=[]
  drive.fitMasts(truss,(mesh,solid=true)=>{
    if(!solid)mesh.userData.detail=true
    else if(mesh.parent?.userData.part==='Blanket lid')lids.push(mesh)
    else if(mesh.parent?.userData.part==='Blanket base')bases.push(mesh)
    else if(mesh.userData.part==='Roll-out drum')arms.push(mesh)
    else if(mesh.parent?.userData.part==='Roll-out beam')beams.push(mesh)
    else if(mesh.userData.part==='Roll-out jumpers')jumpers.push(mesh)
    else members.push(mesh)
  })
  station.updateMatrixWorld(true)
  assert.equal(members.length,16)
  assert.equal(new Set(members.map(m=>m.geometry)).size,2)
  assert.equal(lids.length,24)
  assert.equal(new Set(lids.map(m=>m.geometry)).size,3)
  assert.equal(bases.length,32)
  assert.equal(new Set(bases.map(m=>m.geometry)).size,4)
  assert.equal(arms.length,8)
  assert.equal(new Set(arms.map(m=>m.geometry)).size,1)
  assert.equal(beams.length,16)
  assert.equal(new Set(beams.map(m=>m.geometry)).size,2)
  assert.equal(jumpers.length,8)
  assert.equal(new Set(jumpers.map(m=>m.geometry)).size,1)
  for(const member of members){
    const bounds=new Box3().setFromObject(member,true).getSize(new Vector3())
    const count=!Array.isArray(member.material)&&member.material.name==='exterior-paint'?31:32
    assert.ok(Math.abs(bounds.x-count*40.5*.0254)<.03)
    assert.ok(bounds.y<.97&&bounds.z<.97)
  }
  assert.deepEqual(drive.betas.map(b=>b.group.name.slice(-2)).sort(),
    ['1A','1B','2A','2B','3A','3B','4A','4B'])
  const surfaces:{mesh:Mesh;rolled:boolean;axis:Vector3}[]=[]
  const sheets=new Set<number>()
  for(const {group} of drive.betas){
    checkBlanketBox(group)
    const names:string[]=[]
    group.traverse(o=>{
      if(!(o instanceof Mesh)||!/blanket$/.test(o.material.name))return
      const rolled=o.material.name==='Roll-out blanket'
      names.push(o.material.name)
      if(rolled)checkRollout(o,group)
      else checkAccordion(o,group)
      const {uv,position,normal,_sheet}=o.geometry.attributes
      // Every vertex in a strip must sample the same coating, including
      // at a turned-over binding or at one of the cuts in 4B.
      const halves=new Map<number,number>()
      const point=new Vector3()
      for(let i=0;i<position.count;i++){
        const side=Math.sign(point.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld).y-group.position.y)
        const id=_sheet.getX(i)
        if(!halves.has(side))halves.set(side,id)
        assert.equal(halves.get(side),id)
        sheets.add(id)
      }
      assert.equal(halves.size,2)
      // Average along the centreline, clear of the curled edges.
      // Local slopes cancel between the two clamped ends.
      const axis=new Vector3()
      for(let i=0;i<uv.count;i++)if(Math.abs(uv.getY(i)-.5)<.0001)
        axis.add(point.fromBufferAttribute(normal,i))
      assert.ok(axis.length()>1)
      surfaces.push({mesh:o,rolled,axis:axis.normalize()})
    })
    assert.deepEqual(names.sort(),['Roll-out blanket','Silicon blanket'])
  }
  assert.equal(sheets.size,32)
  // Exercise both faces of the truss, the alpha seam and the case of
  // sunlight exactly along a bearing. Use the decoded glTF normals.
  for(const xyz of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1],[-1.3,.2,.9],[.61,-.87,-.3]]){
    const sun=new Vector3(...xyz).normalize()
    drive.point(sun)
    station.updateMatrixWorld(true)
    for(const {mesh,rolled,axis} of surfaces){
      const {position}=mesh.geometry.attributes
      const n=axis.clone().transformDirection(mesh.matrixWorld)
      assert.ok(Math.abs(n.angleTo(sun)-(rolled?Math.PI/18:0))<.003)
      for(let i=0;i<position.count;i+=9){
        const p=new Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld)
        assert.ok(p.length()<70)
      }
    }
  }
  for(const bank of drive.banks.values())bank.rotation.z=0
  for(const {group} of drive.betas)group.rotation.x=0
  return drive
}


// Select actual visible pixels, also on the far side of a time change.
// Cover inaccessible slots, glancing hits and flexible membranes.
function checkLandings(pilot:Pilot,meshes:Mesh[],station:Group,drive:ArrayDrive){
  const camera=new PerspectiveCamera(40,1.5,.088,800)
  const {hull}=pilot
  const parts=new Set<string>(),rooms=new Set<string>(),wings=new Set<string>()
  let seed=7803,rails=0
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const axis=()=>new Vector3(rand()-.5,rand()-.5,rand()-.5).normalize()
  const pointArrays=()=>{
    drive.point(axis())
    station.updateMatrixWorld(true)
    hull.update()
  }
  for(let i=0;i<1250;i++){
    const mesh=meshes[Math.floor(rand()*meshes.length)]
    const p=mesh.geometry.attributes.position
    const target=new Vector3().fromBufferAttribute(p,Math.floor(p.count*rand()))
      .applyMatrix4(mesh.matrixWorld).addScaledVector(axis(),.004)
    const eye=axis().multiplyScalar(176)
    const hit=hull.contact(eye,target.sub(eye).normalize())
    if(!hit)continue
    const site=new Site(hit,eye)
    const {name,room}=site.component
    if(room)rooms.add(room)
    if(flexible(hit.mesh)&&!Array.isArray(hit.mesh.material)&&hit.mesh.material.name==='exterior-service'){
      assert.match(name,/^((Zvezda|Nauka) · (port|starboard) solar wing|Zarya · (port|starboard) folded wing)$/)
    }else if(flexible(hit.mesh)){
      assert.match(name,/^[1-4][AB] (solar wing|roll-out array)$/)
      wings.add(name.slice(0,2))
    }
    parts.add(name)
    camera.position.copy(eye)
    camera.lookAt(hit.point)
    const distance=site.framing(camera)
    assert.ok(distance>2&&distance<=36)
    site.from(camera)
    if(i%7===0)pointArrays()
    const choice=site.choose(pilot)
    assert.ok(choice,name+' at '+i)
    site.arrive(pilot,choice)
    assert.ok(!accessible(pilot.position,-.18))
    assert.ok(!hull.near(pilot.position,.47))
    assert.ok(pilot.distance<26)
    assert.equal(hull.obstruction(pilot.tether.last,pilot.position,.005),undefined)
    assert.ok(!flexible(choice.hook.mesh))
    if(!Array.isArray(choice.hook.mesh.material)&&choice.hook.mesh.material.name==='EVA handrail')rails++
    const aim=hull.raycast(pilot.position,pilot.forward,26)
    assert.ok(aim&&aim.distanceTo(site.position())<.052,name+' at '+i)
  }
  assert.ok(rooms.size>=15&&parts.size>=67)
  assert.equal(wings.size,8)
  assert.ok(rails>350)

  // A gimbal just behind a cross brace on 2A. Its original sightline
  // closes when the wing turns. Keep the fitting in view at EVA range.
  const turn=(direction:Vector3)=>{
    drive.point(direction.normalize())
    station.updateMatrixWorld(true)
    hull.update()
  }
  turn(new Vector3(.56132245,.00713658,.82756642))
  const eye=new Vector3(120.488409,11.251711,-127.796488)
  const target=new Vector3(.72413667,1.79586861,-33.99557857)
  const hit=hull.contact(eye,target.clone().sub(eye).normalize())!
  camera.position.copy(eye)
  camera.lookAt(target)
  const site=new Site(hit,eye).from(camera)
  assert.equal(site.component.name,'2A solar wing')
  turn(new Vector3(-.43086804,-.88752333,.16326378))
  const arrival=site.choose(pilot)
  assert.ok(arrival)
  site.arrive(pilot,arrival)
  const aim=hull.raycast(pilot.position,pilot.forward,7)
  assert.ok(aim&&aim.distanceTo(site.position())<.052)
  assert.equal(hull.obstruction(pilot.tether.last,pilot.position,.005),undefined)
}

