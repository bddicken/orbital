import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFile} from 'node:fs/promises'
import {inflateSync} from 'node:zlib'
import {fittingScale} from '../src/render/display-size'
import {ExteriorLevels} from '../src/render/levels'
import {MeshBVH} from 'three-mesh-bvh'
import {BufferGeometry,Ray,Group,Scene,PerspectiveCamera,Vector2,type WebGLRenderer,DoubleSide,InstancedMesh,Matrix4,Mesh,MeshStandardMaterial,Raycaster,Vector3,type Intersection} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {Handrails} from '../src/flight/handrails'
import {RailProfiles} from '../src/station/rail-profile'
import {sections} from '../src/station/rail-section'
import {ShieldHardware} from '../src/station/shield-hardware'
import {ArrayDrive} from '../src/station/arrays'
import {BlanketGuides} from '../src/station/blanket-guides'
import {guideOutlet,tensionEdge} from '../src/station/mast-layout'

test('zoom and display density extend close detail even at a fixed eye position',()=>{
  const camera=new PerspectiveCamera(90,1,.02,160)
  const canvas={height:720},renderer={domElement:canvas} as WebGLRenderer
  assert.equal(fittingScale(renderer,camera),1)
  canvas.height=1800
  assert.ok(Math.abs(fittingScale(renderer,camera)-1.2)<1e-6)
  camera.zoom=2
  camera.updateProjectionMatrix()
  assert.ok(Math.abs(fittingScale(renderer,camera)-2.4)<1e-6)
  camera.projectionMatrix.elements[5]*=-1
  assert.ok(Math.abs(fittingScale(renderer,camera)-2.4)<1e-6)
  camera.zoom=6
  camera.updateProjectionMatrix()
  assert.equal(fittingScale(renderer,camera),4)
})

async function station(asset='station'){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  loader.register(parser=>{
    parser.json.materials=parser.json.materials.map((m:{name:string})=>({name:m.name}))
    return {name:'geometryOnly'}
  })
  const bytes=await readFile('public/models/'+asset+'.glb')
  const {scene}=await loader.parseAsync(new Uint8Array(bytes).buffer,'')
  return scene
}

test('close handrail sections follow the rotating hardware without modifying the contact mesh',async()=>{
  const scene=await station()
  const rails=new Handrails()
  rails.load(scene)
  const original=rails.count,profiles=new RailProfiles()
  const shaft=new MeshStandardMaterial()
  const bank=scene.children.find(o=>o.userData.joint==='PORT_BETA_ROT_2A')!
  const source=bank.children.find(o=>o instanceof Mesh&&o.material.name==='EVA handrail') as Mesh
  assert.ok(!Array.isArray(source.material))
  assert.equal(source.material.name,'EVA handrail')
  const indices=source.geometry.index!.array.slice()
  const mount=source.parent!
  const span=mount.userData.spans[0]
  const point=new Vector3().fromArray(span).lerp(new Vector3().fromArray(span,3),.5).multiplyScalar(.001)
  profiles.install(scene,shaft)
  rails.load(scene)
  assert.equal(original,rails.count)
  assert.ok(profiles.count>1500&&profiles.count<=original)
  const near=source.children.find(o=>o instanceof InstancedMesh&&o.material===shaft) as InstancedMesh
  const clamps=source.children.find(o=>o instanceof InstancedMesh&&o.material===profiles.fittings) as InstancedMesh
  const far=source.children.find(o=>o instanceof Mesh&&o.material===source.material) as Mesh
  const matrix=new Matrix4()
  const check=(at:Vector3)=>{
    scene.updateMatrixWorld(true)
    profiles.update(at)
    assert.ok(near.visible&&clamps.visible&&near.count>=1&&clamps.count>=2)
    for(const part of [near,clamps])
      assert.deepEqual(part.instanceMatrix.updateRanges,[{start:0,count:part.count*16}])
    assert.ok(far.geometry.drawRange.count<indices.length)
    const hits=Array.from({length:near.count},(_,i)=>{
      near.getMatrixAt(i,matrix)
      return new Vector3().setFromMatrixPosition(matrix).applyMatrix4(near.matrixWorld)
    })
    assert.ok(hits.some(p=>p.distanceTo(at)<.0001))
    assert.ok(rails.shaft(at,.001))
  }
  check(point)
  const inverse=mount.matrixWorld.clone().invert()
  mount.rotateX(.525)
  mount.updateMatrixWorld(true)
  check(point.applyMatrix4(inverse).applyMatrix4(mount.matrixWorld))
  profiles.update(new Vector3(134,7,100))
  assert.ok(!near.visible&&!clamps.visible)
  assert.equal(near.instanceMatrix.updateRanges.length+clamps.instanceMatrix.updateRanges.length,0)
  assert.equal(far.geometry.drawRange.count,indices.length)
  assert.deepEqual(far.geometry.index!.array,indices)
  assert.deepEqual(source.geometry.index!.array,indices)
})

