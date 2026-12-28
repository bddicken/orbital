import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {inflateSync} from 'node:zlib'
import {Box3,Frustum,Matrix4,Mesh,PerspectiveCamera,Raycaster,Triangle,Vector3,type BufferAttribute,type Group} from 'three'
import {acceleratedRaycast,MeshBVH} from 'three-mesh-bvh'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {CabinLevels,levelTolerances,minLevelIndices} from '../src/render/cabin-levels'
import {cabinSections,sectionDetail} from '../src/render/cabin-sections'
import {instrumentCopy} from '../src/station/instrument-scene'
import {deckWindows,modules,poiskHatchZ} from '../src/station/layout'
import {poiskGlass} from '../src/station/poisk'
import {windowsOf} from '../src/station/window-layout'
import {TreadmillDrive,slatPitch} from '../src/station/treadmill-drive'
import {meshKey} from '../src/render/levels'

const root=new URL('../public/interior/',import.meta.url)
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const rebuild='Run: node --import tsx tools/build-interior-levels.ts'
async function model(path:string){
  const bytes=await readFile(new URL(path+'.glb',root))
  return (await loader.parseAsync(new Uint8Array(bytes).buffer,'')).scene
}
async function baked(path:string){
  const packed=inflateSync(await readFile(new URL(path+'.levels.bin',root)))
  const levels=new CabinLevels()
  const data=packed.buffer.slice(packed.byteOffset,packed.byteOffset+packed.byteLength)
  assert.ok(levels.read(data),path+' is unreadable. '+rebuild)
  return {levels,data}
}
const sectioned=(scene:Group)=>{
  const meshes:Mesh[]=[]
  scene.traverse(o=>{if(o instanceof Mesh&&o.geometry.userData.sections)meshes.push(o)})
  return meshes
}

// Join each full-resolution chart. No reduced face may span two
// patches, including cloth panels cut to exactly the same dimensions.
function checkReceiver(mesh:Mesh,tiers:BufferAttribute[],path:string){
  const {_irradiance:light,color_1:alternate,uv1:uv,_sewn:sewn}=mesh.geometry.attributes
  if(sewn)checkCharts(mesh,tiers,path,true)
  if(!uv)return
  checkCharts(mesh,tiers,path,false)
  // The alternate exposure sits half a texture to the right of the
  // closed one. All three vertices need the same cover ID.
  const paired=light?.itemSize===4&&alternate?.itemSize===4
  if(!paired)return
  for(const index of [mesh.geometry.index!,...tiers])for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
    if(!uv.getX(a))continue
    const id=alternate.getW(a)
    if(!id&&!alternate.getW(b)&&!alternate.getW(c))continue
    assert.ok(id===alternate.getW(b)&&id===alternate.getW(c),path+' mixes cover IDs')
    assert.ok(Math.max(uv.getX(a),uv.getX(b),uv.getX(c))<.5,path+' has no space for a second light sample')
  }
}

function checkCharts(mesh:Mesh,tiers:BufferAttribute[],path:string,cloth:boolean){
  const uv=mesh.geometry.attributes[cloth?'_sewn':'uv1']
  const size=cloth?(i:number)=>uv.getZ(i):(i:number)=>uv.getX(i)
  const parent=new Uint32Array(uv.count)
  for(let i=0;i<parent.length;i++)parent[i]=i
  const chart=(v:number)=>{
    while(parent[v]!==v){
      parent[v]=parent[parent[v]]
      v=parent[v]
    }
    return v
  }
  const original=mesh.geometry.index!
  for(const index of [original,...tiers])for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
    const x=size(a),y=size(b),z=size(c)
    if(!x&&!y&&!z)continue
    assert.ok(x>0&&y>0&&z>0,path+' crosses a '+(cloth?'sewn edge':'light map boundary'))
    if(cloth)assert.ok(x===y&&y===z&&uv.getW(a)===uv.getW(b)&&uv.getW(b)===uv.getW(c),path+' mixes cloth sizes')
    if(index===original)parent[chart(b)]=parent[chart(c)]=chart(a)
    else assert.ok(chart(a)===chart(b)&&chart(a)===chart(c),path+' interpolates across '+(cloth?'cloth panels':'light charts'))
  }
}

test('the reductions beside every cabin were baked from the build that is there now',async()=>{
  await MeshoptDecoder.ready
  let files=0,full=0,far=0
  for(const folder of ['rooms','detail']){
    const names=(await readdir(new URL(folder+'/',root))).filter(name=>name.endsWith('.glb')).map(name=>name.slice(0,-4))
    for(const name of names){
      const path=folder+'/'+name
      const scene=await model(path)
      const {levels,data}=await baked(path)
      files++
      // A rebuilt room has other keys, and would quietly draw in full.
      const header=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,new DataView(data).getUint32(0,true))))
      const keys=new Set<string>()
      scene.traverse(o=>{
        if(!(o instanceof Mesh)||!o.geometry.index)return
        const g=o.geometry,parts:number[]|undefined=g.userData.sections
        const key=meshKey(g)
        keys.add(key)
        if(['print','screen','laminate'].includes(o.material.name))
          assert.ok(!header.meshes[key],path+' reduces its artwork. '+rebuild)
        const found=g.index!.count>=minLevelIndices?levels.attach(g,parts?parts.length/7:1):undefined
        checkReceiver(o,found?.tiers??[],path)
        if(!found)return
        const vertices=g.attributes.position.count
        // The renderer joins whole runs by subtracting the offsets of
        // their two ends. Every tier must cover all cells in mesh order.
        const ends=found.tiers.map(()=>0)
        found.sections.forEach((options,i)=>{
          assert.equal(options.length,ends.length)
          let prior=parts?parts[7*i]:g.index!.count
          full+=prior
          options.forEach((level,tier)=>{
            assert.equal(level.start,ends[tier])
            ends[tier]+=level.count
            assert.ok(level.count<=prior&&level.count%3===0)
            assert.ok(level.error>=0&&level.error<=levelTolerances[tier]*1.0001,path+' deviates by '+level.error)
            const index=found.tiers[tier]
            assert.ok(level.start+level.count<=index.count)
            for(let k=level.start;k<level.start+level.count;k+=97)assert.ok(index.getX(k)<vertices)
            prior=level.count
          })
          far+=prior
        })
        assert.deepEqual(ends,found.tiers.map(tier=>tier.count))
      })
      for(const key of Object.keys(header.meshes))assert.ok(keys.has(key),path+' has changed since its reductions were baked. '+rebuild)
    }
  }
  assert.ok(files>=30)
  // From far enough away, well under half of the triangles are left.
  assert.ok(full>18_000_000&&far<.4*full,far+' of '+full)
})

