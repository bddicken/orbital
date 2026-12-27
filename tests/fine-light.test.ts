import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {test} from 'node:test'
import {
  DataTexture,DirectionalLight,MeshStandardMaterial,Object3D,PerspectiveCamera,PlaneGeometry,Mesh,Scene,ShaderLib,SpotLight,Texture,Vector2,
  type WebGLProgramParametersWithUniforms,type WebGLRenderer,
} from 'three'
import {mirrorRoom} from '../src/render/room-mirror'
import {ShaderVariant} from '../src/render/shader-variant'
import {solarRadius} from '../src/render/solar-disc'

// Vite supplies shader files as text.
registerHooks({load(url,context,next){
  if(!url.endsWith('?raw'))return next(url,context)
  const source=readFileSync(new URL(url.slice(0,-4)),'utf8')
  return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(source)}
}})
const {FineLight}=await import('../src/render/fine-light')
const {LocalShadow}=await import('../src/render/local-shadow')

const renderer={domElement:new EventTarget(),initRenderTarget(){}} as unknown as WebGLRenderer
function compile(material:MeshStandardMaterial){
  const shader={uniforms:{},defines:{},vertexShader:ShaderLib.standard.vertexShader,
    fragmentShader:ShaderLib.standard.fragmentShader} as unknown as WebGLProgramParametersWithUniforms
  material.onBeforeCompile(shader,renderer)
  return {key:material.customProgramCacheKey(),...shader}
}
function shadows(){
  const sun=new DirectionalLight()
  Object.assign(sun.shadow.camera,{near:20,far:205,left:-68,right:68,bottom:-68,top:68})
  return new LocalShadow(renderer,new Scene(),new Object3D() as never,new SpotLight(0xffffff,0,38,.9),false,new DataTexture(),sun)
}
const inputs=()=>({uScene:{value:new Texture()},uDepth:{value:new Texture()},uClip:{value:new Vector2()},
  uFov:{value:new Vector2(1.2,.7)},uPixel:{value:new Vector2()}})

test('a variant asks for new programs only when its level changes',()=>{
  const variant=new ShaderVariant(),material=new MeshStandardMaterial()
  variant.add(material)
  const {version}=material
  assert.equal(variant.enable(false),false)
  assert.equal(material.version,version)
  assert.equal(variant.enable(true),true)
  assert.equal(variant.enable(true),false)
  assert.equal(material.version,version+1)
  // An evicted cabin must not keep its materials alive or recompile them.
  material.dispose()
  variant.enable(false)
  assert.equal(material.version,version+1)
})

test('leaving Ultra restores the exact programs of the other levels, inside and out',()=>{
  const field=shadows(),fine=new FineLight(inputs())
  const hull=new MeshStandardMaterial(),wing=new Mesh(new PlaneGeometry(),hull),panel=new MeshStandardMaterial()
  wing.receiveShadow=true
  field.receive(hull)
  const joint=new Object3D()
  joint.add(wing)
  field.follow([joint])
  mirrorRoom(panel,fine)
  const materials=[hull,wing.material,panel]
  assert.notEqual(wing.material,hull)
  const plain=materials.map(compile)
  for(const {fragmentShader,defines} of plain){
    assert.ok(!('SOLAR_DISC' in defines!)&&!fragmentShader.includes('uMirror'))
  }
  field.disc.enable(true)
  fine.enable(true)
  const ultra=materials.map(compile)
  for(const [i,{key,defines,fragmentShader,uniforms}] of ultra.entries()){
    assert.notEqual(key,plain[i].key)
    if(i<2){
      assert.equal(defines!.SOLAR_DISC,1)
      assert.equal(uniforms.uBlockers,field.disc.blockers)
      // Node modules use all sixteen texture units.
      assert.ok(!fragmentShader.includes('dfgLUT'))
    }else assert.equal(uniforms.uMirror,fine.reflection.uMirror)
  }
  field.disc.enable(false)
  fine.enable(false)
  for(const [i,{key,defines,fragmentShader,uniforms}] of materials.map(compile).entries()){
    assert.equal(key,plain[i].key)
    assert.equal(fragmentShader,plain[i].fragmentShader)
    assert.deepEqual(defines,plain[i].defines)
    assert.deepEqual(Object.keys(uniforms),Object.keys(plain[i].uniforms))
  }
})