test('rail feet have complete pairs, and change detail without moving the grip or its bearings',async()=>{
  const scene=await station()
  const profiles=new RailProfiles(),rails=new Handrails()
  const shaft=new MeshStandardMaterial()
  profiles.install(scene,shaft)
  rails.load(scene)
  let mounts=0,compact=0,eyes=0,angles=0
  const at=new Vector3(),other=new Vector3()
  scene.traverse(o=>{
    if(!(o instanceof Mesh)||o.material.name!=='EVA handrail'||!o.parent?.userData.spans)return
    const spans=o.parent.userData.spans as number[][]
    const {_mount}=o.geometry.attributes,index=o.geometry.index!
    const count=new Uint32Array(1+2*spans.length)
    for(let i=0;i<index.count;i+=3){
      const id=_mount.getX(index.getX(i))
      assert.ok(id>=0&&id<count.length)
      assert.equal(_mount.getX(index.getX(i+1)),id)
      assert.equal(_mount.getX(index.getX(i+2)),id)
      count[id]++
    }
    for(const [i,row] of spans.entries()){
      if(!sections.has(row))continue
      if(at.fromArray(row).distanceTo(other.fromArray(row,3))<226)compact++
      const a=count[1+i*2],b=count[2+i*2]
      if(!a&&!b)continue
      assert.ok(a>=24&&b>=24)
      const pair:[string,number][]|undefined=o.parent.userData.mounts?.[i]
      if(!pair)mounts++
      else{
        const kinds=pair.map(([kind])=>kind).sort().join('/')
        if(kinds==='eye/eye')eyes++
        else{assert.equal(kinds,'left/right');angles++}
      }
    }
  })
  assert.equal(compact,295)
  assert.equal(mounts,1243)
  assert.equal(eyes,259)
  assert.equal(angles,249)
  const habitat=scene.children.find(o=>o.userData.joint==='habitat')!
  const source=habitat.children.find(o=>o instanceof Mesh&&o.material.name==='EVA handrail') as Mesh
  const row=habitat.userData.spans[926]
  const a=new Vector3().fromArray(row).multiplyScalar(.001),b=new Vector3().fromArray(row,3).multiplyScalar(.001)
  const center=a.clone().lerp(b,.5),axis=b.clone().sub(a).normalize()
  const out=new Vector3(-.832,.02,-.554).normalize()
  const low=source.children.find(o=>o instanceof Mesh&&o.material===source.material) as Mesh
  const feet=source.children.filter(o=>o instanceof InstancedMesh&&o.material===profiles.fittings)[1] as InstancedMesh
  const count=(id:number)=>{
    const g=low.geometry,end=Math.min(g.index!.count,g.drawRange.count)
    let n=0
    for(let j=0;j<end;j+=3)if(g.attributes._mount.getX(g.index!.getX(j))===id)n++
    return n
  }
  const tags=[1+926*2,2+926*2],original=tags.map(count)
  assert.deepEqual(original,[60,60])
  profiles.update(center.clone().addScaledVector(out,.45))
  scene.updateMatrixWorld(true)
  assert.deepEqual(tags.map(count),[0,0])
  const matrix=new Matrix4()
  for(const [end,sign] of [[a,1],[b,-1]] as const){
    let found=false
    for(let i=0;i<feet.count;i++){
      feet.getMatrixAt(i,matrix)
      matrix.premultiply(feet.matrixWorld)
      if(at.setFromMatrixPosition(matrix).distanceTo(end.clone().addScaledVector(axis,.003*sign))>.0001)continue
      assert.ok(matrix.determinant()>.75)
      assert.ok(other.set(0,0,1).transformDirection(matrix).dot(out)>.99)
      found=true
    }
    assert.ok(found)
  }
  for(const [d,scale,close] of [[3.1,1,false],[3.1,2,true],[3.1,1,false],[5.8,1,false],[.55,1,true]] as const){
    profiles.update(center.clone().addScaledVector(out,d),scale)
    assert.deepEqual(tags.map(count),close?[0,0]:original)
    const grip=rails.shaft(center,.001)
    assert.ok(grip&&grip.point.distanceTo(center)<1e-6&&Math.abs(grip.axis.dot(axis))>.999)
  }
})