test('repeated laboratory fittings keep their own rounded vertices at every distance',async()=>{
  let copies=0,saved=0
  for(const path of ['rooms/kibo','rooms/destiny','detail/zarya']){
    const scene=await model(path),{levels}=await baked(path)
    const groups=new Map<string,Mesh[]>()
    scene.traverse(o=>{
      if(!(o instanceof Mesh)||!o.geometry.index||o.geometry.index.count<minLevelIndices)return
      const key=meshKey(o.geometry)
      if(!groups.has(key))groups.set(key,[])
      groups.get(key)!.push(o)
    })
    for(const group of groups.values()){
      if(group.length<2)continue
      const g=group[0].geometry,p=g.attributes.position,rounded=new Set<number>()
      for(const mesh of group.slice(1)){
        const other=mesh.geometry,q=other.attributes.position
        assert.deepEqual(other.index!.array,g.index!.array)
        for(let i=0;i<p.count;i++){
          const delta=Math.hypot(p.getX(i)-q.getX(i),p.getY(i)-q.getY(i),p.getZ(i)-q.getZ(i))
          if(!delta)continue
          assert.ok(Math.abs(delta*32767-1)<1e-6,mesh.name+' differs by more than rounding')
          rounded.add(i)
        }
      }
      if(!rounded.size)continue
      const result=levels.attach(g,1)
      assert.ok(result,group[0].name+' is always at full detail. '+rebuild)
      for(const tier of result.tiers){
        const used=new Set(tier.array)
        for(const i of rounded)assert.ok(used.has(i),group[0].name+' lost vertex '+i)
      }
      saved+=group.length*(g.index!.count-result.tiers.at(-1)!.count)/3
      copies+=group.length
    }
  }
  assert.ok(copies>=40&&saved>65_000,`${copies} fittings save ${saved} triangles`)
})

function* surfaces(room:Group,levels:CabinLevels,finishes:string[]){
  room.updateMatrixWorld()
  const solids:Mesh[]=[],choose:((tier:number)=>void)[]=[]
  room.traverse(o=>{
    if(!(o instanceof Mesh)||!finishes.includes(o.material.name))return
    const g=o.geometry,found=levels.attach(g,g.userData.sections?g.userData.sections.length/7:1)
    if(found)choose.push(tier=>g.setIndex(found.tiers[tier]))
    o.raycast=acceleratedRaycast
    solids.push(o)
  })
  assert.ok(choose.length)
  for(let tier=-1;tier<levelTolerances.length;tier++){
    if(tier>=0)for(const set of choose)set(tier)
    for(const {geometry} of solids)geometry.boundsTree=new MeshBVH(geometry,{indirect:true})
    yield {tier,solids}
  }
}

test('the metal lands and rubber seals in Zarya’s aft pressure ring meet at every detail level',async()=>{
  const room=await model('rooms/zarya'),{levels}=await baked('rooms/zarya')
  const ray=new Raycaster(new Vector3(),new Vector3(0,0,1),0,.5)
  ray.firstHitOnly=true
  for(const {tier,solids} of surfaces(room,levels,['metal','machined','paint','rubber'])){
    for(let i=0;i<60;i++){
      const a=(i+.33)*Math.PI/30
      for(let j=0;j<79;j++){
        const r=.482+j*.00185
        ray.ray.origin.set(r*Math.cos(a),r*Math.sin(a),modules.zarya.length/2-.25)
        assert.ok(ray.intersectObjects(solids,false).length,'gap at radius '+r+', detail '+tier)
      }
    }
  }
})

for(const id of ['zvezda','nauka','destiny'] as const)
test(id+' has a clear aperture and a continuous retaining ring at every level',async()=>{
  const room=await model('rooms/'+id),{levels}=await baked('rooms/'+id)
  const {radius,offset,depth,height}=deckWindows[id]!,deck=-(height??modules[id].radius)
  const samples=[0,.105,radius-.003,radius+.003,.252,.307,.351]
  if(id==='nauka')samples.push(radius-.0005,radius+.001,.382,.421,.459,.483,.502,.572,.621)
  if(id==='destiny')samples.push(.248,radius-.0004,radius+.0005,.27,.281,.321)
  assert.equal(radius,id==='destiny'?.254:.213)
  if(id==='zvezda')assert.ok(Math.abs(modules.zvezda.world(0,deck,offset).x+29.82)<.001)
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,depth+.36)
  ray.firstHitOnly=true
  for(const {tier,solids} of surfaces(room,levels,['metal','machined','spun','anodized','paint','soft','rubber','window'])){
    for(let i=0;i<48;i++){
      const a=(i+.23)*Math.PI/24
      for(const r of samples){
        ray.ray.origin.set(r*Math.cos(a),deck+.32,offset+r*Math.sin(a))
        const hit=ray.intersectObjects<Mesh>(solids,false)[0]
        const label:string='radius '+r+', angle '+a+', detail '+tier
        assert.ok(hit,label)
        assert.equal(!Array.isArray(hit.object.material)&&hit.object.material.name==='window',r<radius,label)
        if(r<radius)assert.ok(Math.abs(hit.point.y-(deck-depth))<.003,label)
      }
    }
  }
})

test('the two Kibo pressure stacks leave the light apertures clear and cover the wall openings at every level',async()=>{
  const path='rooms/kibo',room=await model(path),{levels}=await baked(path)
  const panes=windowsOf('kibo')
  assert.equal(panes.length,2)
  const ray=new Raycaster(new Vector3(),new Vector3(0,0,1),0,.7)
  ray.firstHitOnly=true
  for(const {tier,solids} of surfaces(room,levels,['metal','machined','spun','paint','soft','rubber','window'])){
    for(const {center,depth,height} of panes){
      assert.equal(height,.508)
      for(let i=0;i<64;i++){
        const angle=(i+.21)*Math.PI/32,x=Math.cos(angle),y=Math.sin(angle)
        for(const r of [0,.236,.2536,.2544,.257,.27,.284,.317,.35,.367,.37,.38,.405]){
          ray.ray.origin.set(center.x+x*r,center.y+y*r,center.z-depth-.089)
          const hit=ray.intersectObjects<Mesh>(solids,false)[0]
          const where='Kibo '+center.x+', radius '+r+', detail '+tier
          assert.ok(hit,where)
          assert.equal(!Array.isArray(hit.object.material)&&hit.object.material.name==='window',r<height*.5,where)
          if(r<height*.5)assert.ok(Math.abs(center.z-hit.point.z)<.0004,where)
        }
      }
    }
  }
})

