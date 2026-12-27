import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {test} from 'node:test'
import {
  Color,DataTexture,DepthTexture,DirectionalLight,MeshStandardMaterial,Object3D,OrthographicCamera,PerspectiveCamera,
  PlaneGeometry,Mesh,Scene,ShaderLib,ShaderMaterial,SpotLight,Texture,Vector2,WebGLRenderTarget,
  type WebGLProgramParametersWithUniforms,type WebGLRenderer,
} from 'three'
import {mirrorRoom} from '../src/render/room-mirror'
import {cabinIrradiance} from '../src/render/cabin-irradiance'
import {PanelField} from '../src/render/cabin-panels'
import {instrumentGlass} from '../src/render/cabin-reflections'
import {ShaderVariant} from '../src/render/shader-variant'
import {ViewDepth} from '../src/render/view-depth'
import {SolarDisc,solarRadius} from '../src/render/solar-disc'
import {stationSun} from '../src/render/solar'
import {Orbit} from '../src/orbit'
import {Daylight} from '../src/station/daylight'
import {modules} from '../src/station/layout'

// Vite supplies shader files as text.
registerHooks({load(url,context,next){
  if(!url.endsWith('?raw'))return next(url,context)
  const source=readFileSync(new URL(url.slice(0,-4)),'utf8')
  return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(source)}
}})
const {FineLight}=await import('../src/render/fine-light')
const {Optics}=await import('../src/render/optics')
const {LocalShadow}=await import('../src/render/local-shadow')