test('holed rail ends keep their handedness and replace only the matching distant brackets',async()=>{
  const scene=await station(),world=new Scene(),group=new Group()
  world.add(scene)
  const profiles=new RailProfiles(),levels=new ExteriorLevels()
  profiles.install(scene,new MeshStandardMaterial())
  const bytes=inflateSync(await readFile('public/models/exterior-levels.bin'))
  levels.read(new Uint8Array(bytes).buffer)
  levels.install(scene,(mesh,parts,runs)=>profiles.split(mesh,parts,runs))
  world.updateMatrixWorld(true)
  const habitat=scene.children.find(o=>o.userData.joint==='habitat')!
  const source=habitat.children.find(o=>o instanceof Mesh&&o.material.name==='EVA handrail') as Mesh
  const full=source.geometry.index!.array.slice()
  const low=source.children.find(o=>o instanceof Mesh&&o.material===source.material) as Mesh
  const parts=low.children.filter((o):o is Mesh=>o instanceof Mesh)
  assert.ok(parts.length>1)
  assert.equal(source.layers.mask,0)
  assert.equal(low.layers.mask,0)
  const camera=new PerspectiveCamera(55,1.4,.05,600)
  const renderer={getRenderTarget:()=>null,getDrawingBufferSize:()=>new Vector2(256,128)} as unknown as WebGLRenderer
  const ray=new Raycaster(),pose=new Matrix4(),point=new Vector3()
  ray.far=.06
  const checked=new Set<string>()
  for(const id of [4,737,1001]){
    const span=habitat.userData.spans[id]
    const a=new Vector3().fromArray(span).multiplyScalar(.001)
    const b=new Vector3().fromArray(span,3).multiplyScalar(.001)
    const eye=a.clone().lerp(b,.5)
    // Use a distant, low-resolution secondary camera as well. It may
    // simplify other sectors but cannot put back a hidden bracket.
    function draw(){
      let n=0
      for(const part of parts){
        const g=part.geometry,initial=g.index!
        const material=part.material
        assert.ok(!Array.isArray(material))
        const args=[renderer,world,camera,g,material,group] as const
        part.onBeforeRender(...args)
        if(g.drawRange.count<initial.count)assert.equal(g.index,initial)
        const end=Math.min(g.index!.count,g.drawRange.count)
        for(let k=0;k<end;k+=3){
          const tag=g.attributes._mount.getX(g.index!.getX(k))
          if(tag&&((tag-1)>>1)===id)n++
        }
        part.onAfterRender(...args)
        assert.equal(g.index,initial)
      }
      return n
    }
    camera.position.set(60,41,78)
    camera.updateMatrixWorld(true)
    profiles.update(camera.position)
    assert.ok(draw()>0)
    profiles.update(eye)
    assert.equal(draw(),0)
    for(const [j,p] of [a,b].entries()){
      const [kind,inset]=habitat.userData.mounts[id][j]
      const mesh=source.getObjectByName('Handrail '+kind) as InstancedMesh
      assert.ok(mesh.visible&&mesh.count>0)
      const axis=new Vector3().subVectors(j?a:b,p).normalize()
      const seat=p.clone().addScaledVector(axis,inset*.0001)
      let found=false
      for(let k=0;k<mesh.count;k++){
        mesh.getMatrixAt(k,pose)
        pose.premultiply(mesh.matrixWorld)
        if(point.setFromMatrixPosition(pose).distanceTo(seat)>.0001)continue
        assert.ok(pose.determinant()>.999)
        assert.ok(point.set(1,0,0).transformDirection(pose).dot(axis)>.999)
        const local=new Mesh(mesh.geometry,new MeshStandardMaterial({side:DoubleSide}))
        const bore=(x:number,z:number)=>{
          ray.set(point.set(x,-.03,z),new Vector3(0,1,0))
          return ray.intersectObject(local,false)
        }
        if(kind==='eye'){
          assert.equal(bore(-.065,-.036).length,0)
          assert.ok(bore(-.082,-.036).length>=2)
        }else{
          assert.equal(bore(-.032,-.06).length,0)
          const rim=bore(-.051,-.06)
          assert.ok(rim.length>=2)
          assert.equal(Math.sign(rim[0].point.y),kind==='left'?-1:1)
        }
        found=true
        checked.add(kind)
      }
      assert.ok(found)
    }
    profiles.update(camera.position)
    assert.ok(draw()>0)
  }
  assert.deepEqual(checked,new Set(['eye','left','right']))
  assert.deepEqual(source.geometry.index!.array,full)
  for(const part of parts)assert.ok(part.geometry.drawRange.count>=part.geometry.index!.count)
})