test('neither half of the Nauka sleeve opens at the exposed docking joint',async()=>{
  const room=await model('rooms/zvezda'),{levels}=await baked('rooms/zvezda')
  const host=modules.zvezda,door=host.openings.find(o=>o.destination===modules.nauka)!
  const center=host.local(door.center),axis=door.normal.clone().transformDirection(host.inverse)
  const ray=new Raycaster(new Vector3(),new Vector3(),0,.3),radial=new Vector3()
  ray.firstHitOnly=true
  for(const {tier,solids} of surfaces(room,levels,['machined','soft','metal','rubber'])){
    for(const side of [-1,1])for(let i=0;i<72;i++){
      const a=(i+.17)*Math.PI/36
      radial.set(Math.cos(a),0,Math.sin(a))
      ray.ray.direction.copy(radial).addScaledVector(axis,-side*.56).normalize()
      for(let j=0;j<17;j++){
        const d=door.connection.length/2+side*(.03+j*.0006)
        ray.ray.origin.copy(center).addScaledVector(axis,d).addScaledVector(radial,.497)
          .addScaledVector(ray.ray.direction,-.143)
        assert.ok(ray.intersectObjects(solids,false).length,'gap beside the docking joint at tier '+tier)
      }
    }
  }
})

test('the ARED load scales and the index bands on the lift bar survive every detail level',async()=>{
  const scene=await model('rooms/tranquility'),{levels}=await baked('rooms/tranquility')
  const room=modules.tranquility,offset=room.openings.find(h=>h.destination.id==='cupola')!.offset
  const overhead=(x:number,y:number,z:number)=>new Vector3(x,room.radius-z,offset+y)
  const across=new Vector3(1,0,0),eye=new Vector3(-.053,-.164,1.07),ray=new Raycaster()
  ray.firstHitOnly=true
  const finishes=['metal','paint','grip','rubber','machined','anodized','soft','polymer']
  for(const {tier,solids} of surfaces(scene,levels,finishes)){
    const probe=(from:Vector3,point:Vector3,finish:string)=>{
      ray.set(from,point.clone().sub(from).normalize())
      const [hit]=ray.intersectObjects(solids,false)
      assert.ok(hit?.object instanceof Mesh)
      assert.equal(hit.object.material.name,finish,`tier ${tier} at ${point.toArray()}`)
      return hit.point.distanceTo(point)
    }
    for(const side of [-1,1]){
      // Look down the full length of both scale strips past the cylinders.
      for(const y of [-.1,-.083,-.04,.036,.13,.1735]){
        const q=new Vector3(side*.068,y,.0016).applyAxisAngle(across,.526)
        assert.ok(probe(eye,overhead(q.x,.417+q.y,.68+q.z),'paint')<.001)
      }
      // Sample the narrow steel band and the wrap immediately to either side.
      for(const [x,finish] of [[.136,'machined'],[.191,'grip'],[.242,'grip'],[.248,'metal'],
        [.254,'grip'],[.288,'grip'],[.336,'grip'],[.451,'machined']] as const){
        const q=new Vector3(side*x,.18,.052).applyAxisAngle(across,.177)
        const center=overhead(q.x,-.386+q.y,.585+q.z)
        const radius=probe(center.clone().add(new Vector3(0,-.14,0)),center,finish)
        assert.ok(radius>.011&&radius<.019)
      }
    }
  }
})

test('T2 slats retain their pitch, lighting and clearance over a full stroke at every tier',async()=>{
  const room=await model('rooms/tranquility'),{levels}=await baked('rooms/tranquility')
  room.updateMatrixWorld()
  const belts:Mesh[]=[]
  room.traverse(o=>{if(o instanceof Mesh&&o.material.name==='tread')belts.push(o)})
  assert.equal(belts.length,1)
  const [belt]=belts,g=belt.geometry
  assert.ok(!levels.attach(g,1),'each slat must keep the same profile')
  const rest=g.getAttribute('_irradiance'),next=g.getAttribute('color_1')
  const bounds=new Box3().setFromObject(belt)
  const sweep=bounds.clone()
  sweep.max.y+=slatPitch
  assert.ok(bounds.min.y+slatPitch<-.649&&bounds.max.y>.649,'end plates cover the entire stroke')
  const drive=new TreadmillDrive()
  drive.mount(belt)
  drive.toggle()
  drive.advance(0)
  drive.advance(442)
  room.updateMatrixWorld()
  const delta=new Box3().setFromObject(belt).min.y-bounds.min.y
  assert.ok(Math.abs(delta-drive.offset)<1e-6)
  const lit=g.getAttribute('_irradiance')
  let changed=0
  for(let i=0;i<rest.count;i++){
    const a=rest.getX(i),b=next.getX(i)
    if(a!==b)changed++
    assert.ok(Math.abs(lit.getX(i)-a-(b-a)*delta/slatPitch)<.51/255)
  }
  assert.ok(changed>rest.count*.4)
  for(const {tier,solids} of surfaces(room,levels,['metal','machined','rubber','paint','soft','polymer'])){
    for(const mesh of solids){
      const inverse=mesh.matrixWorld.clone().invert()
      const tree=mesh.geometry.boundsTree
      assert.ok(tree instanceof MeshBVH)
      assert.ok(!tree.intersectsBox(sweep,inverse),
        'T2 contact with '+mesh.name+' at tier '+tier)
    }
  }
})

test('all six Prichal port flanges overlap the spherical liner at every reduction',async()=>{
  const room=await model('rooms/prichal'),{levels}=await baked('rooms/prichal')
  const ray=new Raycaster(new Vector3(),new Vector3(),.25,1.45)
  ray.firstHitOnly=true
  for(const {tier,solids} of surfaces(room,levels,['metal','machined','paint','rubber','anodized'])){
    // From the centre the outer shoulder masks the seam. Approach
    // each port and look out across the lip at a grazing angle.
    for(let axis=0;axis<3;axis++)for(const sign of [-1,1])for(let i=0;i<42;i++){
      ray.ray.origin.set(0,0,0).setComponent(axis,sign*.75)
      const a=(i+.36)*Math.PI/21
      for(let j=0;j<14;j++){
        const r=.609+j*.002
        ray.ray.direction.setComponent(axis,sign*(1.12-.75))
          .setComponent((axis+1)%3,r*Math.cos(a))
          .setComponent((axis+2)%3,r*Math.sin(a)).normalize()
        assert.ok(ray.intersectObjects(solids,false).length,'open port rim '+axis+'/'+sign+', detail '+tier)
      }
    }
  }
})

