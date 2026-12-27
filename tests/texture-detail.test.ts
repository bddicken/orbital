import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {test} from 'node:test'
import sharp from 'sharp'
import {CubeCamera,DoubleSide,Mesh,MeshStandardMaterial,PerspectiveCamera,Raycaster,Texture,
  TextureLoader,Vector3,WebGLCubeRenderTarget,type Intersection,type WebGLRenderer} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {PayloadDetail} from '../src/render/payload-detail'
import {FeedTarget} from '../src/render/feed-target'
import print from '../src/station/hull-print.json'
import {printLayout} from '../src/station/hull-markings'
import {pressureFittings} from '../src/station/pressure-plates'

async function verifyImage(url:string,width:number,height:number){
  const [path,hash]=url.split('?rev=')
  const buffer=await readFile(path.replace('./models/','public/models/'))
  assert.equal(createHash('sha256').update(buffer).digest('hex').slice(0,10),hash)
  const size=await sharp(buffer).metadata()
  assert.deepEqual([size.width,size.height],[width,height])
}

test('both print sheets have the same layout, mip gutters and panel coordinates',async()=>{
  for(const asset of [print.full,print.small]){
    await verifyImage(asset.url,asset.width,asset.height)
    assert.equal(asset.width*print.height,asset.height*print.width)
  }
  const boxes=[[0,0,2048,3072]]
  for(const [name,[x,y,w,h]] of Object.entries(print.rects)){
    assert.ok(x>=12&&y>=12&&x+w+12<=print.width&&y+h+12<=print.height,name)
    for(const [a,b,u,v] of boxes)assert.ok(x>=a+u+12||x+w+12<=a||y>=b+v+12||y+h+12<=b,name)
    boxes.push([x,y,w,h])
  }
  assert.ok(print.small.width*print.small.height<=2048*3072)
})

test('machining lines stay out of weathering and painted grain after texture compression',async()=>{
  const {data,info:{width,height,channels}}=await sharp('public/models/grain.webp').raw().toBuffer({resolveWithObject:true})
  assert.equal(channels,3)
  // Compare neighbouring texels, including the seam. Only the middle
  // field should have a preferred direction. A lossy color conversion
  // copies its high-frequency changes into both of the other channels.
  const energy=(vertical:boolean)=>{
    const sum=[0,0,0]
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const i=(y*width+x)*3
      const j=(vertical?(y+1)%height*width+x:y*width+(x+1)%width)*3
      for(let c=0;c<3;c++)sum[c]+=(data[i+c]-data[j+c])**2
    }
    return sum.map(n=>Math.sqrt(n/(width*height)))
  }
  const x=energy(false),y=energy(true)
  for(const row of [x,y]){
    assert.ok(row[0]>1&&row[0]<4,'weathering')
    assert.ok(row[2]>14&&row[2]<27,'pitting')
  }
  assert.ok(y[1]>8*x[1],'brushed finish')
  for(const c of [0,2])assert.ok(Math.abs(1-x[c]/y[c])<.06,'isotropic channel '+c)
})

