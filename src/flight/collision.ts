import {Box3,DoubleSide,Line3,Matrix3,Matrix4,Mesh,Ray,Triangle,Vector3,type BufferAttribute} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {GenerateMeshBVHWorker} from 'three-mesh-bvh/worker'
import {releaseBuffer} from '../buffers'

export const evaClearance=.345

export function flexible(mesh:Mesh){
  return !Array.isArray(mesh.material)&&(mesh.material.name.endsWith(' blanket')||mesh.material.name==='exterior-service')
}

const protectedSurfaces=new Set(['exterior-glazing','Hinge stabilizers','craft-cells','craft-fan','craft-wing','craft-visor'])
// A pick on a blanket, window or moving shutter can frame a visit.
// A safety hook needs a separate point on nearby fixed structure.
export function requiresSupport(mesh:Mesh){
  return flexible(mesh)||!!mesh.userData.poiskSide||!!mesh.userData.shutterCover||mesh.parent?.userData.part==='Thermal cover'||
    (!Array.isArray(mesh.material)&&protectedSurfaces.has(mesh.material.name))
}

export interface Contact {
  point:Vector3
  normal:Vector3
  element?:number
  mesh:Mesh
}
// Optional per-step record. Several triangles can push the pilot out
// at the same corner. Only the strongest normal impulse owns the hit.
export interface Impact {
  point:Vector3
  speed:number
  mesh?:Mesh
}
interface Surface {
  mesh:Mesh
  tree:MeshBVH
  inverse:Matrix4
  pose:Matrix4
  bounds:Box3
  scale:number
}
const p=new Vector3(), q=new Vector3(),normal=new Vector3()
const testBox=new Box3()
const ray=new Ray(),localRay=new Ray(),bounds=new Box3(),segment=new Line3(),intercept=new Vector3()
const toWorld=new Matrix3(),sweep=new Triangle()
const hit={point:new Vector3(),distance:0,faceIndex:-1}

// A single rack can contain 400,000 triangles. Hundreds of smaller
// drawers can cost as much again. Reuse the workers across overlapping
// visits and leave the original buffers attached for the renderer.
const treeOptions={indirect:true,targetLeafSize:14,verbose:false,setBoundingBox:false}
type Shape=Mesh['geometry']
const elements=(g:Shape)=>g.index?.count??g.attributes.position.count
let background=typeof Worker!=='undefined'

class CollisionWorker {
  private worker?:GenerateMeshBVHWorker
  private queued=Promise.resolve()
  build(shape:Shape,trees:Map<Shape,MeshBVH>){
    this.queued=this.queued.then(async()=>{
      if(!background)return
      try{
        this.worker??=new GenerateMeshBVHWorker()
        trees.set(shape,await this.worker.generate(shape,treeOptions))
      }catch{
        this.worker?.dispose()
        this.worker=undefined
        background=false
      }
    })
    return this.queued
  }
}
const builders=[new CollisionWorker(),new CollisionWorker()]
async function prepareTrees(meshes:Mesh[],trees:Map<Shape,MeshBVH>){
  const jobs=[...new Set(meshes.map(m=>m.geometry))].filter(g=>elements(g)>=1600)
  if(!jobs.length)return
  // Give the largest racks a head start. A second worker is only
  // useful for a large room on a device with spare cores.
  jobs.sort((a,b)=>elements(a)-elements(b))
  const count=navigator.hardwareConcurrency>=6&&elements(jobs[jobs.length-1])>=100000?2:1
  await Promise.all(builders.slice(0,count).map(async builder=>{
    while(jobs.length&&background)await builder.build(jobs.pop()!,trees)
  }))
}

