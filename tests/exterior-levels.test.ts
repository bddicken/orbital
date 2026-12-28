import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {inflateSync} from 'node:zlib'
import {Box3,BoxGeometry,BufferGeometry,CubeCamera,DoubleSide,Frustum,InstancedMesh,Matrix4,MeshStandardMaterial,Group,Mesh,MeshDepthMaterial,OrthographicCamera,PerspectiveCamera,Ray,Scene,Vector2,Vector3,Vector4,WebGLCubeRenderTarget,WebGLRenderTarget,type WebGLRenderer} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {ArrayDrive} from '../src/station/arrays'
import {connections} from './attachments'
import {checkLabHarness} from './lab-harness'
import {FeedTarget} from '../src/render/feed-target'
import {MeshoptEncoder,MeshoptSimplifier} from 'meshoptimizer'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {castSections,ExteriorLevels,meshKey,stationProjection,type Manifest} from '../src/render/levels'
import {fittedCuff} from '../src/crew/gauntlet'
import {Radiators} from '../src/station/thermal'
import {InstanceView} from '../src/render/instances'
import {mastView} from '../src/render/mast'
import {lidReach,repairCenter} from '../src/station/mast-layout'

test('small monitor and visor renders cannot lower the next exterior view’s detail',async()=>{
  await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready])
  const g=new BoxGeometry(2,2,2,16,16,16)
  const index=g.index!,half=Uint32Array.from(index.array.subarray(0,index.count/2))
  const encoded=MeshoptEncoder.encodeIndexBuffer(new Uint8Array(half.buffer),half.length,4)
  const header=new TextEncoder().encode(JSON.stringify({[meshKey(g)]:[{
    bounds:[],runs:[],levels:[{offset:0,bytes:encoded.length,count:half.length,error:.0055}],
  }]}))
  const data=new Uint8Array(4+header.length+encoded.length)
  new DataView(data.buffer).setUint32(0,header.length,true)
  data.set(header,4)
  data.set(encoded,4+header.length)
  const levels=new ExteriorLevels(),world=new Scene(),group=new Group()
  const box=new Mesh(g,new MeshStandardMaterial())
  world.add(box)
  levels.read(data.buffer)
  levels.install(box)
  const viewer=new PerspectiveCamera(90,1,.01,100),cube=new WebGLCubeRenderTarget(128)
  const monitor=new FeedTarget(128,128,0),stage=new WebGLRenderTarget(128,128)
  const visor=new CubeCamera(.01,100,cube)
  const face=visor.children[5] as PerspectiveCamera
  visor.position.z=viewer.position.z=6
  viewer.updateMatrixWorld()
  visor.updateMatrixWorld()
  function draw(camera:PerspectiveCamera,target:WebGLRenderTarget|null){
    const renderer={getRenderTarget:()=>target,getDrawingBufferSize:()=>new Vector2(1000,1000)} as unknown as WebGLRenderer
    levels.view(renderer,camera,false)
    const args=[renderer,world,camera,g,box.material,group] as const
    box.onBeforeRender(...args)
    const count=g.index!.count
    box.onAfterRender(...args)
    assert.equal(g.index,index)
    return count
  }
  // 5.5 mm sits between the two thresholds at 5 m and 1000 pixels.
  assert.equal(draw(viewer,null),index.count)
  for(const target of [monitor,cube,stage]){
    assert.equal(draw(target===stage?face:viewer,target),half.length)
    assert.equal(draw(viewer,null),index.count)
  }
  // A smaller main view really does update the remembered level.
  assert.equal(draw(viewer,stage),half.length)
  assert.equal(draw(viewer,null),half.length)
})

test('window culling keeps every edge of the port without moving the lens or cropping a monitor',()=>{
  const camera=new PerspectiveCamera(76,1.641,.021,220)
  const lens=camera.projectionMatrix.clone()
  const rect=new Vector4(179,63,43,91)
  let clipped=true,offscreen=false,ratio=1
  const viewport=new Vector4()
  const renderer={
    getRenderTarget:()=>offscreen?{}:null,getScissorTest:()=>clipped,getPixelRatio:()=>ratio,
    getScissor:(v:Vector4)=>v.copy(rect),getCurrentViewport:(v:Vector4)=>v.copy(viewport),
  } as unknown as WebGLRenderer
  for(ratio of [.64,1,1.375,2.4]){
    viewport.set(0,0,813,495).multiplyScalar(ratio).round()
    const {x,y,z:w,w:h}=rect.clone().multiplyScalar(ratio).round()
    const frustum=new Frustum().setFromProjectionMatrix(stationProjection(renderer,camera))
    const point=(u:number,v:number)=>new Vector3(2*u/viewport.z-1,2*v/viewport.w-1,.75).unproject(camera)
    for(const u of [x,x+w])for(const v of [y,y+h])assert.ok(frustum.containsPoint(point(u,v)))
    assert.ok(!frustum.containsPoint(point(x-3,y)))
    assert.ok(!frustum.containsPoint(point(x,y+h+3)))
    assert.ok(camera.projectionMatrix.equals(lens))
  }
  offscreen=true
  assert.equal(stationProjection(renderer,camera),camera.projectionMatrix)
  offscreen=clipped=false
  assert.equal(stationProjection(renderer,camera),camera.projectionMatrix)
})

test('the mast transition follows pixel size and always casts the physical lattice',async()=>{
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const data=await readFile('public/models/truss.glb')
  const {scene:source}=await loader.parseAsync(new Uint8Array(data).buffer,'')
  const world=new Scene(),base=new Group()
  const display=mastView(source,new Vector3(0,0,1),{receive(){}})
  const lattice=source.children.find(o=>o.userData.part==='FAST mast')
  assert.ok(lattice)
  const solids:Mesh[]=[]
  lattice.traverse(o=>{if(o instanceof Mesh)solids.push(o)})
  world.add(base)
  base.add(lattice)
  display(base,lattice)
  const strips=base.getObjectByName('Distant mast') as Mesh
  assert.ok(strips&&!strips.castShadow&&strips.receiveShadow)
  assert.equal(solids.length,2)
  assert.ok(strips.geometry.index!.count<solids.reduce((n,s)=>n+s.geometry.index!.count,0)*.25)
  const camera=new PerspectiveCamera(40,1.8,.01,200)
  const depth=new MeshDepthMaterial()
  const buffer=new Vector2(960,540)
  let target:{height:number}|undefined
  const renderer={getRenderTarget:()=>target,getDrawingBufferSize:()=>buffer} as unknown as WebGLRenderer
  const weight=(mesh:Mesh,shadow=false)=>{
    const g=mesh.geometry,mat=shadow?depth:mesh.material
    assert.ok(!Array.isArray(mat))
    const count=g.drawRange.count
    const args=[renderer,world,camera,g,mat,base] as const
    mesh.onBeforeRender(...args)
    const w=g.drawRange.count===0?0:mat.opacity
    mesh.onAfterRender(...args)
    assert.equal(g.drawRange.count,count)
    return w
  }
  for(const height of [384,1080,2160]){
    target=height===384?undefined:{height}
    base.rotation.y=height*.001
    world.updateMatrixWorld()
    let previous=0
    for(let i=0;i<=100;i++){
      const d=.52+(target?.height??buffer.y)*.00032*i
      camera.position.set(17,0,d).applyMatrix4(base.matrixWorld)
      camera.updateMatrixWorld()
      const far=weight(strips)
      assert.ok(far>=previous&&far-previous<.065)
      if(!i)assert.equal(far,0)
      previous=far
      assert.equal(weight(strips,true),0)
      for(const bar of solids){
        assert.ok(Math.abs(far+weight(bar)-1)<.0002)
        assert.equal(weight(bar,true),1)
      }
    }
    assert.equal(previous,1)
  }
})