test('guidewires follow the alternate rear folds of every rotating silicon blanket',async()=>{
  const scene=await station(),drive=new ArrayDrive(scene),guides=new BlanketGuides()
  for(const o of [...scene.children])if(o.userData.joint)drive.attach(o)
  guides.install(drive)
  assert.equal(drive.betas.length,8)
  const ray=new Raycaster(),instance=new Matrix4(),point=new Vector3(),axis=new Vector3()
  ray.far=.04
  for(const sun of [new Vector3(-.8,.5,.22),new Vector3(.14,-1,-.67)]){
    drive.point(sun.normalize())
    scene.updateMatrixWorld(true)
    for(const {group} of drive.betas){
      const guidesMesh=group.getObjectByName('Solar blanket guidewires') as InstancedMesh
      assert.ok(guidesMesh instanceof InstancedMesh)
      const repaired=group.name==='PORT_BETA_ROT_4B'
      assert.equal(guidesMesh.instanceMatrix.count,2*3*42-(repaired?19:0))
      const empty=group.getObjectByName('Empty 4B eyelets')
      if(repaired){
        assert.ok(empty instanceof InstancedMesh)
        // The lower wire retracted and the snagged eyelet is gone.
        // Leave the eyelets up to (but excluding) the damaged fold.
        assert.equal(empty.instanceMatrix.count,18)
        empty.geometry.computeBoundingBox()
        assert.ok(empty.geometry.boundingBox!.max.x<.003)
        guides.update(new Vector3(-8.6,-1.26,-1).applyMatrix4(group.matrixWorld),2)
        assert.equal(empty.count,18)
        for(let i=0;i<empty.count;i++){
          empty.getMatrixAt(i,instance)
          point.setFromMatrixPosition(instance)
          assert.ok(Math.abs(-point.x-tensionEdge-i*.76)<.018)
          assert.ok(Math.abs(point.y+1.25)<.003)
        }
      }else assert.equal(empty,undefined)
      let sheet:Mesh|undefined
      group.traverse(o=>{if(o instanceof Mesh&&o.material.name==='Silicon blanket')sheet=o})
      assert.ok(sheet&&!Array.isArray(sheet.material))
      sheet.material.side=DoubleSide
      // Below the first hinge the exposed length is visible through
      // the gap from either direction, including the cell side.
      const leads=group.getObjectByName('Guidewire outlets')
      assert.ok(leads instanceof InstancedMesh)
      const end=new Vector3(),first=new Vector3()
      const local=new Matrix4().copy(group.matrixWorld).invert().multiply(sheet.matrixWorld)
      const {uv,position}=sheet.geometry.attributes
      const anchors:Vector3[]=[]
      for(let i=0;i<position.count;i++){
        if(uv.getX(i)>.00001||![45,500,955].includes(Math.round(uv.getY(i)*1000)))continue
        first.fromBufferAttribute(position,i).applyMatrix4(local)
        if(repaired&&first.y<0&&first.y>-1.5)continue
        first.z+=.015*Math.sign(group.position.z)
        anchors.push(first.clone())
      }
      assert.equal(anchors.length,repaired?5:6)
      for(const face of [-1,1]){
        guides.update(new Vector3(Math.sign(group.position.x)*1.5,0,face).applyMatrix4(group.matrixWorld))
        assert.equal(leads.count,anchors.length)
        const available=anchors.slice()
        for(let i=0;i<leads.count;i++){
          leads.getMatrixAt(i,instance)
          end.set(1,0,0).applyMatrix4(instance)
          const at=available.findIndex(q=>q.distanceTo(end)<.0001)
          assert.ok(at>=0,group.name+' unseated guidewire')
          available.splice(at,1)
          point.setFromMatrixPosition(instance)
          assert.ok(Math.abs(Math.abs(point.x)-guideOutlet)<.019)
          assert.ok(Math.abs(point.z+.062*Math.sign(group.position.z))<.0001)
        }
      }
      for(const side of [-1,1]){
        const view=(distance:number)=>new Vector3(23.45*Math.sign(group.position.x),side*3.25,
          Math.sign(group.position.z)*distance).applyMatrix4(group.matrixWorld)
        guides.update(view(1.5))
        assert.ok(guidesMesh.visible&&guidesMesh.count>30)
        const tracks=new Set<number>()
        for(let i=0;i<guidesMesh.count;i++){
          guidesMesh.getMatrixAt(i,instance)
          assert.ok(instance.determinant()>.69)
          instance.premultiply(guidesMesh.matrixWorld)
          point.setFromMatrixPosition(instance)
          axis.set(0,0,-1).transformDirection(instance)
          ray.set(point,axis)
          const hit:Intersection|undefined=ray.intersectObject(sheet,false)[0]
          assert.ok(hit&&Math.abs(hit.distance-.015)<.0006)
          const fold:number=hit.uv!.x*42
          assert.ok(Math.abs(fold-Math.round(fold))<.003)
          tracks.add(Math.round(hit.uv!.y*1000))
        }
        assert.deepEqual([...tracks].sort((a,b)=>a-b),[45,500,955])
        const version=guidesMesh.instanceMatrix.version
        guides.update(view(1.5),1.01)
        assert.equal(guidesMesh.instanceMatrix.version,version)
        guides.update(view(12),3)
        assert.ok(guidesMesh.visible&&guidesMesh.count>30)
        for(const distance of [12,-1.5]){
          guides.update(view(distance))
          assert.ok(!guidesMesh.visible)
          assert.equal(guidesMesh.instanceMatrix.updateRanges.length,0)
        }
      }
    }
  }
})

