import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PerspectiveCamera,Vector3,type SkinnedMesh,type Material} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {CrewRig} from '../src/crew/rig'
import {CrewPose,resting} from '../src/crew/pose'

async function open(){
  const data=readFileSync(new URL('../public/models/crew/flight.glb',import.meta.url))
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  loader.register(p=>{
    p.json.materials=p.json.materials.map(({name}:{name:string})=>({name}))
    return {name:'Geometry'}
  })
  const model=await loader.parseAsync(new Uint8Array(data).buffer,'')
  const rig=new CrewRig(model.scene)
  const surface=(name:string)=>{
    const found=rig.meshes.find(m=>(m.material as Material).name===name)
    assert.ok(found,name)
    return found
  }
  return {rig,surface}
}

function largestMotion(m:SkinnedMesh,shape:string){
  const index=m.morphTargetDictionary?.[shape]
  assert.ok(index!==undefined,m.name+' lost '+shape)
  const points=m.geometry.morphAttributes.position![index]
  assert.equal(points.count,m.geometry.getAttribute('position').count)
  const normal=m.geometry.morphAttributes.normal![index]
  assert.equal(normal.count,points.count)
  let max=0,at=-1
  const v=new Vector3()
  for(let i=0;i<points.count;i++){
    const d=v.fromBufferAttribute(points,i).lengthSq()
    if(d>max){at=i;max=d}
  }
  assert.ok(at>=0,shape+' has no displacement')
  return {index,at}
}

test('the compressed face, lashes, mouth and brows follow the same expression',async()=>{
  const {rig,surface}=await open()
  const pose=new CrewPose()
  pose.float(0,resting())
  const changes=[
    ['face','blink_left','eyesClosed'],['face','blink_right','eyesClosed'],
    ['lashes','blink_left','eyesClosed'],['lashes','blink_right','eyesClosed'],
    ['face','smile','smile'],['face','breath','breath'],['mouth','breath','breath'],
    ['face','seal','seal'],['face','lift','lift'],['brows','lift','lift'],
    ['face','focus','focus'],['brows','focus','focus'],
  ] as const
  for(const [name,target,key] of changes){
    const mesh=surface(name)
    const {index,at}=largestMotion(mesh,target)
    function positions(weight:number){
      pose[key]=weight
      rig.pose(pose)
      rig.model.updateMatrixWorld(true)
      assert.equal(mesh.morphTargetInfluences![index],weight)
      return mesh.getVertexPosition(at,new Vector3()).applyMatrix4(mesh.matrixWorld)
    }
    const a=positions(0),b=positions(1)
    const d=a.distanceTo(b)
    assert.ok(d>(key==='eyesClosed'?.002:.0004)&&d<.047,name+' '+key+' displacement '+d)
    assert.ok(a.lerp(b,.37).distanceTo(positions(.37))<.00001)
    pose[key]=0
  }
  pose.face(2.45)
  assert.equal(pose.eyesClosed,1)
  rig.pose(pose)
  assert.ok(surface('lashes').morphTargetInfluences!.every(value=>value===1))
  pose.face(2.71)
  assert.equal(pose.eyesClosed,0)
})

test('the two eye joints converge at the requested focus distance',async()=>{
  const {rig}=await open()
  const pose=new CrewPose()
  pose.float(.56,resting())
  pose.gaze.identity()
  for(const distance of [.38,.61,2.12,6.8]){
    pose.sightDistance=distance
    rig.pose(pose)
    for(const eye of [rig.bones.eyeL,rig.bones.eyeR]){
      const direction=new Vector3(0,0,1).applyQuaternion(eye.quaternion)
      assert.ok(Math.abs(eye.position.x+distance*direction.x/direction.z)<.00001)
    }
  }
})

test('full strand geometry is reserved for nearby views at higher detail',async()=>{
  const {rig,surface}=await open()
  const camera=new PerspectiveCamera(65,1,.03,20)
  const hair=surface('hair'),strands=surface('strands')
  for(const m of [hair,strands]){
    const axis=m.geometry.getAttribute('_fiber')
    assert.equal(axis.itemSize,4)
    const direction=new Vector3()
    for(let i=0;i<axis.count;i+=47){
      const length=direction.fromBufferAttribute(axis,i).length()
      assert.ok(length>.999&&length<1.001&&axis.getW(i)>=0&&axis.getW(i)<=1)
    }
  }
  assert.equal(strands.castShadow,false)
  assert.ok(strands.geometry.index!.count/3>=30000)
  rig.world(rig.bones.head,camera.position).z+=.8
  for(const enabled of [true,false,true]){
    rig.detail(camera,enabled)
    assert.equal(strands.visible,enabled)
    assert.ok(hair.visible)
  }
  camera.position.z+=3.4
  rig.detail(camera,true)
  assert.equal(strands.visible,false)
  assert.equal(hair.visible,true)
})