// Cancel internal edges. Compare positions after quantization, including
// the node transform, since the print and insulation are separate draws.
function boundary(mesh:Mesh,indices:ArrayLike<number>){
  const p=mesh.geometry.attributes.position
  const points=Array.from({length:p.count},(_,i)=>new Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld))
  const keys=points.map(p=>p.toArray().join(','))
  const edges=new Map<string,number>()
  for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
    const a=indices[i+j],b=indices[i+(j+1)%3]
    const edge=keys[a]<keys[b]?keys[a]+'/'+keys[b]:keys[b]+'/'+keys[a]
    if(!edges.delete(edge))edges.set(edge,points[a].distanceTo(points[b]))
  }
  return edges
}

async function materialEdges(file:string){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  loader.register(parser=>{
    parser.json.materials=parser.json.materials.map(({name}:{name:string})=>({name}))
    return {name:'geometryOnly'}
  })
  const glb=await readFile('public/models/'+file+'.glb')
  const {scene}=await loader.parseAsync(new Uint8Array(glb).buffer,'')
  scene.updateMatrixWorld()
  const pack=inflateSync(await readFile('public/models/exterior-levels.bin'))
  const first=4+pack.readUInt32LE(0)
  const sets:Manifest=JSON.parse(pack.subarray(4,first).toString())
  function indices(mesh:Mesh){
    const index=mesh.geometry.index!.array
    const parts=sets[meshKey(mesh.geometry)]??[]
    const all=[Array.from(index)]
    for(let i=0;parts.some(s=>i<s.levels.length);i++){
      const reduced:number[]=[]
      for(const {levels,runs} of parts){
        const level=levels[Math.min(i,levels.length-1)]
        if(!level){
          for(let j=0;j<runs.length;j+=2)
            for(let k=runs[j];k<runs[j]+runs[j+1];k++)reduced.push(index[k])
          continue
        }
        const {count,offset,bytes}=level
        const part=new Uint32Array(count)
        MeshoptDecoder.decodeIndexBuffer(new Uint8Array(part.buffer),count,4,pack.subarray(first+offset,first+offset+bytes))
        for(const k of part)reduced.push(k)
      }
      all.push(reduced)
    }
    return all
  }
  const levels=(mesh:Mesh)=>indices(mesh).map(list=>boundary(mesh,list))
  return {scene,levels,indices}
}

test('the four Destiny leads remain separate and continuous at all orbital levels',async()=>{
  const {scene,indices}=await materialEdges('worksites')
  const rig=scene.children.find(o=>o.userData.worksite==='Destiny rigid umbilical'&&o.userData.layer==='solid')
  assert.ok(rig instanceof Mesh)
  const tiers=indices(rig)
  assert.ok(tiers.length>=3)
  checkLabHarness(rig,tiers)
})

test('both Strela carriers stay connected and their two open hoops survive all orbital levels',async()=>{
  const {scene,indices}=await materialEdges('worksites')
  for(const [name,id] of [['Poisk Strela',269],['Zarya Strela',567]] as const){
    const crane=scene.children.find(o=>o.userData.worksite===name)
    assert.ok(crane instanceof Mesh)
    const {position:p,_element}=crane.geometry.attributes
    const vertices=Array.from({length:p.count},(_,i)=>{
      assert.equal(_element.getX(i),id+1)
      return new Vector3().fromBufferAttribute(p,i).applyMatrix4(crane.matrixWorld)
    })
    // Three holds per hexagon, equally spaced around the axis.
    const spans:number[][]=crane.userData.spans
    const centres=[0,3].map(first=>{
      const sum=new Vector3()
      for(const span of spans.slice(first,first+3))
        for(const i of [0,3])sum.add(new Vector3().fromArray(span,i))
      return sum.multiplyScalar(.001/6)
    })
    const along=centres[1].clone().sub(centres[0])
    assert.ok(Math.abs(along.length()-.1651)<.001)
    along.normalize()
    const sets=indices(crane),first=sets[0]
    const link=connections(vertices.flatMap(p=>p.toArray()),first)
    const root=link(first[0])
    assert.ok(first.every(i=>link(i)===root),name+' has a disconnected fitting')
    const [full,...levels]=sets.map(draw=>{
      const area=[0,0,0]
      const p=new Vector3(),d=new Vector3(),ab=new Vector3(),ac=new Vector3()
      for(let j=0;j<draw.length;j+=3){
        const a=vertices[draw[j]],b=vertices[draw[j+1]],c=vertices[draw[j+2]]
        p.copy(a).add(b).add(c).multiplyScalar(1/3)
        const size=ab.subVectors(b,a).cross(ac.subVectors(c,a)).length()*.5
        if(p.x < -30)area[2]+=size
        for(const [i,centre] of centres.entries()){
          d.subVectors(p,centre)
          // Exclude the hub and spokes. A line down the centre of a
          // rail can preserve its length while losing its entire width.
          if(Math.abs(d.dot(along))<.016&&d.length()>.236)area[i]+=size
        }
      }
      return area
    })
    assert.ok(levels.length>=2)
    assert.ok(full[0]>.15&&full[1]>.15)
    if(id===269)assert.ok(full[2]>.45)
    for(const tier of levels){
      for(const i of [0,1])assert.ok(tier[i]>.93*full[i]&&tier[i]<1.06*full[i],name+' hoop '+i)
      if(id===269)assert.ok(tier[2]>.75*full[2],name+' outer half metre')
    }
    assert.ok(sets.at(-1)!.length<first.length*.15)
  }
})