// Test the final quantized mesh. In the source assembly the ASI decal
// crossed behind the PMM, even though the original image was intact.
function decals(mesh:Mesh){
  const {index,attributes:{position,normal,uv}}=mesh.geometry
  const ray=new Raycaster(),p=new Vector3(),n=new Vector3()
  const layout=printLayout('PMM')!
  const boxes=layout.uPrintBoxes.value
  for(let j=0;j<layout.uPrintCount.value*4;j+=4){
    let checked=0
    for(let k=0;k<index!.count;k+=3){
      const ids=[0,1,2].map(i=>index!.getX(k+i))
      if(!ids.every(i=>{
        const x=(uv.getX(i)-boxes[j])*boxes[j+2],y=(uv.getY(i)-boxes[j+1])*boxes[j+3]
        return Math.min(x,y,1-x,1-y)>-.018
      }))continue
      const [a,b,c]=ids.map(i=>new Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld))
      n.fromBufferAttribute(normal,ids[0]).transformDirection(mesh.matrixWorld)
      for(let u=1;u<8;u++)for(let v=1;v<9-u;v++){
        p.copy(a).multiplyScalar(1-(u+v)/9).addScaledVector(b,u/9).addScaledVector(c,v/9)
        ray.ray.origin.copy(p).addScaledVector(n,.02)
        ray.ray.direction.copy(n).negate()
        ray.far=.05
        const hits=ray.intersectObject(mesh,false)
        assert.equal(hits.length,2)
        assert.equal(hits[0].faceIndex,k/3)
        const gap=hits[1].distance-hits[0].distance
        assert.ok(gap>.001&&gap<.004)
        checked++
      }
    }
    assert.ok(checked>900)
  }
}

test('packaged experiment images, supported pressure-panel sockets and intact hull markings',async()=>{
  const glb=await readFile('public/models/station.glb')
  const images=new Map<string,number>()
  let wrap:{offset?:number[],scale?:number[]}|undefined
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  loader.register(parser=>{
    for(const mat of parser.json.materials){
      if(mat.name==='Node.MRM2')wrap=mat.pbrMetallicRoughness.baseColorTexture.extensions?.KHR_texture_transform
      const item=mat.extras?.closeup
      if(item){
        assert.ok(item.boxes.length)
        images.set(item.url,item.size)
        if(item.small)images.set(item.small,1024)
      }
    }
    parser.json.materials=parser.json.materials.map(({name}:{name:string})=>({name}))
    return {name:'Untextured'}
  })
  const {scene}=await loader.parseAsync(new Uint8Array(glb).buffer,'')
  assert.equal(images.size,27)
  for(const [url,side] of images)await verifyImage('./models/near/'+url,side,side)
  scene.updateMatrixWorld(true)
  const counts=new Map<string,number>()
  const ray=new Raycaster(),n=new Vector3()
  const poisk:Mesh[]=[]
  scene.traverse(mesh=>{
    if(mesh instanceof Mesh&&mesh.material.name==='Node.MRM2'){
      mesh.material.side=DoubleSide
      poisk.push(mesh)
    }
    if(!(mesh instanceof Mesh)||!['PMM','JEM_PS'].includes(mesh.material.name))return
    mesh.material.side=DoubleSide
    if(mesh.material.name==='PMM')decals(mesh)
    const seats=pressureFittings(mesh)
    counts.set(mesh.material.name,seats.length)
    for(const {center,matrix} of seats){
      n.setFromMatrixColumn(matrix,2).normalize()
      ray.ray.origin.copy(center).addScaledVector(n,.002)
      ray.ray.direction.copy(n).negate()
      ray.far=.004
      const hit:Intersection|undefined=ray.intersectObject(mesh,false)[0]
      assert.ok(hit&&hit.point.distanceTo(center)<.00001)
    }
  })
  assert.equal(counts.get('PMM'),312)
  assert.equal(counts.get('JEM_PS'),616)
  // Just above the waist grip the two sides of the blanket meet at
  // the ends of one long strip. Interpolating across the image here
  // used to duplicate the cable label halfway round the cylinder.
  const {offset=[0,0],scale=[1,1]}=wrap??{}
  ray.far=1
  for(const [x,expected] of [[-23.713,.006],[-23.677,.994]]){
    ray.set(new Vector3(x,-1.69,1.82),new Vector3(0,0,-1))
    const hit=ray.intersectObjects(poisk,false)[0]
    assert.ok(hit?.uv&&Math.abs(hit.point.z-1.128)<.005)
    assert.ok(Math.abs(hit.uv.x*scale[0]+offset[0]-expected)<.005)
    assert.ok(Math.abs(hit.uv.y*scale[1]+offset[1]-.209)<.005)
  }
})