test('a shadow widens by the apparent size of the Sun in both station maps',()=>{
  const {spread}=shadows().disc
  // Ten metres behind an edge the penumbra spans 9.3 cm.
  const gap=10/185,width=2*spread.value.x*gap*136
  assert.ok(Math.abs(width-10*2*solarRadius)<1e-9)
  assert.ok(Math.abs(2*spread.value.y*gap*6.56-width)<1e-9)
})

test('the station and local maps sample the covered part of a pixel',()=>{
  const material=new MeshStandardMaterial()
  shadows().receive(material)
  const {vertexShader,fragmentShader}=compile(material)
  for(const stage of [vertexShader,fragmentShader]){
    assert.match(stage,/centroid varying vec4 vDirectionalShadowCoord\[/)
    assert.match(stage,/centroid varying vec3 vShadowPoint;/)
  }
  assert.match(vertexShader,/vShadowPoint=mvPosition.xyz/)
  assert.match(fragmentShader,/uLocalFromEye\[i\]\*vec4\(vShadowPoint,/)
})

test('the room mirror waits for a picture taken nearby and ignores the exterior',()=>{
  const fine=new FineLight(inputs()),camera=new PerspectiveCamera()
  const target={current:null as unknown}
  const gl={setRenderTarget:(t:unknown)=>{target.current=t},render(){}} as unknown as WebGLRenderer
  const strength=()=>fine.reflection.uMirrorLens.value.z
  camera.updateMatrixWorld()
  fine.enable(true)
  fine.begin(camera,true)
  assert.equal(strength(),0)
  fine.update(gl,camera,true,1600,900)
  camera.position.x=.2
  camera.updateMatrixWorld()
  fine.begin(camera,true)
  assert.equal(strength(),1)
  const seen=camera.position.clone().set(0,0,-1).applyMatrix4(fine.reflection.uMirrorFromEye.value)
  assert.ok(seen.distanceTo(camera.position.clone().set(.2,0,-1))<1e-9)
  // Instrument cameras draw the same materials after the main view.
  fine.update(gl,camera,true,1600,900)
  assert.equal(strength(),0)
  camera.position.x=4
  camera.updateMatrixWorld()
  fine.begin(camera,true)
  assert.equal(strength(),0)
  fine.update(gl,camera,false,1600,900)
  fine.begin(camera,true)
  assert.equal(strength(),0)
  fine.enable(false)
  fine.begin(camera,true)
  assert.equal(strength(),0)
})

test('an arm-only cast keeps each rotating solar panel at the pose in the rest of the map',()=>{
  const field=shadows(),wing=new Object3D(),arm=new Object3D()
  const eye=new PerspectiveCamera(),light=new DirectionalLight().shadow.camera
  light.position.set(43,62,-4)
  light.lookAt(0,0,0)
  light.updateMatrixWorld()
  const attach=(joint:Object3D)=>{
    const material=new MeshStandardMaterial()
    field.receive(material)
    const face=new Mesh(new PlaneGeometry(),material)
    face.position.set(25,7,-12)
    face.castShadow=face.receiveShadow=true
    joint.add(face)
    joint.updateMatrixWorld()
    field.follow([joint],joint===arm)
    return ()=>{
      face.modelViewMatrix.multiplyMatrices(light.matrixWorldInverse,face.matrixWorld)
      face.onBeforeShadow(renderer,new Scene(),eye,light,face.geometry,face.material,null as never)
      return face.modelViewMatrix.clone()
    }
  }
  const panel=attach(wing),boom=attach(arm)
  field.track(eye,true)
  const original=panel(),before=boom()
  wing.rotation.y=.00045
  arm.rotation.x=.61
  wing.updateMatrixWorld()
  arm.updateMatrixWorld()
  field.track(eye,true,true)
  const cropped=panel(),after=boom()
  assert.ok(!after.equals(before))
  for(const [i,value] of cropped.elements.entries())assert.ok(Math.abs(value-original.elements[i])<1e-11)
  field.track(eye,true)
  assert.ok(!panel().equals(original))
  assert.ok(boom().equals(after))
})
