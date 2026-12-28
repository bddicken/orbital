import assert from 'node:assert/strict'
import {test} from 'node:test'
import {
  Matrix4,Mesh,MeshBasicMaterial,PerspectiveCamera,Scene,ShaderLib,Texture,Vector3,Vector4,
  type WebGLProgramParametersWithUniforms,type WebGLRenderer,
} from 'three'
import sharp from 'sharp'
import {jemPorts} from '../src/station/kibo-shutters'
import {worf} from '../src/station/worf'
import {PortGlass,PortOptics} from '../src/render/port-glass'
import {modules,type RoomId} from '../src/station/layout'
import {CabinLighting} from '../src/station/lighting'
import {PoiskDoor} from '../src/station/poisk-door'
import {portSampling,stationWindows} from '../src/station/window-layout'
import {portLayout} from '../tools/interior/window-light'
import {cabinAssets} from './cabin-assets'

const assets=cabinAssets(new URL('../public/interior/',import.meta.url))
const width=portSampling.resolution*3
function compile(id:RoomId,limited=false){
  const material=new MeshBasicMaterial(),light=new CabinLighting(new Scene())
  const glass=new PortGlass(id,material,light,limited)
  const shader={...ShaderLib.basic,uniforms:{}} as unknown as WebGLProgramParametersWithUniforms
  material.onBeforeCompile(shader,{} as WebGLRenderer)
  const uniforms=shader.uniforms
  const views=[uniforms.uPaneA.value,uniforms.uPaneB.value] as Matrix4[]
  return {glass,light,views,uniforms,shader}
}

test('the seven pressure panes use the same basis and light in the bake and the renderer',async()=>{
  let count=0
  for(const id of Object.keys(modules) as RoomId[]){
    const layout=portLayout(id)
    if(!layout)continue
    const {views,uniforms,light}=compile(id)
    const panes=stationWindows(id)
    const file=sharp('public/interior/optics/'+id+'.webp')
    const meta=await file.metadata()
    assert.equal(meta.width,width)
    assert.equal(meta.height,width*panes.length)
    assert.equal(uniforms.uLens.value.y,layout.focus)
    for(const [i,{center,up,outward}] of panes.entries()){
      const view=views[i]
      assert.equal(uniforms.uLens.value.x,layout.panes[i].radius)
      assert.equal(uniforms[i?'uSkyB':'uSkyA'].value,light.daylight.register(id).weights[i])
      assert.ok(center.clone().applyMatrix4(view).length()<1e-8)
      assert.ok(up.clone().transformDirection(view).y>.999999)
      assert.ok(outward.clone().transformDirection(view).z<-.999999)
      const right=outward.clone().cross(up)
      assert.ok(right.transformDirection(view).x>.999999)
      const pixels=await file.clone().extract({left:0,top:width*i,width,height:width}).greyscale().raw().toBuffer()
      for(let y=0;y<3;y++)for(let x=0;x<3;x++){
        const start:number=width*(y*layout.resolution+layout.resolution/2)+x*layout.resolution
        assert.ok(pixels.subarray(start,start+layout.resolution).some(v=>v>18),id+' empty capture')
      }
      count++
    }
    const model=await assets.room(id)
    model.updateMatrixWorld()
    const faces=panes.map(()=>0)
    let other=0
    model.traverse(obj=>{
      if(!(obj instanceof Mesh)||obj.material.name!=='window')return
      const {position,normal}=obj.geometry.attributes
      const world=new Matrix4().multiplyMatrices(modules[id].transform,obj.matrixWorld)
      for(let j=0;j<position.count;j++){
        const p=new Vector3().fromBufferAttribute(position,j).applyMatrix4(world)
        const i=panes.length===2&&p.distanceTo(panes[1].center)<p.distanceTo(panes[0].center)?1:0
        p.applyMatrix4(views[i])
        if(Math.abs(p.z)>=.012||Math.hypot(p.x,p.y)>=layout.panes[i].radius+.003){other++;continue}
        const n=new Vector3().fromBufferAttribute(normal,j).transformDirection(world).transformDirection(views[i])
        if(Math.abs(n.z)>.995)faces[i]++
      }
    })
    assert.ok(faces.every(n=>n>32),id+' missing sheet')
    // The laboratory microscope shares this material but lies outside the bore.
    assert.equal(other,id==='destiny'?24:0)
  }
  assert.equal(count,7)
  assert.equal(portLayout('cupola'),undefined)
})

