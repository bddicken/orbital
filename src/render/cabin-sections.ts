import {Box3,BufferAttribute,BufferGeometry,Matrix4,Mesh,Vector3,type Frustum,type FrustumArray,type GeometryGroup,type Object3D} from 'three'
import {sectionBatches} from './section-batches'
import {minLevelIndices,type CabinLevels,type MeshLevels,type SectionLevel} from './cabin-levels'

// The collision tree and interactive rays always see the whole original
// mesh. A draw-only child shares its buffers and picks contiguous runs
// of the index array for each view, including lights and mirror captures.
// No buffer is rebuilt or uploaded during a turn of the camera.
export type SectionView=(frustum:Frustum)=>Frustum

// A section far from the eye draws a reduced list of the same vertices,
// where one was baked and its deviation is small enough at that distance.
// The eye is the visitor's in every pass of a frame, shadows and mirrors
// included: a depth pass and the colour pass after it must agree exactly.
// A section that has changed keeps its new list until the eye has moved
// a little further, so that a slow drift does not flicker between two.
const slack=1.22
const detail={eye:new Vector3(),allowed:0,frame:0,revision:0}
/** Choose reductions for the frame about to be drawn. `allowed` is the
 * deviation accepted one metre from the eye, in metres: a share of the
 * size of a pixel there. Zero draws everything in full, as does a room
 * without baked reductions. */
export function sectionDetail(eye?:Vector3,allowed=0){
  // A turn changes visibility, but only a change of eye, projection or
  // resolution can change the error budget of a stationary fitting.
  detail.frame++
  const budget=eye?allowed:0
  if(budget!==detail.allowed||eye&&budget>0&&!detail.eye.equals(eye))detail.revision++
  detail.allowed=budget
  if(eye)detail.eye.copy(eye)
}

// Index zero is the full draw. Keep the same precision and hysteresis
// for an isolated fitting and for a row of a sectioned mesh.
function choose(errors:Float64Array,world:Box3,last:number,budget:number,start=0,width=errors.length){
  if(budget>0){
    const allowed=world.distanceToPoint(detail.eye)*budget
    for(let t=width-1;t>0;t--){
      if(errors[start+t]<=allowed*(t<=last?slack:1))return t
    }
  }
  return 0
}

// The sphere of a long handrail or a thin control panel can reach well
// past the rim of a hatch. Cache its world box across passes, following
// moving doors and trays. Bind only this fitting and its view so a door
// can outlive the room without holding the other meshes in memory.
function clipped(mesh:Mesh,view?:SectionView,world=new Box3()){
  const g=mesh.geometry
  if(!g.boundingBox)g.computeBoundingBox()
  const model=new Matrix4()
  return (f:Frustum|FrustumArray)=>{
    if(view&&'planes' in f)f=view(f)
    if(world.isEmpty()||!model.equals(mesh.matrixWorld)){
      model.copy(mesh.matrixWorld)
      world.copy(g.boundingBox!).applyMatrix4(model).expandByScalar(.0005)
    }
    return f.intersectsBox(world)
  }
}

function drawMesh(source:Mesh,index:BufferAttribute){
  const full=source.geometry,g=new BufferGeometry()
  g.attributes=full.attributes
  g.index=index
  g.boundingSphere=full.boundingSphere
  g.boundingBox=full.boundingBox
  const image=new Mesh(g,Array.isArray(source.material)?source.material:[source.material])
  image.name=source.name+' sections'
  image.matrixAutoUpdate=false
  image.renderOrder=source.renderOrder
  image.castShadow=source.castShadow
  image.receiveShadow=source.receiveShadow
  image.raycast=()=>{}
  source.add(image)
  full.addEventListener('dispose',()=>g.dispose())
  return image
}

