import assert from 'node:assert/strict'
import {
  Box3,BufferAttribute,BufferGeometry,Group,MathUtils,Matrix4,Quaternion,Texture,Vector3,
} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {Passage} from '../src/flight/airlock'
import {PoiskPassage} from '../src/flight/poisk-passage'
import {HatchGlove} from '../src/flight/hatch-glove'
import {Hull} from '../src/flight/collision'
import {Pilot} from '../src/flight/pilot'
import {Interior} from '../src/station/interior'
import {modules} from '../src/station/layout'
import {latchCenter,onPoiskHatch,poiskLatch,poiskPull,poiskTravel} from '../src/station/poisk-door'
import {crank,crankCenter,pullBar,pullCenter} from '../src/station/quest'
import {cabinAssets} from './cabin-assets'

// Refit a tree to the actual morphed and flexed vertices. Testing the
// undeformed glove misses the sleeve passing behind the helmet, and a
// capsule around the hand cannot distinguish a grip from a collision.
export async function checkHatchGlove(source:Group,side=0){
  const interior=new Interior(new Texture()),hull=new Hull(),pilot=new Pilot()
  const assets=cabinAssets(new URL('../public/interior/',import.meta.url))
  const room=side?'poisk':'crewlock'
  interior.install(await assets.room(room),new Texture())
  await interior.indexCabin(room,hull)
  pilot.enter(room)
  const walk=(rotation:Quaternion)=>side?new PoiskPassage(true,side,pilot.position,rotation):
    new Passage(true,pilot.position,rotation)
  const route=walk(pilot.attitude)
  const bearing=new Vector3()
  const glove=new HatchGlove(source,new Texture()),model=glove.model
  const point=new Vector3(),axis=new Vector3(),rotation=new Quaternion(),transform=new Matrix4(),box=new Box3()
  const parts=glove.meshes.map(mesh=>{
    const geometry=new BufferGeometry()
    const position=new BufferAttribute(new Float32Array(mesh.geometry.attributes.position.count*3),3)
    geometry.setAttribute('position',position)
    geometry.setIndex(mesh.geometry.index!.clone())
    const cloth=glove.sleeve?.mesh===mesh?glove.sleeve:undefined
    let tree:MeshBVH|undefined
    return ()=>{
      for(let i=0;i<position.count;i++){
        mesh.getVertexPosition(i,point)
        if(cloth){
          point.sub(cloth.pivot)
          const t=MathUtils.smoothstep(point.z*cloth.scale,-.061,.078),q=cloth.rotation
          rotation.set(t*q.x,t*q.y,t*q.z,1+t*(q.w-1)).normalize()
          point.applyQuaternion(rotation).add(cloth.pivot)
        }
        point.applyMatrix4(mesh.matrixWorld)
        position.setXYZ(i,point.x,point.y,point.z)
      }
      if(tree)tree.refit()
      else tree=new MeshBVH(geometry)
      return {tree,position}
    }
  })
  let knob=0,bar=0
  const steps=side?265:200
  for(let i=0;i<=steps;i++){
    route.sample(i*route.duration/steps)
    glove.update(route,true)
    if(!model.visible)continue
    interior.isolate(route.pressure,route.cover,route.lever,true,side)
    interior.cabins.get(room)!.updateMatrixWorld(true)
    hull.update()
    model.updateMatrixWorld(true)
    const turning=route.grip===1,pulling=route.pull===1
    const radius=side?(turning?poiskLatch:poiskPull).radius:(turning?crank:pullBar).radius
    const half=side?.071:turning?crank.grip/2:.09
    if(side){
      const cabin=modules.poisk
      if(turning){
        bearing.copy(cabin.across)
        latchCenter(axis,side,route.lever).applyMatrix4(cabin.transform)
      }else if(pulling){
        bearing.copy(cabin.up)
        onPoiskHatch(axis,side,poiskPull.x,0,poiskPull.height)
          .applyMatrix4(poiskTravel(transform,side,route.pressure)).applyMatrix4(cabin.transform)
      }
    }else if(turning){
      bearing.set(0,1,0)
      crankCenter(axis,route.lever)
    }else if(pulling){
      bearing.set(1,0,0)
      pullCenter(axis,route.pressure)
    }
    let gap=Infinity
    for(const part of parts){
      const {tree,position}=part()
      tree.getBoundingBox(box)
      for(const s of hull.surfaces){
        if(!box.intersectsBox(s.bounds))continue
        transform.copy(s.inverse)
        assert.ok(!s.tree.bvhcast(tree,transform,{
          intersectsTriangles:(a,b)=>a.intersectsTriangle(b,undefined,true),
        }),s.mesh.name+' cuts into glove at '+route.elapsed)
      }
      if(turning||pulling)for(let j=0;j<position.count;j++){
        point.fromBufferAttribute(position,j).sub(axis)
        const t=point.dot(bearing)
        if(Math.abs(t)<half)gap=Math.min(gap,point.addScaledVector(bearing,-t).length()-radius)
      }
    }
    if(turning||pulling){
      assert.ok(Math.abs(gap)<.0005,'missed handle by '+gap+' m at '+route.elapsed)
      if(turning)knob++
      if(pulling&&route.pressure>0)bar++
    }
  }
  assert.ok(knob>=(side?21:28)&&bar>=4)
  assert.equal(model.visible,false)
  const aligned=walk(pilot.attitude.clone().multiply(new Quaternion(0,1,0,0)))
  aligned.sample(.7)
  glove.update(aligned,true)
  assert.equal(model.visible,false,'wait for a view of the hatch before reaching')
  glove.update(route.sample(2),false)
  assert.equal(model.visible,false,'hidden gloves stay hidden')
  hull.release()
}