test('moving blanket boxes, power beams and drum arms carry their fasteners on the exposed metal faces',async()=>{
  const scene=await station(),drive=new ArrayDrive(scene),hardware=new ShieldHardware()
  for(const child of [...scene.children])if(child.userData.joint)drive.attach(child)
  drive.fitMasts(await station('truss'),()=>{})
  hardware.install(scene)
  const checked=new Set<string>(),ray=new Ray(),local=new Ray(),instance=new Matrix4()
  const seat=new Vector3(),point=new Vector3()
  for(const sun of [new Vector3(1,.6,-.31),new Vector3(-.7,.5,.3)]){
    drive.point(sun.normalize())
    scene.updateMatrixWorld(true)
    let banks=0
    for(const {group} of drive.betas)group.traverse(detail=>{
      const name=detail.userData.part
      if(!['Blanket base fittings','Blanket lid fittings','Roll-out drum fittings','Roll-out beam fittings'].includes(name))return
      const mount=detail.parent!,rows=detail.userData.fittings as number[][]
      assert.ok(rows.length>(name==='Roll-out drum fittings'?80:150))
      if(!checked.has(name)){
        const frame=mount.matrixWorld.clone().invert()
        const surfaces:{tree:MeshBVH;from:Matrix4;to:Matrix4}[]=[]
        const body=mount.parent!.children.find(o=>o.userData.part===name.replace(' fittings',''))!
        for(const part of [body,detail])part.traverse(o=>{
          if(!(o instanceof Mesh))return
          const from=frame.clone().multiply(o.matrixWorld)
          surfaces.push({tree:new MeshBVH(o.geometry,{indirect:true}),from,to:from.clone().invert()})
        })
        // Cast from the outside to catch both buried and floating
        // heads. The hardware and its contact lists are shared.
        for(const row of rows){
          seat.fromArray(row).multiplyScalar(.0001)
          ray.direction.fromArray(row,3).normalize().negate()
          ray.origin.copy(seat).addScaledVector(ray.direction,-.03)
          let nearest=Infinity
          for(const {tree,from,to} of surfaces){
            const hit=tree.raycastFirst(local.copy(ray).applyMatrix4(to),DoubleSide)
            if(hit)nearest=Math.min(nearest,hit.point.applyMatrix4(from).distanceTo(ray.origin))
          }
          assert.ok(Math.abs(nearest-.03)<.00065,name+' seat '+row)
        }
        checked.add(name)
      }
      const eye=seat.fromArray(rows[0]).multiplyScalar(.0001).applyMatrix4(mount.matrixWorld)
      hardware.update(eye)
      assert.ok(mount.children.some(o=>{
        if(!(o instanceof InstancedMesh)||!o.visible)return false
        for(let i=0;i<o.count;i++){
          o.getMatrixAt(i,instance)
          point.setFromMatrixPosition(instance).applyMatrix4(o.matrixWorld)
          if(point.distanceTo(eye)<.0002)return true
        }
        return false
      }),group.name+' lost '+name)
      banks++
    })
    assert.equal(banks,32)
  }
  assert.equal(checked.size,4)
})