// A carrier, door or small fitting often has no sections. Keep its full
// mesh for contact and close views. A single child packs just the distinct
// reductions, with one immutable group per choice. This also lets eviction
// and GPU uploads see all the buffers, even the levels not in use today.
function singleDraw(source:Mesh,levels:MeshLevels,view?:SectionView){
  const full=source.geometry,material=source.material
  if(Array.isArray(material)||!full.index)return
  if(!full.boundingSphere)full.computeBoundingSphere()
  const options:SectionLevel[]=[],indices:BufferAttribute[]=[]
  let count=0,last=full.index.count
  for(const [i,level] of levels.sections[0].entries()){
    if(level.count>=last)continue
    indices.push(levels.tiers[i])
    options.push({start:count,count:level.count,error:level.error})
    count+=level.count
    last=level.count
  }
  if(!count)return
  const array=full.attributes.position.count>65535?Uint32Array:Uint16Array
  const data=new array(count)
  const groups=options.map(({start,count},i)=>{
    data.set(indices[i].array,start)
    return {start,count,materialIndex:0}
  })
  const box=new Box3(),within=clipped(source,view,box)
  const image=drawMesh(source,new BufferAttribute(data,1)),g=image.geometry
  image.name=source.name+' reductions'
  const errors=new Float64Array([0,...options.map(o=>o.error)])
  let tier=0,stamp=-1
  source.intersectsFrustum=frustum=>{
    g.groups.length=0
    if(!within(frustum))return false
    if(stamp!==detail.frame){
      stamp=detail.frame
      // A whole instrument can change at once, including its bright
      // hardware. Keep the error smaller than for individual rack cells.
      tier=choose(errors,box,tier,detail.allowed*.76)
    }
    if(!tier)return true
    g.groups.push(groups[tier-1])
    return false
  }
  image.intersectsFrustum=()=>g.groups.length>0
}