test('all five 4B wire pairs keep their projected area when the cross section becomes subpixel',async()=>{
  const {scene,indices}=await materialEdges('station')
  const wing=scene.children.find(o=>o.userData.joint==='PORT_BETA_ROT_4B')!
  const clips=wing.children.find(o=>o instanceof Mesh&&o.material.name==='Hinge stabilizers')
  assert.ok(clips instanceof Mesh)
  const origin=new Vector3(...wing.userData.pivot)
  const p=clips.geometry.attributes.position
  const v=Array.from({length:p.count},(_,i)=>new Vector3().fromBufferAttribute(p,i).applyMatrix4(clips.matrixWorld).sub(origin))
  // Exclude the bulky end plates and the taped loops in the centre.
  // Count both faces of each cylindrical wire at every level.
  const [full,...tiers]=indices(clips).map(draw=>{
    const area=[0,0,0,0,0,0]
    for(let i=0;i<draw.length;i+=3){
      const a=v[draw[i]],b=v[draw[i+1]],c=v[draw[i+2]]
      const rib=Math.round((a.y+5.4)/.844)
      const dx=Math.abs((a.x+b.x+c.x)/3+repairCenter)
      if(dx<.068||dx>(rib===1||rib===4?.37:.76))continue
      area[rib]+=Math.abs((b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y))*.5
    }
    return area
  })
  assert.equal(full.filter(a=>a>.01).length,5)
  assert.ok(tiers.length)
  for(const [i,tier] of tiers.entries())for(const [j,a] of tier.entries())
    assert.ok(a>=full[j]*(i===0?.93:.7)&&a<=full[j]*1.1,'tier '+i+' stiffener '+(6-j))
})

test('every roll-out fitting stays attached to the sheets and both mast pads at every detail level',async()=>{
  const {scene,indices}=await materialEdges('station')
  const wings=scene.children.filter(o=>o.userData.joint?.includes('BETA_ROT'))
  assert.equal(wings.length,8)
  for(const wing of wings){
    const hardware=wing.children.find(o=>o instanceof Mesh&&o.material.name==='IROSA')
    const sheet=wing.children.find(o=>o instanceof Mesh&&o.material.name==='Roll-out blanket')
    assert.ok(hardware instanceof Mesh&&sheet instanceof Mesh)
    // Measure all eight frames along their deployment axes. Each sheet
    // must share a connected component with both ends of the assembly.
    const origin=new Vector3(...wing.userData.pivot)
    const angle=Math.PI/18,along=Math.sign(origin.x),up=-Math.sign(origin.z)
    const pos:number[]=[],p=new Vector3()
    for(const mesh of [sheet,hardware]){
      const a=mesh.geometry.attributes.position
      for(let i=0;i<a.count;i++){
        p.fromBufferAttribute(a,i).applyMatrix4(mesh.matrixWorld).sub(origin)
        const x=p.x*along,z=p.z*up
        pos.push(x*Math.cos(angle)+z*Math.sin(angle),p.y,z*Math.cos(angle)-x*Math.sin(angle))
      }
    }
    const count=sheet.geometry.attributes.position.count
    const film=Array.from(sheet.geometry.index!.array as Uint32Array)
    const tiers=indices(hardware)
    // The punched channels and webbing occupy their own atlas regions.
    // Separate the white and gold legs of each outer fold from the
    // larger spans using those same swatches on the rest of the wing.
    const uv=hardware.geometry.attributes.uv
    const [bx,by,bz]=wing.userData.rollout.base.map((n:number)=>n*.0001)
    const height=bz*up*Math.cos(angle)-bx*along*Math.sin(angle)
    const part=Uint8Array.from({length:uv.count},(_,j)=>{
      const u=uv.getX(j),v=uv.getY(j)
      if(v<.34)return 1
      if(u>.62&&v>.36&&v<.5)return 2
      if(u>.63&&u<.745&&v>.756&&v<.866)return 5
      const i=3*(count+j),y=Math.abs(pos[i+1]-by)
      if(y>2.341&&y<2.43&&Math.abs(pos[i+2]-height+.141)<.026&&Math.abs(v-.564)<.001)
        return u>.75?3:4
      return 0
    })
    assert.ok(tiers.length>=4)
    for(const [tier,list] of tiers.entries()){
      const all=film.concat(list.map(i=>count+i))
      const root=connections(pos,all),assembly=root(film[0])
      const joined=new Set<string>()
      for(const i of all){
        if(root(i)!==assembly)assert.fail(wing.name+' detached vertex '+i+' at tier '+tier)
        const x=pos[3*i],y=pos[3*i+1],z=pos[3*i+2],side=Math.sign(y)
        if(i<count)joined.add('sheet'+side)
        else if(x< -1.1)joined.add('mount'+side)
        else if(x>20.14&&z>1.09&&Math.abs(y)>2.93)joined.add('drum'+side)
        else if(x>1.34&&x<20&&Math.abs(y)>2.54&&z<1.02)joined.add('boom'+side)
      }
      assert.equal(joined.size,8,wing.name+' tier '+tier+' connected '+[...joined])
      const faces=[0,0,0,0,0,0]
      for(let k=0;k<list.length;k+=3){
        const a=list[k],id=part[a]
        if(id&&part[list[k+1]]===id&&part[list[k+2]]===id)faces[id]++
      }
      // Two perforated sides per tray, eight spans per strap and
      // one folded tab per row on the outer edge of each sheet.
      assert.deepEqual(faces.slice(1,5),[6*4,12*16,2*96*2,2*96*2],wing.name+' tier '+tier)
      assert.ok(faces[5]>6*32,wing.name+' struts at tier '+tier)
    }
  }
})

test('each gimbal joins both controls, handrails and upper strut feet to the bearing',async()=>{
  const source=await materialEdges('station'),truss=await materialEdges('truss')
  const drive=new ArrayDrive(source.scene)
  for(const child of [...source.scene.children])if(child.userData.joint)drive.attach(child)
  drive.fitMasts(truss.scene,()=>{})
  source.scene.updateMatrixWorld(true)
  assert.equal(drive.betas.length,8)
  for(const {group,wing,lid} of drive.betas){
    const meshes:Mesh[]=[]
    group.traverse(o=>{if(o instanceof Mesh)meshes.push(o)})
    const base=meshes.find(o=>o.parent?.userData.part==='Blanket base')!.parent!
    const frame=new Matrix4().makeTranslation(lidReach-Math.hypot(...lid)*.001,0,0)
      .multiply(base.parent!.matrixWorld.clone().invert())
    const pos:number[]=[],p=new Vector3()
    const sets=[]
    for(const mesh of meshes){
      if(Array.isArray(mesh.material))continue
      const part=mesh.parent?.userData.part
      const mat=mesh.material.name
      const trim=part==='Blanket base fittings'
      const section=trim||part==='Blanket base'
      if(section?mat==='exterior-shield':!['Truss','IROSA','EVA handrail'].includes(mat))continue
      // Cut the rotating assembly just beyond the two red conduits.
      // Leave the long braces out except for the mounting feet, so
      // they cannot connect the two seats through the upper beam.
      const start=pos.length/3,m=frame.clone().multiply(mesh.matrixWorld)
      const attr=mesh.geometry.attributes.position
      // Include both captive pins, excluding the next two rails on
      // the canister just outboard of the bearing.
      const [end,top]=mat==='IROSA'?[-1.054,.697]:[-.865,.573]
      const inside=new Uint8Array(attr.count)
      for(let i=0;i<attr.count;i++){
        p.fromBufferAttribute(attr,i).applyMatrix4(m)
        pos.push(p.x,p.y,p.z)
        if(p.x> -1.41&&p.x<end&&p.z<top)inside[i]=1
      }
      const tiers=(section?truss:source).indices(mesh).map(faces=>{
        const out:number[]=[]
        for(let i=0;i<faces.length;i+=3){
          const a=faces[i],b=faces[i+1],c=faces[i+2]
          if(inside[a]&&inside[b]&&inside[c])out.push(start+a,start+b,start+c)
        }
        return out
      })
      if(tiers[0].length)sets.push({tiers,mat,trim})
    }
    for(let k=0;sets.some(s=>k<s.tiers.length);k++){
      const contacts=new Set<string>(),indices:number[]=[]
      for(const {tiers,mat,trim} of sets){
        if(trim&&k)continue
        for(const i of tiers[Math.min(k,tiers.length-1)]){
          const x=pos[3*i],y=pos[3*i+1],z=pos[3*i+2]
          if(mat==='IROSA'||mat==='EVA handrail')contacts.add(mat+Math.sign(y))
          if(x< -1.36)contacts.add('shaft')
          if(y< -.78)contacts.add('ECU pin')
          if(z< -1.197)contacts.add('SSU pin')
          indices.push(i)
        }
      }
      assert.equal(contacts.size,7,wing+' level '+k+' contacts '+[...contacts])
      const root=connections(pos,indices)
      assert.equal(new Set(indices.map(root)).size,1,wing+' loose gimbal part at level '+k)
    }
  }
})

