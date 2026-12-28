import assert from 'node:assert/strict'
import {Box3,Mesh,Vector3} from 'three'
import {connections} from './attachments'

// Check the trajectories after welding, quantization and reduction. A
// loose segment or two leads touching would change the component count.
export function checkLabHarness(mesh:Mesh,tiers?:number[][]){
  const {position,uv,_element}=mesh.geometry.attributes
  const points=Array.from({length:position.count},(_,j)=>{
    assert.equal(_element.getX(j),545)
    return new Vector3().fromBufferAttribute(position,j).applyMatrix4(mesh.matrixWorld)
  })
  const vertices=points.flatMap(p=>p.toArray())
  for(const draw of tiers??[Array.from(mesh.geometry.index!.array)]){
    const jackets=draw.filter(i=>Math.abs(uv.getX(i)-.779)<.001)
    assert.equal(jackets.length%3,0)
    const root=connections(vertices,jackets),leads=new Map<number,Box3>()
    for(const i of jackets){
      const k=root(i)
      if(!leads.has(k))leads.set(k,new Box3())
      leads.get(k)!.expandByPoint(points[i])
    }
    assert.equal(leads.size,4)
    for(const {min,max} of leads.values()){
      assert.ok(min.x<2.43&&max.x>5.961,'short cable between the end plugs and the raised shield')
    }
  }
  if(tiers){
    const full=tiers[0],part=connections(vertices,full)
    assert.ok(full.every(i=>part(i)===part(full[0])),'detached fitting on the rigid umbilical')
  }
}