function sectionDraw(source:Mesh,sections:number[],view?:SectionView,levels?:MeshLevels){
  const material=source.material
  if(Array.isArray(material))return
  const full=source.geometry
  if(!full.boundingSphere)full.computeBoundingSphere()
  const draw=(index:BufferAttribute)=>{
    const image=drawMesh(source,index)
    // Three can compile the main draw list before traversing the shadow
    // camera. References retained by the first pass must remain immutable.
    const batch=material.transparent||'wireframe' in material&&material.wireframe
      ?undefined:sectionBatches(image,index,sections.length/7)
    return {image,g:image.geometry,batch,runs:new Map<number,GeometryGroup>()}
  }
  const count=sections.length/7
  if(!full.index||!Number.isInteger(count))throw Error('Bad draw ranges in '+source.name)
  // CabinLevels accepts only complete rows. Column zero holds the
  // original mesh. Every other column holds a reduction in mesh order.
  const levelsHere=levels?.sections.length===count?levels:undefined
  const width=1+(levelsHere?.tiers.length??0)
  const model=new Matrix4()
  let dirty=true,revision=-1
  const ranges:{local:Box3;world:Box3;tier:number}[]=[]
  const pick=new Uint8Array(count)
  // One extra row ends every list. Differences in this table give
  // the size of a whole run, even when the cells have different sizes.
  const starts=new Uint32Array(width*(count+1))
  const firstTier=new Uint8Array(width*count)
  // Keep numeric tables for the hot path. The nested manifest rows
  // can then be collected once the draw meshes have been attached.
  const errors=new Float64Array(width*count)
  for(let i=0;i<count;i++){
    const local=new Box3()
    local.min.fromArray(sections,i*7+1).multiplyScalar(1/32767)
    local.max.fromArray(sections,i*7+4).multiplyScalar(1/32767)
    // Inflate by two quantisation steps to cover rounding in the GPU.
    local.expandByScalar(2/32767)
    ranges.push({local,world:new Box3(),tier:0})
    const base=i*width
    let size=sections[i*7]
    starts[base+width]=starts[base]+size
    for(let k=1;k<width;k++){
      const level=levelsHere!.sections[i][k-1]
      const index=base+k
      starts[index+width]=level.start+level.count
      errors[index]=level.error
      // A copy of a finer list can go in the same run as its neighbour.
      firstTier[index]=level.count===size?firstTier[index-1]:k
      size=level.count
    }
  }
  if(starts[count*width]!==full.index.count)throw Error('Bad draw ranges in '+source.name)
  const whole=draw(full.index)
  const lists=[whole,...(levelsHere?.tiers.map(draw)??[])]
  const {image,g}=whole
  const flush=(k:number,from:number,to:number)=>{
    const target=lists[k]
    const key=from*16777216+(to-from)
    let span=target.runs.get(key)
    if(!span){
      // Spans already handed to a draw list are never changed, so the
      // cache can be emptied once a long flight has filled it.
      if(target.runs.size>2048)target.runs.clear()
      span={start:from,count:to-from,materialIndex:0}
      target.runs.set(key,span)
    }
    target.g.groups.push(span)
  }
  // Neighbouring sections often differ by one step, and every change of
  // list is another submission. Join a short run to a finer neighbour
  // for a few more triangles without increasing the deviation.
  const smooth=()=>{
    for(let a=0;a<count;){
      const tier=pick[a]
      let b=a+1
      while(b<count&&pick[b]===tier)b++
      if(tier&&starts[b*width+tier]-starts[a*width+tier]<2400){
        const before=a?pick[a-1]:tier,after=b<count?pick[b]:tier
        // Prefer the closer tier when both neighbours are finer.
        const finer=Math.max(before<tier?before:-1,after<tier?after:-1)
        if(finer>=0)for(let k=a;k<b;k++)pick[k]=finer
      }
      a=b
    }
  }
  // Resolve short runs in mesh order before clipping. Letting a
  // disappearing neighbour change the chosen tier made a stationary
  // rack pop during a pan, or disagree with its own shadow.
  const select=()=>{
    // Keep a run together while all its cells can use the same list.
    let first=0,low=0,high=width-1
    for(let i=0;i<count;i++){
      const range=ranges[i]
      const most=choose(errors,range.world,range.tier,detail.allowed,i*width,width)
      range.tier=most
      const least=firstTier[i*width+most]
      if(least>high||most<low){
        for(let n=first;n<i;n++)pick[n]=high
        first=i
        low=least
        high=most
      }else{
        low=Math.max(low,least)
        high=Math.min(high,most)
      }
    }
    for(let n=first;n<count;n++)pick[n]=high
    if(first>0)smooth()
  }
  image.intersectsFrustum=frustum=>{
    const original=frustum
    if(view&&'planes' in frustum)frustum=view(frustum)
    if(dirty||!model.equals(image.matrixWorld)){
      model.copy(image.matrixWorld)
      for(const {world,local} of ranges)world.copy(local).applyMatrix4(model)
      dirty=false
      revision=-1
    }
    for(const list of lists)list.g.groups.length=0
    if(width>1&&revision!==detail.revision){
      select()
      revision=detail.revision
    }
    let last=-1,from=0,to=0
    for(let i=0;i<count;i++){
      if(!frustum.intersectsBox(ranges[i].world))continue
      const tier=pick[i],index=i*width+tier
      const start=starts[index]
      // Bridge short gaps of culled cells to save a submission. Flush
      // at each switch because every list contains every visible cell.
      if(last!==tier||start-to>=1704){
        if(last>=0)flush(last,from,to)
        last=tier
        from=start
      }
      to=starts[index+width]
    }
    if(last>=0)flush(last,from,to)
    if('planes' in original)for(const list of lists)list.batch?.(list.g.groups,original)
    return g.groups.length>0
  }
  source.intersectsFrustum=()=>false
  for(const tier of lists.slice(1)){
    // The test above has just filled these for the same pass. Three
    // visits the children of a mesh in order, and this one comes after.
    tier.image.intersectsFrustum=()=>tier.g.groups.length>0
  }
}

// A single geometry box cannot bound a chain of instances or a skin.
function dynamic(this:Mesh,view:SectionView,f:Frustum|FrustumArray){
  return ('planes' in f?view(f):f).intersectsObject(this)
}

export function cabinSections(root:Object3D,view?:SectionView,levels?:CabinLevels){
  const sources:Mesh[]=[]
  root.traverse(o=>{
    if(!(o instanceof Mesh))return
    if(o.geometry.userData.sections||o.intersectsFrustum===Mesh.prototype.intersectsFrustum)sources.push(o)
  })
  for(const mesh of sources){
    if('boundingSphere' in mesh||mesh.morphTargetInfluences){
      if(view)mesh.intersectsFrustum=dynamic.bind(mesh,view)
      continue
    }
    const sections:number[]=mesh.geometry.userData.sections
    if(sections){
      sectionDraw(mesh,sections,view,levels?.attach(mesh.geometry,sections.length/7))
      continue
    }
    const reduced=levels&&mesh.geometry.index&&mesh.geometry.index.count>=minLevelIndices
      ?levels.attach(mesh.geometry,1):undefined
    if(reduced)singleDraw(mesh,reduced,view)
    else if(view)mesh.intersectsFrustum=clipped(mesh,view)
  }
}