test('nearby shield sockets fit all four hulls and leave the view outside working range',async()=>{
  const scene=await station(),hardware=new ShieldHardware()
  hardware.install(scene)
  const bolts=scene.children.find(o=>o instanceof InstancedMesh&&o.material===hardware.material) as InstancedMesh
  assert.ok(bolts&&!bolts.visible)
  const matrix=new Matrix4(),point=new Vector3()
  for(const target of [
    new Vector3(-2.691,-6.189,2.682),new Vector3(1.427,-3.505,1.763),
    new Vector3(9.637,-3.043,-8.017),new Vector3(9.951,-2.859,4.939),
  ]){
    hardware.update(target)
    assert.ok(bolts.visible&&bolts.count>1&&bolts.count<250)
    assert.deepEqual(bolts.instanceMatrix.updateRanges,[{start:0,count:bolts.count*16}])
    const version=bolts.instanceMatrix.version
    hardware.update(target.clone().addScalar(.012))
    assert.equal(bolts.instanceMatrix.version,version)
    let closest=Infinity
    for(let i=0;i<bolts.count;i++){
      bolts.getMatrixAt(i,matrix)
      assert.ok(matrix.determinant()>0)
      const distance=point.setFromMatrixPosition(matrix).distanceTo(target)
      assert.ok(distance<2.56)
      closest=Math.min(closest,distance)
    }
    assert.ok(closest<.001)
  }
  hardware.update(new Vector3(-17,6,30))
  assert.equal(bolts.count,0)
  assert.equal(bolts.visible,false)
  assert.equal(bolts.instanceMatrix.updateRanges.length,0)
})