test('Prichal’s sleeve closes against the metal rim and the cargo leaves the Nauka approach clear',async()=>{
  const room=await model('rooms/prichal'),{levels}=await baked('rooms/prichal')
  const ray=new Raycaster()
  ray.firstHitOnly=true
  for(const {tier,solids} of surfaces(room,levels,['rubber','paint','metal','machined','soft','polymer'])){
    // A narrow crack here exposes the pressure plate behind the sleeve.
    // The cloth and rolled lip use separate meshes and reduction budgets.
    ray.ray.direction.set(-1,0,0)
    ray.far=1.105
    for(let i=0;i<96;i++){
      const a=(i+.21)*Math.PI/48
      for(let j=0;j<=40;j++){
        const r=.286+j*.00075
        ray.ray.origin.set(0,r*Math.cos(a),r*Math.sin(a))
        assert.ok(ray.intersectObjects(solids,false).length,'open sleeve at '+i+', radius '+r+', tier '+tier)
      }
    }
    ray.ray.direction.set(0,-1,0)
    for(const x of [-.107,.107])for(const z of [-.607,-.311,0,.311,.607]){
      ray.ray.origin.set(x,0,z)
      const deck=ray.intersectObjects(solids,false)[0]
      assert.ok(deck&&Math.abs(deck.distance-.87)<.015,'missing deck at '+x+','+z+', tier '+tier)
    }
    ray.ray.direction.set(0,0,-1)
    ray.far=modules.prichal.length/2+.4
    for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
      if(i*i+j*j>25)continue
      ray.ray.origin.set(.05*i,.05*j,.4)
      assert.equal(ray.intersectObjects(solids,false).length,0,'blocked approach at '+i+','+j+', tier '+tier)
    }
  }
})

test('Prichal’s eight light sources follow the visible tubes at every reduction',async()=>{
  const room=await model('rooms/prichal'),{levels}=await baked('rooms/prichal')
  const lamps=room.children[0].userData.lamps as {at:number[];u:number[];v:number[]}[]
  assert.equal(lamps.length,8)
  const ray=new Raycaster(new Vector3(),new Vector3(),0,.105)
  ray.firstHitOnly=true
  for(const {tier,solids} of surfaces(room,levels,['lamp','paint','metal','polymer','rubber','soft'])){
    for(const {at,u,v} of lamps){
      const axis=new Vector3(...u),normal=axis.clone().cross(new Vector3(...v)).normalize()
      assert.ok(Math.abs(Math.hypot(...v)-.016)<.001)
      ray.ray.direction.copy(normal).negate()
      for(const t of [-.44,0,.44]){
        ray.ray.origin.fromArray(at).addScaledVector(axis,t).addScaledVector(normal,.09)
        const front=ray.intersectObjects(solids,false)[0]
        assert.ok(front&&front.object instanceof Mesh&&front.object.material.name==='lamp'&&Math.abs(front.distance-.09)<.007,
          'source outside its tube at '+at+', tier '+tier)
      }
    }
  }
})

test('BEAM’s flexible liner meets the rigid hatch plate through the folds',async()=>{
  const room=await model('rooms/beam'),{levels}=await baked('rooms/beam')
  const ray=new Raycaster(new Vector3(),new Vector3(),1.5,1.8)
  ray.firstHitOnly=true
  for(const {tier,solids} of surfaces(room,levels,['rubber','paint','metal','soft'])){
    for(let i=0;i<180;i++)for(let j=0;j<15;j++){
      const a=(i+.17)*Math.PI/90,r=.871+j*.001
      ray.ray.direction.set(r*Math.cos(a),r*Math.sin(a),-modules.beam.length/2).normalize()
      assert.ok(ray.intersectObjects(solids,false).length,'open skirt at '+i+', detail '+tier)
    }
  }
})

test('BEAM has a clear aisle to the net and eight exposed tank positions behind it',async()=>{
  const room=await model('rooms/beam'),{levels}=await baked('rooms/beam')
  const ray=new Raycaster(),axis=new Vector3(0,0,1)
  ray.firstHitOnly=true
  const finishes=['rubber','soft','paint','anodized','metal','polymer','netting']
  for(const {tier,solids} of surfaces(room,levels,finishes)){
    const hit=()=>ray.intersectObjects(solids,false)[0]
    for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
      ray.ray.origin.set(.08*i,.08*j,-1.52)
      ray.ray.direction.copy(axis)
      const face=hit()
      assert.ok(face&&face.point.z>1.11&&face.point.z<1.17,'obstruction before net at '+i+','+j+', tier '+tier)
    }
    const net=solids.find(o=>!Array.isArray(o.material)&&o.material.name==='netting')
    assert.ok(net?.geometry.hasAttribute('uv'),'missing woven surface')
    for(let q=0;q<4;q++){
      for(const s of [-1,1]){
        const a=Math.PI*(q/2-3/8)
        ray.ray.origin.set(-s*.117,.65,1.2).applyAxisAngle(axis,-a)
        const mark=hit()
        assert.ok(mark&&mark.point.z>1.47&&mark.object instanceof Mesh&&mark.object.material.name==='rubber',
          'missing tank position '+q+','+s+', tier '+tier)
        ray.ray.origin.set(0,0,s*.52)
        ray.ray.direction.set(1,0,0).applyAxisAngle(axis,q*Math.PI/2)
        const bag=hit()
        assert.ok(bag&&bag.distance>.5&&bag.distance<.72,'missing stowage at '+q+','+s+', tier '+tier)
        ray.ray.direction.copy(axis)
      }
    }
    // Probe the port duct from inside its bore. A split between two
    // turns of the helical skin would let the ray reach the aisle.
    for(let i=0;i<241;i++){
      ray.ray.origin.set(-.49,-.449,.61-i*.0057)
      ray.ray.direction.set(1,0,0).applyAxisAngle(axis,i*2.4)
      const wall=hit()
      assert.ok(wall&&wall.distance>.047&&wall.distance<.12,'open duct at '+i+', tier '+tier)
    }
  }
})