const camera=new PerspectiveCamera(55,1.35,.01,500)
function render(){
  const uploads:Texture[]=[]
  const renderer={
    getRenderTarget:()=>({height:940}),initTexture:(t:Texture)=>uploads.push(t),
  } as unknown as WebGLRenderer
  let now=0
  async function frames(detail:PayloadDetail,z=0,count=16){
    camera.position.set(0,0,z)
    camera.updateMatrixWorld(true)
    for(let k=0;k<count;k++){
      detail.view(renderer,camera,now+=1000/60)
      await new Promise<void>(resolve=>setImmediate(resolve))
    }
  }
  return {uploads,frames,renderer}
}
function image(width:number){
  const texture=new Texture()
  texture.image={width,height:width}
  return texture
}
function instrument(name:string,z:number){
  const base=image(512)
  base.repeat.set(1.6,2.1)
  base.offset.set(.215,.55)
  base.anisotropy=8
  const material=new MeshStandardMaterial({map:base})
  material.userData.closeup={url:name+'-2k',small:name+'-1k',size:2048,boxes:[[-.4,-.5,z-1,.4,.5,z]]}
  return {base,material}
}

test('visor faces and cabin feeds leave texture selection to the main lens, including its far clip',async t=>{
  const requests:string[]=[]
  t.mock.method(TextureLoader.prototype,'loadAsync',async(url:string)=>{
    requests.push(url)
    return image(2048)
  })
  const detail=new PayloadDetail(false)
  detail.add(instrument('in-range',-1).material)
  detail.add(instrument('beyond',-2.5).material)
  const {renderer}=render()
  const viewer=new PerspectiveCamera(55,1.35,.01,2)
  Object.defineProperty(viewer,'reversedDepth',{value:true})
  viewer.updateProjectionMatrix()
  const target=new FeedTarget(256,256,0)
  const monitor={getRenderTarget:()=>target} as unknown as WebGLRenderer
  const visor=new CubeCamera(.1,100,new WebGLCubeRenderTarget(128))
  visor.updateMatrixWorld(true)
  for(let i=0;i<6;i++){
    detail.view(monitor,viewer)
    detail.view(renderer,visor.children[5] as PerspectiveCamera)
  }
  assert.equal(requests.length,0)
  for(let i=0;i<12;i++){
    detail.view(renderer,viewer)
    await new Promise<void>(resolve=>setImmediate(resolve))
  }
  assert.equal(requests.length,1)
  assert.ok(requests[0].includes('in-range'))
})

test('only visible instruments stream, share uploads and step down within the device budget',async t=>{
  const requests:string[]=[]
  t.mock.method(TextureLoader.prototype,'loadAsync',async(url:string)=>{
    requests.push(url)
    return image(url.endsWith('2k')?2048:1024)
  })
  for(const limited of [false,true]){
    const {frames,uploads}=render()
    const detail=new PayloadDetail(limited)
    const parts=['a','b','c','d'].map((name,i)=>instrument(name,-1-i*.25))
    const duplicate=instrument('a',-1)
    duplicate.base.offset.x=.54
    parts.push(duplicate,instrument('behind',3))
    for(const {material} of parts)detail.add(material)
    requests.length=0
    await frames(detail,120)
    assert.equal(requests.length,0)
    await frames(detail)
    assert.equal(requests.length,limited?2:3)
    assert.ok(requests.every(url=>!url.includes('behind')))
    assert.equal(parts[0].material.map!.width,limited?1024:2048)
    assert.equal(duplicate.material.map!.source,parts[0].material.map!.source)
    const sizes=new Map(uploads.map(m=>[m.source,m.width*m.height]))
    assert.equal(Array.from(sizes.values()).reduce((a,b)=>a+b,0),(limited?2:6)*1024*1024)
    for(const {material,base} of parts){
      assert.ok(material.map!.offset.equals(base.offset))
      assert.ok(material.map!.repeat.equals(base.repeat))
      base.anisotropy=2
    }
    await frames(detail,0)
    assert.ok(uploads.every(m=>m.anisotropy===2))
    const retired=new Set<Texture>()
    for(const map of uploads)map.addEventListener('dispose',()=>retired.add(map))
    await frames(detail,120)
    assert.equal(retired.size,uploads.length)
    for(const {material,base} of parts)assert.equal(material.map,base)
  }
})

