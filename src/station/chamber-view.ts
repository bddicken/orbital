import {Box3,BufferGeometry,DoubleSide,Group,Matrix4,Mesh,MeshLambertMaterial,Sphere,Vector3,
  type MeshStandardMaterial,type Object3D} from 'three'

import {instrumentShade} from './instrument-scene'

// Extract the interior faces seen from an instrument lens. Reuse the
// room's vertices, normals, atlas and light buffers. Only a short list
// of triangle indices is new. No second copy of the surrounding room.
export function chamberView(room:Object3D,origin:Matrix4,volume:Box3){
  const view=new Group(),toLocal=origin.clone().invert()
  const section=new Box3(),point=new Vector3()
  const relative=new Matrix4()
  room.updateWorldMatrix(true,true)
  room.traverse(item=>{
    if(!(item instanceof Mesh)||Array.isArray(item.material))return
    const g=item.geometry as BufferGeometry,mat=item.material as MeshStandardMaterial
    if(!g.index||mat.transparent)return
    const indices=g.index,p=g.getAttribute('position')
    relative.multiplyMatrices(toLocal,item.matrixWorld)
    if(!g.boundingBox)g.computeBoundingBox()
    if(!section.copy(g.boundingBox!).applyMatrix4(relative).intersectsBox(volume))return
    const subset:number[]=[]
    // A rack vertex can be shared by many faces. Classify it in the
    // lens frame once. Bit 6 distinguishes an inside point
    // from an index we have not visited.
    const known=64,sides=new Uint8Array(p.count)
    const {min,max}=volume
    const classify=(i:number)=>{
      if(sides[i])return sides[i]
      const {x,y,z}=point.fromBufferAttribute(p,i).applyMatrix4(relative)
      return sides[i]=known|(x<min.x?1:x>max.x?2:0)|
        (y<min.y?4:y>max.y?8:0)|(z<min.z?16:z>max.z?32:0)
    }
    const collect=(start:number,end:number)=>{
      for(let i=start;i<end;i+=3){
        const a=indices.getX(i),b=indices.getX(i+1),c=indices.getX(i+2)
        // Reject exactly when the triangle's bounding box misses the
        // chamber, i.e. all three vertices lie beyond the same plane.
        if((classify(a)&classify(b)&classify(c))===known)subset.push(a,b,c)
      }
    }
    const parts=g.userData.sections as number[]|undefined
    if(parts){
      let first=0
      for(let i=0;i<parts.length;i+=7){
        const end=first+parts[i]
        section.min.fromArray(parts,i+1).multiplyScalar(1/32767)
        section.max.fromArray(parts,i+4).multiplyScalar(1/32767)
        section.expandByScalar(2/32767).applyMatrix4(relative)
        if(section.intersectsBox(volume))collect(first,end)
        first=end
      }
    }else collect(0,indices.count)
    if(!subset.length)return
    const geometry=new BufferGeometry()
    // Three uses a sphere for sorting, even with culling off. Its default
    // calculation walks the whole room's position buffer on the first
    // monitor frame. The original bounds also enclose this index subset.
    geometry.boundingBox=g.boundingBox
    geometry.boundingSphere=g.boundingSphere??g.boundingBox!.getBoundingSphere(new Sphere())
    geometry.attributes=g.attributes
    geometry.setIndex(subset)
    const material=new MeshLambertMaterial({vertexColors:true,side:DoubleSide,map:mat.map})
    if(geometry.hasAttribute('_irradiance'))instrumentShade(material)
    const surface=new Mesh(geometry,material)
    surface.matrixAutoUpdate=false
    surface.matrix.copy(item.matrixWorld)
    surface.matrixWorldNeedsUpdate=true
    surface.frustumCulled=false
    view.add(surface)
    // A room may be evicted while the panel and tray remain resident.
    // Recreate the index against the next visit's geometry on demand.
    g.addEventListener('dispose',event=>{
      geometry.dispose()
      material.dispose()
      if('contextLost' in event)return
      // The lens can keep its last render list until the next visit.
      // Detach borrowed room buffers without altering the source mesh.
      geometry.attributes={}
      geometry.setIndex(null)
      surface.removeFromParent()
      if(!view.children.length)view.removeFromParent()
    })
  })
  return view
}