test('Rassvet keeps an open passage and both ends of each grip meet the recessed bulkheads',async()=>{
  const room=await model('rooms/rassvet'),{levels}=await baked('rooms/rassvet')
  const ray=new Raycaster()
  ray.firstHitOnly=true
  for(const {tier,solids} of surfaces(room,levels,['paint','metal','soft','rubber','polymer','machined'])){
    ray.ray.direction.set(0,0,1)
    for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
      if(i*i+j*j>25)continue
      ray.ray.origin.set(i*.06,j*.06,-2.54)
      const hit=ray.intersectObjects(solids,false)[0]
      assert.ok(hit&&hit.point.z>2&&hit.point.z<2.42,'obstructed aisle or missing lid '+[i,j,tier])
    }
    // Pass through the neck of each support, between the handle's
    // foot and the bulkhead. No hardware on the seal should be hit.
    for(const side of [-1,1])for(const t of [-1,1])for(const s of [-1,1]){
      ray.ray.direction.set(t,0,0)
      ray.ray.origin.set(t*.716,-.007+s*.1785,side*(modules.rassvet.length/2-.037))
      const hit=ray.intersectObjects(solids,false)[0]
      assert.ok(hit&&hit.distance<.02&&hit.object instanceof Mesh&&hit.object.material.name==='metal',
        'missing grip support '+[side,t,s,tier])
    }
  }
})

test('Kibo Logistics keeps a clear aisle to the cloth flag and two loaded bays on each wall',async()=>{
  const room=await model('rooms/logistics'),{levels}=await baked('rooms/logistics')
  const ray=new Raycaster(),axis=new Vector3(0,0,1)
  ray.firstHitOnly=true
  const finishes=['paint','metal','rubber','soft','anodized','spun','polymer']
  for(const {tier,solids} of surfaces(room,levels,finishes)){
    const hit=()=>ray.intersectObjects(solids,false)[0]
    ray.ray.direction.copy(axis)
    for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
      const x=i*.065,y=j*.065,r=Math.hypot(x,y)
      ray.ray.origin.set(x,y,-1.62)
      const flag=hit(),where='at '+[i,j]+', tier '+tier
      assert.ok(flag&&flag.point.z>1.49&&flag.point.z<1.59&&flag.object instanceof Mesh&&
        flag.object.material.name==='soft','obstructed aisle or torn flag '+where)
      if(r<.211||r>.255){
        const color=flag.object.geometry.attributes.color,a=flag.face!.a
        assert.equal(color.getX(a)>2*color.getY(a),r<.234,'flag disc '+where)
      }
    }
    // Rack longitudinal axes are parallel to the aisle. The two
    // exposed steel cylinders are in the far starboard bay.
    for(const [face,across] of [[-.36,-.24],[.34,.15],[-.41,.31],[.42,.39]].entries()){
      const angle=face*Math.PI/2
      ray.ray.direction.set(0,-1,0).applyAxisAngle(axis,angle)
      for(const [bay,y] of across.entries()){
        const tank=face===1&&bay===1
        for(const offset of tank?[-.23,.225]:[face===3&&!bay?.341:.18]){
          ray.ray.origin.set(y,0,(bay?1:-1)*.652+offset).applyAxisAngle(axis,angle)
          const item=hit(),where='on wall '+face+', bay '+bay+', tier '+tier
          assert.ok(item&&item.distance>.53&&item.distance<1,'missing load '+where)
          if(tank)assert.ok(item.object instanceof Mesh&&item.object.material.name==='spun','covered cylinder '+where)
        }
      }
    }
  }
})

test('each panel of the Kibo noren clears the padded cuff up to its top hem',async()=>{
  const room=await model('rooms/harmony'),{levels}=await baked('rooms/harmony')
  const node=modules.harmony,door=node.openings.find(p=>p.destination===modules.kibo)!
  const center=node.local(door.center)
  const ray=new Raycaster(new Vector3(),new Vector3(1,0,0),0,.4)
  ray.firstHitOnly=true
  for(const {tier,solids} of surfaces(room,levels,['print','metal','paint','soft','rubber'])){
    for(const panel of [-1,0,1])for(let i=-6;i<=6;i++)for(let j=0;j<=13;j++){
      const y=.49+j*.01,z=panel*.305+i*.02
      ray.ray.origin.copy(center).add(new Vector3(-.25,y,z))
      const hit=ray.intersectObjects(solids,false)[0]
      assert.ok(hit&&hit.object instanceof Mesh&&hit.object.material.name==='print'&&hit.distance<.24,
        'fold hidden at '+y+', '+z+', detail '+tier)
    }
  }
})

// Look all the way out to the edges of a print. A label can be clear
// in the middle of each facet and cut into a corner of the next one.
function printProbes(scene:Group,inRegion:(p:Vector3)=>boolean,inset:number){
  scene.updateMatrixWorld()
  const triangle=new Triangle(),center=new Vector3(),probes:{point:Vector3,inward:Vector3}[]=[]
  scene.traverse(o=>{
    if(!(o instanceof Mesh)||o.material.name!=='print')return
    const {index,attributes}=o.geometry
    for(let i=0;i<index.count;i+=3){
      triangle.setFromAttributeAndIndices(attributes.position,index.getX(i),index.getX(i+1),index.getX(i+2))
      const corners=[triangle.a,triangle.b,triangle.c]
      for(const v of corners)v.applyMatrix4(o.matrixWorld)
      if(!inRegion(triangle.getMidpoint(center)))continue
      const inward=triangle.getNormal(new Vector3()).negate()
      for(const v of corners)probes.push({point:v.clone().lerp(center,inset),inward})
    }
  })
  return probes
}

test('Bishop’s spun dome faces the cabin and stays closed at each reduction',async()=>{
  const room=await model('rooms/bishop'),{levels}=await baked('rooms/bishop')
  const ray=new Raycaster(new Vector3(),new Vector3(0,0,1),.21,.68)
  ray.firstHitOnly=true
  for(const {tier,solids} of surfaces(room,levels,['spun'])){
    for(let i=0;i<96;i++)for(const r of [.39,.463,.639,.727,.82,.89]){
      const a=(i+.29)*Math.PI/48
      ray.ray.origin.set(r*Math.cos(a),r*Math.sin(a),0)
      const hit=ray.intersectObjects(solids,false)[0]
      assert.ok(hit&&hit.face,'open bell at '+i+' / '+r+', detail '+tier)
      // Double-sided rendering hides reversed winding. The diffuse
      // solver needs the authored normals to point into the cabin too.
      const mesh=hit.object as Mesh
      const normal=new Vector3().fromBufferAttribute(mesh.geometry.attributes.normal,hit.face.a)
        .transformDirection(mesh.matrixWorld)
      assert.ok(normal.dot(hit.point)<-.25,'outward facing dome, detail '+tier)
    }
  }
})

