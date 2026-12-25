import assert from 'node:assert/strict'
import {Group,InstancedMesh,Matrix4,Vector3} from 'three'
import {Hull} from '../src/flight/collision'
import {questOrigin} from '../src/station/quest'
import {ShieldHardware} from '../src/station/shield-hardware'

export function checkCrewLock(cover:Group,hull:Hull){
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
  assert.equal(seats.size,259)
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

  const moving=hull.surfaces.filter(s=>s.mesh.parent?.userData.part==='Thermal cover')
  const fixed=hull.surfaces.filter(s=>s.mesh.userData.worksite==='Quest exit rail'||shell.surfaces.includes(s))
  assert.ok(moving.length&&fixed.length>shell.surfaces.length)
  // Clear the fixed knuckles and the surrounding rail during the swing,
  // not just the pilot's eye along the route through the open hatch.
  for(let i=24;i>=0;i--){
    cover.rotation.x=-1.918*i/24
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
}
