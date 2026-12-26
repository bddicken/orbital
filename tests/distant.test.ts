import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,Raycaster,Vector3,type Group} from 'three'
import {acceleratedRaycast,MeshBVH} from 'three-mesh-bvh'
import {modules,tunnelOwner,type Room} from '../src/station/layout'
import {cabinAssets} from './cabin-assets'

const files=cabinAssets(new URL('../public/interior/',import.meta.url))

// Check the actual compressed mesh that fills a hatch during streaming.
function surfaces(shells:Group,room:Room,material?:string){
  const node=shells.children.find(o=>o.userData.id===room.id)!
  node.applyMatrix4(room.transform)
  node.updateMatrixWorld()
  const pieces:Mesh[]=[]
  node.traverse(o=>{
    if(!(o instanceof Mesh)||material&&o.material.name!==material)return
    o.raycast=acceleratedRaycast
    o.geometry.boundsTree=new MeshBVH(o.geometry,{indirect:true})
    pieces.push(o)
  })
  return pieces
}

test('the distant mesh keeps all three panels of the folded Kibo sign and both Unity handrails',async()=>{
  const shells=await files.distant()
  const ray=new Raycaster(new Vector3(),new Vector3(),0,.32)
  ray.firstHitOnly=true
  const room=modules.harmony,door=room.openings.find(p=>p.destination===modules.kibo)!
  const side=new Vector3().crossVectors(room.up,door.normal)
  const signs=surfaces(shells,room,'print')
  ray.ray.direction.copy(door.normal)
  for(const x of [-.3,0,.3])for(const y of [.513,.563,.612]){
    ray.ray.origin.copy(door.center).addScaledVector(door.normal,-.16).addScaledVector(side,x).addScaledVector(room.up,y)
    assert.ok(ray.intersectObjects(signs,false).length,'missing folded panel at '+x+', '+y)
  }
  const {unity}=modules
  const {connection}=unity.openings.find(p=>p.destination===modules.destiny)!
  const center=connection.a.clone().lerp(connection.b,.5)
  const hardware=surfaces(shells,unity)
  ray.near=.45
  ray.far=.549
  for(const direction of [-1,1])for(const y of [-.13,0,.13]){
    ray.ray.direction.copy(unity.across).multiplyScalar(direction)
    ray.ray.origin.copy(center).addScaledVector(unity.up,y)
    assert.ok(ray.intersectObjects(hardware,false).length,'missing rail on side '+direction)
  }
})

test('the five round tunnel sleeves have a continuous lining before the neighbouring room arrives',async()=>{
  const shells=await files.distant()
  const ray=new Raycaster(new Vector3(),new Vector3(),.38,.55)
  ray.firstHitOnly=true
  let count=0
  for(const room of [modules.zarya,modules.zvezda,modules.nauka]){
    const walls=surfaces(shells,room)
    for(const {connection} of room.openings){
      if(tunnelOwner(connection)!==room)continue
      const {a,b,direction,to}=connection
      const u=new Vector3().crossVectors(direction,Math.abs(direction.y)<.9?room.up:room.across).normalize()
      const v=new Vector3().crossVectors(direction,u)
      count++
      for(let i=0;i<47;i++){
        const angle=(i+.21)*Math.PI*2/47
        ray.ray.direction.copy(u).multiplyScalar(Math.cos(angle)).addScaledVector(v,Math.sin(angle))
        for(let j=1;j<40;j++){
          ray.ray.origin.copy(a).lerp(b,j/40)
          if(!ray.intersectObjects(walls,false).length)assert.fail(room.id+' to '+to.id+' at '+i+', '+j)
        }
      }
    }
  }
  assert.equal(count,5)
})