test('Bishop’s track numbers, RD tags and plate markings clear the dome at each reduction',async()=>{
  const room=await model('rooms/bishop'),{levels}=await baked('rooms/bishop')
  const detail=await model('detail/bishop')
  const probes=printProbes(detail,p=>p.z>.59&&Math.hypot(p.x,p.y)<.38,.06)
  assert.ok(probes.length>=6*(8*4+2))
  const ray=new Raycaster(undefined,undefined,0,.0036)
  ray.firstHitOnly=true
  for(const {tier,solids} of surfaces(room,levels,['spun','anodized','metal'])){
    for(const {point,inward} of probes){
      ray.ray.origin.copy(point).addScaledVector(inward,-.001)
      ray.ray.direction.copy(inward)
      const hit=ray.intersectObjects(solids,false)[0]
      assert.ok(hit&&hit.distance>.00114,'marking at '+point.toArray()+', detail '+tier)
    }
  }
})

test('Bishop’s light comes from its rim fixture and its labels sit on the packed hardware',async()=>{
  const room=await model('rooms/bishop'),detail=await model('detail/bishop')
  const ink=[room,detail].flatMap(scene=>printProbes(scene,()=>true,.08))
  const solids:Mesh[]=[],lamps:Mesh[]=[]
  for(const scene of [room,detail])scene.traverse(o=>{
    if(!(o instanceof Mesh)||o.material.name==='print')return
    o.raycast=acceleratedRaycast
    o.geometry.boundsTree=new MeshBVH(o.geometry,{indirect:true})
    solids.push(o)
    if(o.material.name==='lamp')lamps.push(o)
  })
  const ray=new Raycaster(undefined,undefined,0,.004)
  ray.firstHitOnly=true
  assert.ok(ink.length>=700)
  for(const {point,inward} of ink){
    ray.ray.origin.copy(point).addScaledVector(inward,-.001)
    ray.ray.direction.copy(inward)
    const hit=ray.intersectObjects(solids,false)[0]
    assert.ok(hit&&hit.distance>.0011,'unseated label at '+point.toArray())
  }
  const lights=room.children[0].userData.lamps
  assert.equal(lights.length,1)
  const source=lights[0],u=new Vector3().fromArray(source.u),v=new Vector3().fromArray(source.v)
  ray.ray.direction.crossVectors(v,u).normalize()
  for(const x of [-.93,0,.93])for(const y of [-.93,0,.93]){
    ray.ray.origin.fromArray(source.at).addScaledVector(u,x).addScaledVector(v,y)
    assert.ok(ray.intersectObjects(lamps,false).length,'emitting point clear of diffuser')
  }
})

test('the curved labels on the Zvezda galley bottles and nitrogen tank clear the metal and plastic',async()=>{
  const room=await model('rooms/zvezda'),{levels}=await baked('rooms/zvezda')
  const bottles=printProbes(room,({x,y,z})=>x>1.21&&x<1.274&&y>-.406&&y<-.344&&z>2.02&&z<2.26,.06)
  const tank=printProbes(room,({x,y,z})=>x>1.04&&x<1.06&&Math.abs(y+.62)<.03&&Math.abs(z-.541)<.044,.06)
  assert.ok(bottles.length>=150&&tank.length>=18)
  const ray=new Raycaster(undefined,undefined,0,.003)
  ray.firstHitOnly=true
  for(const {tier,solids} of surfaces(room,levels,['polymer','metal','paint','rubber'])){
    for(const {point,inward} of [...bottles,...tank]){
      ray.ray.direction.copy(inward)
      ray.ray.origin.copy(point).addScaledVector(inward,-.0005)
      const hit=ray.intersectObjects(solids,false)[0]
      assert.ok(hit&&hit.distance>.00075&&hit.distance<.0015,'paper clearance at '+point.toArray()+', detail '+tier)
    }
  }
})

// The letters are outlined ink. Giving them solid faces in the light
// solve smears their shadows across the vertex-lit pressure plug.
test('Poisk door stencils stay on the blue face as non-casting ink',async()=>{
  const room=await model('rooms/poisk'),{levels}=await baked('rooms/poisk')
  const ink=printProbes(room,({x,y,z})=>Math.abs(Math.abs(x)-poiskGlass.seat+.052)<.002&&
    Math.abs(z-poiskHatchZ)<.1&&y>.28&&y<.39,.6)
  for(const side of [-1,1])for(const row of [.30,.36]){
    assert.ok(ink.filter(({point})=>point.x*side>0&&Math.abs(point.y-row)<.03).length>60)
  }
  const ray=new Raycaster(undefined,undefined,0,.002)
  ray.firstHitOnly=true
  for(const {tier,solids} of surfaces(room,levels,['paint','metal'])){
    for(const {point,inward} of ink){
      ray.set(point,inward)
      const hit=ray.intersectObjects(solids,false)[0]
      assert.ok(hit&&hit.distance>.0002&&hit.distance<.0008,'stencil clearance at tier '+tier)
    }
  }
})

test('the fabric meets both Poisk frames all the way around the bore',async()=>{
  const room=await model('rooms/poisk'),{levels}=await baked('rooms/poisk')
  const ray=new Raycaster(undefined,undefined,.5,1.15)
  ray.firstHitOnly=true
  for(const {tier,solids} of surfaces(room,levels,['soft','paint'])){
    for(const side of [-1,1])for(let i=0;i<144;i++){
      const a=(i+.29)*Math.PI/72
      ray.ray.direction.set(side,0,0)
      for(let j=0;j<38;j++){
        const r=.538+.005*j
        ray.ray.origin.set(0,r*Math.sin(a),poiskHatchZ+r*Math.cos(a))
        assert.ok(ray.intersectObjects(solids,false).length,
          'gap in Poisk lining at '+[side,i,r,tier])
      }
    }
  }
})

// The oxygen dials on opposite walls of Poisk have their scales in
// detail and their enamel, deep bezels and hands in the main room.
// A single chord across a reduced bezel used to hide the graduations.
test('the suit interface dial scales stay clear of the bezels at every reduction',async()=>{
  const room=await model('rooms/poisk'),detail=await model('detail/poisk')
  const {levels}=await baked('rooms/poisk')
  // First pressure gauge on each BSS panel, facing the cabin axis.
  const probes=printProbes(detail,({x,y,z})=>Math.abs(Math.abs(x)-.904)<.002&&Math.hypot(y-.257,z-(x<0?1.09:.69))<.036,.6)
  for(const s of [-1,1])assert.ok(probes.filter(p=>s*p.point.x>0).length>=90)
  const ray=new Raycaster(undefined,undefined,0,.002)
  for(const {tier,solids} of surfaces(room,levels,['metal','paint'])){
    for(const {point} of probes){
      ray.ray.direction.set(Math.sign(point.x),0,0)
      ray.ray.origin.copy(point).addScaledVector(ray.ray.direction,-.0004)
      const face=ray.intersectObjects(solids,false)[0]
      assert.ok(face&&face.distance>.0006&&face.distance<.0018,'scale clearance at tier '+tier)
    }
  }
})

