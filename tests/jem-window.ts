import assert from 'node:assert/strict'
import {DoubleSide,Group,Matrix4,Mesh,Ray,Scene,SpotLight,Vector3} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {Orbit} from '../src/orbit'
import {Hull} from '../src/flight/collision'
import {windowCut} from '../src/render/window-clip'
import {WindowShadows} from '../src/render/window-shadows'
import {jemPorts,positionJem} from '../src/station/kibo-shutters'
import {modules} from '../src/station/layout'
import {CabinLighting} from '../src/station/lighting'
import {stationWindows} from '../src/station/window-layout'

// Keep the mobile simplification from bridging the drive or uncovering
// the crescent visible from the opposite edge of the inner seal.
export function checkJemWindows(parts:Mesh[]){
  const pick=(name:string)=>parts.find(m=>m.userData.worksite===name&&m.userData.layer==='solid')!
  const end=pick('Kibo port shields'),panel=new MeshBVH(end.geometry,{indirect:true})
  const local=end.matrixWorld.clone().invert()
  const [cut]=windowCut('kibo')
  for(const [i,port] of jemPorts.entries()){
    const frame=pick(port.port),lid=pick(port.lid).clone()
    assert.equal(lid.userData.jemPane,i)
    assert.equal(lid.userData.shutterCover,undefined) // Older clients group this flag under WORF.
    const fixed=new MeshBVH(frame.geometry,{indirect:true})
    const moving=new MeshBVH(lid.geometry,{indirect:true})
    const hinge=new Group(),pose=new Matrix4()
    hinge.add(lid)
    const {center,outward,depth}=stationWindows('kibo')[i]
    const entry=center.clone().addScaledVector(outward,-depth)
    const ray=new Ray(),edge=new Vector3(),inverse=new Matrix4()
    // The pressure window sits proud of the new panels. Check behind
    // the glass as well, so a triangle spanning a hole can't hide there.
    for(let j=0;j<72;j++)for(const r of [0,.2539,.325]){
      const a=j*Math.PI/36
      ray.origin.set(r*Math.cos(a),r*Math.sin(a),0).add(entry)
      ray.direction.copy(outward)
      assert.ok(!panel.raycastFirst(ray.applyMatrix4(local),DoubleSide),port.port+' backing')
    }
    const blocked=(oblique=false)=>{
      inverse.copy(lid.matrixWorld).invert()
      let hits=0
      for(let j=0;j<72;j++)for(const r of [0,.127,.247,.2539]){
        const a=j*Math.PI/36
        edge.set(r*Math.cos(a),r*Math.sin(a),0)
        ray.origin.copy(center).add(edge)
        if(oblique)ray.direction.subVectors(ray.origin,entry).add(edge).normalize()
        else ray.direction.copy(outward)
        ray.applyMatrix4(inverse)
        const hit=moving.raycastFirst(ray,DoubleSide)
        if(!hit)continue
        assert.ok(cut.distanceToPoint(hit.point.applyMatrix4(lid.matrixWorld))>.001)
        hits++
      }
      return hits
    }
    for(let angle=0;angle<=150;angle++){
      positionJem(hinge,i,1-angle/150)
      assert.ok(port.pin.clone().applyMatrix4(hinge.matrixWorld).distanceTo(port.pin)<1e-6)
      pose.copy(frame.matrixWorld).invert().multiply(lid.matrixWorld)
      assert.ok(!fixed.bvhcast(moving,pose,{intersectsTriangles:(a,b)=>a.intersectsTriangle(b,undefined,true)}),
        port.lid+' hits its support at '+angle)
      pose.copy(local).multiply(lid.matrixWorld)
      assert.ok(!panel.bvhcast(moving,pose,{intersectsTriangles:(a,b)=>a.intersectsTriangle(b,undefined,true)}),
        port.lid+' hits an end panel at '+angle)
      if(angle===0){
        assert.equal(blocked(),288)
        assert.equal(blocked(true),288)
      }
      if(angle===75)assert.ok(blocked()>0&&blocked()<288)
      if(angle===150)assert.equal(blocked(),0)
    }
  }
}

// Keep the depth pass, first bounce and actually visible lids in the
// same pose. Only the moving hardware needs revisiting at a paused Sun.
export async function checkJemSun(parts:Mesh[]){
  const cabin=new Scene(),station=new Scene(),lamps=new CabinLighting(cabin),hull=new Hull()
  const beam=cabin.children.find((o):o is SpotLight=>o instanceof SpotLight)!
  const lids=jemPorts.map(port=>parts.find(m=>m.userData.worksite===port.lid)!.clone())
  const mounts=lids.map(lid=>{
    const mount=new Group()
    lid.userData.shutterCover=true
    mount.add(lid)
    station.add(mount)
    return mount
  })
  await hull.prepare(lids)
  const shadows=new WindowShadows(station,hull)
  lamps.project(shadows)
  lamps.daylight.register('kibo')
  lamps.daylight.select('kibo',true)
  const sky={...new Orbit().frame(Date.parse('2026-12-24T06:09Z')),sun:jemPorts[0].outward}
  let now=0
  const move=(i:number,closed:number)=>{
    positionJem(mounts[i],i,closed)
    lamps.daylight.kibo.move(i,closed)
    beam.shadow.needsUpdate=false
    lamps.cabinMoved()
    lamps.update(modules.kibo.center,sky,now+=100)
    const casters=shadows.kiboLids
    assert.equal(casters.children.length,2)
    for(const [pane,caster] of casters.children.entries()){
      assert.ok(caster.layers.test(beam.shadow.camera.layers)&&!caster.layers.test(cabin.layers))
      assert.ok(caster.matrix.equals(lids[pane].matrixWorld))
    }
    assert.equal(casters.visible,beam.intensity>0)
    return shadows.transmission[i]
  }
  assert.ok(move(0,0)>.999)
  const revision=shadows.revision
  const partial=move(0,.64)
  assert.ok(partial>.01&&partial<.99)
  assert.ok(beam.shadow.needsUpdate)
  assert.equal(move(0,1),0)
  assert.ok(shadows.transmission[1]>.999&&beam.intensity>1)
  assert.equal(move(1,1),0)
  assert.equal(beam.intensity,0)
  assert.ok(move(0,0)>.999&&beam.shadow.needsUpdate)
  assert.ok(move(1,0)>.999)
  assert.equal(shadows.revision,revision)
  lamps.reduce()
  assert.equal(shadows.kiboLids.parent,null)
}
