import assert from 'node:assert/strict'
import {test} from 'node:test'
import {
  BoxGeometry,DoubleSide,Group,Matrix4,Mesh,MeshDepthMaterial,MeshStandardMaterial,
  PerspectiveCamera,Plane,Scene,Texture,type WebGLRenderer,
} from 'three'
import {CabinDepth,markFitting} from '../src/render/cabin-depth'
import {cabinSections} from '../src/render/cabin-sections'

test('cabin depth uses the visible runs once, in the main camera only',()=>{
  const depth=new CabinDepth(),scene=new Scene()
  const camera=new PerspectiveCamera(),mirror=new PerspectiveCamera()
  const material=new MeshStandardMaterial({side:DoubleSide})
  const geometry=new BoxGeometry()
  const rack=new Mesh(geometry,material),hidden=new Mesh(geometry,material)
  hidden.layers.set(2)
  scene.add(rack,hidden)
  rack.position.set(1,2,-3)
  camera.position.set(-1,.25,1)
  camera.updateMatrixWorld()
  scene.updateMatrixWorld()
  depth.include(material)
  const runs=[geometry.groups[0],geometry.groups[3],null]
  const opaque=[
    ...runs.map(group=>({object:rack,geometry,material,group})),
    {object:hidden,geometry,material,group:null},
    {object:rack,geometry,material:new MeshStandardMaterial(),group:null},
  ]
  const passes:unknown[]=[]
  const before=(view:PerspectiveCamera)=>material.onBeforeRender(renderer,scene,view,geometry,rack,new Group())
  const draw:WebGLRenderer['renderBufferDirect']=(view,room,g,m,object,group)=>{
    assert.equal(view,camera)
    assert.equal(room,scene)
    assert.equal(object,rack)
    assert.equal(g,geometry)
    assert.ok(m instanceof MeshDepthMaterial&&m.depthWrite&&!m.colorWrite)
    assert.equal(m.side,DoubleSide)
    assert.ok(rack.modelViewMatrix.equals(new Matrix4().multiplyMatrices(camera.matrixWorldInverse,rack.matrixWorld)))
    passes.push(group)
  }
  const renderer={
    info:{render:{triangles:0}},
    renderLists:{get:()=>({opaque})},renderBufferDirect:draw,
    render(){
      before(mirror)
      assert.equal(passes.length,0)
      runs.forEach(()=>before(camera))
    },
  } as unknown as WebGLRenderer
  depth.draw(renderer,scene,camera,false)
  assert.deepEqual(passes,[])
  depth.draw(renderer,scene,camera,true)
  before(camera)
  assert.deepEqual(passes,runs)
  assert.equal(geometry.groups.length,6)
  assert.equal(rack.material,material)
  renderer.render=()=>{throw Error('interrupted')}
  assert.throws(()=>depth.draw(renderer,scene,camera,true),/interrupted/)
  before(camera)
  assert.deepEqual(passes,runs)
})

test('WebGPU prefills racks and labels while streamed fittings write depth with their colour',()=>{
  const depth=new CabinDepth(),scene=new Scene(),camera=new PerspectiveCamera()
  const metal=new MeshStandardMaterial({side:DoubleSide}),ink=new MeshStandardMaterial({side:DoubleSide,name:'print'})
  const wall=new Mesh(new BoxGeometry(),metal),rail=new Mesh(new BoxGeometry(),metal),label=new Mesh(new BoxGeometry(),ink)
  scene.add(wall,rail,label)
  markFitting(rail.geometry)
  markFitting(label.geometry)
  rail.geometry.userData.sections=[36,-32767,-32767,-32767,32767,32767,32767]
  cabinSections(rail)
  const run=rail.children[0] as Mesh
  assert.equal(run.geometry.attributes,rail.geometry.attributes)
  depth.include(metal)
  depth.include(ink)
  const opaque=[wall,run,label].map(object=>({object,geometry:object.geometry,material:object===label?ink:metal,group:null}))
  const passes:unknown[]=[]
  const direct:WebGLRenderer['renderBufferDirect']=(_view,_scene,g,_m,object)=>{
    passes.push(object)
    renderer.info.render.triangles+=g.index!.count/3
  }
  const renderer={
    info:{render:{triangles:0}},
    renderLists:{get:()=>({opaque})},renderBufferDirect:direct,
    render(){metal.onBeforeRender(renderer,scene,camera,wall.geometry,wall,new Group())},
  } as unknown as WebGLRenderer
  depth.draw(renderer,scene,camera,true,true)
  assert.deepEqual(passes,[wall,label])
  assert.equal(depth.prefilled,24)
  assert.deepEqual(opaque.map(item=>item.object),[wall,run,label])
  assert.ok(run.visible&&rail.material.depthWrite)
  passes.length=0
  depth.draw(renderer,scene,camera,true,false)
  assert.deepEqual(passes,[wall,run,label])
  assert.equal(depth.prefilled,24+36)
})

test('surfaces with different silhouette, depth or render behaviour keep their own path',()=>{
  const depth=new CabinDepth()
  const custom=new MeshStandardMaterial({side:DoubleSide})
  custom.onBeforeRender=()=>{}
  for(const mat of [
    new MeshStandardMaterial(),custom,
    ...[{name:'leaf'},{name:'fruit'},{transparent:true},{alphaTest:.2},{displacementMap:new Texture()},
      {alphaHash:true},{alphaToCoverage:true},{wireframe:true},{clippingPlanes:[new Plane()]},
      {depthWrite:false},{depthTest:false},{polygonOffset:true}].map(options=>new MeshStandardMaterial({side:DoubleSide,...options})),
  ]){
    const before=mat.onBeforeRender
    depth.include(mat)
    assert.equal(mat.onBeforeRender,before)
  }
})