test('a reduction draws only vertices of its own section',async()=>{
  const scene=await model('rooms/unity')
  const {levels}=await baked('rooms/unity')
  let checked=0
  for(const mesh of sectioned(scene)){
    const g=mesh.geometry,parts:number[]=g.userData.sections
    const found=levels.attach(g,parts.length/7)
    if(!found)continue
    let start=0
    found.sections.forEach((options,i)=>{
      const own=new Set<number>()
      for(let k=start;k<start+parts[7*i];k++)own.add(g.index!.getX(k))
      start+=parts[7*i]
      options.forEach((level,tier)=>{
        for(let k=level.start;k<level.start+level.count;k++)assert.ok(own.has(found.tiers[tier].getX(k)))
        checked++
      })
    })
  }
  assert.ok(checked>200)
})

test('a file from another build, a cut one and a missing one all leave the room whole',async()=>{
  const scene=await model('rooms/unity')
  const other=(await baked('rooms/quest')).levels
  const mesh=sectioned(scene)[0]
  assert.equal(other.attach(mesh.geometry,mesh.geometry.userData.sections.length/7),undefined)
  const packed=inflateSync(await readFile(new URL('rooms/unity.levels.bin',root)))
  const whole=packed.buffer.slice(packed.byteOffset,packed.byteOffset+packed.byteLength)
  assert.equal(new CabinLevels().read(whole.slice(0,whole.byteLength-9)),false)
  assert.equal(new CabinLevels().read(new ArrayBuffer(2)),false)
  assert.equal(new CabinLevels().read(new TextEncoder().encode('<!doctype html><html></html>').buffer),false)
  assert.equal(new CabinLevels().attach(mesh.geometry,1),undefined)
  // The right file with the wrong number of sections is refused as well.
  const right=(await baked('rooms/unity')).levels
  assert.equal(right.attach(mesh.geometry,1),undefined)
})

test('distant sections draw their reductions, near ones every triangle, and all passes of a frame agree',async()=>{
  const scene=await model('rooms/unity')
  const {levels}=await baked('rooms/unity')
  const room=scene.children.find(o=>o.userData.id)! as Group
  scene.updateMatrixWorld(true)
  const hosts=sectioned(scene).sort((a,b)=>b.geometry.index!.count-a.geometry.index!.count)
  cabinSections(room,undefined,levels)
  scene.updateMatrixWorld(true)
  const host=hosts[0],full=host.geometry.index!.count
  const draws=host.children.filter(o=>o instanceof Mesh&&Array.isArray(o.material)) as Mesh[]
  assert.ok(draws.length>=3,'the full list and at least two reductions')
  for(const draw of draws)assert.equal(draw.geometry.attributes,host.geometry.attributes)
  const everything=new Frustum().setFromProjectionMatrix(new Matrix4().makeOrthographic(-50,50,50,-50,-50,50))
  const drawn=()=>{
    const seen=draws.map(draw=>draw.intersectsFrustum(everything)?draw.geometry.groups.slice():[])
    return {groups:seen,indices:seen.map(list=>list.reduce((n,g)=>n+g.count,0))}
  }
  // Nothing chosen yet, as in a test or a view from outside.
  let frame=drawn()
  assert.deepEqual(frame.indices.slice(1).filter(Boolean),[])
  assert.equal(frame.indices[0],full)
  // From thirty metres every section is at its coarsest.
  const centre=new Vector3()
  host.geometry.boundingBox!.getCenter(centre).applyMatrix4(host.matrixWorld)
  const pixel=.6*2/(1178*1.73)
  sectionDetail(centre.clone().add(new Vector3(0,0,30)),pixel)
  frame=drawn()
  const far=frame.indices.reduce((a,b)=>a+b,0)
  assert.ok(far<.5*full,far+' of '+full)
  assert.ok(frame.indices[0]<.2*full)
  // A depth pass, a shadow and the colour pass of one frame see the same lists.
  const again=drawn()
  again.groups.forEach((list,i)=>{
    assert.equal(list.length,frame.groups[i].length)
    list.forEach((group,k)=>assert.equal(group,frame.groups[i][k]))
  })
  // Inside the room the near sections are whole and the far ones are not.
  sectionDetail(centre,pixel)
  frame=drawn()
  const inside=frame.indices.reduce((a,b)=>a+b,0)
  assert.ok(frame.indices[0]>.25*full,'near sections in full')
  assert.ok(inside>far&&inside<=full)
  // Keep the eye and resolution fixed across frames. A moved parent
  // must still invalidate the world boxes and the choice of reductions.
  sectionDetail(centre.clone(),pixel)
  assert.deepEqual(drawn().indices,frame.indices)
  scene.position.z+=30
  scene.updateMatrixWorld(true)
  sectionDetail(centre,pixel)
  assert.equal(drawn().indices.reduce((a,b)=>a+b,0),far)
  scene.position.z-=30
  scene.updateMatrixWorld(true)
  sectionDetail(centre,pixel)
  assert.deepEqual(drawn().indices,frame.indices)
  // An eye pressed against the wall, or a very fine picture, leaves nothing reduced.
  sectionDetail(centre,pixel*.001)
  frame=drawn()
  assert.equal(frame.indices[0],full)
  assert.deepEqual(frame.indices.slice(1).filter(Boolean),[])
  // Without an eye the room is whole again.
  sectionDetail(centre.clone().add(new Vector3(0,0,30)),pixel)
  assert.ok(drawn().indices[0]<.2*full)
  sectionDetail()
  assert.equal(drawn().indices[0],full)
})

