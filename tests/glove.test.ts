import {describe,test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {inflateSync} from 'node:zlib'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {BufferAttribute,BufferGeometry,Group,Mesh,MeshDepthMaterial,OrthographicCamera,PerspectiveCamera,Quaternion,Scene,Texture,
  Vector2,Vector3,type WebGLRenderer} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {Gauntlet,gloveProfile,palmToBar} from '../src/crew/gauntlet'
import {ExteriorLevels} from '../src/render/levels'
import {MirrorLens} from '../src/render/mirror-lens'
import {GripFit} from '../src/station/rail-section'
import {connections} from './attachments'
import {checkHatchGlove} from './hatch-glove'
import {railDistance} from './rail-contact'

for(const suit of ['eva','orlan']){
const bytes=await readFile('public/models/'+suit+'-glove.glb')
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const {scene}=await loader.parseAsync(new Uint8Array(bytes).buffer,'')
scene.updateMatrixWorld()
describe(suit==='orlan'?'Orlan':'EMU',()=>{

// Evaluate the delivered, quantized mesh with the same morphs as flight.
// Put the centre of the shaft at the origin in all poses.
function pose(...weights:number[]){
  const points:number[]=[],indices:number[]=[],p=new Vector3()
  scene.traverse(m=>{
    if(!(m instanceof Mesh))return
    const base=points.length/3
    assert.equal(m.morphTargetInfluences!.length,weights.length)
    m.morphTargetInfluences=weights
    for(let i=0;i<m.geometry.attributes.position.count;i++){
      m.getVertexPosition(i,p).applyMatrix4(m.matrixWorld).add(palmToBar)
      points.push(p.x,p.y,p.z)
    }
    for(const i of m.geometry.index!.array)indices.push(base+i)
  })
  return {points,indices}
}

test('the wrist hardware, seams, folded cuff and pads remain attached as the glove closes',()=>{
  let wrist=false
  scene.traverse(m=>{
    if(m instanceof Mesh&&m.material.name===(suit==='eva'?'glove-print':'glove-optical'))wrist=true
  })
  assert.ok(wrist)
  for(const weights of [[0,0,0,0],[1,0,0,0],[0,0,1,0],[0,1,0,0],[0,1,0,1]]){
    const {points,indices}=pose(...weights)
    const root=connections(points,indices)
    assert.ok(indices.every(i=>root(i)===root(indices[0])),'detached part at '+weights)
  }
})

test('the worn inspection mirror projects actual reflected rays across the plate and skips the reverse',()=>{
  const eye=new PerspectiveCamera(73,1.6,.046,200)
  for(const side of suit==='eva'?[1]:[-1,1]){
    const hand=new Group().add(scene.clone())
    hand.scale.x=side
    hand.position.set(-20,5.2,-7)
    hand.rotation.set(.56,-2.3,1.75)
    hand.updateMatrixWorld()
    let glass!:Mesh
    hand.traverse(o=>{if(o instanceof Mesh&&o.material.name==='glove-optical')glass=o})
    assert.ok(!Array.isArray(glass.material))
    assert.equal(!!glass.material.userData.rightHand,suit==='eva')
    const lens=new MirrorLens(glass)
    const g=glass.geometry
    const n=new Vector3().fromBufferAttribute(g.attributes.normal,0).transformDirection(glass.matrixWorld)
    const center=g.boundingBox!.getCenter(new Vector3()).applyMatrix4(glass.matrixWorld)
    const oblique=new Vector3(0,.13,.34).projectOnPlane(n)
    eye.position.copy(center).addScaledVector(n,.42).add(oblique)
    eye.lookAt(center)
    eye.updateMatrixWorld()
    assert.ok(lens.aim(eye,850)>32)
    const [w,h]=suit==='eva'?[.0762,.0556]:[.057,.069]
    assert.ok(Math.abs(1/lens.across.length()-w)<.0001)
    assert.ok(Math.abs(1/lens.vertical.length()-h)<.0001)
    for(let i=0;i<g.attributes.position.count;i++){
      const hit=glass.getVertexPosition(i,new Vector3()).applyMatrix4(glass.matrixWorld)
      const ray=hit.clone().sub(eye.position).normalize().reflect(n)
      const image=hit.clone().addScaledVector(ray,6).project(lens)
      const local=hit.sub(center)
      assert.ok(Math.abs(local.dot(n))<.00005)
      assert.ok(Math.abs(2*local.dot(lens.across)-image.x)<.002)
      assert.ok(Math.abs(2*local.dot(lens.vertical)-image.y)<.002)
    }
    eye.rotateY(Math.PI)
    eye.updateMatrixWorld()
    assert.equal(lens.aim(eye,850),0,'out of frame')
    eye.position.copy(center).addScaledVector(n,-.46)
    eye.lookAt(center)
    eye.updateMatrixWorld()
    assert.equal(lens.aim(eye,850),0,'behind mirror')
  }
})

test('the worn cuff and finger shadows follow the open, opposed and compressed glove',async()=>{
  const hand=new Gauntlet(scene,new Texture(),()=>{}).root
  const levels=new ExteriorLevels()
  levels.read(new Uint8Array(inflateSync(await readFile('public/models/'+(suit==='eva'?'exterior':'orlan')+'-levels.bin'))).buffer)
  levels.install(hand)
  const world=new Scene().add(hand),depth=new MeshDepthMaterial(),group=new Group()
  const camera=new OrthographicCamera(-1.66,1.66,1.66,-1.66,.05,204)
  const renderer={getRenderTarget:()=>null,getDrawingBufferSize:(size:Vector2)=>size.set(1536,1536)} as WebGLRenderer
  world.updateMatrixWorld()
  const v=new Vector3(),corner=new Vector3()
  let count=0
  hand.traverse(m=>{
    if(!(m instanceof Mesh)||!['glove-soft','glove-rubber'].includes(m.material.name))return
    count++
    const g=m.geometry,full=g.index!
    const args=[renderer,world,camera,g,depth,group] as const
    m.onBeforeRender(...args)
    const reduced=g.index!
    m.onAfterRender(...args)
    assert.equal(g.index,full)
    assert.ok(reduced.count<full.count*.7)
    const used=new Set<number>(full.array)
    assert.ok(reduced.array.every((i:number)=>used.has(i)),'shadow includes a removed sleeve vertex')
    const points=new BufferAttribute(new Float32Array(3*g.attributes.position.count),3)
    const surface=(index:BufferAttribute)=>new MeshBVH(
      new BufferGeometry().setAttribute('position',points).setIndex(index),{indirect:true})
    for(const weights of [[0,0,0,0],[1,0,0,0],[0,0,1,0],[0,.5,.5,.5],[0,1,0,1]]){
      m.morphTargetInfluences=weights
      for(const i of used)m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld).toArray(points.array,i*3)
      const low=surface(reduced),high=surface(full)
      // Check both ways. A simplified triangle can bridge a crease
      // even when no vertex on the original sits far from the new mesh.
      let worst=0
      for(const i of used)worst=Math.max(worst,low.closestPointToPoint(v.fromBufferAttribute(points,i))!.distance)
      for(let i=0;i<reduced.count;i+=3){
        v.setScalar(0)
        for(let j=0;j<3;j++)v.add(corner.fromBufferAttribute(points,reduced.getX(i+j)))
        worst=Math.max(worst,high.closestPointToPoint(v.multiplyScalar(1/3))!.distance)
      }
      assert.ok(worst<.001,m.material.name+' at '+weights+' deviates by '+worst*1000+' mm')
    }
  })
  assert.equal(count,2)
})

test('the arm clearance follows the curled glove as it rolls past a panel',()=>{
  const {outline}=gloveProfile(scene)
  const {points}=pose(0,1,0,0)
  for(let i=0;i<180;i++){
    const a=i*Math.PI/90,c=Math.cos(a),s=Math.sin(a)
    const support=Math.max(...outline.map(([y,z])=>y*c+z*s))
    let actual=0
    for(let j=0;j<points.length;j+=3){
      const y=points[j+1],z=points[j+2]
      if(z<.16)actual=Math.max(actual,y*c+z*s)
    }
    assert.ok(Math.abs(actual-support)<.00065,'cuff support at '+2*i+' degrees')
  }
})

test('the closed glove seats on the lips of the standard rail at every roll angle',()=>{
  const {aperture}=gloveProfile(scene)
  const wide=new Vector3(),frame=new Quaternion()
  const fit=new GripFit({wide,width:.019,depth:.01})
  const {points,indices}=pose(0,1,0,0)
  const pressed=pose(0,1,0,1).points
  // Include the interiors of edges that cross the channel. A check of
  // the nearest vertex alone misses tilted faces between silicone ribs.
  const samples:number[]=[]
  for(let j=0;j<indices.length;j++){
    const a=indices[j]*3,b=indices[j%3===2?j-2:j+1]*3
    for(const t of [0,.25,.5,.75]){
      const at=(p:number[],k:number)=>1000*((1-t)*p[a+k]+t*p[b+k])
      const y=at(points,1),z=at(points,2)
      if(y*y+z*z<31**2)samples.push(y,z,at(pressed,1)-y,at(pressed,2)-z)
    }
  }
  for(let i=0;i<180;i++){
    const a=i*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
    const pressure=fit.pressure(aperture,wide.set(0,c,s),frame)
    let nearest=Infinity
    for(let j=0;j<samples.length;j+=4){
      const y=samples[j]+pressure*samples[j+2],z=samples[j+1]+pressure*samples[j+3]
      const u=Math.abs(c*y+s*z),v=Math.abs(c*z-s*y)
      if(u<20&&v<11)nearest=Math.min(nearest,railDistance(u,v))
    }
    assert.ok(Math.abs(nearest)<.2,nearest+' mm at '+i+' degrees')
  }
})

if(suit==='eva')test('the glove turns the Quest crank, pulls the door and clears the crew lock',()=>checkHatchGlove(scene))
test('the glove turns each Poisk key and follows its pull clear of both plugs',async()=>{
  for(const side of [-1,1])await checkHatchGlove(scene,side)
})
})
}
