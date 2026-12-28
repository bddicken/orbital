import assert from 'node:assert/strict'
import {DoubleSide,Mesh,Ray,Vector3} from 'three'
import {MeshBVH} from 'three-mesh-bvh'

// At low detail the ends of the retaining bands used to reduce to
// points. Probe both sides of each strip where it folds over the top.
export function checkJemStraps(solids:Mesh[]){
  const bodies=solids.find(m=>m.userData.worksite==='Kibo exchange units')!
  const sockets=solids.filter(m=>m.userData.worksite==='Kibo tool sockets')
  assert.equal(sockets.length,16)
  const tree=new MeshBVH(bodies.geometry,{indirect:true})
  const local=bodies.matrixWorld.clone().invert(),ray=new Ray()
  const element=bodies.geometry.attributes._element
  for(let i=0;i<sockets.length;i+=2){
    // Each pair locates the cover, including the transverse unit.
    const a=sockets[i].matrixWorld,b=sockets[i+1].matrixWorld
    const center=new Vector3().setFromMatrixPosition(a).lerp(new Vector3().setFromMatrixPosition(b),.5)
    const across=new Vector3(1,0,0).transformDirection(a)
    const along=new Vector3(0,1,0).transformDirection(a)
    for(const x of [-.088,.088])for(const y of [-.178,.178])for(const dx of [-.006,.006]){
      ray.origin.copy(center).addScaledVector(across,x+dx).addScaledVector(along,y)
      ray.origin.y=-5.47
      ray.direction.set(0,-1,0)
      const hit=tree.raycastFirst(ray.applyMatrix4(local),DoubleSide)
      assert.ok(hit?.face)
      assert.equal(element.getX(hit.face.a)-1,195,'narrowed strap on Kibo unit '+i/2)
    }
  }
}
