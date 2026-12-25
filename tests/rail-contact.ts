import assert from 'node:assert/strict'
import {InstancedMesh,Matrix4,Mesh,MeshStandardMaterial,Vector3,type Group} from 'three'
import {RailProfiles} from '../src/station/rail-profile'
import {quarter} from '../src/station/rail-section'

// Outside the hollow of the glove, allow 1 mm of pad compression at
// the web and lips of the real dog-bone section. Distances here are mm.
function crosses(y:number,z:number){
  if(y>19||z>10)return false
  let inside=false
  for(let i=1;i<quarter.length;i++){
    const [a,b]=quarter[i-1],[c,d]=quarter[i]
    const dy=c-a,dz=d-b
    if((b>z)!==(d>z)&&y<a+(z-b)*dy/dz)inside=!inside
    const t=Math.max(0,Math.min(1,((y-a)*dy+(z-b)*dz)/(dy*dy+dz*dz)))
    if((y-a-dy*t)**2+(z-b-dz*t)**2<1)return false
  }
  return inside
}

// Test only the indexed surface. The uncut sleeve is still in the
// position buffer but it is never drawn on the full-body suit.
export function railChecker(scene:Group){
  const profiles=new RailProfiles(),shaft=new MeshStandardMaterial()
  profiles.install(scene,shaft)
  const vertices=new WeakMap<Mesh,number[]>()
  const v=new Vector3(),local=new Matrix4()
  return (point:Vector3)=>{
    profiles.update(point)
    scene.updateMatrixWorld(true)
    let section:Matrix4|undefined
    scene.traverse(o=>{
      if(!(o instanceof InstancedMesh)||o.material!==shaft)return
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,local)
        local.premultiply(o.matrixWorld).invert()
        v.copy(point).applyMatrix4(local)
        if(Math.abs(v.x)<.5&&Math.hypot(v.y,v.z)<.001)section=local.clone()
      }
    })
    assert.ok(section,'missing handhold at '+point.toArray())
    const inverse=section
    return (hand:Group,seated:boolean,stride=1)=>{
      let nearest=Infinity
      hand.traverse(o=>{
        if(!(o instanceof Mesh)||!o.morphTargetInfluences)return
        local.multiplyMatrices(inverse,o.matrixWorld)
        let ids=vertices.get(o)
        if(!ids){
          ids=Array.from(new Set<number>(o.geometry.index!.array))
          vertices.set(o,ids)
        }
        for(let j=0;j<ids.length;j+=stride){
          o.getVertexPosition(ids[j],v).applyMatrix4(local)
          if(Math.abs(v.x)>.5)continue
          const y=Math.abs(v.y),z=Math.abs(v.z)
          if(crosses(1000*y,1000*z))
            assert.fail(o.material.name+' crossed handrail at '+v.toArray().join(', '))
          if(o.material.name==='glove-rubber')nearest=Math.min(nearest,y*y+z*z)
        }
      })
      if(seated)assert.ok(nearest<.023**2,'pads reach the bar')
    }
  }
}