test('every section is drawn exactly once whatever the mixture of reductions',async()=>{
  const scene=await model('rooms/unity')
  const {levels}=await baked('rooms/unity')
  const room=scene.children.find(o=>o.userData.id)! as Group
  scene.updateMatrixWorld(true)
  const host=sectioned(scene).sort((a,b)=>b.geometry.index!.count-a.geometry.index!.count)[0]
  const parts:number[]=host.geometry.userData.sections
  const found=levels.attach(host.geometry,parts.length/7)!
  cabinSections(room,undefined,levels)
  const draws=host.children.filter(o=>o instanceof Mesh&&Array.isArray(o.material)) as Mesh[]
  const camera=new PerspectiveCamera(70,1.5,.05,60)
  const pixel=.75*2/(900*camera.projectionMatrix.elements[5])
  const frustum=new Frustum()
  let mixed=0
  for(const [x,y,z,tx,ty,tz] of [[0,0,0,1,0,0],[0,0,0,-1,0,0],[.6,.2,-.4,0,0,1],[0,.3,1.5,0,0,-1],[1.2,-.5,0,-1,0,0],[-1.4,0,0,1,.1,.2],[0,0,-1.6,.1,0,1]]){
    camera.position.copy(host.geometry.boundingBox!.getCenter(new Vector3()).applyMatrix4(host.matrixWorld)).add(new Vector3(x,y,z))
    camera.lookAt(camera.position.clone().add(new Vector3(tx,ty,tz)))
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    sectionDetail(camera.position,pixel)
    // How often each section is covered, by its full range or by one of its reductions.
    const covered=new Uint8Array(parts.length/7)
    draws.forEach((draw,d)=>{
      if(!draw.intersectsFrustum(frustum))return
      for(const group of draw.geometry.groups){
        let start=0
        for(let i=0;i<covered.length;i++){
          const span=d===0?{start,count:parts[7*i]}:found.sections[i][d-1]
          start+=parts[7*i]
          if(!span)continue
          const overlap=Math.min(span.start+span.count,group.start+group.count)-Math.max(span.start,group.start)
          if(overlap<=0)continue
          assert.equal(overlap,span.count,'a section is drawn whole or not at all')
          covered[i]++
        }
      }
    })
    assert.ok(covered.every(n=>n<=1),'no section is drawn twice')
    if(draws.filter(draw=>draw.geometry.groups.length).length>1)mixed++
  }
  assert.ok(mixed>=3,'views that mix lists: '+mixed)
  sectionDetail()
})

test('an instrument feed copies the room, not the draw lists made for the visitor',async()=>{
  const scene=await model('rooms/unity')
  const {levels}=await baked('rooms/unity')
  const room=scene.children.find(o=>o.userData.id)! as Group
  cabinSections(room,undefined,levels)
  const lists=(o:Group)=>{let n=0;o.traverse(part=>{if(part instanceof Mesh&&Array.isArray(part.material))n++});return n}
  assert.ok(lists(room)>10)
  assert.equal(lists(instrumentCopy(room) as Group),0)
})

test('a moving payload uses its baked reductions while contact and instrument cameras keep the source',async()=>{
  const scene=await model('rooms/kibo')
  const {levels}=await baked('rooms/kibo')
  const candidates:Mesh[]=[]
  scene.traverse(o=>{
    if(o instanceof Mesh&&o.geometry.index&&!o.geometry.userData.sections&&levels.attach(o.geometry,1))candidates.push(o)
  })
  const host=candidates.sort((a,b)=>b.geometry.index!.count-a.geometry.index!.count)[0]
  assert.ok(host)
  const index=host.geometry.index!
  const full=index.count,position=host.geometry.boundingBox!.getCenter(new Vector3())
  const frustum=new Frustum(),blocked=new Frustum()
  frustum.planes.forEach(plane=>plane.constant=1e6)
  blocked.planes[0].constant=-1e6
  let closed=false
  cabinSections(scene,f=>closed?blocked:f,levels)
  scene.updateMatrixWorld()
  const draw=host.children.find(o=>o instanceof Mesh&&Array.isArray(o.material))
  assert.ok(draw instanceof Mesh)
  assert.equal(draw.geometry.attributes,host.geometry.attributes)
  const both=()=>{
    const whole=host.intersectsFrustum(frustum)
    const reduced=draw.intersectsFrustum(frustum)
    assert.ok(!(whole&&reduced))
    return whole?full:reduced?draw.geometry.groups[0].count:0
  }
  const inside=position.applyMatrix4(host.matrixWorld)
  sectionDetail(inside,.001)
  assert.equal(both(),full)
  sectionDetail(inside.clone().addScalar(25),.001)
  const far=both()
  assert.ok(far>0&&far<full)
  const group=draw.geometry.groups[0]
  closed=true
  assert.equal(both(),0)
  closed=false
  assert.equal(both(),far)
  assert.equal(draw.geometry.groups[0],group)
  assert.equal(host.geometry.index,index)
  // A moving fitting must still update while the visitor is stationary.
  scene.position.addScalar(25)
  scene.updateMatrixWorld(true)
  sectionDetail(inside.clone().addScalar(25),.001)
  assert.equal(both(),full)
  scene.position.addScalar(-25)
  scene.updateMatrixWorld(true)
  sectionDetail(inside.clone().addScalar(25),.001)
  assert.equal(both(),far)
  const copy=instrumentCopy(host) as Mesh
  assert.equal(copy.geometry.index,index)
  assert.equal(copy.children.length,0)
  sectionDetail()
  assert.equal(both(),full)
})

test('a pan alone cannot promote a short run to the tier of a neighbour entering view',async()=>{
  const scene=await model('rooms/unity')
  const {levels}=await baked('rooms/unity')
  const host=sectioned(scene).sort((a,b)=>b.geometry.index!.count-a.geometry.index!.count)[0]
  const parts:number[]=host.geometry.userData.sections
  const bakedLevels=levels.attach(host.geometry,parts.length/7)!
  cabinSections(scene,undefined,levels)
  scene.updateMatrixWorld()
  const draws=host.children.filter(o=>o instanceof Mesh&&Array.isArray(o.material)) as Mesh[]
  const eye=host.geometry.boundingBox!.getCenter(new Vector3()).applyMatrix4(host.matrixWorld)
  sectionDetail(eye,.0013)
  function render(parity:number){
    const tiers=Array(parts.length/7).fill(-1)
    let k=0
    const lens={intersectsBox:()=>parity<0||k++%2===parity} as unknown as Frustum
    for(const [d,draw] of draws.entries()){
      if(!draw.intersectsFrustum(lens))continue
      let first=0
      for(let i=0;i<tiers.length;i++){
        const span=d===0?{start:first,count:parts[7*i]}:bakedLevels.sections[i][d-1]
        first+=parts[7*i]
        if(span&&draw.geometry.groups.some(group=>span.start>=group.start&&span.start<group.start+group.count))
          tiers[i]=d
      }
    }
    return tiers
  }
  const all=render(-1)
  assert.ok(new Set(all).size>1)
  for(const parity of [0,1]){
    sectionDetail(eye.clone(),.0013)
    const some=render(parity)
    all.forEach((tier,k)=>{if(k%2===parity)assert.equal(some[k],tier,'changed section '+k)})
  }
  sectionDetail()
})