const renderer={domElement:new EventTarget(),initRenderTarget(){}} as unknown as WebGLRenderer
function compile(material:MeshStandardMaterial){
  const shader={uniforms:{},defines:{},vertexShader:ShaderLib.standard.vertexShader,
    fragmentShader:ShaderLib.standard.fragmentShader} as unknown as WebGLProgramParametersWithUniforms
  material.onBeforeCompile(shader,renderer)
  return {key:material.customProgramCacheKey(),...shader}
}
function shadows(sun=new DirectionalLight()){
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

test('preparing Ultra links the display and linear filters without replacing the live FXAA view',async()=>{
  const original=new WebGLRenderTarget()
  let target:WebGLRenderTarget|null=original
  const draws:(number|undefined)[]=[]
  const gl={getExtension:(name:string)=>name==='EXT_color_buffer_float',getInternalformatParameter:()=>[4],
    getParameter:()=>4,isContextLost:()=>false}
  const r={domElement:new EventTarget(),getContext:()=>gl,
    getRenderTarget:()=>target,getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
    setRenderTarget:(to:WebGLRenderTarget|null)=>target=to,
    render:()=>draws.push(target?.samples),
  } as unknown as WebGLRenderer
  const optics=new Optics(r,false,new ViewDepth(r,new PerspectiveCamera()))
  optics.configure(1,0)
  let finish!:ShaderMaterial,depth!:DepthTexture
  const links:boolean[]=[]
  const restored=()=>{
    assert.equal(target,original)
    assert.deepEqual(finish.defines,{USE_FXAA:1,NO_EFFECTS:1})
    assert.equal(finish.premultipliedAlpha,false)
    assert.equal(finish.uniforms.uDepth.value,depth)
    assert.equal(optics.fine.on,false)
    assert.equal(optics.sampleCount,0)
  }
  const ready=optics.prepare({async prepare(mesh,_,linear){
    links.push(linear)
    if(linear)return
    assert.ok(mesh instanceof Mesh)
    finish=mesh.material
    depth=finish.uniforms.uDepth.value
    assert.deepEqual(finish.defines,{FINE_LIGHT:1})
    assert.ok(finish.premultipliedAlpha)
  }},4,2,true,{async prepare(draw){
    draw()
    assert.notEqual(finish.uniforms.uDepth.value,depth)
    await Promise.resolve()
    restored()
  }})
  restored()
  await ready
  assert.deepEqual(links,[false,true,true,true,true,true])
  assert.deepEqual(draws,[4,0,0,0,0,0,undefined])
})

test('the same cabin materials can link both levels of area lighting in either order',()=>{
  for(const initial of [true,false]){
    const fine=new ShaderVariant(),panels=new PanelField(modules.destiny,fine)
    fine.enable(initial)
    const finishes=['metal','paint','polymer','soft'].map(name=>{
      const mat=new MeshStandardMaterial({name})
      cabinIrradiance(mat,new Color(),{value:.4},{panels})
      return mat
    })
    const link=()=>{
      const shaders=finishes.map(compile)
      for(const [i,shader] of shaders.entries()){
        assert.equal(shader.fragmentShader.includes('#define LOCAL_PANELS'),i===0||fine.on&&(i===1||i===2))
        assert.equal(shader.fragmentShader.includes('#define CABIN_LUSTRE'),i===0||i===2||fine.on&&i===1)
        // WebGL retains one dictionary even after switching programs.
        assert.equal(shader.uniforms.uPanelFrame,panels.uniforms.uPanelFrame)
        assert.equal(shader.uniforms.uPanelDepth,panels.uniforms.uPanelDepth)
      }
      return shaders.map(s=>s.key)
    }
    const before=link()
    fine.enable(!initial)
    const after=link()
    assert.equal(before[0],after[0])
    for(const i of [1,2])assert.notEqual(before[i],after[i])
    assert.equal(before[3],after[3])
    fine.enable(initial)
    assert.deepEqual(link(),before)
  }
})

test('window reflections preserve changes of lamp quality with screen effects disabled',()=>{
  const fine=new ShaderVariant(),panels=new PanelField(modules.kibo,fine)
  const day=new Daylight('kibo'),material=new MeshStandardMaterial({name:'polymer'})
  cabinIrradiance(material,new Color(),{value:.4},{day,panels})
  day.glints!.apply(material)
  mirrorRoom(material,new FineLight(inputs()))
  const full=compile(material)
  fine.enable(true)
  const ultra=compile(material)
  assert.match(full.fragmentShader,/#define CABIN_GLINT/)
  assert.doesNotMatch(full.fragmentShader,/#define LOCAL_PANELS/)
  assert.match(ultra.fragmentShader,/#define LOCAL_PANELS/)
  assert.doesNotMatch(ultra.fragmentShader,/uniform sampler2D uMirror/)
  assert.notEqual(full.key,ultra.key)
  fine.enable(false)
  assert.equal(full.key,compile(material).key)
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
  assert.ok(Math.abs(2*spread.value.z*(10/(204-.05))*3.32-width)<1e-9)
})

test('Ultra alternates sunlight rows and drops history on window cuts and preset changes',()=>{
  const sun=new DirectionalLight(),field=shadows(sun),camera=new PerspectiveCamera()
  const {shadow}=sun
  sun.position.set(19,101,31)
  sun.updateMatrixWorld()
  const material=new MeshStandardMaterial()
  field.receive(material)
  field.disc.enable(true)
  const {uniforms,vertexShader,fragmentShader}=compile(material)
  for(const stage of [vertexShader,fragmentShader])assert.match(stage,/centroid varying vec3 vPreviousShadow/)
  const state=uniforms.uSunHistory.value as Vector2
  field.begin(0,0)
  field.track(camera,true)
  assert.equal(shadow.getFrameExtents().y,2)
  assert.deepEqual(state.toArray(),[1,0])
  shadow.map=new WebGLRenderTarget(4,8)
  shadow.updateMatrices(sun)
  field.begin(600,600)
  field.track(camera,true)
  assert.deepEqual(state.toArray(),[0,1])
  field.begin(660,660)
  assert.ok(state.y>0&&state.y<1)
  field.track(camera,true,true)
  field.begin(670,670)
  assert.deepEqual(state.toArray(),[0,0])
  field.track(camera,true,false,false)
  field.begin(700,700)
  field.track(camera,true)
  assert.deepEqual(state.toArray(),[1,0])
  field.disc.enable(false)
  field.begin(800,800)
  assert.equal(shadow.getFrameExtents().y,1)
  assert.equal(shadow.getViewport(0).y,0)
  assert.deepEqual(state.toArray(),[0,0])
  assert.ok(shadow.needsUpdate)
  shadow.map.dispose()
})

test('the same flattened disc shapes the shadow on the hull and the suit',()=>{
  const orbit=new Orbit(),{disc}=shadows()
  const rise=orbit.crossing(Date.parse('2026-12-24T05:15:00Z'),true)!
  const apparent=stationSun(orbit.frame(rise))
  disc.orient(apparent)
  const {x,y,z}=disc.shape.value
  assert.ok(Math.abs((x*z-y*y)-apparent.radiusY/apparent.radiusX)<1.e-8)
  assert.ok(Math.abs(disc.spread.value.x*136/185-apparent.radiusX)<1.e-9)
  disc.orient(stationSun(orbit.frame(rise+100000)))
  assert.ok(disc.shape.value.x===1&&disc.shape.value.y===0&&disc.shape.value.z===1)
})

test('a time jump cannot use the previous light direction for blocker distances',()=>{
  const orbit=new Orbit(),key=new DirectionalLight()
  const disc=new SolarDisc(key,6.56,new OrthographicCamera())
  const source=stationSun(orbit.frame(Date.parse('2026-12-24T06:13:00Z')))
  const {camera}=key.shadow
  let copies=0
  const gpu={
    getContext:()=>({isContextLost:()=>false,texParameteri(){}}),
    properties:{get:()=>({__webglTexture:{}})},
    state:{bindTexture(){},unbindTexture(){}},
    getRenderTarget(){},getActiveCubeFace(){},getActiveMipmapLevel(){},setRenderTarget(){},
    render(){copies++},
  } as unknown as WebGLRenderer
  disc.enable(true)
  disc.update(gpu,source)
  assert.equal(disc.spread.value.x,0)
  key.shadow.map=new WebGLRenderTarget(4,4,{depthTexture:new DepthTexture(4,4)})
  camera.up.set(0,0,1)
  key.position.copy(source.direction).multiplyScalar(110)
  key.updateMatrixWorld()
  key.shadow.updateMatrices(key)
  disc.update(gpu,source)
  assert.ok(disc.spread.value.x>0)
  assert.equal(copies,1)
  disc.update(gpu,{...source,direction:source.direction.clone().negate()})
  assert.equal(disc.spread.value.x,0)
  disc.invalidate()
  camera.up.negate()
  disc.update(gpu,source)
  assert.equal(disc.spread.value.x,0)
  assert.equal(copies,1)
  key.shadow.updateMatrices(key)
  disc.update(gpu,source)
  assert.ok(disc.spread.value.x>0)
  assert.equal(copies,2)
})

test('clear covers never reflect the depth of the instrument behind them',()=>{
  const fine=new FineLight(inputs())
  for(const cover of [instrumentGlass(),instrumentGlass(true)]){
    const plain=compile(cover)
    mirrorRoom(cover,fine)
    fine.enable(true)
    const ultra=compile(cover)
    assert.equal(ultra.key,plain.key)
    assert.equal(ultra.fragmentShader,plain.fragmentShader)
    assert.ok(!('uMirror' in ultra.uniforms))
    fine.enable(false)
  }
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
