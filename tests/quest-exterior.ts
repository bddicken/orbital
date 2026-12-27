import assert from 'node:assert/strict'
import {Group,InstancedMesh,Matrix4,Mesh,Vector3,Vector4} from 'three'
import {Hull} from '../src/flight/collision'
import {PressureHatch,questOrigin,blanketTravel,hatchStops,hatchWeights} from '../src/station/quest'
import {modules} from '../src/station/layout'
import {ShieldHardware} from '../src/station/shield-hardware'
import {cabinAssets} from './cabin-assets'

export function checkHatchLight(meshes:Mesh[]){
  const weights=new Vector4(),p=new Vector3()
  assert.deepEqual(hatchWeights(weights,0,0).toArray(),[0,0,0,0])
  for(const [i,t] of hatchStops.entries()){
    hatchWeights(weights,Math.min(1,t),Math.max(0,t-1))
    assert.deepEqual(weights.toArray(),hatchStops.map((_,j)=>Number(i===j)))
  }
  for(let i=0;i<=200;i++){
    const t=i/100
    const blend=hatchWeights(weights,Math.min(1,t),Math.max(0,t-1)).toArray()
    assert.ok(blend.every(x=>x>=0&&x<=1))
    const sum=blend.reduce((s,x)=>s+x,0)
    assert.ok(t<hatchStops[0]?sum<=1:Math.abs(sum-1)<1e-6)
  }
  let throat=0,lining=0,top=0,opening=0,visible=0
  for(const mesh of meshes){
    const {position,_hatch:field}=mesh.geometry.attributes
    if(!field)continue
    const part=mesh.parent?.userData.part
    assert.ok(part==='Thermal cover'||part==='Crew lock')
    assert.ok(field.normalized&&field.itemSize===4&&field.count===position.count)
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld).sub(questOrigin)
      const value=field.getY(i)**2
      if(part==='Crew lock'){
        if(value>0){
          assert.ok(-p.y>.729&&Math.hypot(p.x,p.z)<.552)
          throat++
        }
      }else if(-p.y>1.07){
        assert.equal(field.getX(i)+field.getY(i)+field.getZ(i)+field.getW(i),0)
        top++
      }else if(Math.hypot(p.x,p.z)<.24){
        opening+=field.getX(i)**2
        lining+=value
        visible+=field.getW(i)**2
      }
    }
  }
  assert.ok(top>2000&&throat>1000)
  assert.ok(lining>30&&lining>3*opening&&lining>9*visible)
}