export class Hull {
  surfaces:Surface[]=[]
  private flexibleParts:{surface:Surface;points:BufferAttribute;version:number}[]=[]
  private initialization?:Promise<void>
  release(){
    // Only the tree and its indirect ordering belong to this hull.
    // The triangle index may be shared with a retained moving part.
    for(const tree of new Set(this.surfaces.map(surface=>surface.tree))){
      const {roots,indirectBuffer}=MeshBVH.serialize(tree,{cloneBuffers:false})
      for(const root of roots)releaseBuffer(root)
      if(indirectBuffer)releaseBuffer(indirectBuffer.buffer)
    }
    this.surfaces.length=0
    this.flexibleParts.length=0
    this.initialization=undefined
  }
  prepare(meshes:Mesh[]){
    this.initialization??=this.index(meshes)
    return this.initialization
  }
  private async index(meshes:Mesh[]){
    const trees=new Map<Shape,MeshBVH>()
    if(background)await prepareTrees(meshes,trees)
    let start=performance.now()
    for(const mesh of meshes){
      const g=mesh.geometry
      if(!g.boundingBox)g.computeBoundingBox()
      let tree=trees.get(g)
      // Small parts, or a browser that blocked a module worker.
      if(!tree){
        tree=new MeshBVH(g,treeOptions)
        trees.set(g,tree)
      }
      const pose=mesh.matrixWorld.clone()
      const bounds=mesh.geometry.boundingBox!.clone().applyMatrix4(pose)
      const surface={mesh,tree,pose,bounds,inverse:pose.clone().invert(),scale:pose.getMaxScaleOnAxis()}
      this.surfaces.push(surface)
      if(mesh.userData.deforming){
        const points=g.attributes.position as BufferAttribute
        this.flexibleParts.push({surface,points,version:points.version})
      }
      if(performance.now()-start>3.5){
        await new Promise(resolve=>setTimeout(resolve,1))
        start=performance.now()
      }
    }
    this.update()
  }
  update(){
    // A hose changes shape in the room frame. Refit its existing tree
    // only when it moved, leaving the rigid parts on their usual path.
    for(const part of this.flexibleParts)if(part.version!==part.points.version){
      const {mesh,tree,bounds}=part.surface
      tree.refit()
      bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld)
      part.version=part.points.version
    }
    for(const s of this.surfaces) {
      if(s.pose.equals(s.mesh.matrixWorld))continue
      s.pose.copy(s.mesh.matrixWorld)
      s.inverse.copy(s.pose).invert()
      s.scale=s.pose.getMaxScaleOnAxis()
      s.bounds.copy(s.mesh.geometry.boundingBox!).applyMatrix4(s.pose)
    }
  }
  raycast(origin:Vector3,direction:Vector3,range=Infinity,minDistance=.02){
    return this.contact(origin,direction,range,minDistance)?.point
  }
  // Nearby rays from one window share a broad phase. Expand each box
  // by the width of the beam at its widest point on the station.
  lightBundle(origin:Vector3,direction:Vector3,radius:number){
    ray.set(origin,direction)
    return this.surfaces.filter(s=>ray.intersectsBox(bounds.copy(s.bounds).expandByScalar(radius)))
  }
  // Test the broad phase in world space. For the Sun any opaque hit
  // suffices, so skip the contact normal and nearest-hit bookkeeping.
  blocksLight(origin:Vector3,direction:Vector3,candidates=this.surfaces,minDistance=.02){
    ray.set(origin,direction)
    for(let i=0;i<candidates.length;i++){
      const s=candidates[i]
      if(!ray.intersectsBox(s.bounds))continue
      // A cabin window blocks the pilot, but transmits the solar image.
      const material=s.mesh.material
      if(!Array.isArray(material)&&material.transparent)continue
      ray.origin.applyMatrix4(s.inverse)
      ray.direction.transformDirection(s.inverse)
      if(s.tree.raycastFirst(ray,DoubleSide,minDistance/s.scale)){
        // Adjacent rays tend to hit the same panel. Reorder only the
        // local bundle, preserving the hull's collision traversal order.
        if(i!==0&&candidates!==this.surfaces){
          candidates[i]=candidates[0]
          candidates[0]=s
        }
        return true
      }
      ray.set(origin,direction)
    }
    return false
  }
  contact(origin:Vector3,direction:Vector3,range=Infinity,minDistance=.02){
    let target:Contact|undefined
    ray.set(origin,direction)
    // Cull short glove, camera and tether rays before transforming to
    // the local space of every individual station part.
    const finite=Number.isFinite(range)
    if(finite){
      ray.direction.normalize()
      ray.at(range,intercept)
      testBox.min.copy(origin).min(intercept)
      testBox.max.copy(origin).max(intercept)
    }
    for(const s of this.surfaces){
      if(finite&&!s.bounds.intersectsBox(testBox))continue
      if(!ray.intersectsBox(s.bounds))continue
      localRay.copy(ray).applyMatrix4(s.inverse)
      if(!localRay.intersectsBox(s.mesh.geometry.boundingBox!))continue
      const result=s.tree.raycastFirst(localRay,DoubleSide,minDistance/s.scale,range/s.scale)
      if(result&&result.distance*s.scale<range){
        const n=result.face?.normal.clone().applyMatrix3(toWorld.getNormalMatrix(s.mesh.matrixWorld)).normalize()??direction.clone()
        if(n.dot(direction)>0)n.negate()
        const element=s.mesh.geometry.attributes._element?.getX(result.face!.a)
        target={mesh:s.mesh,element:element?element-1:s.mesh.userData.sourceElement,normal:n,
          point:result.point.applyMatrix4(s.mesh.matrixWorld)}
        range=result.distance*s.scale
      }
    }
    return target
  }
  // Find an exposed solid on the same assembly. Testing from the eye
  // rejects supports behind the panel or neighbouring hardware.
  support(eye:Vector3,membrane:Contact,max=24.9){
    const near:Vector3[]=[]
    const bank=membrane.mesh.parent?.parent
    const ship=membrane.mesh.parent?.userData.craft
    if(!bank)return
    for(const s of this.surfaces){
      if(ship){
        if(s.mesh.parent!==membrane.mesh.parent)continue
      }else if(membrane.mesh.userData.shutterCover||membrane.mesh.userData.fixedDome){
        if(!s.mesh.userData.fixedDome)continue
      }else if(s.mesh.parent?.parent!==bank&&s.mesh.parent?.parent?.parent!==bank)continue
      if(requiresSupport(s.mesh))continue
      for(const at of [eye,membrane.point]){
        p.copy(at).applyMatrix4(s.inverse)
        if(s.mesh.geometry.boundingBox!.distanceToPoint(p)>max/s.scale)continue
        const contact=s.tree.closestPointToPoint(p,hit,0,max/s.scale)
        if(!contact)continue
        const target=contact.point.clone().applyMatrix4(s.mesh.matrixWorld)
        if(eye.distanceToSquared(target)<max*max)near.push(target)
      }
    }
    near.sort((a,b)=>a.distanceToSquared(eye)-b.distanceToSquared(eye))
    for(const target of near){
      const axis=target.clone().sub(eye)
      const d=axis.length()
      const hook=this.contact(eye,axis.normalize(),d+.1)
      if(!hook||requiresSupport(hook.mesh))continue
      if(ship&&hook.mesh.parent!==membrane.mesh.parent)continue
      if(!this.obstruction(eye,hook.point.clone().addScaledVector(axis,-.112),.013))return hook
    }
  }

  // Capsule test in the BVH's local coordinates. A visual line has a
  // finite radius, so a tangent or a near miss also counts as contact.
  obstruction(start:Vector3,end:Vector3,radius=.008){
    // Most of the 280+ mesh batches are well outside the reach of a
    // limb, even in the centre of the truss. Reject them in world space.
    testBox.min.copy(start).min(end).addScalar(-radius)
    testBox.max.copy(start).max(end).addScalar(radius)
    for(const s of this.surfaces){
      if(!s.bounds.intersectsBox(testBox))continue
      const localRadius=radius/s.scale
      segment.start.copy(start).applyMatrix4(s.inverse)
      segment.end.copy(end).applyMatrix4(s.inverse)
      ray.origin.copy(segment.start)
      ray.direction.subVectors(segment.end,segment.start)
      const lengthSq=ray.direction.lengthSq()
      ray.direction.normalize()
      const overlaps=(box:Box3)=>{
        bounds.copy(box).expandByScalar(localRadius)
        if(bounds.containsPoint(segment.start))return true
        return !!ray.intersectBox(bounds,intercept)&&segment.start.distanceToSquared(intercept)<=lengthSq
      }
      if(!overlaps(s.mesh.geometry.boundingBox!))continue
      if(s.tree.shapecast({
        intersectsBounds:overlaps,
        intersectsTriangle:triangle=>triangle.closestPointToSegment(segment)<localRadius,
      }))return s.mesh
    }
  }
  // Removing a bend sweeps out a triangle. Test the interior of that
  // triangle too, or an entire module can disappear through the line.
  swept(a:Vector3,via:Vector3,b:Vector3){
    testBox.makeEmpty().expandByPoint(a).expandByPoint(via).expandByPoint(b)
    for(const s of this.surfaces){
      if(!s.bounds.intersectsBox(testBox))continue
      sweep.a.copy(a).applyMatrix4(s.inverse)
      sweep.b.copy(via).applyMatrix4(s.inverse)
      sweep.c.copy(b).applyMatrix4(s.inverse)
      if(!s.mesh.geometry.boundingBox!.intersectsTriangle(sweep))continue
      if(s.tree.shapecast({
        intersectsBounds:box=>box.intersectsTriangle(sweep),
        intersectsTriangle:triangle=>triangle.intersectsTriangle(sweep,null,true),
      }))return true
    }
    return false
  }
  near(point:Vector3,max:number,reuse?:Vector3,skipRail=false) {
    let closest:Vector3|undefined
    for(const s of this.surfaces){
      if(s.bounds.distanceToPoint(point)>max)continue
      // A hand gripping a bar needs the panel behind it. The rail has
      // a separate contact profile and decals have no physical depth.
      const {material}=s.mesh
      if(skipRail&&!Array.isArray(material)&&(material.name==='EVA handrail'||material.name==='Lettering_1'))continue
      p.copy(point).applyMatrix4(s.inverse)
      if(s.mesh.geometry.boundingBox!.distanceToPoint(p)>max/s.scale)continue
      const contact=s.tree.closestPointToPoint(p,hit,0,max/s.scale)
      if(contact&&contact.distance*s.scale<max){
        closest=(closest??reuse??new Vector3()).copy(contact.point).applyMatrix4(s.mesh.matrixWorld)
        max=contact.distance*s.scale
      }
    }
    return closest
  }
  resolve(point:Vector3,velocity:Vector3,radius=evaClearance,restitution=0,impact?:Impact) {
    for(let pass=0;pass<4;pass++){
      let hits=0
      for(const s of this.surfaces){
        if(s.bounds.distanceToPoint(point)>radius)continue
        p.copy(point).applyMatrix4(s.inverse)
        const clearance=radius/s.scale
        if(s.mesh.geometry.boundingBox!.distanceToPoint(p)>clearance)continue
        if(!s.tree.closestPointToPoint(p,hit,0,clearance))continue
        q.copy(hit.point).applyMatrix4(s.mesh.matrixWorld)
        const d=normal.subVectors(point,q).length()
        if(d>=radius||d<.000001)continue
        normal.divideScalar(d)
        point.addScaledVector(normal,radius-d+.0005)
        const inward=velocity.dot(normal)
        if(inward<0){
          if(impact&&-inward>impact.speed){
            impact.point.copy(q)
            impact.mesh=s.mesh
            impact.speed=-inward
          }
          velocity.addScaledVector(normal,-inward*(1+restitution))
        }
        hits++
      }
      if(!hits)break
    }
  }
}
