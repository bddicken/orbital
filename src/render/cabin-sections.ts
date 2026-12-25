import {Box3,BufferGeometry,Matrix4,Mesh,type Frustum,type GeometryGroup,type Object3D} from 'three'

// The collision tree and interactive rays always see the whole original
// mesh. A draw-only child shares its buffers and picks contiguous runs
// of the index array for each view, including lights and mirror captures.
// No buffer is rebuilt or uploaded during a turn of the camera.
export type SectionView=(frustum:Frustum)=>Frustum
function sectionDraw(source:Mesh,sections:number[],view?:SectionView){
  if(Array.isArray(source.material))return
  const full=source.geometry
  const g=new BufferGeometry()
  g.attributes=full.attributes
  g.index=full.index
  if(!full.boundingSphere)full.computeBoundingSphere()
  g.boundingSphere=full.boundingSphere
  g.boundingBox=full.boundingBox
  const ranges:{start:number;end:number;local:Box3;world:Box3}[]=[]
  let start=0
  for(let i=0;i<sections.length;i+=7){
    const local=new Box3()
    local.min.fromArray(sections,i+1).multiplyScalar(1/32767)
    local.max.fromArray(sections,i+4).multiplyScalar(1/32767)
    // Inflate by two quantisation steps to cover rounding in the GPU.
    local.expandByScalar(2/32767)
    const end=start+sections[i]
    ranges.push({start,end,local,world:new Box3()})
    start=end
  }
  if(!full.index||start!==full.index.count)throw Error('Bad draw ranges in '+source.name)
  const image=new Mesh(g,[source.material])
  image.name=source.name+' sections'
  image.castShadow=source.castShadow
  image.receiveShadow=source.receiveShadow
  image.raycast=()=>{}
  const model=new Matrix4()
  let dirty=true
  // Three can compile the main draw list before traversing the shadow
  // camera. References retained by the first pass must remain immutable.
  const runs=new Map<number,GeometryGroup>()
  image.intersectsFrustum=frustum=>{
    if(view&&'planes' in frustum)frustum=view(frustum)
    if(dirty||!model.equals(image.matrixWorld)){
      model.copy(image.matrixWorld)
      for(const {world,local} of ranges)world.copy(local).applyMatrix4(model)
      dirty=false
    }
    g.groups.length=0
    let first=-1,last=-1
    for(let i=0;i<=ranges.length;i++){
      if(i<ranges.length){
        if(frustum.intersectsBox(ranges[i].world)){
          if(first===-1)first=i
          last=i
          continue
        }
        // Drawing a few hundred trivially rejected triangles costs
        // less than another submission. Coalesce across short gaps.
        if(last<0||ranges[i].end-ranges[last].end<1704)continue
      }
      if(first<0)continue
      const key=first*ranges.length+last
      let span=runs.get(key)
      if(!span){
        const start=ranges[first].start
        span={start,count:ranges[last].end-start,materialIndex:0}
        runs.set(key,span)
      }
      g.groups.push(span)
      first=last=-1
    }
    return g.groups.length>0
  }
  source.intersectsFrustum=()=>false
  source.add(image)
  full.addEventListener('dispose',()=>g.dispose())
}

// Bind only the test and its mesh. Moving parts must not carry the
// traversal's list of fixed racks across a room eviction.
function clipped(this:Mesh,view:SectionView,f:Frustum){
  return ('planes' in f?view(f):f).intersectsObject(this)
}

export function cabinSections(root:Object3D,view?:SectionView){
  const sources:Mesh[]=[]
  root.traverse(o=>{
    if(!(o instanceof Mesh))return
    if(o.geometry.userData.sections)sources.push(o)
    else if(view&&o.intersectsFrustum===Mesh.prototype.intersectsFrustum)
      o.intersectsFrustum=clipped.bind(o,view)
  })
  for(const mesh of sources)sectionDraw(mesh,mesh.geometry.userData.sections,view)
}