test('four separate power jumpers seat in both boxes at every independent level',async()=>{
  const {scene}=await materialEdges('station')
  const truss=await materialEdges('truss')
  const drive=new ArrayDrive(scene)
  for(const child of [...scene.children])if(child.userData.joint)drive.attach(child)
  drive.fitMasts(truss.scene,()=>{})
  drive.point(new Vector3(4,-2,3).normalize())
  scene.updateMatrixWorld(true)
  const cache=new Map<BufferGeometry,MeshBVH[]>()
  function tiers(mesh:Mesh){
    const key=mesh.geometry
    if(!cache.has(key))cache.set(key,truss.indices(mesh).map(list=>{
      const geometry=new BufferGeometry()
      geometry.setAttribute('position',key.attributes.position)
      geometry.setIndex(list)
      return new MeshBVH(geometry,{indirect:true})
    }))
    return cache.get(key)!
  }
  // The geometry is shared, but the offset between the two sets of
  // terminals differs per wing. A cable must be continuous on its own,
  // without touching its neighbour or relying on the detail collars.
  const leads=truss.scene.children.find(o=>o.userData.part==='Roll-out jumpers')
  assert.ok(leads instanceof Mesh&&tiers(leads).length>=2)
  const p=new Vector3(),vertices:number[]=[],attr=leads.geometry.attributes.position
  for(let i=0;i<attr.count;i++)vertices.push(...p.fromBufferAttribute(attr,i).toArray())
  const wires=tiers(leads).map(tree=>{
    const index=Array.from(tree.geometry.index!.array)
    const root=connections(vertices,index)
    assert.equal(new Set(index.map(root)).size,4)
    return {tree,root}
  })
  assert.equal(drive.betas.length,8)
  for(const {group,wing} of drive.betas){
    const meshes:Mesh[]=[]
    group.traverse(o=>{if(o instanceof Mesh)meshes.push(o)})
    const loom=meshes.find(m=>m.userData.part==='Roll-out jumpers')!
    const frame=loom.matrixWorld.clone().invert()
    const support=meshes.find(m=>!Array.isArray(m.material)&&m.material.name==='IROSA')!
    const tree=new MeshBVH(support.geometry,{indirect:true})
    assert.ok(!wires[0].tree.bvhcast(tree,frame.clone().multiply(support.matrixWorld),{
      intersectsTriangles:(a,b)=>a.intersectsTriangle(b,undefined,true),
    }),wing+' cable through a support')
    for(const part of ['Roll-out beam','Blanket base']){
      const body=meshes.find(m=>m.parent?.userData.part===part&&!Array.isArray(m.material)&&m.material.name==='exterior-metal')!
      const matrix=frame.clone().multiply(body.matrixWorld)
      for(const [i,{tree,root}] of wires.entries())for(const [j,metal] of tiers(body).entries()){
        const attached=new Set<number>()
        tree.bvhcast(metal,matrix,{
          intersectsTriangles(a,b,k){
            const lead=root(tree.geometry.index!.getX(k*3))
            if(!attached.has(lead)&&a.intersectsTriangle(b,undefined,true))attached.add(lead)
            return attached.size===4
          },
        })
        assert.equal(attached.size,4,wing+' '+part+' jumper level '+i+' housing '+j)
      }
    }
  }
})

test('the paired roller arms and the centre hinge stay intact at distance',async()=>{
  const {scene,indices}=await materialEdges('truss')
  const hardware=scene.children.find(o=>o.userData.part==='Roll-out drum')
  assert.ok(hardware instanceof Mesh)
  const attr=hardware.geometry.attributes.position
  const pos:number[]=[],p=new Vector3()
  for(let i=0;i<attr.count;i++)pos.push(...p.fromBufferAttribute(attr,i).applyMatrix4(hardware.matrixWorld).toArray())
  const tiers=indices(hardware)
  assert.ok(tiers.length>=3)
  for(const [tier,list] of tiers.entries()){
    const root=connections(pos,list),pieces=new Map<number,Box3>()
    for(const i of list){
      const part=root(i)
      if(!pieces.has(part))pieces.set(part,new Box3())
      pieces.get(part)!.expandByPoint(p.fromArray(pos,i*3))
    }
    assert.equal(pieces.size,3,'detached roller or spring on tier '+tier)
    const [left,hinge,right]=[...pieces.values()].sort((a,b)=>a.min.y-b.min.y)
    assert.ok(left.min.y< -3.038&&left.max.y> -2.648)
    assert.ok(right.min.y<2.648&&right.max.y>3.038)
    assert.ok(hinge.min.y<-.018&&hinge.max.y>.018&&hinge.max.z>.29)
  }
})

test('both Canada panels on each boom share their entire perimeter with every sleeve level',async()=>{
  const {scene,levels}=await materialEdges('hardware')
  for(const name of ['Shoulder pitch','Elbow pitch']){
    const boom=scene.children.find(o=>o.userData.part===name)
    const print=boom?.children.find(o=>o instanceof Mesh&&o.material.name==='exterior-print')
    const cloth=boom?.children.find(o=>o instanceof Mesh&&o.material.name==='exterior-soft')
    assert.ok(print instanceof Mesh&&cloth instanceof Mesh)
    const [labels,...ink]=levels(print),[full,...reduced]=levels(cloth)
    const seam=[...labels.keys()].filter(edge=>full.has(edge))
    // Two 974 x 238 mm prints. Small instrument placards are separate.
    const perimeter=seam.reduce((sum,edge)=>sum+labels.get(edge)!,0)
    assert.ok(perimeter>4.82&&perimeter<4.92,name+' seam length '+perimeter)
    assert.ok(reduced.length)
    for(const edges of [...reduced,...ink])
      assert.ok(seam.every(edge=>edges.has(edge)),name+' opens a gap')
  }
})

