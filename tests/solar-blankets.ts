import assert from 'node:assert/strict'
import {DoubleSide,Group,Matrix4,Mesh,PerspectiveCamera,Raycaster,Vector2,Vector3,type Intersection} from 'three'
import {requiresSupport} from '../src/flight/collision'
import {identify} from '../src/station/components'
import {Overview} from '../src/flight/overview'
import type {Controls} from '../src/flight/controls'
import type {Inspection} from '../src/flight/inspection'
import {Orbit} from '../src/orbit'

// Use the packed vertices for these checks. A retainer that straddles
// a fold or turns over during compression will also be wrong in EVA.
export function checkAccordion(mesh:Mesh,group:Group){
  const {position,uv}=mesh.geometry.attributes
  const frame=new Matrix4().copy(group.matrixWorld).invert().multiply(mesh.matrixWorld)
  const points=Array.from({length:position.count},(_,i)=>
    new Vector3().fromBufferAttribute(position,i).applyMatrix4(frame))
  const front=-Math.sign(group.position.z)
  const indices=mesh.geometry.index!
  for(let i=0;i<indices.count;i+=3){
    const a=points[indices.getX(i)],b=points[indices.getX(i+1)],c=points[indices.getX(i+2)]
    assert.ok(((b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y))*front>.0007)
  }
  for(const side of [-1,1]){
    const tabs=new Set<number>(),folds=new Map<number,Vector3>()
    for(const [i,p] of points.entries()){
      if(Math.sign(p.y)!==side)continue
      const u=uv.getX(i)*84,v=uv.getY(i)
      if(Math.abs(v-.5)<.0001)folds.set(Math.round(u),p)
      if(v>.004&&v<.996)continue
      assert.ok(side*p.y>5.5&&Math.abs(u%1-.5)<.31)
      tabs.add(Math.floor(u))
    }
    assert.equal(folds.size,85)
    assert.equal(tabs.size,82)
    for(let i=1;i<=82;i++){
      assert.ok(tabs.has(i))
      const pitch=folds.get(i)!.distanceTo(folds.get(i+1)!)
      assert.ok(Math.abs(pitch-.385)<.003)
    }
  }
  let clips:Mesh|undefined
  group.traverse(o=>{if(o instanceof Mesh&&o.material.name==='Hinge stabilizers')clips=o})
  if(group.name!=='PORT_BETA_ROT_4B'){
    assert.equal(clips,undefined)
    return
  }
  assert.ok(clips&&!Array.isArray(clips.material))
  assert.ok(requiresSupport(clips))
  clips.material.side=DoubleSide
  const ray=new Raycaster(),axis=new Vector3(0,0,-1).transformDirection(group.matrixWorld)
  const across=new Vector3(0,1,0).transformDirection(group.matrixWorld)
  // Use the same ten holes shown on the flight checklist. Probe in
  // physical space to catch swapped faces, shifts during packing and
  // swapping the short and long spans on neighbouring stiffeners.
  for(const [rib,first,last] of [[1,34,39],[2,35,38],[3,34,39],[5,35,38],[6,34,39]]){
    const v=.968-(rib-1)*(.936/5)
    const at=(i:number)=>{
      const p=points.find((p,j)=>p.y<0&&Math.abs(uv.getX(j)*84-i)<.004&&Math.abs(uv.getY(j)-v)<.0001)
      assert.ok(p)
      return p.clone().applyMatrix4(group.matrixWorld)
    }
    for(const panel of [first,last]){
      const p=at(panel).lerp(at(panel+1),panel===first?.802:.198)
      ray.set(p.clone().addScaledVector(axis,-.04),axis)
      const hit:Intersection|undefined=ray.intersectObject(clips,false)[0]
      assert.ok(hit&&hit.distance>.028&&hit.distance<.04,'stiffener '+rib+' panel '+panel)
      assert.equal(identify({mesh:clips,point:p,normal:axis}).name,'4B · STS-120 repair')
      // The post passes through the hole. The strip extending to
      // each side should seat on the face, even at a curled margin.
      for(const y of [-.046,-.032,-.014,.014,.032,.046]){
        ray.set(p.clone().addScaledVector(across,y).addScaledVector(axis,-.04),axis)
        const film=ray.intersectObject(mesh,false)[0]
        const plate:Intersection[]=ray.intersectObject(clips,false)
        assert.ok(film&&plate.length>=2)
        assert.ok(plate[0].distance>film.distance-.012&&plate[1].distance<film.distance,
          'plate penetrates blanket at stiffener '+rib+' panel '+panel+' offset '+y)
      }
    }
  }
}

export function checkRepairView(view:Inspection){
  const orbit=new Orbit().frame(Date.parse('2026-12-24T05:54:00Z'))
  const controls={key:()=>0,sensitivity:1,pan:new Vector2(),look:new Vector2(),zoom:0} as unknown as Controls
  const overview=new Overview(),camera=new PerspectiveCamera(40,1,.021,800)
  overview.followEquipment(view)
  let clips:Mesh|undefined
  view.frame.traverse(o=>{if(o instanceof Mesh&&o.material.name==='Hinge stabilizers')clips=o})
  assert.ok(clips)
  const p=new Vector3(),position=clips.geometry.attributes.position
  for(const aspect of [1.61,.39,1,.76,1.31,.49,2.35]){
    camera.aspect=aspect
    camera.updateProjectionMatrix()
    overview.tick(camera,controls,orbit,1/60,true)
    camera.updateMatrixWorld()
    const m=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(clips.matrixWorld)
    let edge=0
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(m)
      edge=Math.max(edge,Math.abs(p.x),Math.abs(p.y))
    }
    assert.ok(edge>.5&&edge<.93,'repair at '+aspect+' fills '+edge)
  }
  overview.zoomBy(-.37)
  overview.tick(camera,controls,orbit,1/60,true)
  const eye=camera.position.clone()
  camera.aspect=.49
  overview.tick(camera,controls,orbit,1/60)
  assert.ok(camera.position.distanceTo(eye)<.0001)
}