// Protect the long grips independently of the much denser standoffs.
// Probe the displayed mesh, not the full resolution collision surface.
test('the orbital handrails retain both mounting feet and a continuous grip',async()=>{
  const scene=await station(),profiles=new RailProfiles(),levels=new ExteriorLevels()
  profiles.install(scene,new MeshStandardMaterial())
  const bytes=inflateSync(await readFile('public/models/exterior-levels.bin'))
  levels.read(new Uint8Array(bytes).buffer)
  levels.install(scene,(mesh,parts,runs)=>profiles.split(mesh,parts,runs))
  scene.updateMatrixWorld(true)
  const camera=new PerspectiveCamera(52,1,.01,600)
  camera.position.set(0,0,300)
  camera.updateMatrixWorld()
  const renderer={getRenderTarget:()=>null,getDrawingBufferSize:()=>new Vector2(512,512)} as unknown as WebGLRenderer
  const world=new Scene(),group=new Group()
  const ray=new Ray(),a=new Vector3(),b=new Vector3()
  let grips=0,full=0,low=0
  scene.traverse(o=>{
    if(!(o instanceof Mesh)||o.material.name!=='EVA handrail'||!o.parent?.userData.spans)return
    const parts=o.children.find(p=>p instanceof Mesh&&p.material===o.material) as Mesh|undefined
    if(!parts)return
    const mount=o.geometry.attributes._mount
    const missing=new Set<number>()
    for(let i=0;i<mount.count;i++)if(mount.getX(i))missing.add(mount.getX(i))
    const bars:number[]=[]
    for(const ref of parts.children.length?parts.children:[parts]){
      const node=ref as Mesh
      assert.ok(!Array.isArray(node.material))
      const g=node.geometry,source=g.index!
      const args=[renderer,world,camera,g,node.material,group] as const
      node.onBeforeRender(...args)
      full+=source.count
      low+=g.index!.count
      for(let j=0;j<g.index!.count;j+=3){
        const k=g.index!.getX(j),id=mount.getX(k)
        if(id)missing.delete(id)
        else bars.push(k,g.index!.getX(j+1),g.index!.getX(j+2))
      }
      node.onAfterRender(...args)
      assert.equal(g.index,source)
    }
    assert.equal(missing.size,0,o.name+' lost a standoff')
    const geometry=new BufferGeometry()
    geometry.setAttribute('position',o.geometry.attributes.position)
    geometry.setIndex(bars)
    const bvh=new MeshBVH(geometry)
    const inverse=o.matrixWorld.clone().invert()
    for(const span of o.parent.userData.spans as number[][]){
      const profile=sections.get(span)
      if(!profile)continue
      grips++
      a.fromArray(span).multiplyScalar(.001)
      b.fromArray(span,3).multiplyScalar(.001)
      const normal=b.clone().sub(a).cross(profile.wide).normalize()
      for(const t of [.2,.5,.8]){
        ray.origin.copy(a).lerp(b,t).addScaledVector(normal,-.04)
        ray.direction.copy(normal)
        ray.applyMatrix4(inverse)
        const hit=bvh.raycastFirst(ray,DoubleSide)
        assert.ok(hit&&hit.point.applyMatrix4(o.matrixWorld).distanceTo(a.clone().lerp(b,t))<.028,
          o.name+' missing grip '+span.slice(0,3)+' at '+t)
      }
    }
  })
  assert.equal(grips,profiles.count)
  assert.ok(low<full*.3)
})