test('Dragon windows, insulation and markings stay joined across independent material levels',async()=>{
  const {scene,levels}=await materialEdges('visitors')
  const model=scene.getObjectByName('dragon')!
  const edges=(name:string)=>{
    const mesh=model.children.find(o=>o instanceof Mesh&&o.material.name==='craft-'+name)
    assert.ok(mesh instanceof Mesh)
    return levels(mesh)
  }
  const [hull,...reduced]=edges('hull')
  assert.ok(reduced.length)
  for(const name of ['visor','soft','print','cells']){
    const [first,...rest]=edges(name)
    const seam=[...first.keys()].filter(edge=>hull.has(edge))
    assert.ok(seam.length>100,name)
    // The cells on the two fin blades also have free edges.
    if(name!=='cells')assert.equal(seam.length,first.size)
    for(const level of [...rest,...reduced])
      assert.ok(seam.every(edge=>level.has(edge)),'open '+name+' seam')
  }
})

test('Cygnus shields, markings, thermal cover and nozzle stay joined across independent levels',async()=>{
  const {scene,levels}=await materialEdges('visitors')
  const model=scene.getObjectByName('cygnus')!
  const edges=(name:string)=>{
    const mesh=model.children.find(o=>o instanceof Mesh&&o.material.name==='craft-'+name)
    assert.ok(mesh instanceof Mesh)
    return levels(mesh)
  }
  const shield=edges('shield'),film=edges('film'),hull=edges('hull'),ink=edges('print')
  function joined(a:ReturnType<typeof edges>,b:ReturnType<typeof edges>){
    const shared=[...a[0].keys()].filter(edge=>b[0].has(edge))
    for(const level of [...a.slice(1),...b.slice(1)])
      assert.ok(shared.every(edge=>level.has(edge)),'an edge of the material joint disappeared')
    return shared.length
  }
  assert.ok(shield.length>1&&film.length>1&&hull.length>1)
  assert.equal(joined(ink,shield),ink[0].size)
  assert.equal(joined(shield,film)+joined(shield,hull)+ink[0].size,shield[0].size)
  // Two flange rims and the smaller opening around the engine throat.
  assert.equal(joined(film,hull),2*120+60)
})

test('Russian flags, name patches and pierced reflectors stay joined to their surrounds',async()=>{
  const {scene,levels}=await materialEdges('visitors')
  for(const name of ['soyuz','progress95','progress96','progress97']){
    const model=scene.getObjectByName(name)!
    const edges=(finish:string)=>{
      const mesh=model.children.find(o=>o instanceof Mesh&&o.material.name==='craft-'+finish)
      assert.ok(mesh instanceof Mesh)
      return levels(mesh)
    }
    const [seam,...rest]=edges('print'),cloth=edges('soft'),metal=edges('hull')
    const ink=[...seam.keys()].filter(edge=>cloth[0].has(edge))
    const lips=[...seam.keys()].filter(edge=>metal[0].has(edge))
    assert.ok(ink.length>100)
    // Two bowls with a folded outer edge and a turned centre hole.
    assert.equal(lips.length,2*2*48)
    assert.equal(ink.length+lips.length,seam.size)
    for(const layer of rest)
      assert.ok([...seam.keys()].every(edge=>layer.has(edge)),name+' opens a seam')
    for(const layer of cloth)assert.ok(ink.every(edge=>layer.has(edge)),name+' opens a hem')
    for(const layer of metal)assert.ok(lips.every(edge=>layer.has(edge)),name+' opens a rim')
  }
})

// The two long strips of springs are visible between the raised bar
// and the base of each blanket even after individual coils disappear.
function checkSprings(mesh:Mesh,indices:Uint32Array){
  const {position,uv}=mesh.geometry.attributes
  const chart=(i:number)=>Math.floor((uv.getX(i)+.5)*.5)
  const p=new Vector3(),spans=new Map<number,number>()
  for(let i=0;i<indices.length;i+=3){
    const region=chart(indices[i])
    assert.equal(chart(indices[i+1]),region)
    assert.equal(chart(indices[i+2]),region)
    if(region!==3)continue
    for(let k=i;k<i+3;k++){
      p.fromBufferAttribute(position,indices[k]).applyMatrix4(mesh.matrixWorld)
      const col=Math.sign(p.y)*Math.round((Math.abs(p.y)-1.204)*30/.843+.5)
      assert.ok(Math.abs(col)>=1&&Math.abs(col)<=150)
      const flag=p.x<1.676?1:p.x>1.767?2:0
      spans.set(col,(spans.get(col)??0)|flag)
    }
  }
  assert.equal(spans.size,300)
  for(const [col,both] of spans)assert.equal(both,3,'unseated spring '+col)
}

// Trace every reduced face back to the UV islands on the packed model.
// Two sides of a sharp edge can use separate vertices at the same
// position and UV, even when the texture is continuous across the edge.
function stationCharts(g:BufferGeometry){
  const {position,uv}=g.attributes,full=g.index!
  const point=new Vector3(),xyz=new Float32Array(position.count*3)
  for(let i=0;i<position.count;i++)point.fromBufferAttribute(position,i).toArray(xyz,3*i)
  const welded=MeshoptSimplifier.generatePositionRemap(xyz,3)
  for(let i=0;i<position.count;i++)point.set(welded[i],uv.getX(i),uv.getY(i)).toArray(xyz,3*i)
  const parent=MeshoptSimplifier.generatePositionRemap(xyz,3)
  const chart=(i:number)=>{
    while(i!==parent[i]){parent[i]=parent[parent[i]];i=parent[i]}
    return i
  }
  for(let i=0;i<full.count;i+=3){
    const a=chart(full.getX(i))
    parent[chart(full.getX(i+1))]=a
    parent[chart(full.getX(i+2))]=a
  }
  return parent.map((_,i)=>chart(i))
}