test('both coatings travel with the Poisk plugs and recover the same reflection on reseating',()=>{
  const {glass,views,uniforms}=compile('poisk')
  for(const [i,pane] of portLayout('poisk')!.panes.entries()){
    const door=new PoiskDoor(i?1:-1)
    const original=views[i].clone(),still=views[1-i].clone()
    for(let step=0;step<=120;step++){
      const travel=1-Math.abs(60-step)/60
      door.set(1,travel)
      glass.move(i,door.panel.matrix,travel)
      const center=new Vector3(...pane.center).applyMatrix4(door.panel.matrix).applyMatrix4(modules.poisk.transform)
      assert.ok(center.clone().applyMatrix4(views[i]).length()<1e-8)
      assert.ok(center.applyMatrix4(views[1-i]).length()>.6)
      assert.ok(still.equals(views[1-i]))
      assert.equal(uniforms.uMounted.value.getComponent(1-i),1)
      if(travel>.34)assert.equal(uniforms.uMounted.value.getComponent(i),0)
    }
    assert.ok(original.equals(views[i]))
    assert.equal(uniforms.uMounted.value.getComponent(i),1)
  }
})

test('the portable shader omits the coating and rejects late or mismatched reflection maps',async()=>{
  const {glass,uniforms,shader}=compile('kibo',true)
  assert.equal(uniforms.uCoating,undefined)
  assert.ok(!shader.fragmentShader.includes('#define PORT_FINISH'))
  const map=uniforms.uPanelImages,blank=map.value
  const make=(panes=2)=>new Texture({width,height:width*panes} as HTMLImageElement)
  const stale=make(),current=make(),wrong=make(1)
  let disposed=0
  for(const texture of [stale,current,wrong])texture.addEventListener('dispose',()=>disposed++)
  let resolve!:(texture:typeof stale)=>void
  const first=glass.prepare(()=>new Promise<typeof stale>(done=>{resolve=done}))
  assert.equal(glass.prepare(async()=>wrong),first)
  glass.release()
  await glass.prepare(async()=>wrong)
  assert.equal(map.value,blank)
  assert.equal(disposed,1)
  glass.release()
  await glass.prepare(async file=>{
    assert.equal(file,'./interior/optics/kibo.webp?rev=3')
    return current
  })
  resolve(stale)
  await first
  assert.equal(map.value,current)
  assert.equal(disposed,2)
  glass.release()
  assert.equal(map.value,blank)
  assert.equal(disposed,3)
  await glass.prepare(async()=>{throw Error('Offline')})
  assert.equal(map.value,blank)
})

test('both Kibo windows and the cabin share one light field while it is in use',async()=>{
  const {glass,light,uniforms}=compile('kibo',true)
  const [a,b]=jemPorts.map((p,i)=>new PortOptics(light,p,'kibo',i))
  assert.equal(a.field,b.field)
  assert.equal(a.field.image,uniforms.uPanelImages)
  assert.equal(a.up.w,0)
  assert.equal(b.up.w,1)
  assert.equal(a.transmission.w,0)
  const lab=new PortOptics(light,worf,'destiny',0)
  assert.notEqual(lab.field,a.field)
  assert.ok(Math.abs(lab.transmission.w-.141)<1e-5)
  const camera=new PerspectiveCamera(72,1,.01,500)
  const center=jemPorts[0].center.clone().lerp(jemPorts[1].center,.5)
  const set=(distance:number)=>{
    camera.position.copy(center).addScaledVector(a.spec.outward,distance)
    camera.lookAt(center)
    camera.updateMatrixWorld()
  }
  const source=new Vector4(.34,.26,.19,1)
  const texture=new Texture({width,height:width*2} as HTMLImageElement)
  let requests=0,disposed=0
  const load=async()=>{requests++;return texture}
  texture.addEventListener('dispose',()=>disposed++)
  const field=a.field,prepare=field.prepare.bind(field)
  field.prepare=user=>prepare(user,load)
  // Hidden from the back, distant in orbit, or fully covered.
  set(-3)
  a.update(camera,800,source,0)
  set(75)
  b.update(camera,800,source,0)
  set(3)
  a.update(camera,800,source,1)
  assert.equal(requests,0)
  a.update(camera,800,source,0)
  b.update(camera,800,source,0)
  await glass.prepare(load)
  assert.equal(requests,1)
  assert.deepEqual(a.transmission.toArray(),[.34,.26,.19,0])
  assert.equal(field.image.value,texture)
  a.update(camera,800,source,1)
  assert.equal(a.transmission.length(),0)
  glass.release()
  assert.equal(disposed,0)
  // Retain the map near the cutoff, then relinquish the final reference.
  set(14)
  b.update(camera,800,source,0)
  assert.equal(b.transmission.length(),0)
  assert.equal(disposed,0)
  set(75)
  b.update(camera,800,source,0)
  assert.equal(disposed,1)
  assert.notEqual(field.image.value,texture)
})
