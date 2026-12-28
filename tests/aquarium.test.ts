import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Frustum,Group,Matrix4,Vector3} from 'three'
import {Shoal} from '../src/station/aquarium/shoal'
import {sensor,Tank} from '../src/station/aquarium/tank'

test('the two medaka schools keep pace at instrument cadence and at 20, 60 and 144 Hz',()=>{
  for(const seed of [29843,32098]){
    const runs=[20,60,144,1/.6].map(rate=>{
      const s=new Shoal(seed)
      for(let j=0;j<rate*15;j++)s.tick(1/rate)
      return s.fish.map(f=>[...f.position.toArray(),...f.forward.toArray(),f.phase])
    })
    assert.deepEqual(runs[0],runs[1])
    assert.deepEqual(runs[0],runs[2])
    assert.deepEqual(runs[0],runs[3])
  }
})

test('medaka swim the length of each sealed cell with room for heads, tails and neighbours',()=>{
  const p=new Vector3(),q=new Vector3()
  const sections=[[-.27,.051],[-.12,.078],[.032,.105],[.18,.114],[.33,.077],[.422,.042]]
  for(const seed of [29843,32098]){
    const s=new Shoal(seed)
    const lo=s.fish.map(()=>Infinity),hi=lo.map(()=>-Infinity)
    let nearest=Infinity
    for(let step=0;step<6500;step++){
      s.tick(.01)
      for(const [i,f] of s.fish.entries()){
        assert.ok(Math.abs(f.forward.length()-1)<1e-6)
        // Include the tail at maximum deflection, the end collar,
        // the overhead tray, the lower seats and the rear fittings.
        const margin=f.length*.622
        assert.ok(Math.abs(f.position.x)+margin<73.28)
        assert.ok(f.position.y+margin<29.29&&f.position.y-margin> -33.2)
        assert.ok(f.position.z+margin<35&&f.position.z-margin> -29.65)
        lo[i]=Math.min(lo[i],f.position.x)
        hi[i]=Math.max(hi[i],f.position.x)
        for(let j=i+1;j<s.fish.length;j++){
          const b=s.fish[j]
          if(f.position.distanceToSquared(b.position)>900)continue
          for(const [along,r] of sections){
            p.copy(f.position).addScaledVector(f.forward,along*f.length)
            for(const [alongB,rb] of sections){
              q.copy(b.position).addScaledVector(b.forward,alongB*b.length)
              nearest=Math.min(nearest,p.distanceTo(q)-r*f.length-rb*b.length)
            }
          }
        }
      }
    }
    assert.ok(nearest>0&&nearest<12)
    assert.ok(hi.every((x,i)=>x-lo[i]>55))
  }
})

test('the actual swimming mesh, its scales in millimetres and the two camera frames agree',()=>{
  const room=new Group()
  room.rotation.set(-.19,1.77,.441)
  room.position.set(10.9,-4.86,-10)
  const matrix=new Matrix4()
  for(const i of [0,1]){
    const tank=new Tank(room,{at:[.5+i*.141,.3,-.1],normal:[i?1:-1,0,0],up:[0,1,0]},i)
    const camera=tank.aim()
    const world=(x:number,y=0)=>new Vector3(x,y,0).applyMatrix4(tank.root.matrixWorld)
    assert.ok(world(0).project(camera).setZ(0).length()<1e-6)
    assert.equal(camera.aspect,4/3)
    assert.equal(sensor.width/sensor.height,camera.aspect)
    assert.ok(Math.abs(camera.position.distanceTo(world(0))-.108)<1e-6)
    const across=world(10).project(camera).x*sensor.width*.5
    const up=world(0,10).project(camera).y*sensor.height*.5
    assert.ok(Math.abs(across-sensor.scale)<.01&&Math.abs(up-across)<.01)
    for(let t=0;t<200;t++){
      tank.school.tick(1/30)
      for(const [id,fish] of tank.school.group.fish.entries()){
        tank.school.mesh.getMatrixAt(id,matrix)
        const center=new Vector3().setFromMatrixPosition(matrix)
        assert.ok(center.distanceTo(fish.position)<1e-5)
        const axis=new Vector3(1,0,0).transformDirection(matrix)
        assert.ok(axis.distanceTo(fish.forward)<1e-5)
        center.applyMatrix4(tank.root.matrixWorld).project(camera)
        assert.ok(center.z>0&&center.z<1&&Math.max(Math.abs(center.x),Math.abs(center.y))<1)
      }
    }
  }
})

test('the fixed cell bound keeps each moving school in the CCD and lets the cabin cull it',()=>{
  const room=new Group()
  room.position.set(10.9,-4.86,-10)
  room.rotation.set(-.19,1.77,.441)
  for(const i of [0,1]){
    const tank=new Tank(room,{at:[.5+i*.134,.3,-.1],normal:[i?1:-1,0,0],up:[0,1,0]},i)
    const camera=tank.aim(),mesh=tank.school.mesh
    const view=new Frustum(),clip=new Matrix4()
    const seesSchool=()=>{
      camera.updateMatrixWorld()
      return view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
        .intersectsObject(mesh)
    }
    room.updateMatrixWorld(true)
    assert.equal(mesh.frustumCulled,true)
    const bounds=mesh.boundingSphere!
    assert.ok(bounds&&bounds.radius<=90)
    for(let t=0;t<80;t++){
      tank.school.tick(.4)
      assert.equal(mesh.boundingSphere,bounds)
      assert.ok(seesSchool())
      for(const fish of tank.school.group.fish){
        assert.ok(bounds.center.distanceTo(fish.position)+fish.length*.63<=bounds.radius)
      }
    }
    camera.rotateY(Math.PI)
    assert.equal(seesSchool(),false)
    tank.aim()
    assert.ok(seesSchool())
  }
})