test('all exterior index sets match their source and restore full geometry after drawing',async()=>{
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  loader.register(parser=>{
    parser.json.materials=parser.json.materials.map((m:{name:string})=>({name:m.name}))
    return {name:'geometryOnly'}
  })
  const compressed=await readFile('public/models/exterior-levels.bin')
  const pack=new Uint8Array(inflateSync(compressed))
  assert.ok(compressed.length<pack.length*.6)
  const levels=new ExteriorLevels()
  await Promise.all([MeshoptDecoder.ready,MeshoptSimplifier.ready])
  levels.read(pack.buffer)
  const length=new DataView(pack.buffer).getUint32(0,true)
  const manifest:Manifest=JSON.parse(new TextDecoder().decode(pack.subarray(4,4+length)))
  const pending=new Set(Object.keys(manifest))
  const renderer={getRenderTarget:()=>null,getDrawingBufferSize:(size:Vector2)=>size.set(1440,874)} as WebGLRenderer
  const camera=new PerspectiveCamera(60,1.64,.05,500)
  camera.position.set(0,0,300)
  camera.updateMatrixWorld()
  const world=new Scene(),group=new Group()
  const sunlight=new OrthographicCamera(-68,68,68,-68,20,205)
  sunlight.layers.enable(castSections)
  const batches=new Map<Mesh,Mesh[]>()
  let full=0,far=0,grips=0,springs=0,textured=0
  let sample:Mesh|undefined
  for(const file of ['station','worksites','visitors','hardware','cooling','pvr','service','cupola','crew/emu','eva-glove','truss']){
    const buffer=new Uint8Array(await readFile('public/models/'+file+'.glb'))
    const {scene}=await loader.parseAsync(buffer.buffer,'')
    const sources:Mesh[]=[]
    scene.traverse(o=>{if(o instanceof Mesh&&o.geometry.index&&pending.has(meshKey(o.geometry)))sources.push(o)})
    if(file==='eva-glove'){
      scene.updateMatrixWorld(true)
      const sleeve=sources.find(m=>!Array.isArray(m.material)&&m.material.name==='glove-soft')!
      const short=sleeve.clone()
      short.geometry=fittedCuff(sleeve)
      assert.ok(pending.has(meshKey(short.geometry)))
      sleeve.parent!.add(short)
      sources.push(short)
    }
    for(const mesh of sources)mesh.castShadow=true
    levels.install(scene)
    scene.updateMatrixWorld(true)
    for(const mesh of sources){
      const source=mesh.geometry
      const key=meshKey(source),sections=manifest[key]
      pending.delete(key)
      if(mesh.userData.sourceElement!==undefined){
        assert.equal(sections.length,1)
        assert.equal(mesh.layers.mask,0)
        // Shared index buffers are submitted by their instances below.
        continue
      }
      const list=sections.length===1?[mesh]:mesh.children.filter(o=>o instanceof Mesh)
      assert.equal(list.length,sections.length)
      assert.equal(mesh.layers.mask===0,list.length>1)
      const all=source.index!
      const name=Array.isArray(mesh.material)?'':mesh.material.name
      const charts=file==='station'&&source.attributes.uv&&source.attributes._element&&
        name!=='IROSA'&&name!=='EVA handrail'?stationCharts(source):undefined
      full+=all.count
      let high=0
      const occupied=new Uint8Array(all.count/3)
      for(const [part,node] of list.entries()){
        const g=node.geometry,index=g.index!
        assert.equal(g.attributes.position,source.attributes.position)
        high+=index.count
        const {runs,levels:sets}=sections[part]
        let offset=0
        for(let r=0;r<runs.length;r+=2){
          const first=runs[r],end=first+runs[r+1]
          for(let k=first;k<end;k+=3)occupied[k/3]++
          for(let k=first;k<end;k++)assert.equal(index.getX(offset++),all.getX(k))
        }
        for(const {bytes,offset,count,error} of sets){
          const reduced=new Uint32Array(count)
          const start=4+length+offset
          MeshoptDecoder.decodeIndexBuffer(new Uint8Array(reduced.buffer),count,4,pack.subarray(start,start+bytes))
          assert.ok(reduced.every(i=>i<source.attributes.position.count))
          assert.ok(count<index.count)
          if(charts){
            for(let i=0;i<count;i+=3){
              const a=charts[reduced[i]]
              if(a!==charts[reduced[i+1]]||a!==charts[reduced[i+2]])assert.fail(name+' crosses a texture seam')
            }
            textured+=count/3
          }
          if(mesh.parent?.userData.part==='Blanket base'&&!Array.isArray(mesh.material)&&mesh.material.name==='exterior-laminate'){
            checkSprings(mesh,reduced)
            springs++
          }
          // At intermediate distances simplify the mounting feet first.
          // The long edges of a grip can still span hundreds of pixels.
          const mount=g.attributes._mount
          if(mount&&error<=.009){
            function shaft(vertices:ArrayLike<number>){
              const result:number[]=[]
              for(let i=0;i<vertices.length;i+=3)if(!mount.getX(vertices[i]))
                result.push(vertices[i],vertices[i+1],vertices[i+2])
              // The index codec can cyclically rotate each triangle.
              return result.sort((a,b)=>a-b)
            }
            const high=shaft(index.array)
            assert.deepEqual(shaft(reduced),high)
            grips+=high.length
          }
        }
        const args=[renderer,world,camera,g,node.material,scene] as const
        node.onBeforeRender(...args)
        far+=g.index!.count
        if(sets.length)assert.ok(g.index!.count<index.count)
        node.onAfterRender(...args)
        assert.equal(g.index,index)
      }
      if(list.length>1){
        assert.ok(occupied.every(t=>t===1))
        batches.set(mesh,list as Mesh[])
      }
      assert.equal(high,all.count)
      assert.equal(source.index,all)
      sample??=mesh
    }
  }
  assert.equal(pending.size,0)
  assert.ok(grips>0)
  assert.ok(springs>0)
  assert.ok(textured>8e5)
  assert.ok(full>3e6&&far<full*.58)
  // A distant colour pass is the concatenation of the same triangles.
  // The directional light always sees the sections, never a second copy.
  assert.ok(batches.size>0)
  levels.view(renderer,camera,false)
  for(const [mesh,list] of batches){
    assert.ok(camera.layers.test(mesh.layers)&&!mesh.castShadow)
    const source=mesh.geometry,original=source.index
    assert.ok(!Array.isArray(mesh.material))
    const args=[renderer,world,camera,source,mesh.material,group] as const
    mesh.onBeforeRender(...args)
    const low=source.index!
    let offset=0
    for(const section of list){
      assert.ok(!camera.layers.test(section.layers))
      assert.ok(sunlight.layers.test(section.layers)&&section.castShadow)
      const g=section.geometry
      assert.ok(!Array.isArray(section.material))
      const draw=[renderer,world,camera,g,section.material,group] as const
      section.onBeforeRender(...draw)
      const count=g.index!.count
      assert.deepEqual(low.array.subarray(offset,offset+count),g.index!.array)
      section.onAfterRender(...draw)
      offset+=count
    }
    assert.equal(offset,low.count)
    mesh.onAfterRender(...args)
    assert.equal(source.index,original)
  }
  for(const depth of [true,false]){
    if(!depth){
      camera.zoom=100
      camera.updateProjectionMatrix()
    }
    levels.view(renderer,camera,depth)
    for(const [mesh,list] of batches){
      assert.equal(mesh.layers.mask,0)
      assert.ok(list.every(part=>sunlight.layers.test(part.layers)))
    }
  }
  const fallback=new ExteriorLevels()
  fallback.read(pack.buffer.slice(0,-7))
  const mesh=new Mesh(sample!.geometry,sample!.material)
  fallback.install(mesh)
  assert.equal(mesh.layers.mask,1)
  assert.equal(mesh.children.length,0)
  assert.equal(mesh.onBeforeRender,Mesh.prototype.onBeforeRender)
})

