import assert from 'node:assert/strict'
import {test} from 'node:test'
import {PerspectiveCamera,Plane,Vector3} from 'three'
import {WindowClip,windowCut} from '../src/render/window-clip'
import {stationWindows} from '../src/station/window-layout'

test('both Kibo sightlines align with the IGOAL cover axes and clear the outer pane',()=>{
  const cut=windowCut('kibo')[0]
  const panes=stationWindows('kibo')
  assert.equal(panes.length,2)
  // JEM_PM_Details_WindowCover_Fwd and _Aft, in station metres.
  for(const [i,x] of [11.854762,10.057023].entries()){
    const {center,outward}=panes[i]
    assert.ok(Math.hypot(center.x-x,center.y+4.393875)<.001)
    assert.ok(outward.dot(cut.normal)>.999999)
    assert.ok(cut.distanceToPoint(center)<0)
    assert.ok(cut.distanceToPoint(center.clone().addScaledVector(outward,.01))>0)
  }
})

for(const reversed of [false,true])test('a port cuts away the hull without moving the image or losing distant station parts'+(reversed?', with the depth range reversed':''),()=>{
  const lens=new PerspectiveCamera(76,1.84,.021,280),clip=new WindowClip()
  // The far plane is at 0 and the near plane at 1, or -1 and 1 as usual.
  const near=(z:number)=>reversed?z>1:z< -1,within=(z:number)=>reversed?z>=-1e-10:z<=1+1e-10
  ;(lens as unknown as {_reversedDepth:boolean})._reversedDepth=reversed
  for(const id of ['kibo','destiny','zvezda','nauka'] as const){
    const plane=windowCut(id)[0],{normal,constant:offset}=plane
    lens.position.copy(normal).multiplyScalar(-offset-1.3)
    lens.up.set(.37,.72,.58).normalize()
    lens.lookAt(lens.position.clone().add(normal))
    lens.rotateY(.49)
    lens.rotateZ(-.39)
    lens.updateMatrixWorld()
    lens.zoom=1.2
    lens.setViewOffset(2160,1200,194,67,1750,996)
    const projection=lens.projectionMatrix.clone(),inverse=lens.projectionMatrixInverse.clone()
    const reference=lens.clone()
    ;(reference as unknown as {_reversedDepth:boolean})._reversedDepth=reversed
    assert.ok(clip.clip(lens,plane))
    const forward=lens.getWorldDirection(new Vector3())
    let inside=0,outside=0
    for(const x of [-1,-.27,.3,1])for(const y of [-1,.1,1]){
      const ray=new Vector3(x,y,0).unproject(reference).sub(lens.position).normalize()
      for(const depth of [.03,.5,1,1.5,3,15,lens.far]){
        const point=lens.position.clone().addScaledVector(ray,depth/forward.dot(ray))
        const image=point.clone().project(lens)
        assert.ok(Math.abs(image.x-x)<1e-10&&Math.abs(image.y-y)<1e-10)
        assert.ok(within(image.z))
        if(plane.distanceToPoint(point)>0){
          assert.ok(!near(image.z))
          outside++
        }else{
          assert.ok(near(image.z))
          inside++
        }
        assert.ok(image.unproject(lens).distanceTo(point)<1e-7)
      }
    }
    assert.ok(inside>0&&outside>0)
    clip.restore(lens)
    assert.ok(lens.projectionMatrix.equals(projection))
    assert.ok(lens.projectionMatrixInverse.equals(inverse))
  }
})

test('an eye at or beyond the port and a lens facing away keep their original projection',()=>{
  const camera=new PerspectiveCamera(70,1,.021,120),clip=new WindowClip()
  const projection=camera.projectionMatrix.clone(),inverse=camera.projectionMatrixInverse.clone()
  for(const plane of [new Plane(new Vector3(0,0,-1),0),new Plane(new Vector3(0,0,-1),3),new Plane(new Vector3(0,0,1),-2)]){
    assert.equal(clip.clip(camera,plane),false)
    assert.ok(camera.projectionMatrix.equals(projection))
    assert.ok(camera.projectionMatrixInverse.equals(inverse))
  }
})
