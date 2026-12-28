import assert from 'node:assert/strict'
import {DoubleSide,Group,Matrix4,Mesh,Ray,Vector3} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {positionWorf,worf,worfPin} from '../src/station/worf'
import {stationWindows} from '../src/station/window-layout'
import {windowCut} from '../src/render/window-clip'
import {requiresSupport} from '../src/flight/collision'

// Run the same checks on the compact triangles as on the full GLB. A
// simplified bore can close over a pin even if its silhouette is unchanged.
export function checkLabWindow(parts:Mesh[]){
  const pick=(name:string)=>parts.find(m=>m.userData.worksite===name&&m.userData.layer==='solid')!
  const base=pick(worf.port),cover=pick(worf.lid)
  assert.ok(base&&cover&&requiresSupport(cover))
  const [port]=stationWindows('destiny'),[cut]=windowCut('destiny')
  assert.equal(port.height,.508)
  assert.ok(Math.abs(port.center.x-worf.center.x)<1e-6&&port.center.z===worf.center.z)
  const outer=worf.center.clone().addScaledVector(port.outward,worf.glass)
  assert.ok(cut.distanceToPoint(outer)<0&&cut.distanceToPoint(outer)>-.006)
  const group=new Group(),lid=cover.clone()
  group.add(lid)
  const frame=new MeshBVH(base.geometry,{indirect:true})
  const plate=new MeshBVH(lid.geometry,{indirect:true})
  const pose=new Matrix4(),inverse=new Matrix4(),ray=new Ray()
  const clear=(oblique=false)=>{
    inverse.copy(lid.matrixWorld).invert()
    const entry=port.center.clone().addScaledVector(port.outward,-port.depth)
    const edge=new Vector3()
    let exposed=0
    for(const r of [0,.127,.245,.253])for(let i=0;i<24;i++){
      const a=i*Math.PI/12
      ray.origin.copy(outer)
      ray.origin.x+=r*Math.cos(a)
      ray.origin.z+=r*Math.sin(a)
      if(oblique){
        // From one side of the inner aperture to the opposite edge
        // of the outer pane. Even this ray must land on the lining.
        edge.copy(entry)
        edge.x-=r*Math.cos(a)
        edge.z-=r*Math.sin(a)
        ray.direction.subVectors(ray.origin,edge).normalize()
      }else ray.direction.copy(port.outward)
      ray.applyMatrix4(inverse)
      const hit=plate.raycastFirst(ray,DoubleSide)
      if(!hit)exposed++
      else assert.ok(cut.distanceToPoint(hit.point.applyMatrix4(lid.matrixWorld))>.001)
    }
    return exposed
  }
  for(let angle=0;angle<=180;angle+=2){
    positionWorf(group,1-angle/180)
    assert.ok(worfPin.clone().applyMatrix4(group.matrixWorld).distanceTo(worfPin)<1e-6)
    pose.copy(base.matrixWorld).invert().multiply(lid.matrixWorld)
    // Test both hierarchies without changing the production index order.
    assert.ok(!frame.bvhcast(plate,pose,{intersectsTriangles:(a,b)=>a.intersectsTriangle(b)}),'contact at '+angle+' degrees')
    if(angle===0){
      assert.equal(clear(),0)
      assert.equal(clear(true),0)
    }
    if(angle===60)assert.ok(clear()>0&&clear()<96)
    if(angle===100||angle===180)assert.equal(clear(),96)
  }
}