// Compare the actual submitted index ranges, including mixed detail,
// with isolated section draws at the same resolution and projection.
test('grouping fittings preserves every visible triangle and off-camera solar casters',async()=>{
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const data=await readFile('public/models/worksites.glb')
  loader.register(parser=>{
    parser.json.materials=parser.json.materials.map((m:{name:string})=>({name:m.name}))
    return {name:'geometryOnly'}
  })
  const {scene}=await loader.parseAsync(new Uint8Array(data).buffer,'')
  scene.updateMatrixWorld(true)
  const compressed=await readFile('public/models/exterior-levels.bin')
  const pack=new Uint8Array(inflateSync(compressed))
  const map=new WebGLRenderTarget(4096,4096)
  const levels=new ExteriorLevels(undefined,136/map.height),control=new ExteriorLevels()
  levels.read(pack.buffer)
  control.read(pack.buffer)
  const copy=scene.clone()
  levels.install(scene)
  control.install(copy)
  const assemblies:Mesh[]=[]
  scene.traverse(o=>{
    if(o instanceof Mesh&&o.userData.layer==='solid'&&o.children.length>2)assemblies.push(o)
  })
  // Sections split and join as the eye moves. When the depth buffer
  // rounds two faces together, the same source must win in either case.
  assert.ok(assemblies.length>=2)
  const [first,second]=assemblies.sort((a,b)=>a.id-b.id)
  assert.equal(first.material,second.material)
  assert.ok(!Array.isArray(first.material))
  const material=first.material
  const item=(object:Mesh,z:number)=>({
    object,id:object.id,geometry:object.geometry,material,group:null,
    groupOrder:0,renderOrder:0,materialVariant:0,z,
  })
  for(const sign of [1,-1]){
    const start=item(first.children[0] as Mesh,sign)
    const end=item(first.children.at(-1) as Mesh,-sign)
    const next=item(second,sign)
    assert.ok(levels.order(start,end)<0)
    assert.ok(levels.order(end,next)<0)
    assert.ok(levels.order(item(first,-sign),next)<0)
  }
  const station=new Scene(),group=new Group()
  const size=new Vector2(1440,874)
  const renderer={getRenderTarget:()=>null,getDrawingBufferSize:()=>size} as unknown as WebGLRenderer
  const camera=new PerspectiveCamera(54,1.64,.018,250)
  const sun=new OrthographicCamera(-68,68,68,-68,20,205)
  sun.layers.enable(castSections)
  const depth=new MeshDepthMaterial()
  const frustum=new Frustum(),clip=new Matrix4(),box=new Box3()
  const shadowRenderer={getRenderTarget:()=>map} as unknown as WebGLRenderer
  let merged=0,culled=0,lit=0,joinedHigh=0,savedBuffers=0
  function draw(node:Mesh,indices:number[],shadow=false){
    const g=node.geometry,full=g.index!,range=g.drawRange
    assert.ok(!Array.isArray(node.material))
    const args=[renderer,station,camera,g,node.material,group] as const
    const cast=[shadowRenderer,station,camera,sun,g,depth,group] as const
    if(shadow)node.onBeforeShadow(...cast)
    else node.onBeforeRender(...args)
    const used=g.index!
    const start=g.drawRange.start,end=Math.min(used.count,start+g.drawRange.count)
    if(!shadow&&used.array.buffer===full.array.buffer&&end-start>full.count)joinedHigh++
    for(let j=start;j<end;j++)indices.push(g.index!.getX(j))
    if(shadow)node.onAfterShadow(...cast)
    else node.onAfterRender(...args)
    assert.equal(g.index,full)
    assert.equal(g.drawRange,range)
    return used
  }
  for(const [i,d] of [.75,2,6,12,22,38,54,30,12,4,2].entries()){
    const part=assemblies[i%assemblies.length]
    const center=part.geometry.boundingBox!.getCenter(new Vector3()).applyMatrix4(part.matrixWorld)
    camera.position.set(Math.cos(i*.9),.3,Math.sin(i*.9)).normalize().multiplyScalar(d).add(center)
    camera.lookAt(center)
    camera.zoom=i%3===0?1.39:1
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    scene.updateMatrixWorld()
    copy.updateMatrixWorld()
    size.set(1440,874).multiplyScalar(i%2?.72:1)
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    levels.view(renderer,camera,false)
    for(const mesh of assemblies){
      assert.ok(!camera.layers.test(mesh.layers))
      const other=copy.getObjectByName(mesh.name) as Mesh
      const solarBuffers=new Map<ReturnType<typeof draw>,number>()
      const actual:number[]=[],expected:number[]=[]
      for(const [j,child] of mesh.children.entries()){
        const node=child as Mesh,ref=other.children[j] as Mesh
        assert.ok(sun.layers.test(node.layers))
        if(!i){
          const a:number[]=[],b:number[]=[]
          const buffer=draw(node,a,true)
          solarBuffers.set(buffer,(solarBuffers.get(buffer)??0)+a.length)
          draw(ref,b,true)
          assert.deepEqual(a,b)
          if(!camera.layers.test(node.layers))lit+=a.length
        }
        box.copy(ref.geometry.boundingBox!).applyMatrix4(ref.matrixWorld)
        if(!frustum.intersectsBox(box)||!frustum.intersectsObject(ref))culled++
        else{
          draw(ref,expected)
          if(!camera.layers.test(node.layers))merged++
        }
        if(camera.layers.test(node.layers))draw(node,actual)
      }
      if(!i){
        // Apart from the orbit draw, every index uploaded for the
        // Sun should actually be used by a section of its shadow.
        assert.ok(!Array.isArray(mesh.material))
        const args=[renderer,station,camera,mesh.geometry,mesh.material,group] as const
        mesh.onBeforeRender(...args)
        for(const [index,n] of solarBuffers)if(index!==mesh.geometry.index)assert.equal(n,index.count)
        mesh.onAfterRender(...args)
        savedBuffers+=mesh.children.length-solarBuffers.size
      }
      assert.equal(actual.length,expected.length,mesh.name+' from '+d+' m')
      assert.deepEqual(actual,expected)
    }
  }
  assert.ok(merged>4&&culled>10&&lit>0)
  assert.ok(joinedHigh>0&&savedBuffers>0)
  map.dispose()
})