export async function checkCrewLock(cover:Group,hull:Hull){
  const shell=new Hull()
  shell.surfaces=hull.surfaces.filter(s=>s.mesh.parent?.userData.part==='Crew lock')
  const part=shell.surfaces[0].mesh.parent!
  const rows=part.userData.fittings as number[][]
  const seats=new Set<string>()
  const p=new Vector3(),n=new Vector3()
  for(const seat of rows){
    const [x,y,z,i,j,k,r]=seat.map(f=>f*.0001)
    p.set(x,y,z)
    n.set(i,j,k)
    const span=.102*r+.0001
    const hit=shell.contact(p.clone().addScaledVector(n,span),n.negate(),2*span,.000001)
    assert.ok(hit,'unsupported Quest socket at '+p.toArray())
    seats.add(seat.slice(0,3).join())
  }
  assert.equal(seats.size,271)
  // The socket list lives on a multi-material glTF group. Each socket
  // should be drawn once at most, including while switching detail.
  const root=new Group().add(part.clone())
  const hardware=new ShieldHardware()
  hardware.install(root)
  const batches=root.children.filter(m=>m instanceof InstancedMesh)
  assert.equal(batches.length,2)
  const matrix=new Matrix4()
  for(const height of [1.42,2.14,4.1,10]){
    hardware.update(p.copy(questOrigin).add(new Vector3(0,0,height)))
    const active=new Set<string>()
    for(const b of batches){
      for(let i=0;i<b.count;i++){
        b.getMatrixAt(i,matrix)
        const key=p.setFromMatrixPosition(matrix).toArray().map(v=>Math.round(v*10000)).join()
        assert.ok(seats.has(key)&&!active.has(key))
        active.add(key)
      }
    }
    if(height===1.42)assert.ok(active.size>200)
    if(height===10)assert.equal(active.size,0)
  }
  // Check the actual graspable spans against the finished barrel.
  // The old cap had a second solid extrusion directly under each grip.
  const structure=hull.surfaces.find(s=>s.mesh.parent?.userData.joint==='habitat')!
  const spans=structure.mesh.parent!.userData.spans as number[][]
  let radial=0,axial=0
  for(const mm of spans){
    const a=new Vector3().fromArray(mm).multiplyScalar(.001),b=new Vector3().fromArray(mm,3).multiplyScalar(.001)
    p.copy(a).lerp(b,.5).sub(questOrigin)
    const r=Math.hypot(p.x,p.y)
    if(Math.abs(p.z-1.235)<.002&&r<.5)radial++
    else if(p.z>0&&p.z<1&&r>.92&&r<1&&Math.abs(a.x-b.x)+Math.abs(a.y-b.y)<.002)axial++
    else continue
    for(const t of [.24,.5,.76])assert.ok(!shell.near(p.copy(a).lerp(b,t),.066),'blocked Quest rail '+mm)
  }
  assert.equal(radial,4)
  assert.equal(axial,7)

  const equipment=new Hull()
  equipment.surfaces=hull.surfaces.filter(s=>['Quest gas tanks','Quest equipment lock'].includes(s.mesh.userData.worksite))
  // Exercise the exported spans. Four of the holds are the handles
  // on the toolbox lids, six run up the slope between the shields.
  const counts={tanks:0,shields:0,toolboxes:0,neck:0}
  for(const mm of spans){
    const a=new Vector3().fromArray(mm).multiplyScalar(.001),b=new Vector3().fromArray(mm,3).multiplyScalar(.001)
    p.copy(a).lerp(b,.5)
    const x=p.x-questOrigin.x,y=p.y-questOrigin.y,r=Math.hypot(x,y)
    if(r>2.44&&r<3.6&&[2.903,3.36,4.415].some(z=>Math.abs(p.z-z)<.002))counts.tanks++
    else if(r>1.68&&r<1.73&&Math.abs(p.z-4.554)<.002)counts.shields++
    else if(Math.abs(x-1.452)<.002&&Math.abs(Math.abs(y)-.217)<.003&&p.z>5.5&&p.z<6.67)counts.toolboxes++
    else if(Math.abs(p.z-5.291)<.002&&Math.abs(r-.973)<.005)counts.neck++
    else continue
    for(const t of [.24,.5,.76]){
      p.copy(a).lerp(b,t)
      const skin=equipment.near(p,.096)
      assert.ok(skin&&p.distanceTo(skin)>.066,'missing backing or blocked Quest grip '+mm)
    }
  }
  assert.deepEqual(counts,{tanks:49,shields:6,toolboxes:4,neck:4})
  // The two pockets and the raised centre rib are part of the collision
  // surface. Their depth must survive welds and position quantization.
  for(let i=0;i<8;i++){
    const height=(offset:number)=>{
      const angle=(i+.5)*Math.PI/4+offset
      p.set(-4.446+1.68*Math.cos(angle),-4.85+1.68*Math.sin(angle),4.6)
      const hit=equipment.contact(p,n.set(0,0,-1),.14)
      assert.equal(hit?.element,1)
      return hit!.point.z
    }
    const h=height(0)
    for(const t of [-.18,.18])assert.ok(Math.abs(h-height(t)-.0125)<.0006)
  }

  const moving=hull.surfaces.filter(s=>s.mesh.parent?.userData.part==='Thermal cover')
  const fixed=hull.surfaces.filter(s=>s.mesh.userData.worksite==='Quest exit rail'||shell.surfaces.includes(s)||equipment.surfaces.includes(s))
  assert.ok(moving.length&&fixed.length>shell.surfaces.length)
  // Clear the fixed knuckles and the surrounding rail during the swing,
  // not just the pilot's eye along the route through the open hatch.
  for(let i=24;i>=0;i--){
    cover.rotation.x=-blanketTravel*i/24
    cover.updateMatrixWorld(true)
    hull.update()
    for(const a of moving)for(const b of fixed){
      if(!a.bounds.intersectsBox(b.bounds))continue
      matrix.multiplyMatrices(a.inverse,b.pose)
      assert.ok(!a.tree.bvhcast(b.tree,matrix,{
        intersectsTriangles:(x,y)=>x.intersectsTriangle(y,undefined,true),
      }),'Quest thermal cover interference at step '+i)
    }
  }
  // The pressure leaf and cams live in the interior file. Transform
  // them into station space to test the other half of the throat.
  const room=await cabinAssets(new URL('../public/interior/',import.meta.url)).room('crewlock')
  const hatch=new PressureHatch(),chamber=new Group().add(hatch.door)
  chamber.position.copy(modules.crewlock.center)
  chamber.quaternion.copy(modules.crewlock.rotation)
  for(const part of [...room.children])if(part.userData.hatch)hatch.mount(part,part.userData.hatch)
  const meshes:Mesh[]=[],door=new Hull()
  chamber.traverse(m=>{if(m instanceof Mesh)meshes.push(m)})
  assert.ok(hatch.back.children.length&&meshes.length)
  chamber.updateMatrixWorld(true)
  await door.prepare(meshes)
  const throat=[...shell.surfaces,...moving]
  function check(lever:number,pressure:number){
    hatch.set(lever,pressure)
    chamber.updateMatrixWorld(true)
    door.update()
    for(const a of door.surfaces)for(const b of throat){
      if(!a.bounds.intersectsBox(b.bounds))continue
      matrix.multiplyMatrices(a.inverse,b.pose)
      assert.ok(!a.tree.bvhcast(b.tree,matrix,{
        intersectsTriangles:(x,y)=>x.intersectsTriangle(y,undefined,true),
      }),'Quest '+a.mesh.name+' strikes '+b.mesh.name+' at lever '+lever+' and swing '+pressure)
    }
  }
  for(let i=0;i<=26;i++)check(i/26,0)
  for(let i=1;i<=64;i++)check(1,i/64)
}