test('late, missing and incorrectly sized images keep the base texture intact',async t=>{
  let finish!:(map:Texture)=>void
  const {frames,uploads}=render()
  const detail=new PayloadDetail(false)
  const {base,material}=instrument('incoming',-1)
  detail.add(material)
  let calls=0
  t.mock.method(TextureLoader.prototype,'loadAsync',async()=>{
    if(++calls===1)return new Promise<Texture>(resolve=>{finish=resolve})
    if(calls===2)return image(640)
    throw Error('offline')
  })
  await frames(detail)
  await frames(detail,100)
  finish(image(2048))
  await frames(detail,100)
  assert.equal(uploads.length,0)
  await frames(detail)
  const second=instrument('missing',-1)
  detail.add(second.material)
  await frames(detail)
  assert.equal(calls,3)
  assert.equal(uploads.length,0)
  assert.equal(material.map,base)
  assert.equal(second.material.map,second.base)
})

test('a reversing camera can cancel a fade without a second upload or a flash',async t=>{
  const {frames,uploads,renderer}=render()
  const detail=new PayloadDetail(false)
  const {material,base}=instrument('rack',-1)
  t.mock.method(TextureLoader.prototype,'loadAsync',async()=>image(2048))
  detail.add(material)
  const shader={fragmentShader:'#include <map_fragment>',uniforms:{}} as Parameters<typeof material.onBeforeCompile>[0]
  material.onBeforeCompile(shader,renderer)
  const amount=shader.uniforms.uInstrumentMix
  assert.match(shader.fragmentShader,/mix\(texture2D\(uInstrumentBase/)
  assert.equal(shader.uniforms.uInstrumentBase.value,base)
  await frames(detail,0,2)
  assert.equal(amount.value,0)
  const pixels=material.map
  assert.notEqual(pixels,base)
  await frames(detail,0,4)
  assert.ok(amount.value>0&&amount.value<1)
  await frames(detail)
  assert.equal(amount.value,1)
  await frames(detail,120,6)
  assert.ok(amount.value>0&&amount.value<1)
  assert.equal(material.map,pixels)
  await frames(detail)
  assert.equal(amount.value,1)
  assert.equal(material.map,pixels)
  assert.equal(uploads.length,1)
  await frames(detail,120)
  assert.equal(material.map,base)
})

test('a small window requests only visible payloads and closes shared image data after the last binding',async t=>{
  const {frames,renderer,uploads}=render()
  const detail=new PayloadDetail(false)
  const a=instrument('shared',-1),b=instrument('shared',-1)
  detail.add(a.material)
  detail.add(b.material)
  let requests=0,closed=0
  t.mock.method(TextureLoader.prototype,'loadAsync',async()=>{
    requests++
    const texture=image(2048)
    Object.assign(texture.image as object,{close(){closed++}})
    return texture
  })
  camera.position.set(0,0,0)
  camera.updateMatrixWorld(true)
  const sliver=camera.clone()
  sliver.setViewOffset(1600,900,0,0,200,900)
  detail.view(renderer,camera,0,sliver.projectionMatrix)
  assert.equal(requests,0)
  await frames(detail)
  assert.equal(requests,1)
  assert.equal(uploads.length,2)
  assert.equal(a.material.map?.source,b.material.map?.source)
  assert.equal(closed,0)
  await frames(detail,120)
  assert.equal(closed,1)
  assert.equal(a.material.map,a.base)
  assert.equal(b.material.map,b.base)
})