test('close instances use the visible prefix only for the colour draw',()=>{
  const instances=new InstanceView()
  const g=new BoxGeometry(.025,.025,.035),mat=new MeshStandardMaterial()
  const pins=new InstancedMesh(g,mat,8)
  const eye=new PerspectiveCamera(55,1.2,.02,100)
  const pose=new Matrix4(),p=new Vector3()
  const world=new Scene(),group=new Group(),renderer={} as WebGLRenderer
  pins.rotation.y=.3
  for(let i=0;i<8;i++)pins.setMatrixAt(i,pose.makeTranslation(i%2-.5,i*.01,i%2?2:-2))
  world.add(pins)
  world.updateMatrixWorld(true)
  instances.add(pins)
  for(const side of [1,1,-1,-1,1]){
    eye.lookAt(0,0,side)
    eye.updateMatrixWorld()
    for(const depth of [false,true]){
      instances.view(eye,depth)
      const before=pins.instanceMatrix.version
      instances.view(eye,depth)
      assert.equal(pins.instanceMatrix.version,before)
      assert.equal(pins.count,8)
      const args=[renderer,world,eye,g,mat,group] as const
      const draw=pins as Mesh
      draw.onBeforeRender(...args)
      assert.equal(pins.count,depth?8:4)
      for(let j=0;j<4;j++){
        pins.getMatrixAt(j,pose)
        assert.equal(p.setFromMatrixPosition(pose).z,side*2)
      }
      draw.onAfterRender(...args)
      assert.equal(pins.count,8)
      const ys=[]
      for(let j=0;j<8;j++){
        pins.getMatrixAt(j,pose)
        ys.push(Math.round(p.setFromMatrixPosition(pose).y*100))
      }
      assert.deepEqual(ys.sort(),[0,1,2,3,4,5,6,7])
    }
  }
})


test('Kibo tool sockets keep their locating pins, recessed guides and mounting flanges at every level',async()=>{
  const {scene,indices}=await materialEdges('worksites')
  const socket=scene.children.find(o=>o.userData.worksite==='Kibo tool sockets')
  assert.ok(socket instanceof Mesh)
  const parts=indices(socket)
  const center=new Vector3().setFromMatrixPosition(socket.matrixWorld)
  const local=socket.matrixWorld.clone().invert(),ray=new Ray()
  // The GLB origin includes the translation of its quantized positions.
  // Probe from 10 cm above the first cover, in the station frame.
  center.y=-5.5766
  assert.ok(parts.length>=4)
  for(const [i,list] of parts.entries()){
    const mesh=new BufferGeometry().setAttribute('position',socket.geometry.attributes.position).setIndex(list)
    const tree=new MeshBVH(mesh,{indirect:true})
    const height=(r:number,a:number):number=>{
      ray.origin.set(r*Math.cos(a),.1,r*Math.sin(a)).add(center)
      ray.direction.set(0,-1,0)
      const hit=tree.raycastFirst(ray.applyMatrix4(local),DoubleSide)
      assert.ok(hit,'gap in Kibo socket at level '+i)
      return hit.point.applyMatrix4(socket.matrixWorld).y-center.y
    }
    for(let j=0;j<3;j++){
      const angle=Math.PI*(.5+2*j/3)
      assert.ok(height(.061,angle)>.056,'missing bridge at level '+i)
      assert.ok(height(.005,angle)>.031,'missing pin at level '+i)
      assert.ok(height(.013,angle+Math.PI/3)<.025,'filled recess at level '+i)
    }
    for(let k=0;k<36;k++)assert.ok(height(.07,Math.PI*k/18)>.001,'missing flange at level '+i)
  }
})

test('each shared grapple and Kibo socket uses one visible level and a fixed Sun batch on its joint',async()=>{
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  loader.register(parser=>{
    parser.json.materials=parser.json.materials.map((m:{name:string})=>({name:m.name}))
    return {name:'geometryOnly'}
  })
  const {scene}=await loader.parseAsync(new Uint8Array(await readFile('public/models/worksites.glb')).buffer,'')
  const levels=new ExteriorLevels()
  const data=new Uint8Array(inflateSync(await readFile('public/models/exterior-levels.bin')))
  await MeshoptDecoder.ready
  levels.read(data.buffer)
  const mounts=scene.children.filter((o):o is Mesh=>o instanceof Mesh&&o.userData.sourceElement!==undefined)
  const sockets=mounts.filter(m=>m.userData.sourceElement===195)
  assert.equal(sockets.length,16)
  assert.equal(mounts.length-sockets.length,46)
  for(const m of mounts)m.castShadow=true
  const world=new Group(),radiators=new Radiators(world)
  world.add(scene)
  for(const name of ['PORT','STBD']){
    const pivot=new Group()
    pivot.name=name+'_TRRJ_GAMMA_ROT'
    pivot.position.z=name==='PORT'?-14.7:14.7
    radiators.pivots.push(pivot)
    world.add(pivot)
  }
  radiators.attachFittings(scene)
  levels.install(world)
  const groups:InstancedMesh[]=[]
  world.traverse(o=>{if(o instanceof InstancedMesh)groups.push(o)})
  const sunlight=groups.filter(m=>m.castShadow)
  assert.equal(sunlight.length,5)
  assert.equal(sunlight.reduce((s,m)=>s+m.count,0),mounts.length)
  assert.ok(sunlight.every(m=>m.layers.mask===1<<castSections))
  const camera=new PerspectiveCamera(49,1.62,.025,350)
  const size=new Vector2(1440,874)
  const renderer={getRenderTarget:()=>null,getDrawingBufferSize:()=>size} as unknown as WebGLRenderer
  const frustum=new Frustum(),pose=new Matrix4(),clip=new Matrix4()
  function frame(near?:Mesh){
    world.updateMatrixWorld(true)
    const target=new Vector3()
    if(near)target.setFromMatrixPosition(near.matrixWorld)
    camera.position.set(.16,.11,near ? .88 : 175).add(target)
    camera.lookAt(target)
    camera.updateMatrixWorld()
    levels.view(renderer,camera,false)
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const pending=new Set(mounts.filter(m=>frustum.intersectsObject(m)))
    const draws=groups.filter(m=>!m.castShadow&&m.visible)
    if(!near){
      assert.equal(draws.length,5)
      assert.equal(pending.size,mounts.length)
      const socket=draws.find(m=>m.geometry.attributes.position===sockets[0].geometry.attributes.position)!
      assert.equal(socket.count,16)
      assert.ok(socket.geometry.index!.count<.15*sockets[0].geometry.index!.count)
      assert.ok(draws.filter(m=>m!==socket).reduce((n,m)=>n+m.count*m.geometry.index!.count/3,0)<15500)
    }
    for(const batch of draws){
      assert.ok(batch.count>0)
      const g=batch.geometry
      assert.ok(g.index!.array.every(i=>i<g.attributes.position.count))
      for(let i=0;i<batch.count;i++){
        batch.getMatrixAt(i,pose)
        pose.premultiply(batch.matrixWorld)
        const m=[...pending].find(mount=>pose.elements.every((q,j)=>Math.abs(q-mount.matrixWorld.elements[j])<.00001))
        assert.ok(m,'unexpected or duplicate fitting')
        assert.equal(m.geometry.attributes.position,g.attributes.position)
        if(near===m)assert.equal(g.index,m.geometry.index)
        pending.delete(m)
      }
    }
    assert.equal(pending.size,0)
    assert.equal(sunlight.reduce((s,m)=>s+m.count,0),mounts.length)
  }
  frame()
  const swivel=mounts.find(m=>m.userData.sourceElement===498)!
  for(const angle of [-1.79,.25,1.79,0]){
    radiators.pivots[0].rotation.x=angle
    frame(swivel)
    frame()
  }
  for(const item of mounts.filter(m=>m.userData.sourceElement===319))frame(item)
  frame(sockets[0])
})
